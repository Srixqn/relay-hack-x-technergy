import { isDeepStrictEqual } from 'node:util';
import { normalize } from './content-policy.js';

// Source photo, timing and style are shared by construction in the renderer.
export function pairIntegrityGate(pair) {
  if (!Array.isArray(pair) || pair.length !== 2) return 'expected_two_variants';
  const [a, b] = pair;
  for (const item of pair) {
    if (['draft_id', 'hook_arm', 'hook', 'draft_text'].some(k => typeof item?.[k] !== 'string' || !normalize(item[k]))) {
      return 'incomplete_variant';
    }
  }
  if (a.draft_id === b.draft_id) return 'duplicate_draft';
  if (normalize(a.hook_arm) === normalize(b.hook_arm) || normalize(a.hook) === normalize(b.hook)) return 'duplicate_hook';
  const shared = ({ draft_id, hook, hook_arm, ...rest }) => rest;
  return isDeepStrictEqual(shared(a), shared(b)) ? null : 'non_hook_change';
}
