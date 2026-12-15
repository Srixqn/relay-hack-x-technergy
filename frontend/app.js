"use strict";
// Video Publisher page logic. Talks only to the local backend (address from config.js).
// The page never sees Google tokens or secrets; it only gets the channel name.

const API = (window.VP_CONFIG && window.VP_CONFIG.api) || "http://localhost:8100";
const HEADERS = { "X-Requested-With": "VideoPublisher" };
const TERMINAL = ["published", "failed"];

const $ = (id) => document.getElementById(id);
const el = {
  banner: $("banner"), accountText: $("account-text"), connect: $("connect-btn"),
  disconnect: $("disconnect-btn"), form: $("publish-form"), file: $("file"), drop: $("drop"),
  dropText: $("drop-text"), previewWrap: $("preview-wrap"), preview: $("preview"),
  previewNote: $("preview-note"), fileName: $("file-name"), fileSize: $("file-size"),
  title: $("title"), titleCount: $("title-count"), description: $("description"),
  descCount: $("desc-count"), formError: $("form-error"), publish: $("publish-btn"),
  statusCard: $("status-card"), bar: $("bar"), statusText: $("status-text"),
  result: $("result"), resultTitle: $("result-title"), resultNote: $("result-note"),
  resultDetails: $("result-details"), videoId: $("video-id"), videoLink: $("video-link"),
  videoPrivacy: $("video-privacy"), again: $("again-btn"),
};

const state = {
  configured: false, connected: false, file: null, previewUrl: null,
  mock: false,            // true when the server runs the MOCK demonstration
  busy: false,            // true from the Publish click until a final answer
  jobId: null, pollTimer: null,
};

const AUTH_ERRORS = {
  not_configured: "Google sign-in is not set up yet. Add your Client ID and Secret to the .env file (see SETUP_GOOGLE_CLOUD.md), then restart.",
  bad_state: "That sign-in attempt expired or did not start from this page. Click Connect YouTube again.",
  access_denied: "Sign-in was cancelled. Nothing was connected.",
  missing_scope: "Google did not grant upload permission. Click Connect YouTube again and tick every permission box.",
  no_channel: "This Google account has no YouTube channel. Create one on youtube.com, then connect again.",
  exchange_failed: "Google sign-in could not be completed. Please try again.",
  google_error: "Google reported a problem during sign-in. Please try again.",
};

// ---------- helpers ----------
function banner(text, bad = false) {
  el.banner.textContent = text;
  el.banner.classList.toggle("bad", bad);
  el.banner.hidden = !text;
}
function formError(text) { el.formError.textContent = text || ""; el.formError.hidden = !text; }
function fmtBytes(n) {
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
  if (n < 1024 ** 3) return (n / 1024 / 1024).toFixed(1) + " MB";
  return (n / 1024 ** 3).toFixed(2) + " GB";
}
async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(API + path, { ...options, headers: { ...HEADERS, ...(options.headers || {}) } });
  } catch {
    throw new Error("The local server is not running. Start it with START_DEMO.bat.");
  }
  let body = {};
  try { body = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new Error(body.message || `The local server answered with an error (${res.status}).`);
  return body;
}
function newRequestId() {
  return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).replace(/[^A-Za-z0-9_-]/g, "");
}

// ---------- account ----------
async function loadStatus() {
  try {
    const s = await api("/api/status");
    state.configured = s.configured;
    state.mock = s.mode === "mock";
    $("mock-banner").hidden = !state.mock;
    document.title = state.mock ? "Video Publisher (MOCK MODE)" : "Video Publisher";
    state.connected = s.connected;
    if (!s.configured) {
      el.accountText.textContent = "Google sign-in is not set up yet (see SETUP_GOOGLE_CLOUD.md).";
    } else if (s.connected) {
      el.accountText.innerHTML = "";
      const name = document.createElement("strong");
      name.textContent = (s.channel && s.channel.title) || "YouTube channel";
      el.accountText.append("Connected to ", name);
    } else {
      el.accountText.textContent = "Not connected.";
    }
    el.connect.hidden = s.connected;
    el.disconnect.hidden = !s.connected;
  } catch (err) {
    el.accountText.textContent = err.message;
    el.connect.hidden = true;
    el.disconnect.hidden = true;
  }
  refreshButton();
}

el.disconnect.addEventListener("click", async () => {
  if (state.busy) return;
  el.disconnect.disabled = true;
  try {
    await api("/api/disconnect", { method: "POST" });
    banner("Disconnected. The app's access to that YouTube account was removed.");
  } catch (err) {
    banner(err.message, true);
  }
  el.disconnect.disabled = false;
  loadStatus();
});

