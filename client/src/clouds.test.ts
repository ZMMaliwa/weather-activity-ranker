import { expect, it } from "vitest";
import { type CloudLook, paintClouds } from "./clouds.ts";

const look: CloudLook = { coverage: 0.7, lit: [200, 210, 220], shade: [90, 100, 110], cells: 3, seed: 42, reach: 1.6 };
const W = 160;
const H = 90;
const covered = (pixels: Uint8ClampedArray) => pixels.filter((v, i) => i % 4 === 3 && v > 127).length / (W * H);

it("covers most of an overcast sky and only part of a partly cloudy one", () => {
  expect(covered(paintClouds(W, H, look))).toBeGreaterThan(0.7);
  const partly = covered(paintClouds(W, H, { ...look, coverage: 0.36, reach: 0.75 }));
  expect(partly).toBeGreaterThan(0.08);
  expect(partly).toBeLessThan(0.5);
});

it("joins up at the sides, so the drift never shows a seam", () => {
  const pixels = paintClouds(W, H, look);
  const jump = (a: number, b: number) => {
    let total = 0;
    for (let y = 0; y < H; y++) total += Math.abs(pixels[(y * W + a) * 4 + 3]! - pixels[(y * W + b) * 4 + 3]!);
    return total / H;
  };
  expect(jump(W - 1, 0)).toBeLessThan(jump(W / 2, W / 2 + 1) + 25);
});

it("has both lit and shaded cloud, within the colours it was given", () => {
  const pixels = paintClouds(W, H, look);
  const reds = [...pixels].filter((_, i) => i % 4 === 0 && pixels[i + 3]! > 200);
  expect(Math.max(...reds)).toBeLessThanOrEqual(200);
  expect(Math.min(...reds)).toBeGreaterThanOrEqual(90);
  expect(Math.max(...reds) - Math.min(...reds)).toBeGreaterThan(50);
});
