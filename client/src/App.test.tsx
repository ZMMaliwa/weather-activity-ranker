import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Place } from "./api/place.ts";
import { App } from "./App.tsx";
import { forgetPlaces } from "./state/usePlace.ts";
import { forgetSummaries } from "./state/usePlaceSummary.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  forgetPlaces();
  forgetSummaries();
});

const day = (date: string, score: number | null, reason = "Sunny") => ({ date, score, reason, explanation: `${reason}, in a sentence.` });

const johannesburg: Place = {
  location: { id: "993800", name: "Johannesburg", region: "Gauteng", country: "South Africa", countryCode: "ZA" },
  source: { name: "Open-Meteo.com", url: "https://open-meteo.com/" },
  utcOffsetSeconds: 7200,
  current: {
    temperatureC: 24.4,
    feelsLikeC: 25.6,
    humidity: 40,
    windKmh: 11,
    windDirectionDeg: 225,
    windGustKmh: 34,
    dewPointC: 9.6,
    pressureHpa: 1018,
    visibilityKm: 24,
    uvIndex: 7,
    condition: "PARTLY_CLOUDY",
    isDay: true,
  },
  hourly: [
    { time: "2026-01-01T10:00", temperatureC: 24, condition: "CLEAR", precipitationChance: 0, uvIndex: 7, isDay: true },
    { time: "2026-01-01T11:00", temperatureC: 26, condition: "RAIN", precipitationChance: 70, uvIndex: 4, isDay: true },
  ],
  daily: [
    {
      date: "2026-01-01",
      condition: "PARTLY_CLOUDY",
      tempMaxC: 27.2,
      tempMinC: 15.8,
      precipitationMm: 2.2,
      precipitationChance: 30,
      uvIndexMax: 9.4,
      sunrise: "2026-01-01T05:14",
      sunset: "2026-01-01T19:02",
    },
    {
      date: "2026-01-02",
      condition: "RAIN",
      tempMaxC: 22,
      tempMinC: 14,
      precipitationMm: 8,
      precipitationChance: 80,
      uvIndexMax: 4,
      sunrise: "2026-01-02T05:15",
      sunset: "2026-01-02T19:02",
    },
  ],
  activities: [
    { activity: "OUTDOOR_SIGHTSEEING", averageScore: 88, days: [day("2026-01-01", 70), day("2026-01-03", 95, "Dry, mild and sunny")] },
    { activity: "INDOOR_SIGHTSEEING", averageScore: 55, days: [day("2026-01-01", 50), day("2026-01-02", 60, "Better inside than out")] },
    { activity: "SURFING", averageScore: null, days: [day("2026-01-01", null, "No wave data")] },
  ],
};

const durban: Place = {
  ...johannesburg,
  location: { id: "1007311", name: "Durban", region: "KwaZulu-Natal", country: "South Africa", countryCode: "ZA" },
};

/**
 * A fake API. Places are found by name or by their location id, and search
 * suggestions are every place whose name contains what was typed.
 */