// ---------- file + preview ----------
function setFile(file) {
  if (state.busy) return;
  formError("");
  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  state.file = null; state.previewUrl = null;
  el.previewWrap.hidden = true;
  if (!file) { refreshButton(); return; }
  const looksVideo = file.type.startsWith("video/") || /\.(mp4|mov|m4v|avi|wmv|flv|webm|mkv|3gp|mpe?g|mts|ts)$/i.test(file.name);
  if (!looksVideo) {
    formError("That file is not a video. Choose an MP4, MOV, WEBM or similar file.");
    el.file.value = "";
    refreshButton();
    return;
  }
  if (file.size === 0) {
    formError("That video file is empty.");
    el.file.value = "";
    refreshButton();
    return;
  }
  state.file = file;
  state.previewUrl = URL.createObjectURL(file);
  el.preview.src = state.previewUrl;
  el.previewNote.hidden = true;
  el.fileName.textContent = file.name;
  el.fileSize.textContent = fmtBytes(file.size);
  el.dropText.innerHTML = "Change video <span class='muted'>or drop another file</span>";
  el.previewWrap.hidden = false;
  if (!el.title.value.trim()) {
    el.title.value = file.name.replace(/\.[^.]+$/, "").slice(0, 100);
    updateCounts();
  }
  refreshButton();
}
el.preview.addEventListener("error", () => { if (state.file) el.previewNote.hidden = false; });
el.file.addEventListener("change", () => setFile(el.file.files[0] || null));
["dragenter", "dragover"].forEach((t) => el.drop.addEventListener(t, (e) => { e.preventDefault(); el.drop.classList.add("over"); }));
["dragleave", "drop"].forEach((t) => el.drop.addEventListener(t, () => el.drop.classList.remove("over")));
el.drop.addEventListener("drop", (e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] || null); });

// ---------- form ----------
function updateCounts() {
  el.titleCount.textContent = `${el.title.value.length} / 100`;
  el.descCount.textContent = `${new TextEncoder().encode(el.description.value).length} / 5000`;
}
el.title.addEventListener("input", () => { updateCounts(); refreshButton(); });
el.description.addEventListener("input", updateCounts);

function refreshButton() {
  el.publish.disabled = state.busy || !state.connected || !state.file || !el.title.value.trim();
}
function lockForm(locked) {
  [el.title, el.description, el.file, el.publish, ...document.querySelectorAll("input[name=privacy]")]
    .forEach((x) => { x.disabled = locked; });
  el.drop.classList.toggle("locked", locked);
  el.disconnect.disabled = locked;
  if (!locked) refreshButton();
}
function validateForm() {
  const title = el.title.value.trim();
  if (!state.connected) return "Connect a YouTube account first.";
  if (!state.file) return "Choose a video file first.";
  if (!title) return "Please enter a title.";
  if (/[<>]/.test(title)) return "The title cannot contain < or > characters.";
  if (/[<>]/.test(el.description.value)) return "The description cannot contain < or > characters.";
  if (new TextEncoder().encode(el.description.value).length > 5000) return "The description is too long (YouTube allows 5,000 bytes).";
  return "";
}

el.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.busy) return;              // duplicate-click guard #1 (button is also disabled)
  const problem = validateForm();
  if (problem) { formError(problem); return; }
  formError(""); banner("");
  state.busy = true; lockForm(true);
  showStatus({ state: "receiving", received_bytes: 0, size: state.file.size });

  const file = state.file;
  try {
    const { job } = await api("/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_request_id: newRequestId(),
        title: el.title.value.trim(),
        description: el.description.value,
        privacy: document.querySelector("input[name=privacy]:checked").value,
        filename: file.name, size: file.size, mime_type: file.type || "",
      }),
    });
    state.jobId = job.id;
    await sendFile(job.id, file);
    pollJob();
  } catch (err) {
    finishWithError(err.message);
  }
});

// Real browser -> local server progress, measured by the browser itself.
function sendFile(jobId, file) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `${API}/api/jobs/${jobId}/file`);
    xhr.setRequestHeader("X-Requested-With", "VideoPublisher");
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) showStatus({ state: "receiving", received_bytes: e.loaded, size: e.total });
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = "The video could not be sent to the local server.";
      try { msg = JSON.parse(xhr.responseText).message || msg; } catch { /* keep default */ }
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("The local server stopped responding while receiving the video."));
    xhr.send(file);
  });
}

// ---------- progress ----------
function pollJob() {
  clearTimeout(state.pollTimer);
  const tick = async () => {
    try {
      const { job } = await api(`/api/jobs/${state.jobId}`);
      showStatus(job);
      if (TERMINAL.includes(job.state)) return finish(job);
    } catch (err) {
      el.statusText.textContent = err.message + " Retrying…";
    }
    state.pollTimer = setTimeout(tick, 500);
  };
  tick();
}

function setSteps(current, failed = false) {
  const order = ["uploading", "processing", "published"];
  const idx = current === "receiving" ? 0 : order.indexOf(current);
  document.querySelectorAll(".steps li").forEach((li, i) => {
    li.className = "";
    if (current === "published" || i < idx) li.classList.add("done");
    else if (i === idx) li.classList.add(failed ? "fail" : "now");
  });
}

