import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function search(city: string, body: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(body)));
  render(<App />);
  fireEvent.change(screen.getByLabelText("City or town"), { target: { value: city } });
  fireEvent.click(screen.getByRole("button"));
}

it("shows activities in the order the API ranked them", async () => {
  search("Johannesburg", {
    data: {
      cityRanking: {
        location: { name: "Johannesburg", region: "Gauteng", country: "South Africa" },
        activities: [
          { activity: "OUTDOOR_SIGHTSEEING", averageScore: 88, days: [{ date: "2026-01-01", score: 88, reason: "Sunny" }] },
          { activity: "SURFING", averageScore: null, days: [{ date: "2026-01-01", score: null, reason: "No wave data" }] },
        ],
      },
    },
  });
  await screen.findByText("Johannesburg, Gauteng, South Africa");
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
    "Outdoor sightseeing",
    "Surfing",
  ]);
  expect(screen.getByText("Not available")).toBeTruthy();
  expect(screen.getByText("No wave data")).toBeTruthy();
});

it("tells the user when a place isn't found", async () => {
  search("Zzzz", { data: { cityRanking: null } });
  expect(await screen.findByText(/No place found called "Zzzz"/)).toBeTruthy();
});

it("shows the API's error message", async () => {
  search("Durban", { errors: [{ message: "The weather service isn't responding." }] });
  expect(await screen.findByText("The weather service isn't responding.")).toBeTruthy();
});
