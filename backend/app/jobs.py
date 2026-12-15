"""The publishing pipeline: one video at a time.

Stages the page shows:
  receiving   - the browser is handing the file to this local server
  uploading   - this server is sending the file to YouTube (resumable upload, real byte counts)
  processing  - YouTube has the file and gave us a video ID; it is still processing it
  published   - YouTube's API confirms the video exists and is processed (the only success state)
  failed      - something went wrong; `error` explains it in plain English
"""

from __future__ import annotations

import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from .google import GoogleClient, GoogleError
from .tokens import TokenStore

ACTIVE = ("waiting_for_file", "receiving", "uploading", "processing")
FILE_WAIT_LIMIT = 10 * 60  # a job that never receives its file stops blocking after 10 min
MAX_RETRIES = 5

FAILURE_TEXT = {
    "codec": "YouTube could not read the video's codec.",
    "conversion": "YouTube could not convert the video.",
    "emptyFile": "The video file is empty.",
    "invalidFile": "YouTube says this is not a valid video file.",
    "tooSmall": "The video file is too small.",
    "uploadAborted": "The upload was aborted.",
    "duplicate": "YouTube rejected it as a duplicate of a video already on this channel.",
    "copyright": "YouTube rejected it for copyright reasons.",
    "length": "The video is longer than this channel is allowed to upload.",
    "termsOfUse": "YouTube rejected it for violating its terms of use.",
    "inappropriate": "YouTube rejected it as inappropriate content.",
}


@dataclass
class Job:
    id: str
    client_request_id: str
    title: str
    description: str
    privacy: str
    filename: str
    size: int
    mime_type: str
    state: str = "waiting_for_file"
    received_bytes: int = 0
    uploaded_bytes: int = 0  # bytes YouTube has confirmed it received
    sent_bytes: int = 0  # bytes handed to the network (confirmed + current chunk)
    processing_parts: list[int] | None = None
    video_id: str | None = None
    video_url: str | None = None
    verified: dict[str, Any] | None = None
    error: str | None = None
    note: str | None = None
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)

    def public(self) -> dict[str, Any]:
        data = asdict(self)
        data.pop("client_request_id")
        data["upload_percent"] = (
            round(min(self.sent_bytes, self.size) * 100 / self.size, 1) if self.size else 0
        )
        return data


