import { Parser } from "htmlparser2";
import { trackIdPattern, type TrackInfo } from "./spotify";

// Only parse public metadata. No embeds, audio, cookies or private links.
export async function readTrack(response: Response): Promise<TrackInfo> {
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get("content-type")?.startsWith("text/html")
  )
    throw Error("Track unavailable");
  const meta = new Map<string, string>();
  let done = false;
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === "body") done = true;
      if (done || tag !== "meta" || !attrs.content) return;
      const key = attrs.property || attrs.name;
      if (key && !meta.has(key))
        meta.set(key, attrs.content.replace(/\s+/g, " ").trim());
    },
    onclosetag(tag) {
      if (tag === "head") done = true;
    },
  });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let remaining = 128 * 1024;
  try {
    while (!done && remaining > 0) {
      const part = await reader.read();
      if (part.done) break;
      parser.write(
        decoder.decode(part.value.subarray(0, remaining), { stream: true }),
      );
      remaining -= part.value.length;
    }
    parser.end(decoder.decode());
  } finally {
    await reader.cancel();
  }
  const title = meta.get("og:title");
  const description = meta.get("og:description") || "";
  const artist =
    meta.get("music:musician_description") ||
    (description.includes(" · ") ? description.split(" · ")[0] : "");
  if (meta.get("og:type") !== "music.song" || !title || !artist)
    throw Error("No track metadata");
  const album = description.startsWith(artist + " · ")
    ? description
        .slice(artist.length + 3)
        .match(/^(.+) · Song(?: · \d{4})?$/)?.[1]
    : "";
  const year =
    meta.get("music:release_date")?.match(/^\d{4}/)?.[0] ||
    description.match(/ · (\d{4})$/)?.[1];
  const seconds = Number(meta.get("music:duration"));
  const duration =
    Number.isInteger(seconds) && seconds > 0 && seconds < 86400
      ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
      : "";
  const image = meta.get("og:image") ?? "";
  return {
    title,
    artist,
    details: [album, year, duration].filter(Boolean).join(" · "),
    cover: /^https:\/\/i\.scdn\.co\/image\/[a-f0-9]{40}$/.test(image)
      ? image
      : null,
  };
}

const recent = new Map<string, { expires: number; info: TrackInfo }>();
const pending = new Map<string, Promise<TrackInfo>>();
export async function lookupTrack(id: string) {
  if (!trackIdPattern.test(id)) throw Error("Invalid track ID");
  const cached = recent.get(id);
  if (cached && cached.expires > Date.now()) return cached.info;
  const active = pending.get(id);
  if (active) return active;
  if (pending.size >= 8) throw Error("Busy");
  const task = fetch(`https://open.spotify.com/track/${id}`, {
    headers: { Accept: "text/html", "Accept-Language": "en-US" },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(5500),
  }).then(readTrack);
  pending.set(id, task);
  try {
    const info = await task;
    if (recent.size >= 128) recent.delete(recent.keys().next().value!);
    recent.set(id, { info, expires: Date.now() + 900000 });
    return info;
  } finally {
    pending.delete(id);
  }
}
