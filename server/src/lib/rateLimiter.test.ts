import { expect, it } from "vitest";
import { RateLimiter } from "./rateLimiter.ts";

it("allows up to the limit per client and window, then resets", () => {
  let now = 0;
  const limiter = new RateLimiter(2, 1000, () => now);
  expect([limiter.allow("a"), limiter.allow("a"), limiter.allow("a")]).toEqual([true, true, false]);
  expect(limiter.allow("b")).toBe(true);
  now = 1000;
  expect(limiter.allow("a")).toBe(true);
});

it("stays bounded with many clients", () => {
  let now = 0;
  const limiter = new RateLimiter(1, 1000, () => now, 3);
  for (const client of ["a", "b", "c", "d", "e"]) expect(limiter.allow(client)).toBe(true);
  // "a" was dropped to make room, so it starts a fresh window rather than being refused.
  expect(limiter.allow("e")).toBe(false);
  now = 5;
  expect(limiter.allow("a")).toBe(true);
});