class JobManager:
    def __init__(
        self,
        *,
        google: GoogleClient,
        tokens: TokenStore,
        upload_dir: Path,
        chunk_size: int,
        poll_interval: float,
        processing_timeout: float,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.google = google
        self.tokens = tokens
        self.upload_dir = upload_dir
        self.chunk_size = chunk_size
        self.poll_interval = poll_interval
        self.processing_timeout = processing_timeout
        self.sleep = sleep
        self.jobs: dict[str, Job] = {}
        self.lock = threading.Lock()
        self.threads: list[threading.Thread] = []

    # ----- bookkeeping -----
    def _expire_stale(self) -> None:
        for job in self.jobs.values():
            if job.state == "waiting_for_file" and time.time() - job.created_at > FILE_WAIT_LIMIT:
                self._fail(job, "The video file never arrived. Please publish again.")

    def active(self) -> Job | None:
        with self.lock:
            self._expire_stale()
            return next((j for j in self.jobs.values() if j.state in ACTIVE), None)

    def latest(self) -> Job | None:
        with self.lock:
            return max(self.jobs.values(), key=lambda j: j.created_at, default=None)

    def get(self, job_id: str) -> Job | None:
        return self.jobs.get(job_id)

    def create(self, **fields: Any) -> tuple[Job, bool]:
        """Create a job. Returns (job, created). Never allows two at once."""
        with self.lock:
            self._expire_stale()
            for job in self.jobs.values():
                if job.client_request_id == fields["client_request_id"]:
                    return job, False  # same click sent twice: hand back the same job
            if any(j.state in ACTIVE for j in self.jobs.values()):
                raise RuntimeError("busy")
            job = Job(id=uuid.uuid4().hex, **fields)
            self.jobs[job.id] = job
            return job, True

    def _set(self, job: Job, **changes: Any) -> None:
        for key, value in changes.items():
            setattr(job, key, value)
        job.updated_at = time.time()

    def _fail(self, job: Job, message: str) -> None:
        self._set(job, state="failed", error=message)

    def file_path(self, job: Job) -> Path:
        return self.upload_dir / f"{job.id}.upload"

    def receive_failed(self, job: Job, message: str) -> None:
        self._fail(job, message)
        self.file_path(job).unlink(missing_ok=True)

    def start(self, job: Job) -> None:
        thread = threading.Thread(target=self._run, args=(job,), daemon=True)
        self.threads.append(thread)
        thread.start()

    # ----- the actual work -----
    def _call(self, fn: Callable[[str], Any]) -> Any:
        """Run a Google call; if the token was rejected, refresh it once and retry."""
        try:
            return fn(self.tokens.access_token())
        except GoogleError as exc:
            if exc.status != 401:
                raise
            return fn(self.tokens.access_token(force_refresh=True))

    def _run(self, job: Job) -> None:
        path = self.file_path(job)
        try:
            self._upload(job, path)
            self._wait_until_processed(job)
        except GoogleError as exc:
            self._fail(job, exc.message)
        except Exception:  # noqa: BLE001 - never leave the page spinning forever
            self._fail(job, "Something unexpected went wrong on the local server.")
        finally:
            path.unlink(missing_ok=True)

    def _upload(self, job: Job, path: Path) -> None:
        self._set(job, state="uploading")
        metadata = {
            "snippet": {"title": job.title, "description": job.description, "categoryId": "22"},
            "status": {"privacyStatus": job.privacy, "selfDeclaredMadeForKids": False},
        }
        session = self._call(
            lambda t: self.google.start_upload(
                t, metadata=metadata, size=job.size, mime_type=job.mime_type
            )
        )

        def on_bytes(n: int) -> None:
            job.sent_bytes = min(job.sent_bytes + n, job.size)
            job.updated_at = time.time()

        offset, video, failures, resync = 0, None, 0, False
        with path.open("rb") as fh:
            while video is None:
                try:
                    if resync:
                        # Ask YouTube what it really has, so no byte is sent twice or skipped.
                        offset, video = self._call(
                            lambda t: self.google.query_offset(t, session, job.size)
                        )
                        resync = False
                    if video is None:
                        fh.seek(offset)
                        data = fh.read(self.chunk_size)
                        offset, video = self._call(
                            lambda t: self.google.send_chunk(
                                t, session, data=data, offset=offset, size=job.size,
                                on_bytes=on_bytes,
                            )
                        )
                    failures = 0
                except GoogleError as exc:
                    if not exc.transient or failures >= MAX_RETRIES:
                        raise
                    failures += 1
                    resync = True
                    self.sleep(min(2**failures, 30))
                self._set(job, uploaded_bytes=offset, sent_bytes=offset)

        video_id = (video or {}).get("id")
        if not video_id:
            raise GoogleError("YouTube finished the upload but did not return a video ID.")
        self._set(
            job,
            state="processing",
            video_id=video_id,
            video_url=f"https://www.youtube.com/watch?v={video_id}",
            uploaded_bytes=job.size,
            sent_bytes=job.size,
        )

    def _wait_until_processed(self, job: Job) -> None:
        deadline = time.time() + self.processing_timeout
        missing = 0
        while True:
            try:
                video = self._call(lambda t: self.google.get_video(t, job.video_id))
            except GoogleError as exc:
                if not exc.transient:
                    raise
                video = {}
            if video is None:
                missing += 1
                if missing > 12:
                    raise GoogleError(
                        "The upload finished, but YouTube cannot find the video. "
                        "Check YouTube Studio."
                    )
            elif video:
                status = video.get("status") or {}
                upload_status = status.get("uploadStatus")
                details = video.get("processingDetails") or {}
                progress = details.get("processingProgress") or {}
                if progress.get("partsTotal"):
                    job.processing_parts = [
                        int(progress.get("partsProcessed") or 0),
                        int(progress["partsTotal"]),
                    ]
                if upload_status in ("failed", "rejected", "deleted"):
                    reason = status.get("failureReason") or status.get("rejectionReason") or ""
                    raise GoogleError(
                        FAILURE_TEXT.get(reason, f"YouTube marked the upload as {upload_status}.")
                    )
                if upload_status == "processed":
                    self._verified(job, video)
                    return
            if time.time() > deadline:
                raise GoogleError(
                    "The video was uploaded (ID shown below) but YouTube is still processing it. "
                    "Check YouTube Studio in a few minutes."
                )
            self.sleep(self.poll_interval)

    def _verified(self, job: Job, video: dict) -> None:
        snippet = video.get("snippet") or {}
        status = video.get("status") or {}
        actual = status.get("privacyStatus")
        note = None
        if actual and actual != job.privacy:
            note = (
                f"You chose {job.privacy.title()}, but YouTube set this video to "
                f"{actual.title()}. This happens when the Google Cloud app has not passed "
                "Google's verification yet."
            )
        self._set(
            job,
            state="published",
            note=note,
            verified={
                "id": video.get("id"),
                "title": snippet.get("title"),
                "channel": snippet.get("channelTitle"),
                "privacy": actual,
                "upload_status": status.get("uploadStatus"),
                "published_at": snippet.get("publishedAt"),
            },
        )
