/**
 * Draws clouds as a picture, pixel by pixel, from layered noise. Soft circles
 * can't look like cloud: what the eye looks for is ragged edges, billows on
 * billows, bright tops and dark undersides, and all four come from the noise.
 */

export type Rgb = [number, number, number];

export interface CloudLook {
  /** 0 is an empty sky, 1 is solid cloud. */
  coverage: number;
  lit: Rgb;
  shade: Rgb;
  /** How many billows fit across the picture. A whole number, so its sides join up. */
  cells: number;
  seed: number;
  /** Where the clouds stop, as a fraction of the height. They thin out towards it. */
  reach: number;
}

const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Fixed random values on a 256 × 256 grid. */
function lattice(seed: number): Float32Array {
  const values = new Float32Array(65536);
  let state = seed >>> 0;
  for (let i = 0; i < values.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    values[i] = state / 4294967296;
  }
  return values;
}

/** Smooth noise from 0 to 1 that repeats every `period` across. */
function noise(grid: Float32Array, x: number, y: number, period: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const row0 = (yi & 255) << 8;
  const row1 = ((yi + 1) & 255) << 8;
  const a = grid[row0 + x0]!;
  const b = grid[row0 + x1]!;
  const c = grid[row1 + x0]!;
  const d = grid[row1 + x1]!;
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Round cells: 1 at the middle of each, falling to 0 between them. Packed
 * together they look like the heads of a cauliflower, which is what a cloud is.
 */
function puffs(grid: Float32Array, x: number, y: number, period: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let nearest = 1;
  for (let dy = -1; dy <= 1; dy++) {
    const row = ((yi + dy) & 255) << 8;
    for (let dx = -1; dx <= 1; dx++) {
      const column = (((xi + dx) % period) + period) % period;
      const cx = xi + dx + grid[row + column]! - x;
      const cy = yi + dy + grid[(row + column + 7919) & 65535]! - y;
      const distance = cx * cx + cy * cy;
      if (distance < nearest) nearest = distance;
    }
  }
  return 1 - nearest;
}

/** RGBA pixels of a band of cloud whose left and right edges match, so it can scroll forever. */
export function paintClouds(width: number, height: number, look: CloudLook): Uint8ClampedArray<ArrayBuffer> {
  const { coverage, lit, shade, cells, seed, reach } = look;
  const grid = lattice(seed);
  const scale = cells / width;
  // Clouds are wider than they are tall.
  const flatten = 1.35;

  const density = new Float32Array(width * height);
  for (let py = 0; py < height; py++) {
    const y = py * scale * flatten;
    for (let px = 0; px < width; px++) {
      const x = px * scale;
      // A slight bend keeps the puffs from looking like perfect circles.
      const bx = x + (noise(grid, x * 4 + 5, y * 4 + 9, cells * 4) - 0.5) * 0.16;
      const by = y + (noise(grid, x * 4 + 31, y * 4 + 47, cells * 4) - 0.5) * 0.16;
      const mass = noise(grid, x + 13, y + 3, cells) * 0.65 + noise(grid, x * 2 + 19, y * 2 + 23, cells * 2) * 0.35;
      const billows =
        puffs(grid, bx * 2, by * 2, cells * 2) * 0.52 +
        puffs(grid, bx * 5, by * 5 + 40, cells * 5) * 0.28 +
        puffs(grid, bx * 11, by * 11 + 80, cells * 11) * 0.13 +
        noise(grid, x * 24, y * 24, cells * 24) * 0.07;
      density[py * width + px] = mass * 0.55 + billows * 0.45;
    }
  }

  const pixels = new Uint8ClampedArray(width * height * 4);
  const edge = 0.74 - coverage * 0.48;
  const near = Math.max(1, Math.round(height / 60));
  const far = near * 5;
  for (let py = 0; py < height; py++) {
    // The threshold rises near the end of the band, so clouds shrink away rather than fade.
    const from = edge + smoothstep(reach * 0.5, reach, py / height) * 0.35;
    for (let px = 0; px < width; px++) {
      const i = py * width + px;
      const here = density[i]!;
      const alpha = smoothstep(from, from + 0.13, here);
      if (alpha === 0) continue;
      // Light comes from above: a point is bright if there's less cloud over it.
      const above = here - density[Math.max(0, py - near) * width + px]!;
      const wellAbove = here - density[Math.max(0, py - far) * width + px]!;
      const light = Math.min(1, Math.max(0, 0.5 + above * 1.3 + wellAbove * 2.1));
      const at = i * 4;
      for (let c = 0; c < 3; c++) pixels[at + c] = shade[c]! + (lit[c]! - shade[c]!) * light;
      pixels[at + 3] = alpha * 255;
    }
  }
  return pixels;
}
