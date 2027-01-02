import { z } from "zod";
import { newspaperBlock, privatePaper } from "./newspaper";
import {
  units,
  render,
  fonts,
  tuning,
  type Printable,
  type Element,
  stationeryStyles,
  borderStyles,
} from "./render";
export const formats = [
  "Letter",
  "Photograph",
  "Doodle",
  "Postcard",
  "Music",
  "Surprise",
] as const;
const storedFormats = [
  ...formats,
  "Souvenir",
  "Planetarium",
  "Comic",
  "Newspaper",
] as const;
export const istMinutes = 330;
export function skyTimeIST(date: Date) {
  const local = new Date(+date + istMinutes * 60000).toISOString();
  return {
    day: local.slice(0, 10),
    clock: local.slice(11, 16),
    offset: istMinutes,
  };
}
export const skyTemplates = [
  "Star Map",
  "Moon Memory",
  "Solar System Snapshot",
] as const;
export type Format = (typeof storedFormats)[number];
export const templates = [
  "Classic Souvenir",
  "Map Poster",
  "Memory Postcard",
] as const;
export const limits = {
  text: 500,
  caption: 100,
  postcard: 200,
  sender: 30,
  lyrics: 150,
  message: 150,
  memory: 240,
  location: 60,
  signature: 50,
  occasion: 60,
  title: 80,
  artist: 80,
  details: 120,
  blocks: 8,
  media: 3,
};
export const preferences = z
  .strictObject({
    accepting: z.boolean(),
    effects: z.boolean(),
    maxHeight: z.int().min(600).max(3200),
    padding: z.int().min(8).max(32),
    dithering: z.enum(["atkinson", "floyd", "threshold"]),
    printType: z.enum(["text", "image"]),
    nativeGray: z.boolean().default(false),
    depth: z.int().min(1).max(7),
    bold: z.boolean(),
    crisp: z.boolean().default(false),
    thermal: z.boolean().default(false),
    contrast: z.int().min(75).max(150),
    sharpness: z.int().min(0).max(100),
    // Accept old mailbox rows, but never forward legacy energy presets.
    density: z.enum(["normal", "light", "dark"]).optional(),
  })
  .transform((value) => {
    delete value.density;
    return value;
  });
export type Preferences = z.infer<typeof preferences>;
export const defaults: Preferences = {
  accepting: true,
  effects: true,
  maxHeight: 1600,
  padding: 12,
  dithering: "atkinson",
  ...tuning,
};
export function musicURL(s: string) {
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return false;
    const path = u.pathname;
    switch (u.hostname) {
      case "open.spotify.com":
        return /^\/(intl-[a-z]+\/)?(track|album|playlist)\/[\w-]+\/?$/.test(
          path,
        );
      case "music.apple.com":
        return /^\/([a-z]{2}\/)?(album|song|playlist)\/.+/.test(path);
      case "youtu.be":
        return /^\/[\w-]{11}\/?$/.test(path);
      case "www.youtube.com":
      case "music.youtube.com":
      case "youtube.com":
      case "m.youtube.com":
        return (
          (path === "/watch" &&
            /^[\w-]{11}$/.test(u.searchParams.get("v") ?? "")) ||
          /^\/shorts\/[\w-]{11}$/.test(path)
        );
    }
  } catch {
    return false;
  }
  return false;
}
const field = (n: number) =>
  z
    .string()
    .max(n * 16)
    .refine((v) => units(v).length <= n, `Use at most ${n} characters.`);
const required = (n: number) =>
  field(n).refine((v) => !!v.trim(), "Add the missing text.");
const media = z
  .string()
  .max(1200000, "Image too large. Use a smaller crop.")
  .regex(
    /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/,
    "Add an image or drawing.",
  );
