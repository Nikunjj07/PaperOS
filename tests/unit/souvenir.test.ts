import { it, expect } from "vitest";
import sharp from "sharp";
import {
  draft,
  fresh,
  submission,
  printable,
  coordinates,
  templates,
} from "../../src/lib/letters";
import { send, hydrate } from "../../src/lib/media";
import type { Backend } from "../../src/lib/server";
import { findPlaces } from "../../src/lib/street-map";

it("supports exactly three souvenir templates and validates coordinates", async () => {
  expect(templates).toEqual([
    "Classic Souvenir",
    "Map Poster",
    "Memory Postcard",
  ]);
  expect(coordinates(-12.25, -0.2)).toBe("12.2500° S   0.2000° W");
  expect(
    await findPlaces("26.91244, 75.7873", new AbortController().signal),
  ).toEqual([{ lat: 26.9124, lon: 75.7873, name: "" }]);
  const block = {
    ...fresh("Souvenir"),
    image: "data:image/png;base64,iVBORw0KGgo=",
    location: "Example",
  };
  const parse = (fields: object) =>
    submission.safeParse({
      ...draft("Souvenir"),
      blocks: [{ ...block, ...fields }],
    }).success;
  expect(parse({})).toBe(true);
  for (const template of templates) {
    const photo = template === "Memory Postcard" ? block.image : "";
    const letter = submission.parse({
      ...draft("Souvenir"),
      blocks: [{ ...block, template, photo }],
    });
    const doc = await printable(
      letter,
      async () => ({ width: 384, height: 288 }),
      "2026-12-31",
    );
    expect(doc.elements.some((e) => e.kind === "image" && e.ink)).toBe(true);
    expect(JSON.stringify(doc.elements)).not.toMatch(/openstreetmap/i);
  }
  for (const invalid of [
    { template: "Other" },
    { template: "Memory Postcard" },
    { template: "Map Poster", text: "hidden" },
    { lat: 86 },
    { lon: 181 },
    { day: "2026-02-30" },
  ])
    expect(parse(invalid)).toBe(false);
});

it("stores the photo and map privately and restores both for the handwritten postcard", async () => {
  const png = async (height: number) =>
    "data:image/png;base64," +
    (
      await sharp({
        create: { width: 384, height, channels: 3, background: "#bdbdbd" },
      })
        .png()
        .toBuffer()
    ).toString("base64");
  const block = {
    ...fresh("Souvenir"),
    template: "Memory Postcard",
    image: await png(144),
    photo: await png(300),
    location: "Test",
    text: "Hello",
  };
  const files = new Map<string, Buffer>();
  let stored = "";
  const db = {
    owner: crypto.randomUUID(),
    limit: 10,
    op: async (action: string, args: { content: unknown }) => {
      if (action === "reserve") return { settings: {}, stale: [] };
      if (action === "send") stored = JSON.stringify(args.content);
      return {};
    },
    storage: {
      upload: async (path: string, data: Buffer) => {
        files.set(path, data);
        return {};
      },
      download: async (path: string) => ({
        data: { arrayBuffer: async () => files.get(path)! },
      }),
    },
  } as unknown as Backend;
  await send(
    db,
    {
      key: crypto.randomUUID(),
      letter: { ...draft("Souvenir"), blocks: [block] },
    },
    "fixture",
    "a".repeat(64),
  );
  expect(files.size).toBe(2);
  expect(stored).not.toContain("base64");
  const { content } = await hydrate(db, { content: JSON.parse(stored) });
  const doc = await printable(
    content,
    async (url) => {
      const { width, height } = await sharp(
        Buffer.from(url.split(",")[1], "base64"),
      ).metadata();
      return { width, height };
    },
    "2026-12-30",
  );
  expect(
    doc.elements
      .filter((e) => e.kind === "image")
      .map((e) => [e.source.height, e.ink]),
  ).toEqual([
    [300, undefined],
    [144, true],
  ]);
  expect(doc.elements).toContainEqual({
    kind: "text",
    value: "Hello",
    face: "Handwritten",
  });
});