function stubApi(places: Record<string, Place | Error>) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    const { query, variables } = JSON.parse(String(init?.body));
    const all = Object.values(places).filter((p): p is Place => !(p instanceof Error));
    if (query.includes("searchPlaces")) {
      const typed = String(variables.query).toLowerCase();
      return Response.json({
        data: { searchPlaces: all.filter((p) => p.location.name.toLowerCase().includes(typed)).map((p) => p.location) },
      });
    }
    const match = variables.id ? all.find((p) => p.location.id === variables.id) : places[variables.name];
    if (match instanceof Error) return Response.json({ errors: [{ message: match.message }] });
    return Response.json({ data: { place: match ?? null } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const searchBox = () => screen.getByRole("combobox", { name: "City or town" });

/** Types a name and presses Enter before any suggestions arrive, so it's looked up by name. */
function searchFor(city: string) {
  fireEvent.change(searchBox(), { target: { value: city } });
  fireEvent.keyDown(searchBox(), { key: "Enter" });
}

const savePlaces = (...queries: string[]) =>
  localStorage.setItem(
    "weather-activity-ranker:places",
    // Older saved entries have a name to look up instead of an id, which must keep working.
    JSON.stringify({ places: queries.map((q) => ({ query: q, label: `${q}, South Africa` })), selected: 0 }),
  );

it("adds a searched place to the list and shows its weather", async () => {
  stubApi({ Johannesburg: johannesburg });
  render(<App />);
  searchFor("Johannesburg");

  expect(await screen.findByRole("heading", { level: 1, name: "Johannesburg" })).toBeTruthy();
  const hero = screen.getByRole("region", { name: "Current conditions" });
  expect(within(hero).getByText("24°")).toBeTruthy();
  expect(within(hero).getByText("Partly cloudy")).toBeTruthy();
  expect(within(hero).getByText("H:27° L:16°")).toBeTruthy();
  expect(screen.getByText("Rain expected around 11:00. Wind gusts are up to 34 km/h.")).toBeTruthy();
  expect(JSON.parse(localStorage.getItem("weather-activity-ranker:places")!).places).toEqual([
    { id: "993800", label: "Johannesburg, Gauteng, South Africa" },
  ]);
});

it("suggests places as you type and opens the exact one picked", async () => {
  const fetchMock = stubApi({ Johannesburg: johannesburg, Durban: durban });
  render(<App />);
  fireEvent.focus(searchBox());
  fireEvent.change(searchBox(), { target: { value: "dur" } });

  const option = await screen.findByRole("option", { name: /Durban/ });
  expect(within(option).getByText("KwaZulu-Natal, South Africa")).toBeTruthy();
  // The typed part of the name is highlighted.
  expect(option.querySelector("mark")?.textContent).toBe("Dur");
  expect(searchBox().getAttribute("aria-expanded")).toBe("true");

  fireEvent.click(option);
  expect(await screen.findByRole("heading", { level: 1, name: "Durban" })).toBeTruthy();
  const placeCall = fetchMock.mock.calls.map((c) => JSON.parse(String(c[1]?.body))).find((b) => b.query.includes("query Place("));
  expect(placeCall.variables).toEqual({ id: "1007311" });
});

it("picks a suggestion with the arrow keys and Enter", async () => {
  stubApi({ Johannesburg: johannesburg, Durban: durban });
  render(<App />);
  fireEvent.focus(searchBox());
  fireEvent.change(searchBox(), { target: { value: "an" } });
  await screen.findByRole("option", { name: /Durban/ });

  fireEvent.keyDown(searchBox(), { key: "ArrowDown" });
  fireEvent.keyDown(searchBox(), { key: "ArrowDown" });
  const active = screen.getByRole("option", { selected: true });
  expect(searchBox().getAttribute("aria-activedescendant")).toBe(active.id);
  expect(active.textContent).toContain("Durban");

  fireEvent.keyDown(searchBox(), { key: "Enter" });
  expect(await screen.findByRole("heading", { level: 1, name: "Durban" })).toBeTruthy();
});

it("offers recent searches when the box is empty", async () => {
  stubApi({ Durban: durban });
  render(<App />);
  fireEvent.focus(searchBox());
  fireEvent.change(searchBox(), { target: { value: "dur" } });
  fireEvent.click(await screen.findByRole("option", { name: /Durban/ }));
  await screen.findByRole("heading", { level: 1, name: "Durban" });

  fireEvent.focus(searchBox());
  const recent = screen.getByRole("listbox", { name: "Recent searches" });
  expect(within(recent).getByRole("option", { name: /Durban/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(screen.queryByRole("listbox", { name: "Recent searches" })).toBeNull();
});

it("retries suggestions once when the first request fails", async () => {
  const api = stubApi({ Durban: durban });
  const real = api.getMockImplementation()!;
  let failed = false;
  api.mockImplementation(async (url, init) => {
    if (!failed && String(init?.body).includes("searchPlaces")) {
      failed = true;
      return Response.json({ errors: [{ message: "The weather service isn't responding." }] });
    }
    return real(url, init);
  });
  render(<App />);
  fireEvent.focus(searchBox());
  fireEvent.change(searchBox(), { target: { value: "dur" } });
  expect(await screen.findByRole("option", { name: /Durban/ }, { timeout: 3000 })).toBeTruthy();
  expect(screen.queryByText(/Suggestions aren't available/)).toBeNull();
});

it("says suggestions aren't available when the retry fails too", async () => {
  const api = stubApi({ Durban: durban });
  const real = api.getMockImplementation()!;
  api.mockImplementation(async (url, init) =>
    String(init?.body).includes("searchPlaces")
      ? Response.json({ errors: [{ message: "The weather service isn't responding." }] })
      : real(url, init),
  );
  render(<App />);
  fireEvent.focus(searchBox());
  fireEvent.change(searchBox(), { target: { value: "dur" } });
  expect(await screen.findByText(/Suggestions aren't available/, {}, { timeout: 3000 })).toBeTruthy();
});

it("says so when nothing matches what's typed", async () => {
  stubApi({ Durban: durban });
  render(<App />);
  fireEvent.focus(searchBox());
  fireEvent.change(searchBox(), { target: { value: "zzz" } });
  expect(await screen.findByText('No places match "zzz".')).toBeTruthy();
});

it("toggles the saved places list with the menu button, which turns into an X", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  const list = screen.getByRole("complementary", { name: "Saved places" });
  expect(list.classList.contains("open")).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Show saved places" }));
  expect(list.classList.contains("open")).toBe(true);
  const close = screen.getByRole("button", { name: "Close saved places" });
  expect(close.getAttribute("aria-expanded")).toBe("true");
  // The page dots step aside while the list covers the page.
  expect(screen.queryByRole("navigation", { name: "Places" })).toBeNull();

  fireEvent.click(close);
  expect(list.classList.contains("open")).toBe(false);
  expect(screen.getByRole("button", { name: "Show saved places" })).toBeTruthy();
});

it("charts rain for each day of the week in the precipitation tile", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  const days = within(screen.getByRole("region", { name: "Precipitation" })).getByRole("list", { name: "Rain by day" });
  expect(within(days).getAllByRole("listitem")).toHaveLength(johannesburg.daily.length);
  expect(within(days).getByText(/^Today: \d+ mm$/)).toBeTruthy();
});

it("switches every temperature to Fahrenheit and remembers it", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  const { unmount } = render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  const hero = () => screen.getByRole("region", { name: "Current conditions" });
  expect(within(hero()).getByText("24°")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Fahrenheit" }));
  // Converted before rounding: 24.4 °C is 76 °F (not 24 → 75), and 27.2 / 15.8 are 81 / 60.
  expect(within(hero()).getByText("76°")).toBeTruthy();
  expect(within(hero()).getByText("H:81° L:60°")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Fahrenheit" }).getAttribute("aria-pressed")).toBe("true");

  unmount();
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  expect(within(hero()).getByText("76°")).toBeTruthy();
});

it("fills the detail tiles", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });

  const tile = (title: string) => screen.getByRole("region", { name: title });
  expect(within(tile("UV index")).getByText("High")).toBeTruthy();
  expect(within(tile("UV index")).getByText("Use sun protection until 12:00.")).toBeTruthy();
  expect(within(tile("Humidity")).getByText("Dew point 10°")).toBeTruthy();
  expect(within(tile("Feels like")).getByText(/^Actual /)).toBeTruthy();
  expect(within(tile("Visibility")).getByText("Clear", { selector: ".tile-label" })).toBeTruthy();
  expect(within(tile("Wind")).getByText("225° SW")).toBeTruthy();
  expect(within(tile("Wind")).getByText("34 km/h")).toBeTruthy();
  expect(within(tile("Precipitation")).getByText("8 mm expected on Friday.")).toBeTruthy();
  expect(within(tile("Visibility")).getByText("Perfectly clear view.")).toBeTruthy();
  expect(screen.getByText(/Weather data by/)).toBeTruthy();
});

it("leads with the week's verdict and top pick, then the rest in ranked order", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  const week = await screen.findByRole("region", { name: "What the week is good for" });

  // The verdict is in the hero too, linking down to the card.
  const verdictLink = screen.getByRole("link", { name: "Great week for outdoor sightseeing" });
  expect(verdictLink.getAttribute("href")).toBe("#week");
  expect(within(week).getByText("Great week for outdoor sightseeing")).toBeTruthy();

  const names = [...week.querySelectorAll(".activity-name")].map((n) => n.textContent);
  expect(names).toEqual(["Outdoor sightseeing", "Indoor sightseeing", "Surfing"]);
  expect(within(week).getByText("Top pick")).toBeTruthy();
  expect(within(week).getByText("Best on Saturday · Dry, mild and sunny")).toBeTruthy();
  expect(within(week).getByText("Not available")).toBeTruthy();
  // The top pick's day-by-day scores are on show without a tap.
  const days = within(week).getByRole("list", { name: "Outdoor sightseeing by day" });
  expect(within(days).getAllByRole("listitem")).toHaveLength(2);
});

it("comes before the rest of the forecast", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  const week = await screen.findByRole("region", { name: "What the week is good for" });
  const hourly = screen.getByRole("region", { name: "Hourly forecast" });
  expect(week.compareDocumentPosition(hourly) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("expands the other activities to show each day's score", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  const row = await screen.findByRole("button", { name: /Indoor sightseeing/ });
  fireEvent.click(row);
  expect(row.getAttribute("aria-expanded")).toBe("true");
  const days = screen.getByRole("list", { name: "Indoor sightseeing by day" });
  expect(within(days).getAllByRole("listitem")).toHaveLength(2);
});

it("switches between saved places with the page dots", async () => {
  stubApi({ Johannesburg: johannesburg, Durban: durban });
  savePlaces("Johannesburg", "Durban");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  fireEvent.click(screen.getByRole("button", { name: "Show Durban, South Africa" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Durban" })).toBeTruthy();
});

it("removes a place in edit mode", async () => {
  stubApi({ Johannesburg: johannesburg, Durban: durban });
  savePlaces("Johannesburg", "Durban");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove Johannesburg, South Africa" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Durban" })).toBeTruthy();
  expect(JSON.parse(localStorage.getItem("weather-activity-ranker:places")!).places).toHaveLength(1);
});

it("tells the user when a place isn't found, and doesn't save it", async () => {
  stubApi({});
  render(<App />);
  searchFor("Zzzz");
  expect(await screen.findByText(/No place found called "Zzzz"/)).toBeTruthy();
  expect(JSON.parse(localStorage.getItem("weather-activity-ranker:places")!).places).toEqual([]);
});

it("shows the API's error message", async () => {
  stubApi({ Durban: new Error("The weather service isn't responding.") });
  render(<App />);
  searchFor("Durban");
  expect(await screen.findByText("The weather service isn't responding.")).toBeTruthy();
});

it("paints a rainy night as a dark sky with rain, using the place's own clock", async () => {
  // 20:00 UTC is 22:00 in Johannesburg, well after its 19:02 sunset.
  vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 0, 1, 20, 0));
  const rainyNight: Place = { ...johannesburg, current: { ...johannesburg.current, condition: "RAIN", isDay: false } };
  stubApi({ Johannesburg: rainyNight });
  savePlaces("Johannesburg");
  render(<App />);
  await screen.findByText(/· 22:00/);
  const sky = screen.getByTestId("sky");
  expect(sky.dataset.phase).toBe("night");
  expect(sky.dataset.weather).toBe("rain");
  expect(sky.querySelectorAll(".drop").length).toBeGreaterThan(0);
  expect(sky.querySelector(".star")).toBeNull();
  // After sunset the sun tile turns to tomorrow's sunrise.
  expect(within(screen.getByRole("region", { name: "Sunrise" })).getByText("05:15")).toBeTruthy();
});

/** Makes the app think it's on a phone, where the list is a drawer. */
function asPhone() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const swipe = (target: Element, dx: number) => {
  fireEvent.touchStart(target, { touches: [{ clientX: 200, clientY: 300 }] });
  fireEvent.touchEnd(target, { changedTouches: [{ clientX: 200 + dx, clientY: 300 }] });
};

it("swipes to the next place, but not when scrolling the hourly forecast", async () => {
  stubApi({ Johannesburg: johannesburg, Durban: durban });
  savePlaces("Johannesburg", "Durban");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });

  const hours = within(screen.getByRole("region", { name: "Hourly forecast" })).getByRole("list");
  swipe(hours.querySelector("li")!, -120);
  expect(screen.getByRole("heading", { level: 1, name: "Johannesburg" })).toBeTruthy();

  swipe(screen.getByRole("region", { name: "Current conditions" }), -120);
  expect(await screen.findByRole("heading", { level: 1, name: "Durban" })).toBeTruthy();
});

it("on a phone, the drawer takes focus, hides the page and closes on Escape or a tap beside it", async () => {
  asPhone();
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  const drawer = screen.getByRole("complementary", { name: "Saved places", hidden: true });
  const page = document.querySelector("main")!;
  const button = () => screen.getByRole("button", { name: /saved places/ });

  fireEvent.click(button());
  expect(document.activeElement).toBe(drawer);
  expect(page.hasAttribute("inert")).toBe(true);
  expect(button().getAttribute("aria-controls")).toBe(drawer.id);

  fireEvent.keyDown(document, { key: "Escape" });
  expect(drawer.classList.contains("open")).toBe(false);
  expect(page.hasAttribute("inert")).toBe(false);
  expect(document.activeElement).toBe(button());

  fireEvent.click(button());
  fireEvent.click(document.querySelector(".scrim")!);
  expect(drawer.classList.contains("open")).toBe(false);
});

it("clears the search text on the first Escape without closing the drawer", async () => {
  asPhone();
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  fireEvent.click(screen.getByRole("button", { name: "Show saved places" }));
  fireEvent.change(searchBox(), { target: { value: "dur" } });
  fireEvent.keyDown(searchBox(), { key: "Escape" });
  expect((searchBox() as HTMLInputElement).value).toBe("");
  expect(screen.getByRole("complementary", { name: "Saved places" }).classList.contains("open")).toBe(true);
});

it("looks up the typed text on Enter while newer suggestions are still loading", async () => {
  const api = stubApi({ Durban: durban });
  render(<App />);
  fireEvent.focus(searchBox());
  fireEvent.change(searchBox(), { target: { value: "dur" } });
  await screen.findByRole("option", { name: /Durban/ });

  // "Durbs" has no suggestions yet, and the list still shows the ones for "dur".
  fireEvent.change(searchBox(), { target: { value: "Durbs" } });
  fireEvent.keyDown(searchBox(), { key: "Enter" });
  expect(await screen.findByText(/No place found called "Durbs"/)).toBeTruthy();
  const lookups = api.mock.calls.map(([, init]) => JSON.parse(String(init?.body))).filter((b) => b.query.includes("place("));
  expect(lookups.at(-1)?.variables).toEqual({ name: "Durbs" });
});

it("reloads stale weather when the tab comes back into view, keeping the page up meanwhile", async () => {
  const api = stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  const hero = () => screen.getByRole("region", { name: "Current conditions" });
  expect(within(hero()).getByText("24°")).toBeTruthy();

  const warmer = { ...johannesburg, current: { ...johannesburg.current, temperatureC: 29 } };
  const real = api.getMockImplementation()!;
  api.mockImplementation(async (url, init) =>
    String(init?.body).includes("place(") ? Response.json({ data: { place: warmer } }) : real(url, init),
  );
  const later = Date.now() + 11 * 60 * 1000;
  vi.spyOn(Date, "now").mockReturnValue(later);
  fireEvent(document, new Event("visibilitychange"));

  // No loading placeholder in between: the old reading stays until the new one lands.
  expect(screen.queryByText("Checking the forecast…")).toBeNull();
  expect(await within(hero()).findByText("29°")).toBeTruthy();
});

it("puts today's actual low and high at the ends of the feels-like bar", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
  const tile = screen.getByRole("region", { name: "Feels like" });
  // Today is 15.8 to 27.2 °C.
  expect(within(tile).getByText("16°")).toBeTruthy();
  expect(within(tile).getByText("27°")).toBeTruthy();
});