const caption = field(limits.caption);
const appearance = z.strictObject({
  dark: z.boolean(),
  lines: z.boolean(),
  names: z.boolean(),
  grid: z.boolean(),
  compass: z.boolean(),
  planets: z.boolean(),
  stars: z.boolean(),
  density: z.int().min(1).max(3),
  planetNames: z.boolean(),
});
export type Appearance = z.infer<typeof appearance>;
export const skyDefaults: Appearance = {
  dark: false,
  lines: true,
  names: true,
  grid: true,
  compass: true,
  planets: false,
  stars: false,
  density: 2,
  planetNames: false,
};
const block = z.discriminatedUnion("kind", [
  newspaperBlock,
  z.strictObject({
    kind: z.literal("Comic"),
    num: z.int().positive().max(1000000),
    title: required(120),
    alt: field(500),
    includeAlt: z.boolean(),
    image: media,
    proof: z.string().regex(/^[a-f0-9]{64}$/),
    message: field(limits.message),
  }),
  z.strictObject({
    kind: z.literal("Planetarium"),
    template: z.enum(skyTemplates),
    appearance: appearance.optional(),
    day: z.iso
      .date("Choose a date.")
      .refine(
        (day) => day >= "1900-01-01" && day <= "2100-12-31",
        "Choose a year from 1900 to 2100.",
      ),
    clock: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time."),
    offset: z.int().min(-720).max(840).multipleOf(15),
    location: field(limits.location),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    text: field(limits.message),
  }),
  z.strictObject({
    kind: z.literal("Souvenir"),
    template: z.enum(templates),
    location: required(limits.location),
    lat: z.number().min(-85).max(85),
    lon: z.number().min(-180).max(180),
    day: z.union([z.literal(""), z.iso.date()]),
    text: field(limits.postcard),
    image: media,
    photo: z.union([media, z.literal("")]),
  }),
  z.strictObject({
    kind: z.literal("Text"),
    text: required(limits.text),
    face: z.enum(["Classic", "Handwritten", "Typewriter"]),
    align: z.enum(["left", "center", "right"]),
  }),
  z.strictObject({ kind: z.literal("Photograph"), image: media, caption }),
  z.strictObject({ kind: z.literal("Doodle"), image: media, caption }),
  z.strictObject({
    kind: z.literal("Postcard"),
    image: media,
    text: required(limits.postcard),
    location: field(limits.location),
  }),
  z.strictObject({
    kind: z.literal("Music"),
    image: z.union([media, z.literal("")]),
    url: z
      .string()
      .max(350)
      .refine(musicURL, "Enter a Spotify, YouTube or Apple Music link."),
    artist: required(limits.artist),
    title: required(limits.title),
    details: field(limits.details).optional(),
    lyrics: field(limits.lyrics),
    message: field(limits.message),
    receipt: z
      .strictObject({
        dedication: field(limits.message),
        memory: field(limits.memory),
        place: field(limits.location),
        day: z.union([z.literal(""), z.iso.date()]),
      })
      .optional(),
    time: z
      .string()
      .regex(/^(?:\d{1,3}:[0-5]\d)?$/, "Use m:ss for the timestamp."),
  }),
  z.strictObject({
    kind: z.literal("Location"),
    location: required(limits.location),
  }),
  z.strictObject({ kind: z.literal("Divider") }),
]);
export type Block = z.infer<typeof block>;
export function fresh(kind: Block["kind"]): Block {
  switch (kind) {
    case "Newspaper":
      return { kind, paper: privatePaper("", []) };
    case "Comic":
      return {
        kind,
        num: 0,
        title: "",
        image: "",
        alt: "",
        includeAlt: false,
        message: "",
        proof: "",
      };
    case "Planetarium":
      return {
        kind,
        template: "Star Map",
        day: "",
        clock: "21:00",
        offset: istMinutes,
        location: "",
        lat: 0,
        lon: 0,
        text: "",
      };
    case "Souvenir":
      return {
        kind,
        template: "Classic Souvenir",
        location: "",
        lat: 0,
        lon: 0,
        day: "",
        text: "",
        image: "",
        photo: "",
      };
    case "Text":
      return { kind, text: "", face: "Classic", align: "left" };
    case "Photograph":
    case "Doodle":
      return { kind, image: "", caption: "" };
    case "Postcard":
      return { kind, image: "", location: "", text: "" };
    case "Music":
      return {
        kind,
        image: "",
        url: "",
        artist: "",
        title: "",
        lyrics: "",
        message: "",
        time: "",
      };
    case "Location":
      return { kind, location: "" };
    case "Divider":
      return { kind };
  }
}
export function combined(blocks: Block[]) {
  return blocks.reduce(
    (n, b) =>
      n +
      Object.entries(b).reduce(
        (m, [k, v]) =>
          m +
          (typeof v === "string" &&
          [
            "text",
            "location",
            "caption",
            "artist",
            "details",
            "title",
            "lyrics",
            "message",
          ].includes(k)
            ? units(v).length
            : 0),
        0,
      ),
    0,
  );
}
export const submission = z
  .strictObject({
    version: z.literal(1),
    format: z.enum(storedFormats),
    sender: field(limits.sender),
    signature: field(limits.signature),
    occasion: field(limits.occasion),
    border: z.boolean(),
    stationery: z.enum(stationeryStyles).optional(),
    borderStyle: z.enum(borderStyles).optional(),
    heading: field(40).optional(),
    scheduled: z.iso.datetime().nullable(),
    blocks: z.array(block).min(1).max(limits.blocks),
  })
  .superRefine((v, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (v.scheduled && Date.parse(v.scheduled) <= Date.now())
      fail("Choose a future delivery time.");
    for (const b of v.blocks) {
      if (b.kind === "Newspaper") {
        if (
          v.format !== "Newspaper" ||
          v.border ||
          v.heading ||
          v.occasion ||
          v.signature ||
          v.stationery ||
          v.borderStyle
        )
          fail("Send the newspaper as a separate issue.");
        if (b.paper.day > skyTimeIST(new Date()).day)
          fail("Choose a published date.");
      }
      if (b.kind === "Comic" && v.format !== "Comic")
        fail("Send comics separately.");
      if (b.kind === "Planetarium") {
        if (v.format !== "Planetarium") fail("Send sky prints separately.");
        if (b.template === "Star Map" && !b.location.trim())
          fail("Choose a place and name it for your star map.");
        if (b.template !== "Star Map" && (b.lat || b.lon || b.location))
          fail("Only star maps use a location.");
      }
      if (b.kind !== "Souvenir") continue;
      if (v.format !== "Souvenir") fail("Send souvenirs separately.");
      if (b.template === "Memory Postcard" && !b.photo)
        fail("Add a photograph for your postcard.");
      if (b.template !== "Memory Postcard" && b.photo)
        fail("Only postcards include a photograph.");
      if (b.template === "Map Poster" && (b.text || b.day))
        fail("Posters contain only the map and place.");
    }
    if (v.format === "Surprise") {
      if (v.blocks.some((b) => b.kind === "Music" && b.receipt))
        fail("Music receipts must be sent separately.");
      if (
        v.blocks.some((b) => b.kind === "Postcard") ||
        v.blocks.every((b) => b.kind === "Divider")
      )
        fail("Add content to your surprise.");
      if (combined(v.blocks) > limits.text)
        fail("Use 500 characters or fewer across all blocks.");
    } else if (
      v.blocks.length !== 1 ||
      v.blocks[0].kind !== (v.format === "Letter" ? "Text" : v.format)
    )
      fail("Invalid format.");
    if (v.blocks.filter((b) => "image" in b && b.image).length > limits.media)
      fail("Use at most three images or drawings.");
  });
