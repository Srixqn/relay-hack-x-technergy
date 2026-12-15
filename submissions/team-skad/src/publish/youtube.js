import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const API = 'https://www.googleapis.com/youtube/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/youtube/v3/videos';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

async function readJson(file, fallback = null) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT' && fallback !== null) return fallback; throw error; }
}

async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  await fs.rename(temp, file);
}

function endpoint(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.googleapis.com') {
    throw new Error('The upload session link is not a trusted YouTube address.');
  }
  return parsed;
}

export function createYouTubeClient({
  clientSecretPath = path.resolve('secrets/youtube_client_secret.json'),
  tokensPath = path.resolve('data/oauth_tokens.json'),
  ledgerPath = path.resolve('data/upload_ledger.json'),
  fetchImpl = fetch,
  now = Date.now,
} = {}) {
  const request = (url, options) => fetchImpl(url, { ...options, signal: AbortSignal.timeout(30000) });

  async function getAccessToken() {
    const tokens = await readJson(tokensPath);
    if (tokens.access_token && tokens.expiry_date > now() + 60_000) return tokens.access_token;
    if (!tokens.refresh_token) throw new Error('Reconnect the YouTube account before publishing.');
    const raw = await readJson(clientSecretPath);
    const config = raw.installed || raw.web;
    if (!config?.client_id || !config?.client_secret) throw new Error('The YouTube authorization settings are invalid.');
    const response = await request(TOKEN_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: config.client_id, client_secret: config.client_secret,
        refresh_token: tokens.refresh_token, grant_type: 'refresh_token' }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(`YouTube authorization could not be renewed (HTTP ${response.status}).`);
    const updated = { ...tokens, access_token: body.access_token, expiry_date: now() + body.expires_in * 1000 };
    if (body.scope) updated.scope = body.scope;
    await writeJson(tokensPath, updated);
    return updated.access_token;
  }

  async function apiRequest(resource, params) {
    const token = await getAccessToken();
    const response = await request(`${API}/${resource}?${new URLSearchParams(params)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.text();
    if (!response.ok) throw new Error(`YouTube could not retrieve the requested information (HTTP ${response.status}).`);
    return body ? JSON.parse(body) : {};
  }

  async function startUpload({ metadata, contentType, size }) {
    const token = await getAccessToken();
    const response = await request(`${UPLOAD_API}?uploadType=resumable&part=snippet,status`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': contentType, 'X-Upload-Content-Length': String(size) },
      body: JSON.stringify(metadata),
    });
    if (!response.ok) throw new Error(`YouTube could not start the upload (HTTP ${response.status}).`);
    const session = response.headers.get('location');
    if (!session) throw new Error('YouTube did not return a resumable upload session URL.');
    endpoint(session);
    return session;
  }

  async function uploadChunk(session, buffer, start, total) {
    const response = await request(endpoint(session), {
      method: 'PUT', headers: { 'Content-Type': 'application/octet-stream',
        'Content-Length': String(buffer.length), 'Content-Range': `bytes ${start}-${start + buffer.length - 1}/${total}` },
      body: buffer,
    });
    if (response.status === 308) {
      const range = response.headers.get('range');
      const last = range?.match(/bytes=0-(\d+)/i);
      return { complete: false, offset: last ? Number(last[1]) + 1 : 0 };
    }
    if (!response.ok) throw new Error(`A portion of the video could not be uploaded (HTTP ${response.status}).`);
    return { complete: true, offset: total, video: await response.json() };
  }

  async function querySession(session, total) {
    const response = await request(endpoint(session), { method: 'PUT', headers: {
      'Content-Length': '0', 'Content-Range': `bytes */${total}`,
    } });
    if (response.status === 308) {
      const match = response.headers.get('range')?.match(/bytes=0-(\d+)/i);
      return { complete: false, offset: match ? Number(match[1]) + 1 : 0 };
    }
    if (response.ok) return { complete: true, offset: total, video: await response.json() };
    if (response.status === 404 || response.status === 410) return { complete: false, offset: 0, expired: true };
    throw new Error(`The upload status could not be confirmed (HTTP ${response.status}).`);
  }

  async function loadLedger() { return readJson(ledgerPath, {}); }
  async function saveLedger(ledger) { await writeJson(ledgerPath, ledger); }

  return { getAccessToken, apiRequest, startUpload, uploadChunk, querySession, loadLedger, saveLedger, ledgerPath };
}

/** Uploads a file with a durable idempotency ledger and resumable session recovery. */
export async function publishVideo({ client = createYouTubeClient(), filePath, contentType = 'video/mp4',
  metadata, idempotencyKey, chunkSize = 8 * 1024 * 1024, onProgress } = {}) {
  if (!filePath || !metadata) throw new TypeError('Provide a video file and its publishing details.');
  const key = idempotencyKey || `spanda-${crypto.randomUUID()}`;
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(key)) throw new TypeError('The publication request identifier is invalid.');
  const stat = await fs.stat(filePath);
  if (!stat.isFile()) throw new TypeError('Select a valid video file.');
  if (!metadata?.snippet) throw new TypeError('The video details are required for YouTube publication.');
  const publishMetadata = { ...metadata, snippet: { ...metadata.snippet,
    tags: [...new Set([...(metadata.snippet.tags || []), key])],
  } };
  const ledger = await client.loadLedger();
  const existing = ledger[key];
  if (existing?.video) return { ...existing, reused: true };
  let record = existing || { idempotency_key: key, file: path.resolve(filePath), size: stat.size,
    content_type: contentType, status: 'in_progress', started_at: new Date().toISOString(), reconcile_attempt: 0 };
  if (record.file !== path.resolve(filePath) || record.size !== stat.size) {
    throw new Error('This publication request is already associated with a different video or file size.');
  }
  if (!record.session_url) record.session_url = await client.startUpload({ metadata: publishMetadata, contentType, size: stat.size });
  ledger[key] = record;
  await client.saveLedger(ledger); // Persist the session before sending any bytes.
  let offset = 0;
  if (existing?.session_url) {
    record.reconcile_attempt = (record.reconcile_attempt || 0) + 1;
    const state = await client.querySession(record.session_url, stat.size);
    if (state.complete) {
      record.video = state.video;
      record.status = 'uploaded';
      record.finished_at = new Date().toISOString();
      await client.saveLedger(ledger);
      return record;
    }
    if (state.expired) {
      record.status = 'uncertain'; record.session_expired = true;
      ledger[key] = record; await client.saveLedger(ledger);
      return record;
    } else offset = state.offset;
    await client.saveLedger(ledger);
  }
  const handle = await fs.open(filePath, 'r');
  try {
    const buf = Buffer.alloc(Math.min(chunkSize, Math.max(1, stat.size)));
    while (offset < stat.size) {
      const length = Math.min(buf.length, stat.size - offset);
      const { bytesRead } = await handle.read(buf, 0, length, offset);
      if (!bytesRead) throw new Error('The video file ended before the upload was complete.');
      const result = await client.uploadChunk(record.session_url, buf.subarray(0, bytesRead), offset, stat.size);
      if (!result.complete && (!Number.isInteger(result.offset) || result.offset <= offset || result.offset > offset + bytesRead)) {
        throw new Error('YouTube did not confirm progress on the current upload.');
      }
      offset = result.offset;
      onProgress?.({ sent: offset, total: stat.size, idempotencyKey: key });
      if (result.complete) {
        record.video = result.video;
        record.status = 'uploaded';
        record.finished_at = new Date().toISOString();
        ledger[key] = record;
        await client.saveLedger(ledger);
        return record;
      }
      // A 308 may acknowledge less than this chunk, so resume exactly at YouTube's offset.
    }
  } finally { await handle.close(); }
  throw new Error('YouTube did not confirm that the upload was complete.');
}
