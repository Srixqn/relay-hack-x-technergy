import { randomUUID } from 'node:crypto';
import { contentPolicyGate, CANARY_CLAIM } from './content-policy.js';
import { formatGate } from './format.js';
import { pairIntegrityGate } from './pair-integrity.js';
import { captionGate } from './caption.js';

// v0.1 has no caption enum. Both text checks use text_claim_rule, distinguished by gate_version.
export function runGates({ workspace_id, variants, brief, banned_claims, required_caption, duration }, probes, expected = {}) {
  return variants.flatMap((variant, i) => {
    const { draft_id, hook, draft_text, caption } = variant;
    const checks = [
      ['content-policy', 'text_claim_rule', () => contentPolicyGate([brief, hook, draft_text, caption].join('\n'), banned_claims)],
      ['format', 'format', () => formatGate(probes[i], duration)],
      ['pair-integrity', 'pair_integrity', () => pairIntegrityGate(variants)],
      ['caption', 'text_claim_rule', () => captionGate(caption, required_caption)],
    ];
    return checks.map(([name, gate, check]) => {
      const row = {
        schema_version: '0.1', workspace_id, gate_run_id: randomUUID(), draft_id, gate,
        gate_version: name + '-v1', is_canary: Object.hasOwn(expected, name),
        expected_result: expected[name] ?? null,
      };
      try {
        const reason = check();
        return { ...row, result: reason ? 'fail' : 'pass', reason_code: reason || 'ok', value: !reason };
      } catch {
        return { ...row, result: 'error', reason_code: 'invalid_input', value: null };
      }
    });
  });
}

export function policyCanary({ workspace_id, job_id, banned_claims = [] }) {
  const rows = runGates({
    workspace_id, banned_claims: [...banned_claims, CANARY_CLAIM],
    variants: [{ draft_id: job_id + '-canary', hook: 'Safety check', draft_text: CANARY_CLAIM, caption: 'Sample' }],
  }, [], { 'content-policy': 'fail' });
  return rows.find(row => row.is_canary);
}