export type Letter = z.infer<typeof submission>;
export function draft(format: Format): Letter {
  return {
    version: 1,
    format,
    sender: "",
    signature: "",
    occasion: "",
    border: false,
    scheduled: null,
    blocks: [
      fresh(format === "Letter" || format === "Surprise" ? "Text" : format),
    ],
  };
}
export function coordinates(lat: number, lon: number) {
  return `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? "S" : "N"}   ${Math.abs(lon).toFixed(4)}° ${lon < 0 ? "W" : "E"}`;
}
export async function printable(
  letter: Letter,
  load: (s: string) => Promise<{ width: number; height: number }>,
  date: string,
): Promise<Printable> {
  const elements: Element[] = [];
  const text = (
    value: string,
    align: "left" | "center" | "right" = "left",
    size = 24,
  ) => {
    if (value) elements.push({ kind: "text", value, align, size });
  };
  if (letter.heading) text(letter.heading, "center", 28);
  text(letter.occasion, "center", 30);
  for (const b of letter.blocks) {
    if (b.kind === "Newspaper") {
      const { paperElements } = await import("./newspaper-print");
      elements.push(...(await paperElements(b.paper, load)));
      continue;
    }
    if (b.kind === "Comic") {
      if (!b.image) continue;
      elements.push({
        kind: "text",
        value: `xkcd #${b.num}`,
        face: "Typewriter",
        align: "center",
        size: 22,
      });
      text(b.title, "center", 29);
      elements.push(
        { kind: "rule" },
        { kind: "image", source: await load(b.image), ink: true },
      );
      if (b.includeAlt) text(b.alt, "left", 20);
      text("by Randall Munroe", "center", 19);
      text(`xkcd.com/${b.num} · CC BY-NC 2.5`, "center", 17);
      if (b.message.trim()) {
        elements.push({ kind: "rule" });
        text(b.message);
      }
      continue;
    }
    if (b.kind === "Planetarium") {
      const { skyElements } = await import("./planetarium");
      elements.push(...skyElements(b));
      continue;
    }
    if (b.kind === "Souvenir") {
      const poster = b.template === "Map Poster",
        postcard = b.template === "Memory Postcard";
      if (postcard && b.photo)
        elements.push({ kind: "image", source: await load(b.photo) });
      if (!poster) text(b.location, "center", 32);
      if (b.image) {
        elements.push({
          kind: "image",
          source: await load(b.image),
          ink: true,
        });
        elements.push({ kind: "rule" });
      }
      if (poster) text(b.location, "center", 34);
      if (b.image && !postcard) text(coordinates(b.lat, b.lon), "center", 20);
      text(b.day, "center", 20);
      if (b.text)
        elements.push({
          kind: "text",
          value: b.text,
          face: postcard ? "Handwritten" : "Classic",
        });
      continue;
    }
    if (b.kind === "Music" && b.receipt) {
      elements.push(
        {
          kind: "text",
          face: "Typewriter",
          value: "MUSIC MEMORIES",
          align: "center",
          size: 32,
        },
        { kind: "rule" },
      );
    }
    if (b.kind === "Postcard") elements.push({ kind: "stamp", date });
    if ("image" in b && b.image)
      elements.push({
        kind: "image",
        source: await load(b.image),
        ink: b.kind === "Doodle",
      });
    switch (b.kind) {
      case "Divider":
        elements.push({ kind: "rule" });
        break;
      case "Text":
        elements.push({
          kind: "text",
          value: b.text,
          face: b.face,
          align: b.align,
        });
        break;
      case "Photograph":
      case "Doodle":
        text(b.caption, "center");
        break;
      case "Postcard":
        text(b.location, "right", 20);
        text(b.text);
        break;
      case "Location":
        text(b.location, "center");
        break;
      case "Music":
        text(b.title, "center", 32);
        text(b.artist, "center");
        if (b.details) text(b.details, "center", 20);
        if (b.receipt) {
          const { dedication, memory, place, day } = b.receipt;
          if (b.time) text(`Replay at ${b.time}`, "center", 20);
          if (dedication.trim()) {
            elements.push({ kind: "rule" });
            text("DEDICATION", "center", 20);
            text(dedication, "center");
          }
          if (memory.trim() || place.trim() || day) {
            elements.push({ kind: "rule" });
            text("LISTENING MEMORY", "center", 20);
            text([day, place.trim()].filter(Boolean).join(" · "), "center", 20);
            text(memory);
          }
          if (musicURL(b.url)) {
            elements.push({ kind: "rule" });
            text("SCAN TO LISTEN", "center", 20);
            elements.push({ kind: "qr", url: b.url });
          }
          break;
        }
        text(b.lyrics);
        text(b.message);
        if (musicURL(b.url)) elements.push({ kind: "qr", url: b.url });
        text(b.time, "center", 20);
    }
  }
  if (letter.signature)
    elements.push({
      kind: "text",
      value: letter.signature,
      face: "Handwritten",
      align: "right",
    });
  text(letter.sender, "right", 22);
  return {
    version: 1,
    border: letter.border,
    ...(letter.format === "Newspaper" ? { paginated: true } : {}),
    elements,
    stationery: letter.stationery,
    borderStyle: letter.borderStyle,
  };
}
export async function browserRender(
  letter: Letter,
  prefs: Preferences,
  date: string,
) {
  await Promise.all(
    Object.values(fonts).map((f) => document.fonts.load(`24px "${f}"`)),
  );
  const doc = await printable(
    letter,
    async (s) => {
      const image = new Image();
      image.src = s;
      await image.decode();
      return image;
    },
    date,
  );
  const canvas = document.createElement("canvas");
  return { canvas, bitmap: render(canvas, doc, printConfig(letter, prefs)) };
}
export function printConfig(letter: Letter, prefs: Preferences) {
  return letter.format === "Newspaper" ? { ...prefs, maxHeight: 3200 } : prefs;
}
