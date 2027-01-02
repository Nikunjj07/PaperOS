import { it, expect, vi, afterEach } from "vitest";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import {
  editions,
  issueNumber,
  privatePaper,
  type Paper,
} from "../../src/lib/newspaper";
import {
  headlines,
  makeIssue,
  newspaper,
  verifiedIssue,
} from "../../src/lib/newspaper-server";
import {
  defaults,
  draft,
  submission,
  printable,
  printConfig,
  skyTimeIST,
} from "../../src/lib/letters";
import { render, printSegments } from "../../src/lib/render";
import { send, hydrate } from "../../src/lib/media";
import type { Backend } from "../../src/lib/server";
import sharp from "sharp";
import jsQR from "jsqr";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const day = "2027-01-03";
const letter = (paper: Paper) => ({
  ...draft("Newspaper"),
  blocks: [{ kind: "Newspaper" as const, paper }],
});
function feed(host: string) {
  return `<rss><channel><item><title><![CDATA[The morning headline]]></title><link>https://${host}/news/example</link></item></channel></rss>`;
}
async function sources() {
  vi.stubEnv("SUPABASE_SECRET_KEY", "isolated-newspaper");
  vi.setSystemTime(new Date(day + "T02:00:00Z"));
  const ink = Buffer.alloc(360 * 315, 255);
  ink.fill(0, 0, 360 * 18);
  const image = await sharp(ink, {
    raw: { width: 360, height: 315, channels: 1 },
  })
    .png()
    .toBuffer();
  const stub = vi.fn(async (url: string) => {
    if (url.includes("open-meteo"))
      return Response.json({
        daily: {
          time: [day],
          temperature_2m_max: [21],
          temperature_2m_min: [12],
          precipitation_probability_max: [0],
          sunrise: [day + "T06:04"],
          sunset: [day + "T17:13"],
        },
      });
    if (url.includes("frankfurter"))
      return Response.json({ date: day, rates: { INR: 85 } });
    if (url.includes("wikipedia.org"))
      return Response.json({
        selected: [{ year: 1900, text: "Example historical event." }],
      });
    if (url.includes("imgs.xkcd.com"))
      return new Response(new Uint8Array(image));
    if (url.includes("xkcd.com"))
      return Response.json({
        num: Number(url.split("/")[3]),
        title: "Test strip",
        alt: "Example",
        img: "https://imgs.xkcd.com/comics/test.png",
      });
    return new Response(
      feed(
        url.includes("upi.com")
          ? "www.upi.com"
          : url.includes("goodnewsnetwork.org")
            ? "www.goodnewsnetwork.org"
            : "www.bbc.co.uk",
      ),
    );
  });
  vi.stubGlobal("fetch", stub);
  return stub;
}
it("numbers volumes, leap days and Sundays in IST", () => {
  expect(issueNumber("2027-01-01")).toMatchObject({
    issue: "001",
    volume: "01",
    days: 365,
  });
  expect(issueNumber(day).sunday).toBe(true);
  expect(issueNumber("2028-12-31")).toMatchObject({
    issue: "366",
    volume: "02",
    days: 366,
  });
  expect(skyTimeIST(new Date("2027-01-02T18:30:00Z")).day).toBe(day);
  expect(() =>
    headlines(feed("www.bbc.com.invalid"), "Morning Post"),
  ).toThrow();
});
it("keeps a day's stamp stable and changes it even when the drawing repeats", async () => {
  const pixels = async (date: string) => {
    const item = letter(privatePaper(date, Array(5).fill("")));
    const doc = await printable(
      item,
      async () => {
        throw Error("Unexpected image");
      },
      date,
    );
    const stamp = doc.elements.find(
      (e) => e.kind === "illustration" && e.height === 118,
    );
    if (stamp?.kind !== "illustration") throw Error("Missing stamp");
    const ctx = createCanvas(360, 118).getContext("2d");
    stamp.draw(ctx as unknown as CanvasRenderingContext2D);
    return Buffer.from(ctx.getImageData(0, 0, 110, 118).data);
  };
  const first = await pixels(day);
  expect(first.equals(await pixels(day))).toBe(true);
  expect(first.equals(await pixels("2027-01-06"))).toBe(false);
});
it("decodes the compact article QR from the thermal proof", async () => {
  await sources();
  const { paper } = await makeIssue({
    edition: "Morning Post",
    city: "Delhi",
    day,
  });
  const doc = await printable(
    letter(paper),
    (s) => loadImage(Buffer.from(s.split(",")[1], "base64")),
    day,
  );
  const canvas = createCanvas(384, 1);
  render(canvas as unknown as HTMLCanvasElement, doc, {
    ...defaults,
    maxHeight: 3200,
  });
  const pixels = canvas.getContext("2d").getImageData(0, 0, 384, canvas.height);
  expect(jsQR(pixels.data, 384, canvas.height)?.data).toBe(
    "https://www.bbc.co.uk/news/example",
  );
}, 15000);
it("renders all editions and splits on element boundaries without losing pixels", async () => {
  await sources();
  for (const edition of editions) {
    const result =
      edition === "Personal Gazette"
        ? undefined
        : await makeIssue({ edition, day, city: "Delhi" });
    if (result) expect(result.missing).toEqual([]);
    const paper =
      result?.paper ??
      privatePaper(day, ["Trip", "May", "Trees", "Read", "Write"]);
    expect(verifiedIssue(paper)).toBe(true);
    const item = submission.parse(letter(paper));
    const doc = await printable(
      item,
      (s) => loadImage(Buffer.from(s.split(",")[1], "base64")),
      day,
    );
    const text = doc.elements
      .map((e) => (e.kind === "text" ? e.value : ""))
      .join(" ");
    expect(text).toContain("Issue 003");
    expect(text).toContain("SUNDAY SPECIAL");
    expect(text).not.toMatch(/Little Joy|₹0/i);
    if (edition === "Afternoon Nonsense") expect(text).toContain("FORTUNE");
    if (edition === "Morning Post") expect(text).toContain("Randall Munroe");
    for (const nativeGray of [false, true]) {
      const bitmap = render(
        createCanvas(384, 1) as unknown as HTMLCanvasElement,
        doc,
        printConfig(item, { ...defaults, nativeGray }),
      );
      const parts = printSegments(bitmap, 600);
      expect(parts.length).toBeGreaterThan(1);
      expect(parts.every((p) => p.height <= 600)).toBe(true);
      expect(
        Buffer.concat(parts.map((p) => p.bytes)).equals(
          Buffer.from(bitmap.bytes),
        ),
      ).toBe(true);
    }
  }
}, 30000);
it("reopens immutable public snapshots, rejects private inputs and labels missing sources", async () => {
  const calls = await sources();
  let stored: unknown;
  const issues = {
    select: () => ({
      match: () => ({
        maybeSingle: async () => ({
          data: stored ? { snapshot: stored } : null,
        }),
      }),
    }),
    insert: async (row: { snapshot: unknown }) => {
      stored = JSON.parse(JSON.stringify(row.snapshot));
      return {};
    },
  };
  const db = { issues } as unknown as Backend;
  const input = { day, edition: "Morning Post", city: "Delhi" };
  await expect(
    newspaper(db, { ...input, notes: ["secret"] }),
  ).rejects.toThrow();
  await expect(
    newspaper(db, { ...input, edition: "Personal Gazette" }),
  ).rejects.toThrow();
  await expect(
    newspaper(db, { ...input, day: "2027-01-02" }),
  ).rejects.toMatchObject({ status: 404 });
  expect(calls).not.toHaveBeenCalled();
  const first = await newspaper(db, input);
  expect(first.saved).toBe(true);
  calls.mockClear();
  vi.setSystemTime(new Date("2027-01-05"));
  expect(await newspaper(db, input)).toEqual(first);
  expect(calls).not.toHaveBeenCalled();
  vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
  const offline = await makeIssue({
    day,
    city: "Delhi",
    edition: "Slow Times",
  });
  expect(offline.missing).toEqual(["Headlines", "Weather"]);
  expect(offline.paper.sections.at(-1)?.heading).toBe("Desk notice");
});
it("checks signed public content before reserving and privately stores the strip on submission", async () => {
  await sources();
  const { paper } = await makeIssue({
    edition: "Morning Post",
    city: "Delhi",
    day,
  });
  const files = new Map<string, Buffer>();
  let stored = "";
  const op = vi.fn(async (action: string, args: { content: unknown }) => {
    if (action === "reserve") return { settings: {}, stale: [] };
    if (action === "send") stored = JSON.stringify(args.content);
    return {};
  });
  const db = {
    op,
    owner: crypto.randomUUID(),
    limit: 20,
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
  const post = (p: Paper) =>
    send(
      db,
      { key: crypto.randomUUID(), letter: letter(p) },
      "fixture",
      "a".repeat(64),
    );
  await expect(post({ ...paper, day: "2027-01-01" })).rejects.toMatchObject({
    status: 400,
  });
  expect(op).not.toHaveBeenCalled();
  await post(paper);
  expect(files.size).toBe(1);
  expect(stored).not.toContain("base64");
  const result = await hydrate(db, { content: JSON.parse(stored) });
  expect(result.content.blocks[0]).toMatchObject({
    paper: {
      edition: paper.edition,
      comic: { image: expect.stringMatching(/^data:image\/png/) },
    },
  });
}, 20000);
