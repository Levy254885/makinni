import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheSeconds, metaRetryAfter, CATALOGUE_DAILY_READS } from '../api/_lib/limits.ts';

test('catalogue refreshes stay inside the daily read target', () => {
  for (const reads of [10, 112, 300, 512]) {
    const perDay = Math.ceil(86_400 / cacheSeconds(reads)) * reads;
    assert.ok(perDay <= CATALOGUE_DAILY_READS + reads, `${reads}: ${perDay}`);
  }
});
test('limits each Meta crawler per minute and leaves people alone', () => {
  const t = 60_000 * 1000;
  for (let i = 0; i < 5; i++) assert.equal(metaRetryAfter('meta-externalagent/1.1', t), 0);
  assert.equal(metaRetryAfter('meta-externalagent/1.1', t), 60);
  assert.equal(metaRetryAfter('facebookexternalhit/1.1', t), 0);
  assert.equal(metaRetryAfter('meta-externalagent/1.1', t + 60_000), 0);
  for (let i = 0; i < 500; i++) assert.equal(metaRetryAfter('Mozilla/5.0 (Linux; Android 14)', t), 0);
  assert.equal(metaRetryAfter('WhatsApp/2.23', t), 0);
});
