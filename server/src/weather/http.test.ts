import { expect, it, vi } from "vitest";
import { getJson } from "./http.ts";

const url = "https://example.test/data";

it("retries once after a timeout or 5xx, then succeeds", async () => {
  const fetchFn = vi
    .fn()
    .mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"))
    .mockResolvedValueOnce(Response.json({ ok: true }));
  expect(await getJson(fetchFn, url, {})).toEqual({ ok: true });
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

it("gives up after the retry fails too", async () => {
  const fetchFn = vi.fn(async () => new Response("down", { status: 503 }));
  const error = await getJson<never>(fetchFn, url, {}).catch((e: Error) => e);
  expect(error.name).toBe("WeatherProviderError");
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

it("doesn't retry a 4xx, which won't change", async () => {
  const fetchFn = vi.fn(async () => new Response("nope", { status: 404 }));
  const error = await getJson<never>(fetchFn, url, { key: "secret" }).catch((e: Error) => e);
  expect(error.message).toBe("example.test responded with HTTP 404");
  expect(fetchFn).toHaveBeenCalledTimes(1);
});
