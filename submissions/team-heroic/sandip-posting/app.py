"""Sandip Posting:  upload one video, post it to YouTube, Facebook, Instagram and TikTok."""
import json
import os
import time
import uuid
from pathlib import Path
from urllib.parse import urlencode

import boto3
import requests
from botocore.config import Config
from dotenv import load_dotenv
from flask import Flask, redirect, render_template, request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload
from werkzeug.utils import secure_filename

load_dotenv()
# Allow http://localhost during local login (never do this on a public server)
os.environ.setdefault("OAUTHLIB_INSECURE_TRANSPORT", "1")
os.environ.setdefault("OAUTHLIB_RELAX_TOKEN_SCOPE", "1")

BASE = os.getenv("APP_URL", "http://localhost:3000").rstrip("/")
GRAPH_VERSION = os.getenv("GRAPH_VERSION", "v24.0")
GRAPH = f"https://graph.facebook.com/{GRAPH_VERSION}"
GRAPH_VIDEO = f"https://graph-video.facebook.com/{GRAPH_VERSION}"
YT_SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]
MB = 1024 * 1024

TOKENS = Path("tokens.json")
UPLOADS = Path("uploads")
UPLOADS.mkdir(exist_ok=True)
PLATFORMS = {"youtube": "YouTube", "facebook": "Facebook", "instagram": "Instagram", "tiktok": "TikTok"}

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2048 * MB
PENDING = {}  # holds login state between "Connect" and the callback


# ---------- small helpers ----------
def load_tokens():
    return json.loads(TOKENS.read_text()) if TOKENS.exists() else {}


def save_token(name, data):
    tokens = load_tokens()
    tokens[name] = data
    TOKENS.write_text(json.dumps(tokens, indent=2))


def check(resp):
    """Return JSON from a Meta/TikTok response or raise a readable error."""
    try:
        data = resp.json()
    except ValueError:
        raise RuntimeError(f"Unexpected reply ({resp.status_code}): {resp.text[:200]}")
    if isinstance(data, dict) and "error" in data:
        err = data["error"]
        if isinstance(err, dict):
            if err.get("code") not in (None, "ok"):
                raise RuntimeError(err.get("message") or str(err))
        else:
            raise RuntimeError(data.get("error_description") or str(err))
    return data


def connection_status():
    tokens = load_tokens()
    meta = tokens.get("meta", {})
    return {
        "youtube": "youtube" in tokens,
        "facebook": bool(meta.get("page_id")),
        "instagram": bool(meta.get("ig_id")),
        "tiktok": "tiktok" in tokens,
    }


# ---------- Backblaze: public link for Instagram ----------
def upload_to_bucket(path):
    endpoint = os.environ["R2_ENDPOINT"]
    region = endpoint.split("//")[1].split(".")[1]  # s3.us-west-004.backblazeb2.com -> us-west-004
    s3 = boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=os.environ["R2_ACCESS_KEY"],
        aws_secret_access_key=os.environ["R2_SECRET_KEY"],
        region_name=region,
        config=Config(signature_version="s3v4"),
    )
    bucket, key = os.environ["R2_BUCKET"], f"{int(time.time())}-{path.name}"
    s3.upload_file(str(path), bucket, key, ExtraArgs={"ContentType": "video/mp4"})
    return s3.generate_presigned_url("get_object", Params={"Bucket": bucket, "Key": key}, ExpiresIn=3600)


# ---------- YouTube ----------
def yt_flow():
    config = {"web": {
        "client_id": os.environ["YOUTUBE_CLIENT_ID"],
        "client_secret": os.environ["YOUTUBE_CLIENT_SECRET"],
        "auth_uri": "https://accounts.google.com/o/oauth2/auth",
        "token_uri": "https://oauth2.googleapis.com/token",
    }}
    return Flow.from_client_config(config, scopes=YT_SCOPES, redirect_uri=f"{BASE}/api/auth/youtube/callback")


@app.route("/api/auth/youtube")
def youtube_login():
    flow = yt_flow()
    url, _ = flow.authorization_url(access_type="offline", prompt="consent")
    PENDING["youtube"] = flow
    return redirect(url)


@app.route("/api/auth/youtube/callback")
def youtube_callback():
    try:
        flow = PENDING.pop("youtube")
        flow.fetch_token(authorization_response=request.url)
        save_token("youtube", {"refresh_token": flow.credentials.refresh_token})
    except Exception as e:
        return f"YouTube connection failed: {e}", 400
    return redirect("/")


