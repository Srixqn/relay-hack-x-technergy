export function normalize(text) {
  return text.normalize('NFKC').replace(/\p{Cf}/gu, '')
    .replace(/[०-९]/gu, d => String(d.charCodeAt(0) - 0x966))
    .replace(/\s+/gu, ' ').trim().toLowerCase();
}

// Check whole phrases even if punctuation, spacing or case differs.
const words = text => normalize(text).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
export const CANARY_CLAIM = 'guaranteed overnight success';

export function contentPolicyGate(text, banned = []) {
  if (typeof text !== 'string' || !normalize(text)) return 'missing_draft';
  const draft = ' ' + words(text) + ' ';
  if (banned.some(term => words(term) && draft.includes(' ' + words(term) + ' '))) return 'banned_claim';
  if (/\b(?:guaranteed? (?:overnight |instant )?(?:success|results)|(?:cures?|heals?) (?:your )?(?:anxiety|depression|insomnia)|miracle cure)\b/u.test(draft)) return 'banned_claim';
  return null;
}
