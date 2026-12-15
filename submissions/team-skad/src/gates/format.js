export function formatGate(probe, duration) {
  const videos = probe?.streams?.filter(s => s.codec_type === 'video');
  if (videos?.length !== 1 || !probe.format?.format_name?.split(',').includes('mp4')) return 'expected_mp4';
  const [video] = videos;
  if (video.codec_name !== 'h264' || video.pix_fmt !== 'yuv420p') return 'unexpected_video_codec';
  if (video.width !== 1080 || video.height !== 1920) return 'unexpected_resolution';
  if (!Number.isFinite(duration) || duration <= 0 ||
      [probe.format.duration, video.duration].some(t => !(Number(t) > 0 && Math.abs(Number(t) - duration) <= 1 / 30 + 0.001))) {
    return 'unexpected_duration';
  }
  return null;
}
