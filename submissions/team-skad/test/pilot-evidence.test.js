import test from 'node:test';
import assert from 'node:assert/strict';
import * as evidence from '../src/pilot/evidence/index.js';

test('pilot keeps private, immature, paid and missing observations out of comparison', () => {
  const data = { verified: true, visibility: 'public', paid: false, published: '2027-01-01T00:00:00Z',
    measured: '2027-01-03T00:00:00Z', impressions: 25 };
  const state = change => evidence.inspectObservation({ ...data, ...change }, '2027-01-04').state;
  assert.equal(state({}), 'review');
  assert.equal(state({ verified: false }), 'unverified');
  assert.equal(state({ visibility: 'private' }), 'no_public_exposure');
  assert.equal(state({ paid: true }), 'separate');
  assert.equal(state({ measured: '2027-01-02T23:59:59Z' }), 'immature');
  assert.equal(state({ measured: '2027-01-08' }), 'invalid_window');
  assert.equal(state({ impressions: null, views: 25 }), 'unavailable');
});

const release = { workspace: 'mind', account: 'mind-demo', revision: 'cut-1', intent: 'launch', visibility: 'private' };
const readback = { account: release.account, postId: 'post-1', processed: true, visibility: 'private' };

test('lost response holds one upload until the original session resolves', () => {
  const sim = evidence.createDeliverySimulator();
  const first = sim.click(release, release.account);
  assert.equal(first.state, 'uncertain');
  assert.equal(first.upload, true);
  assert.equal(first.postId, null);
  assert.equal(sim.reconcile(release, null).state, 'uncertain');
  const duplicate = sim.click({ ...release }, release.account, 'another-post');
  assert.deepEqual(duplicate, { ...first, upload: false });
  const sibling = { ...release, account: 'second-demo' };
  const second = sim.click(sibling, sibling.account, 'post-2');
  assert.equal(second.upload, true);
  assert.equal(sim.reconcile(release, { ...readback, session: second.session }).state, 'uncertain');
  const verified = sim.reconcile(release, { ...readback, session: first.session });
  assert.equal(verified.state, 'verified');
  assert.equal(verified.upload, false);
  assert.equal(verified.postId, 'post-1');
  assert.deepEqual(sim.click(release, release.account), verified);
  assert.deepEqual(sim.click(sibling, sibling.account), { ...second, upload: false });
});

test('wrong channel blocks the click and cannot verify an acknowledged upload', () => {
  const sim = evidence.createDeliverySimulator();
  assert.deepEqual(sim.click(release, 'other'), { state: 'wrong_channel', upload: false });
  const first = sim.click(release, release.account, 'post-1');
  assert.equal(first.state, 'submitted');
  assert.equal(first.upload, true);
  assert.deepEqual(sim.click(release, release.account), { ...first, upload: false });
  const check = change => sim.reconcile(release, { ...readback, session: first.session, ...change });
  assert.equal(check({ account: 'other' }).state, 'wrong_channel');
  assert.equal(sim.click(release, release.account).upload, false);
  assert.equal(check({ postId: 'other' }).state, 'uncertain');
  assert.equal(check({ visibility: 'public' }).state, 'uncertain');
  assert.equal(check({ processed: false }).state, 'submitted');
  assert.equal(check({}).state, 'verified');
});

test('release identity isolates workspaces and pins original visibility and recovered post', () => {
  const sim = evidence.createDeliverySimulator();
  assert.equal(sim.reconcile(release, readback).state, 'not_started');
  const { session } = sim.click(release, release.account);
  const changed = { ...release, visibility: 'public' };
  assert.equal(sim.click(changed, release.account).upload, false);
  assert.equal(sim.reconcile(changed, { ...readback, session, visibility: 'public' }).state, 'uncertain');
  assert.equal(sim.reconcile(release, { ...readback, session, postId: 'post-2' }).state, 'uncertain');
  assert.equal(sim.reconcile(release, { ...readback, session }).state, 'verified');
  assert.equal(sim.click({ ...release, workspace: 'table' }, release.account).upload, true);
  assert.throws(() => sim.click({ ...release, intent: '' }, release.account), /intent/);
});

