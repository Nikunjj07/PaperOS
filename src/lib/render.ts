import QR from "qrcode";
export const width = 384,
  dots = 8,
  feed = 12;
export const fonts = {
  Classic: "Lora",
  Handwritten: "Caveat",
  Typewriter: "Courier Prime",
};
export type Face = keyof typeof fonts;
export type Align = "left" | "center" | "right";
export type Method = "atkinson" | "floyd" | "threshold";
export type Config = { padding: number; maxHeight: number; dithering: Method };
export type Bitmap = { width: number; height: number; bytes: Uint8Array };
type DrawImage = { width: number; height: number };
export type Element =
  | { kind: "text"; value: string; face?: Face; align?: Align; size?: number }
  | { kind: "image"; source: DrawImage; ink?: boolean }
  | { kind: "qr"; url: string }
  | { kind: "stamp"; date: string }
  | { kind: "rule" | "measure" };
export type Printable = { version: 1; border: boolean; elements: Element[] };
export const units = (s: string) =>
  Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s),
    (x) => x.segment,
  );
export function wrap(
  value: string,
  max: number,
  measure: (s: string) => number,
) {
  const lines: string[] = [];
  for (const part of value.replace(/\r\n?/g, "\n").split("\n")) {
    let line = "";
    for (const token of part.split(/(\s+)/)) {
      if (measure(line + token) <= max) {
        line += token;
        continue;
      }
      if (line.trim()) lines.push(line.trimEnd());
      line = "";
      for (const ch of units(token.trimStart())) {
        if (measure(ch) > max) throw Error("A character is too wide to print.");
        if (measure(line + ch) > max) {
          lines.push(line);
          line = "";
        }
        line += ch;
      }
    }
    lines.push(line);
  }
  return lines;
}
export function mono(data: Uint8ClampedArray, w: number, method: Method) {
  const pixels = new Float32Array(data.length / 4);
  for (let i = 0; i < pixels.length; i++) {
    const n = i * 4;
    pixels[i] =
      255 +
      ((data[n] * 0.299 + data[n + 1] * 0.587 + data[n + 2] * 0.114 - 255) *
        data[n + 3]) /
        255;
  }
  const spread =
    method === "threshold"
      ? []
      : method === "atkinson"
        ? [
            [1, 0, 2],
            [2, 0, 2],
            [-1, 1, 2],
            [0, 1, 2],
            [1, 1, 2],
            [0, 2, 2],
          ]
        : [
            [1, 0, 7],
            [-1, 1, 3],
            [0, 1, 5],
            [1, 1, 1],
          ];
  for (let i = 0; i < pixels.length; i++) {
    const y = pixels[i] < 145 ? 0 : 255;
    const error = (pixels[i] - y) / 16;
    for (const [dx, dy, m] of spread) {
      const j = i + dy * w + dx;
      if ((i % w) + dx >= 0 && (i % w) + dx < w && j < pixels.length)
        pixels[j] += error * m;
    }
    data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = y;
    data[4 * i + 3] = 255;
  }
}
export function pack(data: Uint8ClampedArray) {
  if (!data.length || data.length % (width * 4)) throw Error("Incomplete row.");
  const bytes = new Uint8Array(data.length / 32);
  for (let i = 0; i < data.length / 4; i++)
    if (data[4 * i] === 0) bytes[i >> 3] |= 1 << (i % 8);
  return { width, height: bytes.length / 48, bytes };
}
export const lengthMM = (h: number) => h / dots;
export const scaledHeight = (image: DrawImage, w: number) =>
  Math.max(1, Math.round((image.height * w) / image.width));
