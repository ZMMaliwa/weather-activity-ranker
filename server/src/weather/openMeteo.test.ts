import { afterEach, describe, expect, it, vi } from "vitest";
import { conditionFromWmo } from "./openMeteo.ts";

afterEach(() => vi.restoreAllMocks());

describe("condition mapping", () => {
  it.each([
    [0, "CLEAR"], [2, "PARTLY_CLOUDY"], [3, "CLOUDY"], [45, "FOG"], [53, "DRIZZLE"],
    [63, "RAIN"], [81, "RAIN"], [75, "SNOW"], [86, "SNOW"], [95, "THUNDERSTORM"],
  ])("maps WMO code %i to %s", (code, condition) => {
    expect(conditionFromWmo(code)).toBe(condition);
  });

});

describe("OpenMeteoProvider.findLocationById", () => {
  it("returns null for an id the geocoder doesn't know", async () => {
    const { OpenMeteoProvider } = await import("./openMeteo.ts");
    const fetchFn = vi.fn(async (_url: string) => Response.json({ error: true, reason: "Not found" }, { status: 404 }));
    expect(await new OpenMeteoProvider(fetchFn as typeof fetch).findLocationById("1")).toBeNull();
  });
});
