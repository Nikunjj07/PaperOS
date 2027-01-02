import sharp from "sharp";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { z } from "zod";
import {
  printable,
  printConfig,
  preferences,
  defaults,
  submission,
  type Letter,
} from "./letters";
import { printSegments, render } from "./render";
import { Problem, type Backend } from "./server";
import { createHash } from "node:crypto";
import path from "node:path";
import { verifiedComic } from "./comics";
import { verifiedIssue } from "./newspaper-server";

let registered = false;
function register() {
  if (registered) return;
  for (const [name, file] of Object.entries({
    Lora: "lora-Lora.ttf",
    Caveat: "caveat-Caveat.ttf",
    "Courier Prime": "courierprime-CourierPrime-Regular.ttf",
    "Print Sans": "dm-sans-latin-600-normal.woff2",
    "Print Sans Bold": "dm-sans-latin-700-normal.woff2",
  })) {
    if (
      !GlobalFonts.registerFromPath(
        path.join(process.cwd(), "public/fonts", file),
        name,
      )
    )
      throw new Problem(503, "Print fonts unavailable.");
  }
  registered = true;
}
export async function normalize(url: string, doodle: boolean) {
  const buf = Buffer.from(url.split(",")[1], "base64");
  try {
    const img = sharp(buf, { limitInputPixels: 1000000, failOn: "warning" });
    const meta = await img.metadata();
    if (
      meta.format !== "png" ||
      meta.width > 800 ||
      meta.height > 1600 ||
      (meta.pages ?? 1) > 1
    )
      throw Error();
    const clean = await img
      .flatten({ background: "#fff" })
      .removeAlpha()
      .png()
      .toBuffer();
    if (clean.length > 899900) throw Error();
    if (
      doodle &&
      (await sharp(clean).greyscale().stats()).channels[0].min > 140
    )
      throw Error();
    return clean;
  } catch {
    throw new Problem(
      400,
      "Use a smaller valid image or add a visible drawing.",
    );
  }
}
// Keep the attachment order identical to printable(): photograph before map.
function images(letter: Letter) {
  const refs: { image: string; kind: string }[] = [];
  for (const b of letter.blocks) {
    if (
      b.kind === "Newspaper" &&
      b.paper.edition !== "Personal Gazette" &&
      b.paper.comic
    ) {
      const comic = b.paper.comic;
      refs.push({
        kind: "Comic",
        get image() {
          return comic.image;
        },
        set image(v: string) {
          comic.image = v;
        },
      });
    }
    if (b.kind === "Souvenir" && b.photo)
      refs.push({
        kind: "Photograph",
        get image() {
          return b.photo;
        },
        set image(value: string) {
          b.photo = value;
        },
      });
    if ("image" in b && b.image) refs.push(b);
  }
  return refs;
}
export async function send(
  db: Backend,
  body: unknown,
  ip: string,
  sessionHash: string,
) {
  const { key, letter } = z
    .strictObject({ key: z.uuid(), letter: submission })
    .parse(body);
  for (const b of letter.blocks) {
    if (b.kind === "Comic" && !verifiedComic(b))
      throw new Problem(400, "Pick a fresh comic and try again.");
    if (b.kind === "Newspaper" && !verifiedIssue(b.paper))
      throw new Problem(400, "Generate a fresh newspaper and try again.");
  }
  const blocks = images(letter);
  const paths = blocks.map(() => `${db.owner}/${crypto.randomUUID()}.png`);
  const fingerprint = createHash("sha256")
    .update(`${process.env.SUPABASE_SECRET_KEY}:${ip}`)
    .digest("hex");
  const reservation = await db.op("reserve", {
    sessionHash,
    key,
    paths,
    fingerprint,
    limit: db.limit,
  });
  if (reservation.duplicate) return;
  const old = z
    .array(z.string())
    .parse(reservation.stale)
    .filter((path) => path.startsWith(db.owner + "/"));
  if (old.length) {
    const { error } = await db.storage.remove(old);
    if (!error) await db.op("cleanup", { paths: old });
  }
  const settings = reservation.settings as Partial<typeof defaults>;
  const prefs = preferences.parse({ ...defaults, ...settings });
  register();
  const buffers = await Promise.all(
    blocks.map((b) => normalize(b.image, b.kind === "Doodle")),
  );
  let index = 0;
  const doc = await printable(
    letter,
    () => loadImage(buffers[index++]),
    new Date().toISOString().slice(0, 10),
  );
  try {
    const bitmap = render(
      createCanvas(384, 1) as unknown as HTMLCanvasElement,
      doc,
      printConfig(letter, prefs),
    );
    printSegments(bitmap, prefs.maxHeight);
  } catch {
    throw new Problem(
      422,
      "This letter does not fit the print settings. Shorten it or use a smaller crop.",
    );
  }
  for (const [i, b] of blocks.entries()) {
    const result = await db.storage.upload(paths[i], buffers[i], {
      contentType: "image/png",
      cacheControl: "0",
    });
    if (result.error)
      throw new Problem(503, "Image upload failed. Try sending again.");
    b.image = paths[i];
  }
  await db.op("send", { key, content: letter, paths, settings, sessionHash });
}
export async function hydrate(db: Backend, data: Record<string, unknown>) {
  const content = data.content as Letter;
  for (const b of images(content)) {
    if (
      !b.image.startsWith(db.owner + "/") ||
      !/^[-0-9a-f]{36}\/[-0-9a-f]{36}\.png$/.test(b.image)
    )
      throw new Problem(503, "Invalid stored attachment.");
    const file = await db.storage.download(b.image);
    if (file.error)
      throw new Problem(503, "An attachment could not be loaded. Retry later.");
    b.image =
      "data:image/png;base64," +
      Buffer.from(await file.data.arrayBuffer()).toString("base64");
  }
  // Scheduled eligibility has already been checked by PostgreSQL.
  return {
    ...data,
    content: submission.parse({ ...content, scheduled: null }),
  };
}
