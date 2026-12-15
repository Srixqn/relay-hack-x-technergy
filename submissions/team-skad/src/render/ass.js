import { scriptBody } from '../../public/spanda-copy.js';

function timestamp(seconds) {
  const cs = Math.round(seconds * 100);
  const two = n => String(n).padStart(2, '0');
  return Math.floor(cs / 360000) + ':' + two(Math.floor(cs / 6000) % 60) +
    ':' + two(Math.floor(cs / 100) % 60) + '.' + two(cs % 100);
}

function escapeText(text) {
  // Neutralize ASS override tags and literal \N, \n and \h before adding real line breaks.
  return text.replaceAll('\\', '＼').replaceAll('{', '｛').replaceAll('}', '｝')
    .replace(/\r\n?|\n/g, '\\N').replace(/[\u0000-\u001f]/g, ' ');
}

// Separate sentences at Devanagari punctuation or English sentence endings.
const sentences = text => text.split(/(?<=[।॥!?])\s+|(?<=\p{Ll}{2}\.)\s+/u).map(s => s.trim()).filter(Boolean);

// The hook shows first; the script follows one sentence at a time so each line stays readable.
export function speechCues({ hook, draft_text }, duration) {
  // Hold the hook for the same interval in both variants.
  const start = Math.min(duration / 3, Math.max(3, duration / 6), 4.5);
  const parts = sentences(scriptBody(draft_text));
  if (!parts.length) parts.push(draft_text);
  // Allow a short pause per sentence and divide the remaining time by word count.
  const weights = parts.map(part => 3 + part.split(/\s+/u).length);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let elapsed = 0;
  const boundaries = [0, start];
  for (const weight of weights.slice(0, -1)) {
    elapsed += weight;
    boundaries.push(start + (duration - start) * elapsed / total);
  }
  boundaries.push(duration);
  return [hook, ...parts].map((text, i) => ({ text, start: boundaries[i], end: boundaries[i + 1] }));
}

export function subtitles({ hook, draft_text, caption }, duration) {
  const ne = /\p{Script=Devanagari}/u.test([hook, draft_text, caption].join(''));
  const font = ne ? (process.platform === 'win32' ? 'Mangal' : 'Noto Sans Devanagari') : 'Arial';
  const end = timestamp(duration);
  const body = speechCues({ hook, draft_text }, duration).map(cue =>
    'Dialogue: 0,' + timestamp(cue.start) + ',' + timestamp(cue.end) + ',Main,,0,0,0,,{\\pos(540,300)}' + escapeText(cue.text));
  return [
    '[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1080', 'PlayResY: 1920',
    'ScaledBorderAndShadow: yes', 'WrapStyle: 0', '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Main,' + font + ',76,&H00FFFFFF,&H00FFFFFF,&H60101010,&H80000000,-1,0,0,0,100,100,0,0,1,2,2,5,90,90,0,1',
    'Style: Caption,' + font + ',62,&H00FFFFFF,&H00FFFFFF,&H60101010,&H80000000,0,0,0,0,100,100,0,0,1,2,2,2,72,72,290,1',
    '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...body,
    'Dialogue: 1,0:00:00.00,' + end + ',Caption,,0,0,0,,' + escapeText(caption ?? ''),
    '',
  ].join('\n');
}
