import { createCanvas } from "@napi-rs/canvas";
import { expect, it } from "vitest";
import atlas from "../../src/lib/thermal-font.json";
import { thermalFont } from "../../src/lib/thermal-font";
import { render, type Element } from "../../src/lib/render";
import { defaults, preferences } from "../../src/lib/letters";
import { noteSample } from "../../src/lib/calibration";

const canvas = () => createCanvas(1, 1) as unknown as HTMLCanvasElement;
it("gives each printed glyph dot at least one solid 2×2 neighborhood", () => {
  for (const strike of Object.values(atlas)) {
    expect(strike.I).not.toEqual(strike.l);
    for (const [c, encoded] of Object.entries(strike)) {
      const [width, height, , ...bytes] = Buffer.from(encoded, "base64");
      const dot = (x: number, y: number) => {
        const i = y * width + x;
        return (
          x >= 0 &&
          x < width &&
          y >= 0 &&
          y < height &&
          !!(bytes[i >> 3] & (1 << (i % 8)))
        );
      };
      let ink = 0;
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          if (!dot(x, y)) continue;
          ink++;
          const solid = [-1, 1].some((dx) =>
            [-1, 1].some(
              (dy) => dot(x + dx, y) && dot(x, y + dy) && dot(x + dx, y + dy),
            ),
          );
          if (!solid)
            throw Error(`Unsupported single dot in ${c} at ${x},${y}`);
        }
      expect(ink).toBeGreaterThan(0);
    }
  }
});

it("measures and draws the same whole dots at all depths and in both raster formats", () => {
  const value = "Café · 203 dpi!";
  const font = thermalFont(24, false);
  expect(font.supports(value)).toBe(true);
  expect(font.supports("नमस्ते")).toBe(false);
  const draw = (
    depth: number,
    nativeGray: boolean,
    element: Element,
    thermal = true,
  ) => {
    const c = canvas();
    render(
      c,
      { version: 1, border: false, elements: [element] },
      { ...defaults, depth, nativeGray, thermal },
    );
    return c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  };
  const block: Element = { kind: "text", value, align: "center" };
  const a = draw(1, false, block);
  expect(draw(7, true, block).every((v, i) => v === a[i])).toBe(true);
  const xs = Array.from({ length: a.length / 4 }, (_, i) => i)
    .filter((i) => !a[4 * i])
    .map((i) => i % 384);
  expect(Math.min(...xs)).toBe(Math.floor((384 - font.measure(value)) / 2));
  expect(Math.max(...xs) - Math.min(...xs) + 1).toBe(font.measure(value));
  const signature: Element = { kind: "text", face: "Handwritten", value };
  const before = draw(4, false, signature, false);
  expect(draw(4, false, signature).every((v, i) => v === before[i])).toBe(true);
  expect(
    draw(4, false, { ...block, value: "W".repeat(100) }).length,
  ).toBeGreaterThan(a.length);
});

it("keeps prior preferences and uses the selected weight for the note sample", () => {
  expect(
    preferences.parse({ ...defaults, thermal: undefined, crisp: true }).thermal,
  ).toBe(false);
  const regular = noteSample(canvas(), true, false);
  const bold = noteSample(canvas(), true, true);
  expect(regular.height).toBe(120);
  const dots = (data: Uint8Array) =>
    Array.from(data).reduce(
      (n, b) => n + b.toString(2).replaceAll("0", "").length,
      0,
    );
  expect(dots(bold.bytes)).toBeGreaterThan(dots(regular.bytes));
});
