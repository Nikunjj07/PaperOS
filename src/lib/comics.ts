import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import type { Block } from "./letters";

type Comic = Extract<Block, { kind: "Comic" }>;
type Artwork = Pick<Comic, "num" | "title" | "alt" | "image">;
const number = z.int().positive().max(1000000);
const metadata = z.object({
  num: number,
  title: z.string().trim().min(1).max(120),
  alt: z.string().max(500),
  img: z
    .string()
    .regex(/^https:\/\/imgs\.xkcd\.com\/comics\/[a-zA-Z0-9_-]+\.(png|jpe?g)$/),
  extra_parts: z.never().optional(),
});

// Bind the attribution to the exact public image. Notes and print options stay editable.
function sign({ num, title, alt, image }: Artwork) {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw Error("Missing server configuration");
  return createHmac("sha256", key)
    .update(JSON.stringify(["paperos:xkcd:v1", num, title, alt, image]))
    .digest();
}
export function verifiedComic(comic: Comic) {
  const proof = Buffer.from(comic.proof, "hex");
  return proof.length === 32 && timingSafeEqual(proof, sign(comic));
}

async function read(url: string, limit: number, signal: AbortSignal) {
  const response = await fetch(url, {
    redirect: "error",
    signal,
    cache: "no-store",
  });
  if (!response.ok || !response.body) throw Error("Unavailable");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.length) > limit) throw Error("Too large");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(chunks);
}
async function json(path: string, signal: AbortSignal) {
  return JSON.parse(
    (
      await read(`https://xkcd.com/${path}info.0.json`, 65536, signal)
    ).toString(),
  );
}
async function pick(id: number, signal: AbortSignal) {
  const { num, title, alt, img } = metadata.parse(await json(`${id}/`, signal));
  if (num !== id) throw Error("Wrong comic");
  const source = sharp(await read(img, 1500000, signal), {
    limitInputPixels: 1000000,
  });
  const { format, width, height, pages } = await source.metadata();
  if (
    !["png", "jpeg"].includes(format) ||
    (pages ?? 1) > 1 ||
    width < 180 ||
    width > 620 ||
    height < width * 0.55 ||
    height > width * 2.2
  )
    throw Error("Unsuitable layout");
  const png = await source
    .flatten({ background: "#fff" })
    .greyscale()
    .resize(360)
    .sharpen()
    .png()
    .toBuffer();
  const pixels = await sharp(png).greyscale().raw().toBuffer();
  let dark = 0;
  for (const pixel of pixels) if (pixel < 145) dark++;
  if (dark < pixels.length * 0.01 || dark > pixels.length * 0.32)
    throw Error("Unsuitable contrast");
  const art = {
    num,
    title,
    alt,
    image: `data:image/png;base64,${png.toString("base64")}`,
  };
  return { ...art, proof: sign(art).toString("hex") };
}

export async function dailyComic(seed: number) {
  const signal = AbortSignal.timeout(8000);
  for (const n of [
    1 + ((seed * 53) % 2800),
    1 + ((seed * 137) % 2800),
    [149, 303, 353, 1053][seed % 4],
    2715,
  ]) {
    if (signal.aborted) break;
    try {
      const comic = await pick(n, signal);
      const info = await sharp(
        Buffer.from(comic.image.split(",")[1], "base64"),
      ).metadata();
      if (info.height <= 490) return comic;
    } catch {
      /* Skip unsuitable strips. */
    }
  }
  throw Error("No daily strip available");
}
export async function randomComic(previous: number) {
  const signal = AbortSignal.timeout(12000);
  const latest = number.parse((await json("", signal)).num);
  const tried = new Set([previous, 404]);
  // Reserve the last attempts for compact strips when random pages are too wide.
  const compact = [149, 303, 353, 1053].filter(
    (n) => n !== previous && n <= latest,
  );
  for (let i = 0; i < 5 && !signal.aborted; i++) {
    const n =
      i < 3
        ? randomInt(1, latest + 1)
        : compact.splice(randomInt(compact.length || 1), 1)[0];
    if (!n || tried.has(n)) continue;
    tried.add(n);
    try {
      return await pick(n, signal);
    } catch {
      /* Skip unavailable, interactive and oversized strips. */
    }
  }
  throw Error("No suitable comic");
}