const cohort = { workspace: 'mind', account: 'mind-demo', metricVersion: 'v1',
  windowHours: 48, now: '2027-01-10T00:00:00Z' };

function pair(id) {
  return ['question', 'action'].map(arm => ({
    workspace: 'mind', account: 'mind-demo', metricVersion: 'v1', pairId: id, arm, postId: id + '-' + arm,
    verified: true, visibility: 'public', paid: false, impressions: 25,
    published: '2027-01-01T00:00:00Z', measured: '2027-01-03T00:00:00Z',
  }));
}

test('only six eligible pairs in one cohort meet the display minimum', () => {
  const five = ['one', 'two', 'three', 'four', 'five'].flatMap(pair);
  const six = pair('six');
  const mixed = [...five, ...six.map(row => ({ ...row, account: 'other' })),
    ...pair('seven').map(row => ({ ...row, metricVersion: 'v2' }))];
  const below = evidence.inspectPairs(mixed, cohort);
  assert.equal(below.eligible.length, 5);
  assert.equal(below.meetsDisplayMinimum, false);
  const enough = evidence.inspectPairs([...mixed, ...six], cohort);
  assert.equal(enough.eligible.length, 6);
  assert.equal(enough.meetsDisplayMinimum, true);
});

test('both arms must be distinct, verified, organic and comparable at the declared age', () => {
  const [a, b] = pair('one');
  for (const change of [
    { postId: a.postId }, { postId: '' }, { arm: a.arm }, { pairId: 'other' }, { workspace: 'table' },
    { account: 'other' }, { metricVersion: 'v2' }, { paid: true }, { paid: undefined },
    { verified: false }, { visibility: 'private' }, { impressions: null },
    { measured: '2027-01-02T23:59:59Z' }, { measured: '2027-01-03T00:00:01Z' },
    { measured: '2027-01-11T00:00:00Z' },
  ]) {
    const result = evidence.inspectPairs([a, { ...b, ...change }], cohort);
    assert.equal(result.eligible.length, 0, Object.keys(change)[0]);
    assert.ok(result.excluded.length > 0);
  }
});

test('repeat snapshots never supply a second arm or inflate the count across pairs', () => {
  const [a, b] = pair('one');
  const later = row => ({ ...row, measured: '2027-01-08T00:00:00Z' });
  const snapshots = [a, { ...a }, later(a)];
  assert.equal(evidence.inspectPairs(snapshots, cohort).eligible.length, 0);
  const all = [...snapshots, b, later(b)];
  assert.deepEqual(evidence.inspectPairs(all, cohort).eligible, ['one']);
  const weekly = { ...cohort, windowHours: 168 };
  assert.equal(evidence.inspectPairs([a, b], weekly).eligible.length, 0);
  assert.equal(evidence.inspectPairs(all, weekly).eligible.length, 1);
  const reused = [...all, { ...a, pairId: 'two' }, pair('two')[1]];
  assert.equal(evidence.inspectPairs(reused, cohort).eligible.length, 0);
  assert.equal(evidence.inspectPairs(reused.reverse(), cohort).eligible.length, 0);
});

test('ambiguous assignments, incomplete cohorts and premature reviews fail closed', () => {
  const [a, b] = pair('one');
  for (const extra of [{ ...a, arm: b.arm }, { ...b, postId: 'third' }]) {
    assert.equal(evidence.inspectPairs([a, b, extra], cohort).eligible.length, 0);
  }
  for (const change of [{ windowHours: 47 }, { account: '' }, { metricVersion: undefined }]) {
    assert.throws(() => evidence.inspectPairs([a, b], { ...cohort, ...change }), /cohort/);
  }
  const early = { ...cohort, now: '2027-01-02T23:59:59Z' };
  assert.equal(evidence.inspectPairs([a, b], early).eligible.length, 0);
  const staggered = { ...b, published: '2027-01-02T12:00:00Z', measured: '2027-01-04T12:00:00Z' };
  assert.equal(evidence.inspectPairs([a, staggered], cohort).eligible.length, 1);
});