function showStatus(job) {
  el.statusCard.hidden = false;
  el.result.hidden = true;
  el.bar.classList.remove("indeterminate", "fail");
  setSteps(job.state);
  if (job.state === "receiving" || job.state === "waiting_for_file") {
    const pct = job.size ? (job.received_bytes / job.size) * 100 : 0;
    el.bar.style.width = pct + "%";
    el.statusText.textContent = `Preparing: handing the file to the local server… ${pct.toFixed(0)}% (${fmtBytes(job.received_bytes || 0)} of ${fmtBytes(job.size)})`;
  } else if (job.state === "uploading") {
    el.bar.style.width = job.upload_percent + "%";
    el.statusText.textContent = `Uploading to YouTube… ${job.upload_percent.toFixed(0)}% (${fmtBytes(job.sent_bytes)} of ${fmtBytes(job.size)}, ${fmtBytes(job.uploaded_bytes)} confirmed by YouTube)`;
  } else if (job.state === "processing") {
    if (job.processing_parts) {
      const [done, total] = job.processing_parts;
      el.bar.style.width = (done / total) * 100 + "%";
    } else {
      el.bar.classList.add("indeterminate");
    }
    el.statusText.textContent = `Upload complete (video ID ${job.video_id}). YouTube is processing the video…`;
  } else if (job.state === "published") {
    el.bar.style.width = "100%";
    el.statusText.textContent = "YouTube confirmed the video is uploaded and processed.";
  }
}

function finish(job) {
  clearTimeout(state.pollTimer);
  if (job.state === "published") {
    setSteps("published");
    el.result.hidden = false;
    el.resultTitle.textContent = state.mock ? "Published (mock: simulated)" : "Published";
    el.resultTitle.classList.remove("bad");
    showVideo(job, (job.verified && job.verified.privacy) || job.privacy);
    el.resultNote.textContent = job.note || "";
    el.resultNote.hidden = !job.note;
    el.again.hidden = false;        // form stays locked so the same video isn't sent twice
    state.busy = false;
  } else {
    finishWithError(job.error || "Publishing failed.", job);
  }
}

function showVideo(job, privacy) {
  el.resultDetails.hidden = !job.video_id;
  if (!job.video_id) return;
  el.videoId.textContent = job.video_id;
  el.videoLink.href = job.video_url;
  el.videoLink.textContent = job.video_url;
  el.videoPrivacy.textContent = privacy ? privacy[0].toUpperCase() + privacy.slice(1) : "";
  if (state.mock) {
    el.videoLink.removeAttribute("href");
    el.videoLink.textContent = job.video_url + "  (mock: not a real video)";
  }
}

function finishWithError(message, job) {
  clearTimeout(state.pollTimer);
  el.statusCard.hidden = false;
  const step = job && job.video_id ? "processing" : "uploading";
  setSteps(step, true);
  el.bar.classList.remove("indeterminate");
  el.bar.classList.add("fail");
  el.statusText.textContent = "";
  el.result.hidden = false;
  el.resultTitle.textContent = "Not published";
  el.resultTitle.classList.add("bad");
  el.resultNote.textContent = message;
  el.resultNote.hidden = false;
  if (job) showVideo(job, null); else el.resultDetails.hidden = true;
  el.videoPrivacy.textContent = "Not confirmed";
  el.again.hidden = true;           // the form unlocks so the same video can be retried
  state.busy = false;
  lockForm(false);
}

el.again.addEventListener("click", () => {
  if (state.busy) return;
  el.statusCard.hidden = true;
  el.title.value = ""; el.description.value = "";
  document.querySelector("input[name=privacy][value=private]").checked = true;
  el.file.value = "";
  el.dropText.innerHTML = "Choose a video file <span class='muted'>or drop it here</span>";
  setFile(null);
  updateCounts();
  lockForm(false);
});

// ---------- start ----------
(async function init() {
  const params = new URLSearchParams(location.search);
  if (params.get("connected")) banner("YouTube account connected.");
  if (params.get("auth_error")) banner(AUTH_ERRORS[params.get("auth_error")] || "Sign-in failed. Please try again.", true);
  if (params.toString()) history.replaceState(null, "", location.pathname);
  el.connect.href = `${API}/oauth/google/start`;
  updateCounts();
  await loadStatus();
  // If the page was reloaded during a publish, pick the progress back up.
  try {
    const { job } = await api("/api/jobs/current");
    if (job && !TERMINAL.includes(job.state) && job.state !== "waiting_for_file") {
      state.busy = true; state.jobId = job.id; lockForm(true);
      el.title.value = job.title; el.description.value = job.description; updateCounts();
      showStatus(job); pollJob();
    }
  } catch { /* status message already shown */ }
})();
