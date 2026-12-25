import { expect, it, vi } from "vitest";
import { TtlCache } from "./ttlCache.ts";

it("shares concurrent loads and reloads after expiry", async () => {
  let now = 0;
  const cache = new TtlCache<string>(100, 10, () => now);
  const load = vi.fn(async () => "value");
  await Promise.all([cache.getOrLoad("k", load), cache.getOrLoad("k", load)]);
  expect(load).toHaveBeenCalledTimes(1);
  now = 101;
  await cache.getOrLoad("k", load);
  expect(load).toHaveBeenCalledTimes(2);
});

it("does not remember failures", async () => {
  const cache = new TtlCache<string>(100);
  await expect(cache.getOrLoad("k", async () => Promise.reject(new Error("down")))).rejects.toThrow("down");
  await expect(cache.getOrLoad("k", async () => "ok")).resolves.toBe("ok");
});

it("evicts the oldest entry when full", async () => {
  const cache = new TtlCache<string>(100, 1);
  const load = vi.fn(async () => "a");
  await cache.getOrLoad("a", load);
  await cache.getOrLoad("b", async () => "b");
  await cache.getOrLoad("a", load);
  expect(load).toHaveBeenCalledTimes(2);
});