export function qrLayout(url: string, w: number) {
  const m = QR.create(url, { errorCorrectionLevel: "M" }).modules;
  const step = Math.floor(Math.min(w, 300) / (m.size + 8));
  if (step < 3) throw Error("Use a shorter music link.");
  return { m, step, size: (m.size + 8) * step };
}
export function render(
  canvas: HTMLCanvasElement,
  doc: Printable,
  config: Config,
) {
  canvas.width = width;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const p = config.padding,
    w = width - 2 * p;
  let y = p;
  const draws: (() => void)[] = [];
  for (const e of doc.elements) {
    const top = y;
    switch (e.kind) {
      case "text": {
        const size = e.size ?? (e.face === "Handwritten" ? 28 : 24);
        const font = `${size}px "${fonts[e.face ?? "Classic"]}"`;
        ctx.font = font;
        const lines = wrap(e.value, w - 4, (t) => ctx.measureText(t).width);
        const lh = Math.ceil(size * 1.4);
        draws.push(() => {
          ctx.font = font;
          ctx.textAlign = e.align ?? "left";
          lines.forEach((line, i) =>
            ctx.fillText(
              line,
              e.align === "center"
                ? 192
                : e.align === "right"
                  ? width - p - 2
                  : p + 2,
              top + i * lh + size,
              w - 4,
            ),
          );
        });
        y += lines.length * lh;
        break;
      }
      case "image": {
        const h = scaledHeight(e.source, w);
        draws.push(() => {
          ctx.drawImage(e.source as CanvasImageSource, p, top, w, h);
          const img = ctx.getImageData(p, top, w, h);
          mono(img.data, w, e.ink ? "threshold" : config.dithering);
          ctx.putImageData(img, p, top);
        });
        y += h;
        break;
      }
      case "qr": {
        const { step, size, m } = qrLayout(e.url, w);
        draws.push(() => {
          for (let j = 0; j < m.size; j++)
            for (let i = 0; i < m.size; i++)
              if (m.get(j, i))
                ctx.fillRect(
                  Math.floor((width - size) / 2) + (4 + i) * step,
                  top + (4 + j) * step,
                  step,
                  step,
                );
        });
        y += size;
        break;
      }
      case "stamp":
        draws.push(() => {
          ctx.textAlign = "left";
          ctx.font = '20px "Courier Prime"';
          ctx.fillText("AIR MAIL", p, top + 23);
          ctx.fillText(e.date, p, top + 51);
          ctx.setLineDash([5, 3]);
          ctx.strokeRect(width - p - 63, top + 2, 60, 60);
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(width - p - 33, top + 32, 20, 0, Math.PI * 2);
          ctx.stroke();
          for (let n = 0; n < 3; n++) {
            const x = width - p - 148,
              t = top + 20 + n * 10;
            ctx.beginPath();
            ctx.moveTo(x, t);
            ctx.bezierCurveTo(x + 35, t - 20, x + 55, t + 20, x + 95, t);
            ctx.stroke();
          }
        });
        y += 66;
        break;
      case "measure":
        draws.push(() => {
          for (let i = 0; i <= 48; i++)
            ctx.fillRect(Math.min(382, i * 8), top, 2, i % 5 ? 10 : 24);
          ctx.fillRect(0, top, 384, 2);
          ctx.fillRect(112, top + 30, 160, 4);
        });
        y += 38;
        break;
      case "rule":
        draws.push(() => {
          for (let x = p; x < width - p; x += 10)
            ctx.fillRect(x, top + 3, 5, 2);
        });
        y += 8;
    }
    y += 8;
  }
  const height = y + p - 8;
  if (!Number.isFinite(height) || height > config.maxHeight)
    throw Error(
      `Needs ${Math.ceil(lengthMM(height))} mm. Shorten the letter to fit ${config.maxHeight / dots} mm.`,
    );
  canvas.height = height;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#000";
  ctx.lineWidth = 2;
  if (doc.border) {
    ctx.setLineDash([8, 5]);
    ctx.strokeRect(4, 4, width - 8, height - 8);
    ctx.setLineDash([]);
  }
  draws.forEach((draw) => draw());
  const img = ctx.getImageData(0, 0, width, height);
  mono(img.data, width, "threshold");
  ctx.putImageData(img, 0, 0);
  return pack(img.data);
}
