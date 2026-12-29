import { expect, it } from "vitest";
import { createCanvas } from "@napi-rs/canvas";
import jsQR from "jsqr";
import {
  render,
  pack,
  mono,
  wrap,
  scaledHeight,
  qrLayout,
  lengthMM,
} from "../../src/lib/render";
import {
  crc,
  frame,
  job,
  Replies,
  supported,
  bounded,
} from "../../src/lib/printer";
import {
  draft,
  submission,
  musicURL,
  defaults,
  fresh,
} from "../../src/lib/letters";
it("encodes NuPrint status, checksum, feed and black LSB pixels", () => {
  expect(crc(new TextEncoder().encode("123456789"))).toBe(244);
  expect([...frame(161, [48, 0])]).toEqual([
    81, 120, 161, 0, 2, 0, 48, 0, 249, 255,
  ]);
  const data = new Uint8ClampedArray(384 * 8).fill(255);
  for (const i of [0, 7, 8, 383, 385]) data[i * 4] = 0;
  const b = pack(data);
  expect(b.bytes).toHaveLength(96);
  expect([b.bytes[0], b.bytes[1], b.bytes[47], b.bytes[48]]).toEqual([
    129, 1, 128, 2,
  ]);
  const bytes = job(b, "normal");
  expect([...bytes.slice(37, 43)]).toEqual([81, 120, 162, 0, 48, 0]);
  expect(bytes.length).toBe(37 + 112 + 29);
  expect(() => job({ ...b, height: 1 }, "light")).toThrow();
});
it("checks model, fragmented status, corrupt frames and timeout", async () => {
  expect(
    ["SC03h-F43F", "SC03h-0000", "SC03H-0000", "GB01"].map(supported),
  ).toEqual([true, true, false, false]);
  const r = new Replies();
  r.accept(Uint8Array.of(81, 120, 163, 1));
  r.accept(
    Uint8Array.of(
      3,
      0,
      0,
      18,
      39,
      136,
      255,
      81,
      120,
      174,
      1,
      1,
      0,
      16,
      112,
      255,
    ),
  );
  expect(r.status).toBe(0);
  expect(r.paused).toBe(true);
  r.accept(Uint8Array.of(81, 120, 174, 1, 1, 0, 0, 1, 255));
  expect(r.paused).toBe(true);
  await expect(bounded(new Promise(() => {}), 5)).rejects.toThrow();
});
it("wraps words, blanks and graphemes", () => {
  expect(wrap("a bb\n\nabcdef", 3, (s) => s.length)).toEqual([
    "a",
    "bb",
    "",
    "abc",
    "def",
  ]);
  expect(
    scaledHeight({ width: 720, height: 400 }, 384 - 2 * defaults.padding),
  ).toBe(200);
  expect(lengthMM(1600)).toBe(200);
});
it.each(["atkinson", "floyd", "threshold"] as const)(
  "converts transparent gray with %s",
  (m) => {
    const a = new Uint8ClampedArray(256).fill(134);
    for (let i = 3; i < 256; i += 4) a[i] = 255;
    a[3] = 0;
    mono(a, 8, m);
    expect(a[0]).toBe(255);
    expect(a[4]).toBe(0);
    expect(a.filter((x, i) => i % 4 === 0 && x === 255).length > 1).toBe(
      m !== "threshold",
    );
  },
);
it("decodes composed QR at integer scale and enforces height", () => {
  const c = createCanvas(1, 1),
    url = "https://youtu.be/abcdefghijk";
  const canvas = c as unknown as HTMLCanvasElement;
  const b = render(
    canvas,
    { version: 1, border: false, elements: [{ kind: "qr", url }] },
    defaults,
  );
  expect(b.width).toBe(384);
  expect(b.height).toBe(qrLayout(url, 360).size + 24);
  expect(
    jsQR(
      c.getContext("2d").getImageData(0, 0, 384, b.height).data,
      384,
      b.height,
    )?.data,
  ).toBe(url);
  expect(() =>
    render(
      canvas,
      {
        version: 1,
        border: false,
        elements: [{ kind: "text", value: "x\n".repeat(60) }],
      },
      defaults,
    ),
  ).toThrow(/Shorten/);
});
it("rejects invalid types, schedules, URLs, lengths and media", () => {
  const l = draft("Letter");
  expect(submission.safeParse(l).success).toBe(false);
  Object.assign(l.blocks[0], { text: "👩‍💻".repeat(500) });
  expect(submission.parse(l).sender).toBe("");
  for (const scheduled of ["invalid", "2020-01-01T00:00:00Z"])
    expect(submission.safeParse({ ...l, scheduled }).success).toBe(false);
  expect(
    submission.safeParse({ ...l, scheduled: "2099-01-01T00:00:00Z" }).success,
  ).toBe(true);
  expect(
    submission.safeParse({
      ...l,
      format: "Surprise",
      blocks: [...l.blocks, ...l.blocks],
    }).success,
  ).toBe(false);
  for (const b of [
    { ...l.blocks[0], text: "a".repeat(501) },
    { kind: "Unknown" },
    { ...fresh("Photograph"), image: "data:image/svg+xml,xxx" },
  ])
    expect(
      submission.safeParse({ ...l, format: "Surprise", blocks: [b] }).success,
    ).toBe(false);
  expect(musicURL("https://youtube.com.bad.com/watch?v=abcdefghijk")).toBe(
    false,
  );
});
