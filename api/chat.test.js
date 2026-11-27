// Run with: node --test
// Covers the only real logic in this repo: the rate limiter that protects the Gemini key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateLimited, resetLimiter, clientIp } from './chat.js';

test('one visitor is allowed 6 requests a minute, then blocked', () => {
  resetLimiter();
  for (let i = 0; i < 6; i++) {
    assert.equal(rateLimited('1.1.1.1'), false, `request ${i + 1} should be allowed`);
  }
  assert.equal(rateLimited('1.1.1.1'), true, 'the 7th request should be blocked');
});

test('a different visitor in the same minute is not affected', () => {
  resetLimiter();
  for (let i = 0; i < 7; i++) rateLimited('1.1.1.1');
  assert.equal(rateLimited('2.2.2.2'), false);
});

test('blocked requests do not count toward the 200-per-hour cap', () => {
  resetLimiter();
  for (let i = 0; i < 6; i++) rateLimited('1.1.1.1');      // 6 allowed, counted
  for (let i = 0; i < 300; i++) rateLimited('1.1.1.1');    // all blocked, must not be counted
  assert.equal(rateLimited('3.3.3.3'), false, 'the hourly cap was consumed by blocked requests');
});

test('the hourly cap eventually blocks everyone', () => {
  resetLimiter();
  for (let v = 0; v < 40; v++) for (let i = 0; i < 5; i++) rateLimited(`10.0.0.${v}`); // 200 allowed
  assert.equal(rateLimited('4.4.4.4'), true);
});

test('clientIp prefers x-real-ip over a caller-supplied x-forwarded-for', () => {
  const req = { headers: { 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '1.2.3.4, 9.9.9.9' } };
  assert.equal(clientIp(req), '9.9.9.9');
});

test('clientIp falls back to the first x-forwarded-for entry, then to unknown', () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': ' 5.5.5.5 , 6.6.6.6' } }), '5.5.5.5');
  assert.equal(clientIp({ headers: {} }), 'unknown');
});
