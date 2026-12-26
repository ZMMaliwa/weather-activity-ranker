import { useEffect, useRef } from "react";
import { type CloudLook, paintClouds, type Rgb } from "../clouds.ts";

/** Small on purpose: clouds are soft, and a layer paints in about a tenth of a second. */
const SKY = { width: 800, height: 450 };
const CARD = { width: 340, height: 120 };

/** Far clouds are small, faint and slow. Near ones are large and move faster. */
const LAYERS = [
  { name: "far", cells: 6, seed: 11, coverage: -0.06 },
  { name: "near", cells: 3, seed: 42, coverage: 0 },
] as const;

function CloudLayer({ name, look, size = SKY }: { name: string; look: CloudLook; size?: typeof SKY }) {
  const { width, height } = size;
  const canvas = useRef<HTMLCanvasElement>(null);
  const { coverage, cells, seed, reach } = look;
  const lit = look.lit.join();
  const shade = look.shade.join();

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const rgb = (text: string) => text.split(",").map(Number) as Rgb;
    const pixels = paintClouds(width, height, { coverage, cells, seed, reach, lit: rgb(lit), shade: rgb(shade) });
    const image = new ImageData(pixels, width, height);
    // Two copies side by side, so the layer can slide by one and start again unseen.
    context.putImageData(image, 0, 0);
    context.putImageData(image, width, 0);
  }, [width, height, coverage, cells, seed, reach, lit, shade]);

  return <canvas ref={canvas} width={width * 2} height={height} className={`clouds clouds-${name}`} />;
}

interface CloudsProps {
  coverage: number;
  lit: Rgb;
  shade: Rgb;
}

export function Clouds({ coverage, lit, shade }: CloudsProps) {
  if (coverage === 0) return null;
  // Scattered clouds stay high, clear of the cards. An overcast sky goes all the way down.
  const reach = coverage < 0.5 ? 0.75 : 1.6;
  return LAYERS.map((layer) => (
    <CloudLayer
      key={layer.name}
      name={layer.name}
      look={{ cells: layer.cells, seed: layer.seed, coverage: coverage + layer.coverage, lit, shade, reach }}
    />
  ));
}

/** The same clouds in one small, still layer, for a card in the list of places. */
export function CardClouds({ coverage, lit, shade }: CloudsProps) {
  if (coverage === 0) return null;
  return <CloudLayer name="card" size={CARD} look={{ cells: 2, seed: 42, coverage, lit, shade, reach: 1.6 }} />;
}
