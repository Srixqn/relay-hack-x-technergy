export const GATE_LABELS = Object.freeze({
  'content-policy-v1': 'Content Policy & Claims',
  'format-v1': 'Media Format Specification',
  'pair-integrity-v1': 'Pair Integrity',
  'caption-v1': 'Caption & Brand Requirements',
  canary: 'Policy Canary',
});

// One sentence per gate reason_code (src/gates/*.js).
const REASONS = Object.freeze({
  ok: 'Compliant',
  missing_draft: 'The draft has no text to check.',
  banned_claim: 'The draft contains a prohibited claim.',
  expected_mp4: 'The video is not a single-stream MP4 file.',
  unexpected_video_codec: 'The video must use H.264 with the yuv420p pixel format.',
  unexpected_resolution: 'The video must be 1080 × 1920 pixels.',
  unexpected_duration: 'The video length does not match the requested duration.',
  expected_two_variants: 'Exactly two drafts are required.',
  incomplete_variant: 'Each draft requires a hook type, a hook and a script.',
  duplicate_draft: 'Both drafts have the same draft ID.',
  duplicate_hook: 'Both drafts use the same hook.',
  non_hook_change: 'The drafts differ in more than the hook.',
  missing_caption: 'The draft has no caption.',
  missing_required_caption_text: 'The caption is missing required brand text.',
  invalid_input: 'The check could not read its input.',
});

/** Sentence for a gate result. Accepts a gate_run row or a bare reason_code. */
export function gateReason(run) {
  const row = run && typeof run === 'object' ? run : { reason_code: run };
  const code = row.reason_code;
  if (!row.is_canary) return REASONS[code] || 'Review the validation result.';
  if (row.result === 'fail' && row.expected_result === 'fail' && code === 'banned_claim') {
    return 'Banned/misleading claim detected (expected canary failure)';
  }
  return 'The safety check returned an unexpected result. Publishing is blocked.';
}

export function scriptBody(draftText) {
  if (typeof draftText !== 'string') return '';
  return draftText.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
}
