import { expect, it, vi } from "vitest";
import { spotifyTrackId } from "../../src/lib/spotify";
import { lookupTrack, readTrack } from "../../src/lib/spotify-server";
import { draft, printable, submission, fresh } from "../../src/lib/letters";

const id = "aBcDe12345678901234567";
const url = `https://open.spotify.com/track/${id}`;
const image = `https://i.scdn.co/image/${"a".repeat(40)}`;
const html = (head: string) =>
  new Response(`<html><head>${head}</head><body></body></html>`, {
    headers: { "content-type": "text/html; charset=UTF-8" },
  });
const metadata = `<meta property="og:type" content="music.song">
<meta content="Tea &amp; Coffee" property="og:title">
<meta name="music:musician_description" content="Singer A, Singer B">
<meta property="og:description" content="Singer A, Singer B · Demo · Song · 2025">
<meta name="music:duration" content="185">
<meta property="og:image" content="${image}">`;
it("extracts only Spotify track IDs, including localized share links", () => {
  expect(spotifyTrackId(url)).toBe(id);
  expect(
    spotifyTrackId(`https://open.spotify.com/intl-de/track/${id}/?si=private`),
  ).toBe(id);
  for (const link of [
    url + "1",
    url.replace("https", "http"),
    url.replace(".com", ".com.test"),
    url.replace("track", "playlist"),
    url.replace("open.", "user@open."),
    "https://youtu.be/abcdefghijk",
  ])
    expect(spotifyTrackId(link)).toBeNull();
});
it("limits requests to Spotify metadata and deduplicates concurrent lookups", async () => {
  const fetcher = vi.fn(async () => html(metadata));
  vi.stubGlobal("fetch", fetcher);
  try {
    await expect(lookupTrack("../invalid")).rejects.toThrow();
    const [track] = await Promise.all([lookupTrack(id), lookupTrack(id)]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      url,
      expect.objectContaining({ redirect: "error" }),
    );
    expect(track).toEqual({
      title: "Tea & Coffee",
      artist: "Singer A, Singer B",
      details: "Demo · 2025 · 3:05",
      cover: image,
    });
  } finally {
    vi.unstubAllGlobals();
  }
});
it("rejects missing or oversized metadata and ignores arbitrary image hosts", async () => {
  await expect(readTrack(html(""))).rejects.toThrow();
  await expect(
    readTrack(html(" ".repeat(140000) + metadata)),
  ).rejects.toThrow();
  expect(
    (
      await readTrack(
        html(metadata.replace(image, "https://example.com/cover")),
      )
    ).cover,
  ).toBeNull();
});
it("keeps old music letters valid and prints details independently of personal fields", async () => {
  const letter = draft("Music");
  const track = { ...fresh("Music"), title: "Morning", artist: "Example", url };
  expect(submission.safeParse({ ...letter, blocks: [track] }).success).toBe(
    true,
  );
  const filled = submission.parse({
    ...letter,
    blocks: [{ ...track, details: "Example album · 2024 · 3:05" }],
  });
  const doc = await printable(
    filled,
    async () => ({ width: 1, height: 1 }),
    "2026-12-30",
  );
  expect(doc.elements).toContainEqual({
    kind: "text",
    value: "Example album · 2024 · 3:05",
    align: "center",
    size: 20,
  });
  expect(doc.elements).toContainEqual({ kind: "qr", url });
});