it("only leaves room for the menu button when there is one", async () => {
  stubApi({});
  render(<App />);
  expect(screen.getByRole("complementary", { name: "Saved places" }).classList.contains("has-menu")).toBe(false);
});

it("reloads within a minute of the weather going stale, with no tab switch", async () => {
  // Fake only the clock and the interval, so the fake API's promises still settle.
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  try {
    const api = stubApi({ Johannesburg: johannesburg });
    // The first answer arrives 5 seconds after the page loads, as it would over a
    // real network. That's what made a 10-minute timer find the data just short
    // of stale and wait a further 10 minutes.
    const first = api.getMockImplementation()!;
    let arrive!: () => void;
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    api.mockImplementationOnce(async (url, init) => {
      await arrived;
      return first(url, init);
    });
    savePlaces("Johannesburg");
    render(<App />);
    act(() => vi.advanceTimersByTime(5000));
    arrive();
    await screen.findByRole("heading", { level: 1, name: "Johannesburg" });
    const placeLoads = () => api.mock.calls.filter(([, init]) => String(init?.body).includes("query Place(")).length;
    expect(placeLoads()).toBe(1);

    // Ten minutes after the page loaded, the data is 9 min 55 s old: still fresh.
    act(() => vi.advanceTimersByTime(10 * 60 * 1000 - 5000));
    expect(placeLoads()).toBe(1);

    const warmer = { ...johannesburg, current: { ...johannesburg.current, temperatureC: 29 } };
    const real = api.getMockImplementation()!;
    api.mockImplementation(async (url, init) =>
      String(init?.body).includes("query Place(") ? Response.json({ data: { place: warmer } }) : real(url, init),
    );
    // A minute later it's past ten minutes old, so that check reloads it.
    act(() => vi.advanceTimersByTime(60 * 1000));
    expect(placeLoads()).toBe(2);
    const hero = screen.getByRole("region", { name: "Current conditions" });
    expect(await within(hero).findByText("29°")).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

it("retries an error page quietly and shows the weather once it loads", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  try {
    const api = stubApi({ Johannesburg: new Error("The weather service isn't responding.") });
    savePlaces("Johannesburg");
    render(<App />);
    expect(await screen.findByText("The weather service isn't responding.")).toBeTruthy();

    const real = api.getMockImplementation()!;
    api.mockImplementation(async (url, init) =>
      String(init?.body).includes("query Place(") ? Response.json({ data: { place: johannesburg } }) : real(url, init),
    );
    act(() => vi.advanceTimersByTime(60 * 1000));
    // The error stays up while the retry runs, rather than flashing the loading placeholder.
    expect(screen.queryByText("Checking the forecast…")).toBeNull();
    expect(await screen.findByRole("heading", { level: 1, name: "Johannesburg" })).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

it("says in plain words what to do each day, without scores", async () => {
  stubApi({ Johannesburg: johannesburg });
  savePlaces("Johannesburg");
  render(<App />);

  const plan = await screen.findByRole("region", { name: "What to do each day" });
  expect(within(plan).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Today", "Tomorrow"]);
  expect(within(plan).getByText("Go sightseeing outdoors")).toBeTruthy();
  expect(within(plan).getByText("Visit a museum, café or shop")).toBeTruthy();
  expect(within(plan).getByText("Better inside than out, in a sentence.")).toBeTruthy();
  expect(plan.textContent).toContain("Surfing: not this week. No wave data, in a sentence.");
  expect(plan.textContent).not.toContain("/100");
});
