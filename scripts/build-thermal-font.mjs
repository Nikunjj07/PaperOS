// Regenerate with `node scripts/build-thermal-font.mjs` from the repo root.
// Derived from DM Sans Semibold, SIL OFL 1.1 (public/fonts/dm-sans-OFL.txt).
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";

if (
  !GlobalFonts.registerFromPath(
    "public/fonts/dm-sans-latin-600-normal.woff2",
    "Print Sans",
  )
)
  throw Error("Missing print font");
const side = 64;
const ctx = createCanvas(side, side).getContext("2d");
const range = (a, b) =>
  Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i)).join(
    "",
  );
const alphabet =
  range(33, 126) + range(161, 172) + range(174, 255) + "‘’“”–—…•€ŒœŸŠšŽž";

function glyph(ch, size) {
  ctx.clearRect(0, 0, side, side);
  ctx.font = `${size}px "Print Sans"`;
  ctx.fillText(ch, 8, 36);
  const data = ctx.getImageData(0, 0, side, side).data;
  const coverage = Uint8Array.from(
    { length: side * side },
    (_, i) => data[4 * i + 3],
  );
  const mask = new Set();
  const square = [0, 1, side, side + 1];
  // Cover each ink dot by the 2x2 square that overlaps the most source
  // ink. Thin diagonals get support without dilating the whole outline.
  for (let i = 0; i < coverage.length; i++) {
    if (coverage[i] < 112) continue;
    let best = 0,
      score = -1;
    for (const offset of square) {
      const start = i - offset;
      const value = square.reduce((sum, k) => sum + coverage[start + k], 0);
      if (value > score) {
        score = value;
        best = start;
      }
    }
    for (const k of square) mask.add(best + k);
  }
  if (!mask.size) throw Error(`Missing glyph: ${ch}`);
  // Separate uppercase I from lowercase l on the small receipt grid.
  if (ch === "I") {
    const first = Math.min(...mask);
    const last = Math.max(...mask);
    const stem = (last % side) - (first % side) + 1;
    for (const start of [first, last - stem + 1 - side]) {
      for (let dx = -2; dx < stem + 2; dx++) {
        mask.add(start + dx);
        mask.add(start + side + dx);
      }
    }
  }
  const xs = [...mask].map((i) => i % side);
  const left = Math.min(...xs),
    width = Math.max(...xs) - left + 1;
  const top = Math.floor(Math.min(...mask) / side);
  const height = Math.floor(Math.max(...mask) / side) - top + 1;
  if (top < 36 - size || top + height > 36 + Math.ceil(size * 0.4))
    throw Error(`Line overflow: ${ch}`);
  const bytes = Buffer.alloc(3 + Math.ceil((width * height) / 8));
  bytes.set([width, height, top + size - 36]);
  for (const i of mask) {
    const j = (Math.floor(i / side) - top) * width + ((i % side) - left);
    bytes[3 + (j >> 3)] |= 1 << (j % 8);
  }
  return bytes.toString("base64");
}

const atlas = Object.fromEntries(
  [20, 24, 30].map((size) => [
    size,
    Object.fromEntries([...alphabet].map((ch) => [ch, glyph(ch, size)])),
  ]),
);
writeFileSync(
  "src/lib/thermal-font.json",
  JSON.stringify(atlas, null, 2) + "\n",
);
