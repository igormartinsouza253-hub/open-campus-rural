import assert from "node:assert/strict";
import test from "node:test";
import { checkRateLimit, resetRateLimitsForTests } from "./rate-limit.ts";

test("permite até o limite e bloqueia o excedente na janela", () => {
  resetRateLimitsForTests();
  const now = 1_000_000;
  assert.equal(checkRateLimit("user:a", { limit: 2, windowMs: 60_000 }, now).ok, true);
  assert.equal(checkRateLimit("user:a", { limit: 2, windowMs: 60_000 }, now + 1).ok, true);
  const blocked = checkRateLimit("user:a", { limit: 2, windowMs: 60_000 }, now + 2);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});

test("libera após a janela expirar e isola chaves", () => {
  resetRateLimitsForTests();
  const now = 2_000_000;
  assert.equal(checkRateLimit("user:b", { limit: 1, windowMs: 1_000 }, now).ok, true);
  assert.equal(checkRateLimit("user:c", { limit: 1, windowMs: 1_000 }, now).ok, true);
  assert.equal(checkRateLimit("user:b", { limit: 1, windowMs: 1_000 }, now + 500).ok, false);
  assert.equal(checkRateLimit("user:b", { limit: 1, windowMs: 1_000 }, now + 1_001).ok, true);
});