def post_youtube(path, title, caption, privacy):
    token = load_tokens()["youtube"]["refresh_token"]
    creds = Credentials(
        None, refresh_token=token, token_uri="https://oauth2.googleapis.com/token",
        client_id=os.environ["YOUTUBE_CLIENT_ID"], client_secret=os.environ["YOUTUBE_CLIENT_SECRET"],
        scopes=YT_SCOPES,
    )
    youtube = build("youtube", "v3", credentials=creds)
    body = {
        "snippet": {"title": title[:100], "description": caption, "categoryId": "22"},
        "status": {"privacyStatus": privacy, "selfDeclaredMadeForKids": False},
    }
    media = MediaFileUpload(str(path), chunksize=-1, resumable=True)
    request_ = youtube.videos().insert(part="snippet,status", body=body, media_body=media)
    response = None
    while response is None:
        _, response = request_.next_chunk()
    return f"https://www.youtube.com/watch?v={response['id']} ({privacy})"


# ---------- Meta: Facebook Page + Instagram ----------
@app.route("/api/auth/meta")
def meta_login():
    params = {
        "client_id": os.environ["META_APP_ID"],
        "redirect_uri": f"{BASE}/api/auth/meta/callback",
        "response_type": "code",
    }
    if os.getenv("META_LOGIN_CONFIG_ID"):
        params.update(config_id=os.environ["META_LOGIN_CONFIG_ID"], override_default_response_type="true")
    else:
        params["scope"] = ("pages_show_list,pages_read_engagement,pages_manage_posts,"
                           "instagram_basic,instagram_content_publish")
    return redirect(f"https://www.facebook.com/{GRAPH_VERSION}/dialog/oauth?" + urlencode(params))


@app.route("/api/auth/meta/callback")
def meta_callback():
    try:
        app_id, secret = os.environ["META_APP_ID"], os.environ["META_APP_SECRET"]
        short = check(requests.get(f"{GRAPH}/oauth/access_token", params={
            "client_id": app_id, "client_secret": secret,
            "redirect_uri": f"{BASE}/api/auth/meta/callback", "code": request.args["code"]}))
        long = check(requests.get(f"{GRAPH}/oauth/access_token", params={
            "grant_type": "fb_exchange_token", "client_id": app_id, "client_secret": secret,
            "fb_exchange_token": short["access_token"]}))
        pages = check(requests.get(f"{GRAPH}/me/accounts", params={
            "access_token": long["access_token"],
            "fields": "id,name,access_token,instagram_business_account"}))["data"]
        wanted = os.getenv("META_PAGE_ID")
        pages = [p for p in pages if p["id"] == wanted] if wanted else pages
        if not pages:
            return "No Facebook Page found for this login. Make sure you are an admin of a Page and ticked it during login.", 400
        page = pages[0]
        save_token("meta", {
            "page_id": page["id"], "page_name": page["name"], "page_token": page["access_token"],
            "ig_id": (page.get("instagram_business_account") or {}).get("id"),
        })
    except Exception as e:
        return f"Meta connection failed: {e}", 400
    return redirect("/")


def post_facebook(path, title, caption):
    meta = load_tokens()["meta"]
    with open(path, "rb") as f:
        resp = requests.post(
            f"{GRAPH_VIDEO}/{meta['page_id']}/videos",
            data={"access_token": meta["page_token"], "title": title, "description": caption},
            files={"source": f}, timeout=3600)
    return f"https://www.facebook.com/{check(resp)['id']}"


def post_instagram(video_url, caption):
    meta = load_tokens()["meta"]
    ig, token = meta.get("ig_id"), meta["page_token"]
    if not ig:
        raise RuntimeError("No Instagram Business/Creator account is linked to your Facebook Page.")
    container = check(requests.post(f"{GRAPH}/{ig}/media", data={
        "media_type": "REELS", "video_url": video_url, "caption": caption, "access_token": token}))
    for _ in range(60):  # wait up to 5 minutes while Instagram processes the video
        status = check(requests.get(f"{GRAPH}/{container['id']}", params={
            "fields": "status_code,status", "access_token": token}))
        if status["status_code"] == "FINISHED":
            break
        if status["status_code"] in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"Instagram rejected the video: {status.get('status', status['status_code'])}")
        time.sleep(5)
    else:
        raise RuntimeError("Instagram took too long to process the video.")
    published = check(requests.post(f"{GRAPH}/{ig}/media_publish", data={
        "creation_id": container["id"], "access_token": token}))
    return f"Published as a Reel (media id {published['id']})"


