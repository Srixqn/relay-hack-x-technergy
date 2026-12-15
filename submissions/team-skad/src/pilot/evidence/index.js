// Triage one observation. Pair eligibility and causal analysis require additional evidence.
export function inspectObservation(item, now) {
  if (item?.verified !== true) return { state: 'unverified', next: 'Reconcile delivery before reporting.' };
  if (item.visibility !== 'public') return { state: 'no_public_exposure', next: 'Exclude from public comparisons.' };
  if (item.paid !== false) return { state: 'separate', next: 'Confirm and segment paid distribution.' };
  const start = Date.parse(item.published);
  const end = Date.parse(item.measured);
  const asOf = Date.parse(now);
  if (![start, end, asOf].every(Number.isFinite) || end < start || end > asOf) {
    return { state: 'invalid_window', next: 'Check the observation timestamps.' };
  }
  const hours = Math.floor((end - start) / 3600000);
  if (hours < 48) return { state: 'immature', hours, next: 'Collect a new snapshot after 48 hours.' };
  if (!Number.isSafeInteger(item.impressions) || item.impressions <= 0) {
    return { state: 'unavailable', hours, next: 'Request measured impressions. Keep views separate.' };
  }
  return { state: 'review', hours, next: 'Review the definition and comparable cohort before pairing.' };
}

const validId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);

function releaseKey({ workspace, account, revision, intent, visibility }) {
  const key = [workspace, account, revision, intent];
  if (!key.every(validId) || !['private', 'unlisted', 'public'].includes(visibility)) {
    throw new Error('Specify the approved workspace, account, revision, intent and visibility.');
  }
  return JSON.stringify(key);
}

// One offline run. A click without an acknowledged post ID simulates a lost response.
// Only the first click can emit an upload. Read-back is scoped to its synthetic session.
export function createDeliverySimulator() {
  const attempts = new Map();
  return {
    click(plan, connectedAccount, acknowledgedId) {
      const key = releaseKey(plan);
      if (connectedAccount !== plan.account) return { state: 'wrong_channel', upload: false };
      const previous = attempts.get(key);
      if (previous) return { ...previous, upload: false };

      const postId = validId(acknowledgedId) ? acknowledgedId : null;
      const attempt = { session: attempts.size + 1, visibility: plan.visibility, postId,
        state: postId ? 'submitted' : 'uncertain' };
      attempts.set(key, attempt);
      return { ...attempt, upload: true };
    },

    reconcile(plan, remote) {
      const attempt = attempts.get(releaseKey(plan));
      if (!attempt) return { state: 'not_started', upload: false };
      if (attempt.state === 'verified') return { ...attempt, upload: false };

      if (remote?.session !== attempt.session) {
        attempt.state = 'uncertain';
      } else if (remote.account !== plan.account) {
        attempt.state = 'wrong_channel';
      } else if (!validId(remote.postId) || (attempt.postId && remote.postId !== attempt.postId)) {
        attempt.state = 'uncertain';
      } else {
        attempt.postId = remote.postId;
        attempt.state = remote.visibility !== attempt.visibility ? 'uncertain'
          : remote.processed === true ? 'verified' : 'submitted';
      }
      return { ...attempt, upload: false };
    },
  };
}

// Count synthetic pairs for one predeclared cohort. The display minimum makes no
// inference about the effect. Use exact elapsed time, not rounded maturity hours.
export function inspectPairs(observations, { workspace, account, metricVersion, windowHours, now }) {
  if (![workspace, account, metricVersion].every(validId) ||
      !Number.isSafeInteger(windowHours) || windowHours < 48 || !Number.isFinite(Date.parse(now))) {
    throw new Error('Specify a cohort, an observation window of at least 48 hours and a valid review time.');
  }

  const eligible = [];
  const excluded = [];
  const pairs = new Map();
  const assignments = new Map();
  const conflicts = new Set();
  for (const row of observations) {
    const { pairId, postId, arm } = row ?? {};
    const exclude = reason => excluded.push({ pairId, postId, reason });
    if (![pairId, postId, arm].every(validId)) {
      exclude('missing_identity');
      continue;
    }
    if (row.workspace !== workspace || row.account !== account || row.metricVersion !== metricVersion) {
      exclude('different_cohort');
      continue;
    }
    const { state } = inspectObservation(row, now);
    if (state !== 'review') {
      exclude(state);
      continue;
    }
    if (Date.parse(row.measured) - Date.parse(row.published) !== windowHours * 3600000) {
      exclude('different_window');
      continue;
    }

    const prior = assignments.get(postId);
    if (prior) {
      if (prior.pairId !== pairId || prior.arm !== arm) {
        conflicts.add(prior.pairId);
        conflicts.add(pairId);
        exclude('conflicting_assignment');
      } else {
        exclude('repeat_snapshot');
      }
      continue;
    }
    assignments.set(postId, { pairId, arm });
    if (!pairs.has(pairId)) pairs.set(pairId, []);
    pairs.get(pairId).push(arm);
  }

  for (const [pairId, arms] of pairs) {
    if (conflicts.has(pairId)) excluded.push({ pairId, reason: 'conflicting_assignment' });
    else if (arms.length !== 2 || arms[0] === arms[1]) excluded.push({ pairId, reason: 'invalid_arms' });
    else eligible.push(pairId);
  }
  return { eligible, excluded, meetsDisplayMinimum: eligible.length >= 6 };
}
