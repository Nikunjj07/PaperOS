import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
import { skyElements, type SkyInput } from "../src/lib/planetarium";
import { defaults, skyDefaults } from "../src/lib/letters";
import { render } from "../src/lib/render";

for (const [file, name] of [
  ["lora-Lora.ttf", "Lora"],
  ["caveat-Caveat.ttf", "Caveat"],
  ["courierprime-CourierPrime-Regular.ttf", "Courier Prime"],
  ["dm-sans-latin-700-normal.woff2", "Print Sans Bold"],
])
  GlobalFonts.registerFromPath("public/fonts/" + file, name);
const templates: SkyInput["template"][] = [
  "Star Map",
  "Star Map",
  "Moon Memory",
  "Solar System Snapshot",
];
const prints = templates.map((template, i) => {
  const c = createCanvas(384, 1);
  const elements = skyElements({
    template,
    appearance: { ...skyDefaults, dark: i === 1, planetNames: true },
    lat: 26.9124,
    lon: 75.7873,
    location: "Jaipur, India",
    day: "2024-02-14",
    clock: "21:42",
    offset: 330,
    text: [
      "The night we met.",
      "The night we met.",
      "Under the same moon.",
      "",
    ][i],
  });
  render(
    c as unknown as HTMLCanvasElement,
    { version: 1, border: false, elements },
    defaults,
  );
  return c;
});
const sheet = createCanvas(
  40 + prints.length * 472,
  Math.max(...prints.map((p) => p.height)) + 180,
);
const ctx = sheet.getContext("2d");
ctx.fillStyle = "#d6c6ac";
ctx.fillRect(0, 0, sheet.width, sheet.height);
prints.forEach((c, i) => {
  const x = 48 + i * 472;
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "#4b2a1955";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 9;
  ctx.beginPath();
  ctx.moveTo(x, 54);
  ctx.lineTo(x + 416, 54);
  for (let j = 416; j >= 0; j -= 4) ctx.lineTo(x + j, c.height + 126 + (j % 8));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.drawImage(c, x + 16, 86);
});
writeFileSync(process.argv[2], sheet.toBuffer("image/png"));
