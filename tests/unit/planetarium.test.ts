import { it, expect } from "vitest";
import { createCanvas } from "@napi-rs/canvas";
import { lunar, skyElements } from "../../src/lib/planetarium";
import {
  defaults,
  draft,
  submission,
  skyTemplates,
  skyDefaults,
  printable,
} from "../../src/lib/letters";
import { render } from "../../src/lib/render";

const block = {
  kind: "Planetarium",
  template: "Star Map",
  lat: 26.9124,
  lon: 75.7873,
  location: "Jaipur",
  day: "2024-02-14",
  clock: "21:42",
  offset: 330,
  text: "Hello",
};
function make(fields: object = {}) {
  return { ...draft("Planetarium"), blocks: [{ ...block, ...fields }] };
}
it("defaults to IST and converts archived moments across midnight for every print", () => {
  expect(draft("Planetarium").blocks[0]).toMatchObject({ offset: 330 });
  for (const template of skyTemplates) {
    const elements = skyElements({
      ...block,
      template,
      offset: 0,
      clock: "21:42",
    });
    const text = elements.filter((e) => e.kind === "text").map((e) => e.value);
    expect(text).toContain("2024-02-15   03:12 IST");
    expect(text[0]).toBe("pocket planetarium");
    expect(text[1]).toBe(
      template === "Solar System Snapshot"
        ? "solar system"
        : template.toLowerCase(),
    );
    expect(text.join(" ")).not.toMatch(/UTC|Orbits not to scale/);
  }
});
it("rejects invalid dates, hidden location data and unknown sky prints", () => {
  for (const invalid of [
    { day: "2024-02-31" },
    { clock: "25:00" },
    { offset: 900 },
    { location: "" },
    { template: "Moon Memory" },
    { template: "Other" },
    { lat: 94 },
  ]) {
    expect(submission.safeParse(make(invalid)).success).toBe(false);
  }
  expect(submission.safeParse({ ...make(), format: "Surprise" }).success).toBe(
    false,
  );
});
it("computes a dark Moon at the April 2024 eclipse and a bright Moon at full phase", () => {
  expect(lunar(new Date("2024-04-08T18:21:00Z")).fraction).toBeLessThan(0.001);
  expect(lunar(new Date("2024-04-23T23:49:00Z")).fraction).toBeGreaterThan(
    0.999,
  );
});
async function pixels(fields: object, padding = 12) {
  const letter = submission.parse(make(fields));
  const doc = await printable(
    letter,
    async () => {
      throw Error("unexpected media");
    },
    "2026-12-31",
  );
  const c = createCanvas(1, 1);
  const bitmap = render(c as unknown as HTMLCanvasElement, doc, defaults);
  expect(bitmap.width).toBe(384);
  expect(bitmap.height).toBeLessThan(1000);
  const art = doc.elements.find((e) => e.kind === "illustration")!;
  return render(
    c as unknown as HTMLCanvasElement,
    { ...doc, elements: [art] },
    { ...defaults, padding },
  ).bytes;
}
it("keeps the dark atlas screened and avoids solid rows across print margins", async () => {
  const light = await pixels({});
  for (const padding of [8, 12, 32]) {
    const dark = await pixels(
      {
        appearance: {
          ...skyDefaults,
          dark: true,
          planets: true,
          stars: true,
          density: 3,
        },
      },
      padding,
    );
    expect(Buffer.compare(light, dark)).not.toBe(0);
    const rows = Array.from({ length: dark.length / 48 }, (_, y) =>
      dark
        .slice(y * 48, y * 48 + 48)
        .reduce(
          (sum, byte) => sum + byte.toString(2).replaceAll("0", "").length,
          0,
        ),
    );
    expect(Math.max(...rows)).toBeLessThan(210);
    const ratio = rows.reduce((a, b) => a + b, 0) / (rows.length * 384);
    expect(ratio).toBeGreaterThan(0.16);
    expect(ratio).toBeLessThan(0.32);
  }
});
it("stores optional drawing choices and rejects invalid density", async () => {
  expect(
    submission.safeParse(make({ appearance: { ...skyDefaults, density: 7 } }))
      .success,
  ).toBe(false);
  const solar = {
    template: "Solar System Snapshot",
    location: "",
    lat: 0,
    lon: 0,
  };
  expect(
    Buffer.compare(
      await pixels(solar),
      await pixels({
        ...solar,
        appearance: { ...skyDefaults, planetNames: true },
      }),
    ),
  ).not.toBe(0);
});
it("recreates three distinct diagrams and respects place and UTC offsets", async () => {
  const chart = await pixels({});
  expect(
    Buffer.compare(chart, await pixels({ offset: 0, clock: "16:12" })),
  ).toBe(0);
  expect(Buffer.compare(chart, await pixels({ lat: -26 }))).not.toBe(0);
  const prints = new Set<string>();
  for (const template of skyTemplates) {
    const data = await pixels({
      template,
      ...(template === "Star Map" ? {} : { location: "", lat: 0, lon: 0 }),
    });
    expect(data.some((byte) => byte !== 0)).toBe(true);
    prints.add(Buffer.from(data).toString("base64"));
  }
  expect(prints.size).toBe(3);
});
