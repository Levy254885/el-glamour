import test from 'node:test';
import assert from 'node:assert/strict';
import { hit, purge, normalizeIp, clientIpFromHeaders } from '../src/lib/limiter.ts';

test('allows up to the limit, blocks after, and reports retry time', () => {
  const s = new Map(); const t0 = 1_000_000;
  for (let i = 1; i <= 3; i++) { const r = hit(s, 'a', 3, 60_000, t0); assert.equal(r.allowed, true); assert.equal(r.remaining, 3 - i); }
  const blocked = hit(s, 'a', 3, 60_000, t0 + 1000);
  assert.equal(blocked.allowed, false); assert.equal(blocked.remaining, 0); assert.equal(blocked.retryAfter, 59);
});
test('window resets and visitors are counted separately', () => {
  const s = new Map(); const t0 = 5_000;
  for (let i = 0; i < 5; i++) hit(s, 'ip1', 2, 60_000, t0);
  assert.equal(hit(s, 'ip1', 2, 60_000, t0).allowed, false);
  assert.equal(hit(s, 'ip2', 2, 60_000, t0).allowed, true, 'another visitor is unaffected');
  assert.equal(hit(s, 'ip1', 2, 60_000, t0 + 60_000).allowed, true, 'allowed again in the next window');
});
test('different route groups have independent counters', () => {
  const s = new Map(); hit(s, 'page:1.1.1.1', 1, 60_000, 0); assert.equal(hit(s, 'page:1.1.1.1', 1, 60_000, 0).allowed, false); assert.equal(hit(s, 'api:1.1.1.1', 1, 60_000, 0).allowed, true);
});
test('purge keeps memory bounded without touching live entries when small', () => {
  const s = new Map(); for (let i = 0; i < 50; i++) hit(s, `k${i}`, 5, 1000, 0);
  purge(s, 5000, 100); assert.equal(s.size, 50, 'under the cap: nothing removed');
  purge(s, 5000, 10); assert.ok(s.size <= 10, 'over the cap: expired entries removed');
  const live = new Map(); for (let i = 0; i < 40; i++) hit(live, `k${i}`, 5, 60_000, 0); purge(live, 1000, 10); assert.ok(live.size <= 10, 'still bounded when nothing has expired');
});
test('IP normalisation', () => {
  assert.equal(normalizeIp('203.0.113.7'), '203.0.113.7'); assert.equal(normalizeIp(' 203.0.113.7:4455 '), '203.0.113.7'); assert.equal(normalizeIp('::ffff:198.51.100.2'), '198.51.100.2');
  assert.equal(normalizeIp('2001:db8:abcd:12:1:2:3:4'), normalizeIp('2001:db8:abcd:12::9'), 'same /64 shares one bucket');
  assert.notEqual(normalizeIp('2001:db8:abcd:12::9'), normalizeIp('2001:db8:abcd:13::9'));
  for (const bad of ['', null, undefined, 'garbage', '999.1.1.1', '1.2.3', 'zz::1', '1::2::3']) assert.equal(normalizeIp(bad), null, String(bad));
});
test('client IP header precedence', () => {
  const h = (o) => (n) => o[n] ?? null;
  assert.equal(clientIpFromHeaders(h({ 'cf-connecting-ip': '6.6.6.6', 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9' })), '6.6.6.6');
  assert.equal(clientIpFromHeaders(h({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9' })), '1.1.1.1');
  assert.equal(clientIpFromHeaders(h({ 'x-vercel-forwarded-for': '2.2.2.2, 3.3.3.3' })), '2.2.2.2');
  assert.equal(clientIpFromHeaders(h({ 'x-forwarded-for': '4.4.4.4, 5.5.5.5' })), '4.4.4.4');
  assert.equal(clientIpFromHeaders(h({})), null);
});