# ---------- TikTok ----------
@app.route("/api/auth/tiktok")
def tiktok_login():
    state = uuid.uuid4().hex
    PENDING["tiktok"] = state
    params = {
        "client_key": os.environ["TIKTOK_CLIENT_KEY"], "scope": "user.info.basic,video.publish",
        "response_type": "code", "redirect_uri": f"{BASE}/api/auth/tiktok/callback", "state": state,
    }
    return redirect("https://www.tiktok.com/v2/auth/authorize/?" + urlencode(params))


@app.route("/api/auth/tiktok/callback")
def tiktok_callback():
    try:
        if request.args.get("state") != PENDING.pop("tiktok", None):
            return "Login state did not match. Start again from the home page.", 400
        data = check(requests.post("https://open.tiktokapis.com/v2/oauth/token/", data={
            "client_key": os.environ["TIKTOK_CLIENT_KEY"], "client_secret": os.environ["TIKTOK_CLIENT_SECRET"],
            "code": request.args["code"], "grant_type": "authorization_code",
            "redirect_uri": f"{BASE}/api/auth/tiktok/callback"}))
        save_token("tiktok", {"refresh_token": data["refresh_token"]})
    except Exception as e:
        return f"TikTok connection failed: {e}", 400
    return redirect("/")


def post_tiktok(path, title, privacy):
    refresh = load_tokens()["tiktok"]["refresh_token"]
    tok = check(requests.post("https://open.tiktokapis.com/v2/oauth/token/", data={
        "client_key": os.environ["TIKTOK_CLIENT_KEY"], "client_secret": os.environ["TIKTOK_CLIENT_SECRET"],
        "grant_type": "refresh_token", "refresh_token": refresh}))
    save_token("tiktok", {"refresh_token": tok.get("refresh_token", refresh)})
    size = path.stat().st_size
    chunk = size if size <= 64 * MB else 32 * MB
    count = max(1, size // chunk)  # the last chunk absorbs the remainder
    init = check(requests.post(
        "https://open.tiktokapis.com/v2/post/publish/video/init/",
        headers={"Authorization": f"Bearer {tok['access_token']}", "Content-Type": "application/json; charset=UTF-8"},
        json={"post_info": {"title": title[:2200], "privacy_level": privacy},
              "source_info": {"source": "FILE_UPLOAD", "video_size": size,
                              "chunk_size": chunk, "total_chunk_count": count}}))
    upload_url = init["data"]["upload_url"]
    with open(path, "rb") as f:
        for i in range(count):
            start = i * chunk
            data = f.read(chunk if i < count - 1 else size - start)
            r = requests.put(upload_url, data=data, headers={
                "Content-Type": "video/mp4", "Content-Length": str(len(data)),
                "Content-Range": f"bytes {start}-{start + len(data) - 1}/{size}"})
            if r.status_code not in (200, 201, 206):
                raise RuntimeError(f"TikTok upload failed ({r.status_code}): {r.text[:200]}")
    return f"Sent to TikTok (publish id {init['data']['publish_id']}). Check the TikTok app for the post."


# ---------- pages ----------
def page(**extra):
    return render_template("index.html", status=connection_status(), names=PLATFORMS, **extra)


@app.route("/")
def index():
    return page()


@app.post("/post")
def post():
    video, chosen = request.files.get("video"), request.form.getlist("platforms")
    if not video or not video.filename:
        return page(error="Choose a video file first."), 400
    if not chosen:
        return page(error="Tick at least one platform."), 400

    path = UPLOADS / f"{uuid.uuid4().hex[:8]}-{secure_filename(video.filename)}"
    video.save(path)
    title = request.form.get("title", "").strip() or Path(video.filename).stem
    caption = request.form.get("caption", "").strip()
    text = f"{title}\n\n{caption}".strip()
    status, results, link = connection_status(), [], None

    for key in chosen:
        try:
            if not status[key]:
                raise RuntimeError("Not connected yet. Use the Connect link at the top of the page.")
            if key == "youtube":
                msg = post_youtube(path, title, caption, request.form.get("yt_privacy", "private"))
            elif key == "facebook":
                msg = post_facebook(path, title, caption)
            elif key == "instagram":
                link = link or upload_to_bucket(path)
                msg = post_instagram(link, text)
            else:
                msg = post_tiktok(path, text, request.form.get("tt_privacy", "SELF_ONLY"))
            results.append((PLATFORMS[key], True, msg))
        except Exception as e:
            results.append((PLATFORMS[key], False, str(e)))
    path.unlink(missing_ok=True)
    return page(results=results)


if __name__ == "__main__":
    app.run(port=3000)
