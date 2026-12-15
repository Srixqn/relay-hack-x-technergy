const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Poll videos.list until YouTube processing and requested visibility can be confirmed. */
export async function verifyYouTubeVideo({ client, videoId, expectedPrivacy = 'public', expectedChannelId, attempts = 24,
  intervalMs = 5000, sleep = pause, now = () => new Date() } = {}) {
  if (!client?.apiRequest || !videoId) throw new TypeError('A connected YouTube account and a video ID are required.');
  if (!Number.isInteger(attempts) || attempts < 1) throw new TypeError('The number of verification attempts must be a positive whole number.');
  let last = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const result = await client.apiRequest('videos', { part: 'id,status,processingDetails,snippet', id: videoId });
    const video = result.items?.find((item) => item.id === videoId);
    if (!video) {
      last = { state: 'not_found', attempt };
    } else {
      const processing = video.processingDetails?.processingStatus ?? 'unknown';
      const privacy = video.status?.privacyStatus ?? 'unknown';
      const upload = video.status?.uploadStatus ?? 'unknown';
      const snapshot = { video_id: videoId, processing_status: processing, upload_status: upload,
        privacy_status: privacy, attempt };
      if (expectedChannelId && video.snippet?.channelId !== expectedChannelId) {
        return { ...snapshot, state: 'channel_mismatch', verified_live: false, verified_at: null, url: null };
      }
      if (processing === 'failed' || processing === 'terminated' || upload === 'rejected' || upload === 'failed') {
        return { ...snapshot, state: 'failed', verified_live: false, verified_at: null, url: null };
      }
      if (processing === 'succeeded' && upload === 'processed' && privacy === expectedPrivacy) {
        const verifiedAt = now().toISOString();
        return { ...snapshot, state: 'verified_live', verified_live: true, verified_at: verifiedAt,
          url: `https://youtu.be/${encodeURIComponent(videoId)}` };
      }
      last = { ...snapshot, state: processing === 'succeeded' ? 'visibility_mismatch' : 'processing' };
    }
    if (attempt < attempts) await sleep(intervalMs);
  }
  return { ...(last || {}), state: last?.state === 'visibility_mismatch' ? 'visibility_mismatch' : 'uncertain',
    verified_live: false, verified_at: null, url: null };
}
