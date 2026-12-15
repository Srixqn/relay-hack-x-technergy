import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { subtitles } from './ass.js';

const run = promisify(execFile);

export async function probeVideo(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path.resolve(file)],
    { windowsHide: true, timeout: 30000 });
  return JSON.parse(stdout);
}

// The same photo bytes and camera path are used for both arms. Work in a private
// directory so the ASS filter never has to parse user paths or Windows drive letters.
export async function renderVideo({ photo, variant, duration, output, narration }) {
  if (!Number.isFinite(duration) || duration < 1 || duration > 180) throw new RangeError('Video duration must be between 1 and 180 seconds.');
  const fps = 24;
  const frames = Math.round(duration * fps);
  // The subtle 3.5% zoom moves only a few pixels per second. Reuse each scaled frame.
  // The fps filter needs one following timestamp to emit the last group of frames.
  const motionFrames = Math.ceil(frames / 3) + 1;
  const dir = path.dirname(path.resolve(output));
  await mkdir(dir, { recursive: true });
  const cwd = await mkdtemp(path.join(dir, 'render-'));
  try {
    await writeFile(path.join(cwd, 'captions.ass'), subtitles(variant, duration), 'utf8');
    await writeFile(path.join(cwd, 'photo'), photo);
    if (narration) await writeFile(path.join(cwd, 'voice.pcm'), narration);
    const filter = [
      // Compose the still once. Keep the entire photograph between the two subtitle areas.
      'split=2[back][front];[back]scale=270:480:force_original_aspect_ratio=increase',
      'crop=270:480,boxblur=18:2,eq=brightness=-0.26:saturation=0.7,scale=1080:1920,setsar=1[bg];' +
      '[front]scale=1080:920:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1[fg];' +
      '[bg][fg]overlay=(W-w)/2:(H-h)/2:shortest=1',
      // Convert the still to delivery range once, before generating the video frames.
      'scale=out_range=tv', 'format=yuv420p',
      "zoompan=z='1+0.035*on/" + (motionFrames - 1) + "':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=" + motionFrames + ':s=1080x1920:fps=8',
      'fps=' + fps,
      'ass=filename=captions.ass:shaping=complex',
    ].join(',');
    const { stderr } = await run('ffmpeg', [
      '-hide_banner', '-nostdin', '-loglevel', 'warning', '-filter_threads', '2', '-protocol_whitelist', 'file',
      '-f', 'image2pipe', '-i', 'photo',
      ...(narration ? ['-f', 's16le', '-ar', '22050', '-ac', '1', '-i', 'voice.pcm', '-c:a', 'aac', '-b:a', '96k'] : ['-an']),
      '-vf', filter, '-t', String(frames / fps),
      '-c:v', 'libx264', '-threads', '3', '-preset', 'ultrafast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'out.mp4',
    ], { cwd, windowsHide: true, timeout: 600000 });
    if (/failed to find any fallback|glyph .*not found/i.test(stderr)) throw new Error('The selected font cannot display all subtitle characters.');
    await rename(path.join(cwd, 'out.mp4'), output);
    return output;
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
