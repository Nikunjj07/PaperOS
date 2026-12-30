import { lzo1xCompress, lzo1xDecompress } from "lzo1x";
import type { GrayBitmap } from "./render";

const stride = 192;
const lead = 16 * stride;
const chunkSize = 20 * stride;
const le16 = (n: number) => [n & 255, n >> 8];

export function grayEnergy(depth: number) {
  if (!Number.isInteger(depth) || depth < 1 || depth > 7)
    throw Error("Invalid grayscale depth.");
  // Android-derived SC03h grayscale profile: 15% of 4100 per step.
  return 4100 + 615 * (depth - 4);
}

// Each independently compressed block has its own two little-endian lengths.
// Throttle by decoded rows, never by compressed wire size.
export function grayBlocks({ width, height, bytes }: GrayBitmap) {
  if (
    width !== 384 ||
    !Number.isInteger(height) ||
    height < 1 ||
    height > 3200 ||
    bytes.length !== height * stride
  )
    throw Error("Invalid grayscale bitmap.");
  const stream = new Uint8Array(lead + bytes.length);
  stream.set(bytes, lead);
  const blocks = [];
  for (let offset = 0; offset < stream.length; offset += chunkSize) {
    const raw = stream.subarray(offset, offset + chunkSize);
    const compressed = lzo1xCompress(raw);
    const check = lzo1xDecompress(compressed, raw.length);
    if (check.length !== raw.length || !raw.every((v, i) => v === check[i]))
      throw Error("Grayscale compression check failed.");
    const payload = Uint8Array.from([
      ...le16(raw.length),
      ...le16(compressed.length),
      ...compressed,
    ]);
    let darkness = 0;
    for (const b of raw) darkness += (b & 15) + (b >> 4);
    blocks.push({ payload, pause: darkness > 15 * raw.length ? 650 : 300 });
  }
  return blocks;
}

// Short fixed pattern: 16 blank lead rows + 44 test rows = 3 whole CF blocks.
export function graySample(depth: number): GrayBitmap {
  grayEnergy(depth);
  const bytes = new Uint8Array(44 * stride);
  for (let y = 10; y < 34; y++) {
    for (let i = 0; i < 16; i++) {
      const start = y * stride + 16 + 10 * i;
      bytes.fill((15 - i) * 17, start, start + 8);
    }
  }
  return { width: 384, height: 44, format: "gray16", depth, bytes };
}
