import { afterEach, expect, it, vi } from "vitest";
import sharp from "sharp";
import { randomComic, verifiedComic } from "../../src/lib/comics";
import { draft, printable, submission } from "../../src/lib/letters";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function fixture(width = 360, host = "imgs.xkcd.com") {
  vi.stubEnv("SUPABASE_SECRET_KEY", "test-only-key");
  const ink = Buffer.alloc(width * 300, 255);
  ink.fill(0, 0, width * 12);
  const png = await sharp(ink, { raw: { width, height: 300, channels: 1 } })
    .png()
    .toBuffer();
  const requests: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requests.push(url);
    if (url === "https://xkcd.com/info.0.json")
      return Response.json({ num: 3000 });
    const match = url.match(/^https:\/\/xkcd\.com\/(\d+)\/info\.0\.json$/);
    if (match)
      return Response.json({
        num: Number(match[1]),
        title: "Fixture",
        alt: "Bonus line",
        img: `https://${host}/comics/test.png`,
      });
    return new Response(new Uint8Array(png));
  });
  return requests;
}

it("shuffles without repeating, binds the credit to the artwork and keeps the note editable", async () => {
  await fixture();
  const pick = await randomComic(149);
  expect(pick.num).not.toBe(149);
  const comic = {
    ...pick,
    kind: "Comic" as const,
    message: "Hello",
    includeAlt: false,
  };
  const letter = { ...draft("Comic"), blocks: [comic] };
  expect(submission.safeParse(letter).success).toBe(true);
  expect(submission.safeParse({ ...letter, format: "Surprise" }).success).toBe(
    false,
  );
  expect(submission.safeParse(draft("Comic")).success).toBe(false);
  expect(verifiedComic({ ...comic, message: "Changed" })).toBe(true);
  expect(verifiedComic({ ...comic, title: "Changed" })).toBe(false);
  expect(verifiedComic({ ...comic, image: comic.image + "A" })).toBe(false);
  const lines = async () => {
    const doc = await printable(
      letter,
      async () => ({ width: 360, height: 300 }),
      "",
    );
    return doc.elements.filter((e) => e.kind === "text").map((e) => e.value);
  };
  expect(await lines()).toEqual([
    `xkcd #${pick.num}`,
    "Fixture",
    "by Randall Munroe",
    `xkcd.com/${pick.num} · CC BY-NC 2.5`,
    "Hello",
  ]);
  comic.includeAlt = true;
  expect(await lines()).toContain("Bonus line");
});

it("rejects off-site image links before fetching them", async () => {
  const requests = await fixture(360, "imgs.xkcd.com.example.org");
  await expect(randomComic(0)).rejects.toThrow("No suitable comic");
  expect(requests.every((url) => url.startsWith("https://xkcd.com/"))).toBe(
    true,
  );
});

it("bounds retries when every strip is too wide", async () => {
  const requests = await fixture(850);
  await expect(randomComic(303)).rejects.toThrow("No suitable comic");
  expect(requests.length).toBeLessThanOrEqual(11);
  expect(requests).not.toContain("https://xkcd.com/303/info.0.json");
});
