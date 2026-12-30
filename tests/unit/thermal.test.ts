import { expect, it } from "vitest";
import { createCanvas } from "@napi-rs/canvas";
import jsQR from "jsqr";
import { comparison, noteSample } from "../../src/lib/calibration";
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
  printable,
  submission,
  musicURL,
  defaults,
  preferences,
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
  const bytes = job(b);
  expect(bytes.slice(9, 19)).toEqual(frame(0xaf, [0x88, 0x13]));
  expect([...bytes.slice(37, 43)]).toEqual([81, 120, 162, 0, 48, 0]);
  expect(bytes.length).toBe(37 + 112 + 39);
  for (let i = 1; i <= 3; i++)
    expect(bytes.slice(-10 * i).slice(0, 10)).toEqual(frame(0xa1, [48, 0]));
  expect(() => job({ ...b, height: 1 })).toThrow();
});
it("changes only the BE command and its checksum for the hardware note trial", () => {
  const bitmap = noteSample(createCanvas(1, 1) as unknown as HTMLCanvasElement);
  const text = job(bitmap, "text");
  const image = job(bitmap);
  expect(text.slice(9, 19)).toEqual(frame(0xaf, [0x88, 0x13]));
  expect([...text.slice(19, 28)]).toEqual([81, 120, 190, 0, 1, 0, 1, 7, 255]);
  expect(image.slice(19, 28)).toEqual(frame(0xbe, [0]));
  expect(text.slice(28, 37)).toEqual(frame(0xbd, [10]));
  expect(text.every((b, i) => b === image[i] || i === 25 || i === 26)).toBe(
    true,
  );
  expect(() =>
    job({ ...bitmap, height: 121, bytes: new Uint8Array(121 * 48) }, "text"),
  ).toThrow(/short note/);
});
it("keeps all seven depth samples on one normal-energy job", () => {
  const canvas = () => createCanvas(1, 1) as unknown as HTMLCanvasElement;
  const bitmap = comparison(canvas(), canvas(), defaults);
  expect(bitmap.height).toBe(338);
  expect(job(bitmap).slice(9, 19)).toEqual(frame(0xaf, [0x88, 0x13]));
  expect(preferences.parse({ ...defaults, density: "dark" })).toEqual(defaults);
  for (const opts of [
    { depth: 8 },
    { depth: 0 },
    { printType: "auto" },
    { contrast: 999 },
    { sharpness: -1 },
  ]) {
    expect(preferences.safeParse({ ...defaults, ...opts }).success).toBe(false);
  }
});
it("darkens midtones and strengthens lettering while leaving QR pixels intact", () => {
  const levels = Array.from({ length: 7 }, (_, i) => {
    const a = new Uint8ClampedArray(128 * 64 * 4).fill(145);
    for (let i = 3; i < a.length; i += 4) a[i] = 255;
    mono(a, 128, "floyd", { ...defaults, depth: i + 1 });
    return a.filter((x) => x === 0).length;
  });
  expect(levels.every((n, i) => !i || n > levels[i - 1])).toBe(true);
  const make = (bold: boolean, qr: boolean) =>
    render(
      createCanvas(1, 1) as unknown as HTMLCanvasElement,
      {
        version: 1,
        border: false,
        elements: [
          qr
            ? { kind: "qr", url: "https://example.org" }
            : { kind: "text", value: "Letter" },
        ],
      },
      {
        ...defaults,
        depth: bold ? 7 : 1,
        printType: bold ? "text" : "image",
        bold,
        sharpness: 100,
      },
    );
  expect(make(true, true).bytes).toEqual(make(false, true).bytes);
  const dots = (bold: boolean) =>
    Array.from(make(bold, false).bytes).reduce(
      (count, b) => count + b.toString(2).replaceAll("0", "").length,
      0,
    );
  expect(dots(true)).toBeGreaterThan(dots(false));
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
it("validates Music Memories and decodes the printed track link", async () => {
  const url = "https://open.spotify.com/track/" + "a".repeat(22);
  const receipt = {
    dedication: "For Jo",
    memory: "Last train home",
    place: "Lisbon",
    day: "2025-09-19",
  };
  const track = {
    ...fresh("Music"),
    title: "Example",
    artist: "Duo",
    url,
    receipt,
  };
  const data = { ...draft("Music"), blocks: [track] };
  for (const invalid of [
    { day: "2025-02-30" },
    { memory: "x".repeat(241) },
    { dedication: "x".repeat(151) },
  ])
    expect(
      submission.safeParse({
        ...data,
        blocks: [{ ...track, receipt: { ...receipt, ...invalid } }],
      }).success,
    ).toBe(false);
  expect(submission.safeParse({ ...data, format: "Surprise" }).success).toBe(
    false,
  );
  const doc = await printable(
    submission.parse(data),
    async () => createCanvas(1, 1),
    "2026-12-30",
  );
  const values = doc.elements
    .filter((e) => e.kind === "text")
    .map((e) => e.value);
  expect(values).toEqual(
    expect.arrayContaining([
      "MUSIC MEMORIES",
      "For Jo",
      "2025-09-19 · Lisbon",
      "Last train home",
    ]),
  );
  const c = createCanvas(1, 1);
  render(c as unknown as HTMLCanvasElement, doc, defaults);
  expect(
    jsQR(
      c.getContext("2d").getImageData(0, 0, 384, c.height).data,
      384,
      c.height,
    )?.data,
  ).toBe(url);
});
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
