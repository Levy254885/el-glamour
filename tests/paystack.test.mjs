import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { toMinor, fromMinor, mapPaystackStatus, verifyLegacySignature, verifyTimestampedSignature, verifyPaystackWebhook, decideSettlement } from '../src/lib/payments/paystack-utils.ts';

const body = JSON.stringify({ event: 'charge.success', data: { reference: 'EL-1', amount: 500000 } });
const SK = 'sk_test_example'; const WH = 'whsec_example';
const legacy = (b, k = SK) => createHmac('sha512', k).update(b).digest('hex');
const stamped = (b, t, k = WH) => `t=${t},v1=whk_abc:${createHmac('sha512', k).update(`${t}.${b}`).digest('hex')}`;

test('amounts are converted to integer subunits without float drift', () => {
  assert.equal(toMinor(5000), 500000); assert.equal(toMinor(19.99), 1999); assert.equal(toMinor(1234.5), 123450); assert.equal(toMinor(0.29), 29);
  assert.equal(fromMinor(500000), 5000);
});
test('status mapping: only "success" is success; unknown is pending', () => {
  assert.equal(mapPaystackStatus('success'), 'success'); assert.equal(mapPaystackStatus('failed'), 'failed'); assert.equal(mapPaystackStatus('reversed'), 'failed');
  assert.equal(mapPaystackStatus('abandoned'), 'cancelled'); for (const s of ['pending', 'ongoing', 'processing', 'queued', 'weird', undefined, null, '']) assert.equal(mapPaystackStatus(s), 'pending');
});
test('legacy signature: valid passes; tampered body, wrong key, missing and malformed fail', () => {
  assert.ok(verifyLegacySignature(body, legacy(body), SK));
  assert.ok(!verifyLegacySignature(body + ' ', legacy(body), SK)); assert.ok(!verifyLegacySignature(body, legacy(body, 'other'), SK));
  assert.ok(!verifyLegacySignature(body, undefined, SK)); assert.ok(!verifyLegacySignature(body, 'abc', SK)); assert.ok(!verifyLegacySignature(body, legacy(body), ''));
});
test('timestamped signature: valid, replay window, tamper, rotation (two secrets)', () => {
  const now = 1_760_270_400;
  assert.ok(verifyTimestampedSignature(body, stamped(body, now), [WH], now));
  assert.ok(verifyTimestampedSignature(body, stamped(body, now - 299), [WH], now));
  assert.ok(!verifyTimestampedSignature(body, stamped(body, now - 301), [WH], now), 'too old');
  assert.ok(!verifyTimestampedSignature(body, stamped(body, now + 301), [WH], now), 'too new');
  assert.ok(!verifyTimestampedSignature(body + 'x', stamped(body, now), [WH], now));
  assert.ok(!verifyTimestampedSignature(body, stamped(body, now, 'wrong'), [WH], now));
  assert.ok(verifyTimestampedSignature(body, stamped(body, now, 'whsec_new'), ['whsec_old', 'whsec_new'], now));
  assert.ok(!verifyTimestampedSignature(body, 't=abc,v1=k:00', [WH], now)); assert.ok(!verifyTimestampedSignature(body, '', [WH], now));
});
test('webhook gate: new scheme must pass when configured; legacy fallback otherwise', () => {
  const now = 1_760_270_400; const cfg = { secretKey: SK, signingSecrets: [WH] };
  assert.deepEqual(verifyPaystackWebhook(body, { signature: stamped(body, now), legacy: legacy(body) }, cfg, now), { ok: true, scheme: 'timestamped' });
  // A valid legacy header must NOT rescue a bad new-style header.
  assert.equal(verifyPaystackWebhook(body, { signature: stamped(body, now, 'bad'), legacy: legacy(body) }, cfg, now).ok, false);
  assert.deepEqual(verifyPaystackWebhook(body, { legacy: legacy(body) }, cfg, now), { ok: true, scheme: 'legacy' });
  assert.equal(verifyPaystackWebhook(body, { legacy: legacy(body) }, { ...cfg, allowLegacy: false }, now).ok, false);
  assert.equal(verifyPaystackWebhook(body, {}, cfg, now).ok, false);
  assert.equal(verifyPaystackWebhook(body, { legacy: legacy(body) }, { secretKey: '', signingSecrets: [] }, now).ok, false);
});

const order = (o = {}) => ({ paymentStatus: 'pending', status: 'pending_payment', paidReference: null, expectedMinor: 500000, expectedCurrency: 'KES', isLatestAttempt: true, ...o });
const pay = (v = {}) => ({ reference: 'EL-1', state: 'success', amountMinor: 500000, currency: 'KES', ...v });
test('settlement: normal success pays once', () => { assert.equal(decideSettlement(order(), pay()), 'pay'); });
test('settlement: amount or currency mismatch is never accepted', () => {
  assert.equal(decideSettlement(order(), pay({ amountMinor: 499999 })), 'mismatch'); assert.equal(decideSettlement(order(), pay({ amountMinor: 500001 })), 'mismatch');
  assert.equal(decideSettlement(order(), pay({ currency: 'USD' })), 'mismatch'); assert.equal(decideSettlement(order(), pay({ currency: 'kes' })), 'pay');
});
test('settlement: replays and double payments do not fulfil twice', () => {
  assert.equal(decideSettlement(order({ paymentStatus: 'paid', paidReference: 'EL-1' }), pay()), 'already_paid');
  assert.equal(decideSettlement(order({ paymentStatus: 'paid', paidReference: 'EL-1' }), pay({ reference: 'EL-2' })), 'duplicate');
});
test('settlement: success after cancel/expiry is a late payment, not silently dropped', () => {
  assert.equal(decideSettlement(order({ status: 'cancelled', paymentStatus: 'expired' }), pay()), 'late_pay'); assert.equal(decideSettlement(order({ status: 'cancelled' }), pay()), 'late_pay');
});
test('settlement: failed / cancelled / pending states', () => {
  assert.equal(decideSettlement(order(), pay({ state: 'failed' })), 'mark_failed'); assert.equal(decideSettlement(order(), pay({ state: 'cancelled' })), 'mark_cancelled');
  assert.equal(decideSettlement(order({ paymentStatus: 'failed' }), pay({ state: 'pending' })), 'mark_pending'); assert.equal(decideSettlement(order(), pay({ state: 'pending' })), 'ignore');
});
test('settlement: a paid order is never downgraded; old attempts cannot flip status', () => {
  for (const state of ['failed', 'cancelled', 'pending']) assert.equal(decideSettlement(order({ paymentStatus: 'paid', paidReference: 'EL-1' }), pay({ state })), 'ignore');
  assert.equal(decideSettlement(order({ isLatestAttempt: false }), pay({ state: 'failed' })), 'ignore');
  assert.equal(decideSettlement(order({ isLatestAttempt: false }), pay()), 'pay'); // an older attempt that actually paid still counts
});
