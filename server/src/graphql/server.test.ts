import { describe, expect, it } from "vitest";
import { RateLimiter } from "../lib/rateLimiter.ts";
import { rateLimitedContext } from "./server.ts";

const from = (remoteAddress: string) => ({ req: { socket: { remoteAddress } } }) as never;

describe("rateLimitedContext", () => {
  it("refuses a client past its limit with a 429 and a plain message, and lets others through", async () => {
    const context = rateLimitedContext(new RateLimiter(2, 60_000));
    await context(from("1.1.1.1"));
    await context(from("1.1.1.1"));
    const error = await context(from("1.1.1.1")).catch((e) => e);
    expect(error.message).toBe("Too many requests. Wait a minute and try again.");
    expect(error.extensions).toEqual({ code: "RATE_LIMITED", http: { status: 429 } });
    await expect(context(from("2.2.2.2"))).resolves.toEqual({});
  });
});
