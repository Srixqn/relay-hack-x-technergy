import { normalize } from './content-policy.js';

export function captionGate(caption, required = []) {
  if (typeof caption !== 'string' || !normalize(caption)) return 'missing_caption';
  if (required.some(term => !normalize(term) || !normalize(caption).includes(normalize(term)))) {
    return 'missing_required_caption_text';
  }
  return null;
}
