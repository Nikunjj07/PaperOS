import {
  crispThreshold,
  fonts,
  mono,
  pack,
  render,
  width,
  type Element,
  type Config,
} from "./render";
import { thermalFont } from "./thermal-font";
export const tests = [
  "Print quality check",
  "Test text",
  "Test image",
  "Depth comparison",
  "Calibration strip",
] as const;
// The two mode samples always share the same pixels for a given font.
export function noteSample(
  canvas: HTMLCanvasElement,
  thermal = false,
  bold = false,
) {
  canvas.width = width;
  canvas.height = 120;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, canvas.height);
  ctx.fillStyle = "black";
  const greeting = "Hello from PaperOS!";
  const task = "To do: Test print";
  if (thermal) {
    const font = thermalFont(24, bold);
    font.draw(ctx, greeting, (width - font.measure(greeting)) / 2, 30);
    font.draw(ctx, task, 58, 81);
  } else {
    ctx.font = `26px "${fonts.Crisp}"`;
    ctx.textAlign = "center";
    ctx.fillText(greeting, 192, 30);
    ctx.font = `28px "${fonts.Crisp}"`;
    ctx.textAlign = "left";
    ctx.fillText(task, 58, 81);
  }
  ctx.fillRect(20, 42, 344, 2);
  ctx.fillRect(20, 61, 24, 24);
  ctx.fillStyle = "white";
  ctx.fillRect(24, 65, 16, 16);
  ctx.fillStyle = "black";
  ctx.fillRect(20, 100, 344, 4);
  const pixels = ctx.getImageData(0, 0, width, canvas.height).data;
  mono(pixels, width, "threshold", undefined, crispThreshold);
  return pack(pixels);
}
export async function browserNoteSample(config: Config) {
  if (config.thermal)
    return noteSample(document.createElement("canvas"), true, config.bold);
  const loaded = await document.fonts.load(`26px "${fonts.Crisp}"`);
  if (!loaded.length)
    throw Error("Print font unavailable. Refresh and try again.");
  return noteSample(document.createElement("canvas"));
}
// Exact-size controls bypass photo adjustments. The continuous verticals
// span multiple 20-row grayscale blocks to expose any missing rows.
export function qualityMarks(canvas: HTMLCanvasElement, padding: number) {
  const w = width - 2 * padding;
  canvas.width = w;
  canvas.height = 48;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, 48);
  ctx.fillStyle = "black";
  for (const x of [0, w / 2 - 1, w - 2]) ctx.fillRect(x, 0, 2, 48);
  for (const x of [10, w / 2 - 26, w - 26]) ctx.fillRect(x, 16, 16, 16);
  for (const y of [6, 40]) ctx.fillRect(0, y, w, 2);
  return canvas;
}
export function comparison(
  canvas: HTMLCanvasElement,
  row: HTMLCanvasElement,
  config: Config,
) {
  canvas.width = width;
  canvas.height = 7 * 46 + 16;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, canvas.height);
  for (let depth = 1; depth <= 7; depth++) {
    const profile = { ...config, depth, padding: 8 };
    render(
      row,
      {
        version: 1,
        border: false,
        elements: [{ kind: "text", value: `${depth}  Paper`, size: 22 }],
      },
      profile,
    );
    const y = 8 + (depth - 1) * 46;
    ctx.drawImage(row, 0, y);
    const gradient = ctx.createLinearGradient(160, 0, 350, 0);
    gradient.addColorStop(0, "#555");
    gradient.addColorStop(1, "#eee");
    ctx.fillStyle = gradient;
    ctx.fillRect(160, y + 13, 190, 18);
    const sample = ctx.getImageData(160, y + 13, 190, 18);
    mono(
      sample.data,
      190,
      config.printType === "text" ? "threshold" : config.dithering,
      profile,
    );
    ctx.putImageData(sample, 160, y + 13);
  }
  return pack(ctx.getImageData(0, 0, width, canvas.height).data);
}
export async function calibration(
  test: (typeof tests)[number],
  config: Config,
) {
  await Promise.all(
    Object.values(fonts).map((f) => document.fonts.load(`24px "${f}"`)),
  );
  if (test === "Depth comparison")
    return comparison(
      document.createElement("canvas"),
      document.createElement("canvas"),
      config,
    );
  const scene = document.createElement("canvas");
  const compact = test === "Print quality check";
  scene.width = 384;
  scene.height = 100;
  const c = scene.getContext("2d")!;
  const g = c.createLinearGradient(0, 0, 384, 0);
  g.addColorStop(0, "#111");
  g.addColorStop(1, "#fff");
  c.fillStyle = g;
  c.fillRect(0, 0, 384, 50);
  c.fillStyle = "black";
  c.beginPath();
  c.moveTo(0, 100);
  c.lineTo(100, 53);
  c.lineTo(220, 92);
  c.lineTo(260, 73);
  c.lineTo(384, 100);
  c.fill();
  c.beginPath();
  c.arc(336, 68, 15, 0, Math.PI * 2);
  c.fill();
  const elements: Element[] = compact
    ? [
        { kind: "text", value: "Hello from PaperOS!", align: "center" },
        {
          kind: "image",
          source: qualityMarks(
            document.createElement("canvas"),
            config.padding,
          ),
          ink: true,
        },
        { kind: "image", source: scene },
      ]
    : test === "Test text"
      ? [{ kind: "text", value: "Hello from PaperOS!", align: "center" }]
      : test === "Test image"
        ? [{ kind: "image", source: scene }]
        : [
            { kind: "measure" },
            {
              kind: "text",
              size: 20,
              value: "384 dots / bar: 20 mm",
              align: "center",
            },
            { kind: "text", size: 24, value: "PaperOS · 24 px" },
            { kind: "text", size: 32, value: "SC03h · 32 px" },
            { kind: "image", source: scene },
            { kind: "qr", url: "https://example.org/" },
            { kind: "measure" },
          ];
  return render(
    document.createElement("canvas"),
    { version: 1, border: test === "Calibration strip", elements },
    { ...config, maxHeight: 800 },
  );
}
