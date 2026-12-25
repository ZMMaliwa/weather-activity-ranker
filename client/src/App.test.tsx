import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Place } from "./api/place.ts";
import { App } from "./App.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const day = (date: string, score: number | null, reason = "Sunny") => ({ date, score, reason });

const johannesburg: Place = {
  location: { name: "Johannesburg", region: "Gauteng", country: "South Africa" },
  utcOffsetSeconds: 7200,
  current: {
    temperatureC: 24.4,
    feelsLikeC: 25.6,
    humidity: 40,
    windKmh: 11,
    condition: "PARTLY_CLOUDY",
    isDay: true,
    source: "OpenWeather",
  },
  hourly: [
    { time: "2026-01-01T10:00", temperatureC: 24, condition: "CLEAR", precipitationChance: 0, isDay: true },
    { time: "2026-01-01T11:00", temperatureC: 26, condition: "RAIN", precipitationChance: 70, isDay: true },
  ],
  daily: [
    {
      date: "2026-01-01",
      condition: "PARTLY_CLOUDY",
      tempMaxC: 27.2,
      tempMinC: 15.8,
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
      precipitationChance: 80,
      uvIndexMax: 4,
      sunrise: "2026-01-02T05:15",
      sunset: "2026-01-02T19:02",
    },
  ],
  activities: [
    { activity: "OUTDOOR_SIGHTSEEING", averageScore: 88, days: [day("2026-01-01", 70), day("2026-01-03", 95, "Dry, mild and sunny")] },
    { activity: "SURFING", averageScore: null, days: [day("2026-01-01", null, "No wave data")] },
  ],
};

function search(city: string, body: unknown) {
  const fetchMock = vi.fn(async () => Response.json(body));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  fireEvent.change(screen.getByLabelText("City or town"), { target: { value: city } });
  fireEvent.click(screen.getByRole("button", { name: "Go" }));
  return fetchMock;
}

it("shows the current weather for the place", async () => {
  search("Johannesburg", { data: { place: johannesburg } });
  expect(await screen.findByRole("heading", { level: 1, name: "Johannesburg" })).toBeTruthy();
  const hero = screen.getByRole("region", { name: "Current conditions" });
  expect(within(hero).getByText("24°")).toBeTruthy();
  expect(within(hero).getByText("Partly cloudy")).toBeTruthy();
  expect(within(hero).getByText("27° / 16°")).toBeTruthy();
  expect(within(hero).getByText("Feels like 26°")).toBeTruthy();
  expect(screen.getByText("Rain likely from 11:00")).toBeTruthy();
  expect(screen.getByText("Very high")).toBeTruthy();
  expect(screen.getByText(/Current conditions by/)).toBeTruthy();
});

it("lists activities in the order the API ranked them", async () => {
  search("Johannesburg", { data: { place: johannesburg } });
  await screen.findByText("What the week is good for");
  const names = [...document.querySelectorAll(".activity-name")].map((n) => n.textContent);
  expect(names).toEqual(["Outdoor sightseeing", "Surfing"]);
  expect(screen.getByText("Top pick")).toBeTruthy();
  expect(screen.getByText("Best on Saturday · Dry, mild and sunny")).toBeTruthy();
  expect(screen.getByText("Not available")).toBeTruthy();
  expect(screen.getByText("No wave data")).toBeTruthy();
});

it("expands an activity to show each day's score", async () => {
  search("Johannesburg", { data: { place: johannesburg } });
  const row = await screen.findByRole("button", { name: /Outdoor sightseeing/ });
  fireEvent.click(row);
  expect(row.getAttribute("aria-expanded")).toBe("true");
  const days = screen.getByRole("list", { name: "Outdoor sightseeing by day" });
  expect(within(days).getAllByRole("listitem")).toHaveLength(2);
});

it("tells the user when a place isn't found", async () => {
  search("Zzzz", { data: { place: null } });
  expect(await screen.findByText(/No place found called "Zzzz"/)).toBeTruthy();
});

it("shows the API's error message", async () => {
  search("Durban", { errors: [{ message: "The weather service isn't responding." }] });
  expect(await screen.findByText("The weather service isn't responding.")).toBeTruthy();
});

it("reopens the last place searched", async () => {
  localStorage.setItem("weather-activity-ranker:last-city", "Johannesburg");
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ data: { place: johannesburg } }));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  expect(await screen.findByRole("heading", { level: 1, name: "Johannesburg" })).toBeTruthy();
  expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string).variables).toEqual({ name: "Johannesburg" });
});

it("paints a rainy night as a dark sky with rain, using the place's own clock", async () => {
  // 20:00 UTC is 22:00 in Johannesburg, well after its 19:02 sunset.
  vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 0, 1, 20, 0));
  const rainyNight: Place = { ...johannesburg, current: { ...johannesburg.current, condition: "RAIN", isDay: false } };
  search("Johannesburg", { data: { place: rainyNight } });
  await screen.findByText(/22:00 local time/);
  const sky = screen.getByTestId("sky");
  expect(sky.dataset.phase).toBe("night");
  expect(sky.dataset.weather).toBe("rain");
  expect(sky.querySelectorAll(".drop").length).toBeGreaterThan(0);
  expect(sky.querySelector(".star")).toBeNull();
  expect(screen.getByText("Sunrise tomorrow at 05:15")).toBeTruthy();
  vi.restoreAllMocks();
});
