import { it, expect } from "vitest";
import { createCanvas } from "@napi-rs/canvas";
import { lzo1xDecompress } from "lzo1x";
import jsQR from "jsqr";
import { grayBlocks, grayEnergy, graySample } from "../../src/lib/gray";
import { crc, frame, grayJob } from "../../src/lib/printer";
import { defaults } from "../../src/lib/letters";
import { qualityMarks } from "../../src/lib/calibration";
import { packGray, render } from "../../src/lib/render";

it("sends the seven Android reference AF values and rejects other levels", () => {
  const levels = [2255, 2870, 3485, 4100, 4715, 5330, 5945];
  levels.forEach((energy, i) => {
    expect(grayEnergy(i + 1)).toBe(energy);
    expect(grayJob(graySample(i + 1))[0].data).toEqual(
      frame(0xaf, [energy & 255, energy >> 8]),
    );
  });
  for (const d of [0, 8, 4.5, NaN, Infinity])
    expect(() => grayEnergy(d)).toThrow();
  expect(() => grayBlocks({ ...graySample(4), height: 45 })).toThrow();
  expect(() => grayBlocks({ ...graySample(4), width: 383 })).toThrow();
  expect(() => grayBlocks({ ...graySample(4), height: 3201 })).toThrow();
});
it("keeps native photo and text pixels stable across hardware levels", () => {
  const image = createCanvas(360, 12);
  const ctx = image.getContext("2d");
  ctx.fillStyle = "#999";
  ctx.fillRect(0, 0, 360, 12);
  const draw = (depth: number) =>
    render(
      createCanvas(1, 1) as unknown as HTMLCanvasElement,
      {
        version: 1,
        border: false,
        elements: [
          { kind: "text", value: "Same dots" },
          { kind: "image", source: image },
        ],
      },
      { ...defaults, nativeGray: true, depth },
    ).bytes;
  expect(draw(7)).toEqual(draw(4));
  expect(draw(1)).toEqual(draw(4));
});
it("preserves solid controls and lines across grayscale block boundaries", () => {
  const canvas = () => createCanvas(1, 1) as unknown as HTMLCanvasElement;
  const padding = 12;
  const source = qualityMarks(canvas(), padding);
  const { bytes } = render(
    canvas(),
    {
      version: 1,
      border: false,
      elements: [{ kind: "image", source, ink: true }],
    },
    {
      ...defaults,
      padding,
      nativeGray: true,
      depth: 7,
      contrast: 75,
      sharpness: 100,
    },
  );
  const dot = (x: number, y: number) =>
    (bytes[(y + padding) * 192 + ((x + padding) >> 1)] >> (4 * (x % 2))) & 15;
  for (let y = 0; y < 48; y++) {
    for (const x of [0, 179, 358]) expect(dot(x, y)).toBe(15);
    if (y >= 16 && y < 32) {
      for (const start of [10, 154, 334])
        for (let i = 0; i < 16; i++) expect(dot(start + i, y)).toBe(15);
      expect(dot(100, y)).toBe(0);
    }
  }
});
it("uses first pixel low, 15 black, 0 white, with 192 bytes per row", () => {
  const pixels = new Uint8ClampedArray(384 * 2 * 4).fill(255);
  pixels[0] = 0;
  pixels[4 * 383] = 0;
  pixels[4 * 384] = 17;
  pixels[4 * 385] = 34;
  const bitmap = packGray(pixels, 3);
  expect(bitmap.bytes.length).toBe(384);
  expect([
    bitmap.bytes[0],
    bitmap.bytes[1],
    bitmap.bytes[191],
    bitmap.bytes[192],
  ]).toEqual([15, 0, 240, 0xde]);
});
it("builds full and partial LZO blocks with LE lengths, CRC, speed and feed", () => {
  const sample = graySample(4);
  expect(sample.bytes[10 * 192 + 16]).toBe(255);
  expect(sample.bytes[10 * 192 + 166]).toBe(0);
  const bytes = Uint8Array.from(
    { length: 192 * 45 },
    (_, i) => (i * 139 + (i >> 3)) & 255,
  );
  const packets = grayJob({ ...sample, bytes, height: 45 });
  expect(packets[0].data).toEqual(frame(0xaf, [4, 16]));
  expect(packets[1].data).toEqual(frame(0xbe, [0, 1]));
  const parts = packets.slice(2, -3);
  expect(parts.length).toBe(4);
  const restored: number[] = [];
  parts.forEach(({ data }, i) => {
    if (i) expect(data.slice(0, 9)).toEqual(frame(0xbd, [40]));
    const cf = data.slice(i ? 9 : 0);
    expect([...cf.slice(0, 4)]).toEqual([81, 120, 207, 0]);
    const view = new DataView(cf.buffer);
    expect(view.getUint16(4, true)).toBe(cf.length - 8);
    expect(view.getUint16(6, true)).toBe(i === 3 ? 192 : 3840);
    expect(view.getUint16(8, true)).toBe(cf.length - 12);
    expect(cf.at(-2)).toBe(crc(cf.slice(6, -2)));
    expect(cf.at(-1)).toBe(255);
    restored.push(
      ...lzo1xDecompress(cf.slice(10, -2), view.getUint16(6, true)),
    );
  });
  expect(restored.slice(0, 3072).every((v) => v === 0)).toBe(true);
  expect(Uint8Array.from(restored.slice(3072))).toEqual(bytes);
  for (const tail of packets.slice(-3))
    expect(tail.data).toEqual(frame(0xa1, [48, 0]));
});
it("matches the uncompressed preview, retains 16 shades and keeps QR codes readable", () => {
  const c = createCanvas(1, 1);
  const image = createCanvas(360, 30);
  const source = image.getContext("2d");
  for (let n = 0; n < 16; n++) {
    const v = n * 17;
    source.fillStyle = `rgb(${v},${v},${v})`;
    source.fillRect(n * 22, 0, 22, 30);
  }
  const url = "https://example.org/";
  const bitmap = render(
    c as unknown as HTMLCanvasElement,
    {
      version: 1,
      border: false,
      elements: [
        { kind: "image", source: image },
        { kind: "qr", url },
      ],
    },
    { ...defaults, nativeGray: true },
  );
  expect(bitmap.format).toBe("gray16");
  const pixels = c.getContext("2d").getImageData(0, 0, 384, c.height).data;
  const shades = new Set<number>();
  const decoded = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < 384 * c.height; i++) {
    const value = (15 - ((bitmap.bytes[i >> 1] >> ((i % 2) * 4)) & 15)) * 17;
    shades.add(value);
    decoded.fill(value, i * 4, i * 4 + 3);
    decoded[i * 4 + 3] = 255;
  }
  expect(shades.size).toBe(16);
  expect(decoded.every((v, i) => v === pixels[i])).toBe(true);
  expect(jsQR(decoded, 384, c.height)?.data).toBe(url);
  const text = render(
    c as unknown as HTMLCanvasElement,
    { version: 1, border: false, elements: [{ kind: "image", source: image }] },
    { ...defaults, nativeGray: true, printType: "text" },
  );
  expect(text.bytes.length).toBe(48 * text.height);
});
