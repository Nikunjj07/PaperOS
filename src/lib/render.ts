import QR from "qrcode";
import { thermalFont } from "./thermal-font";
export const width = 384,
  dots = 8,
  feedSteps = 3,
  feed = (feedSteps * 48) / dots;
export const fonts = {
  Classic: "Lora",
  Handwritten: "Caveat",
  Typewriter: "Courier Prime",
  Crisp: "Print Sans",
  CrispBold: "Print Sans Bold",
};
export type Face = Exclude<keyof typeof fonts, "Crisp" | "CrispBold">;
export const crispThreshold = 160;
export type Align = "left" | "center" | "right";
export type Method = "atkinson" | "floyd" | "threshold";
export type Tuning = {
  printType: "text" | "image";
  nativeGray: boolean;
  depth: number;
  bold: boolean;
  crisp: boolean;
  thermal: boolean;
  contrast: number;
  sharpness: number;
};
export const tuning: Tuning = {
  printType: "image",
  nativeGray: false,
  depth: 4,
  bold: false,
  crisp: false,
  thermal: false,
  contrast: 100,
  sharpness: 0,
};
export type Config = Tuning & {
  padding: number;
  maxHeight: number;
  dithering: Method;
};
type Raster = {
  width: number;
  height: number;
  bytes: Uint8Array;
  breaks?: number[];
};
export type GrayBitmap = Raster & { format: "gray16"; depth: number };
export type Bitmap = (Raster & { format?: "mono" }) | GrayBitmap;
export function nativeGray(config: Tuning) {
  return config.printType === "image" && config.nativeGray;
}
type DrawImage = { width: number; height: number };
export type Element =
  | {
      kind: "illustration";
      height?: number;
      draw: (ctx: CanvasRenderingContext2D) => void;
    }
  | { kind: "text"; value: string; face?: Face; align?: Align; size?: number }
  | { kind: "image"; source: DrawImage; ink?: boolean }
  | { kind: "qr"; url: string; compact?: boolean }
  | { kind: "stamp"; date: string }
  | { kind: "rule" | "measure" };
export const stationeryStyles = [
  "Plain",
  "Airmail",
  "Botanical",
  "Starlight",
] as const;
export const borderStyles = ["Dashed", "Dotted", "Double"] as const;
export type Printable = {
  version: 1;
  paginated?: boolean;
  border: boolean;
  elements: Element[];
  stationery?: (typeof stationeryStyles)[number];
  borderStyle?: (typeof borderStyles)[number];
};

function trim(
  ctx: CanvasRenderingContext2D,
  style: Printable["stationery"],
  y: number,
) {
  ctx.save();
  ctx.translate(width / 2, y);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = -144; x <= 144; x += 24) {
    if (style === "Airmail") {
      for (let j = -6; j <= 6; j += 6) {
        ctx.moveTo(x + j - 3, 6);
        ctx.lineTo(x + j + 3, -6);
      }
    } else if (style === "Botanical") {
      ctx.moveTo(x - 12, 0);
      ctx.lineTo(x + 12, 0);
      for (const side of [-1, 1]) {
        ctx.moveTo(x - 6, 0);
        ctx.quadraticCurveTo(x, side * 8, x + 6, side * 8);
        ctx.quadraticCurveTo(x + 2, 0, x - 6, 0);
      }
    } else {
      const r = x % 48 === 0 ? 8 : 4;
      ctx.moveTo(x - r, 0);
      ctx.lineTo(x - 2, -2);
      ctx.lineTo(x, -r);
      ctx.lineTo(x + 2, -2);
      ctx.lineTo(x + r, 0);
      ctx.lineTo(x + 2, 2);
      ctx.lineTo(x, r);
      ctx.lineTo(x - 2, 2);
      ctx.closePath();
    }
  }
  ctx.stroke();
  ctx.restore();
}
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
export function mono(
  data: Uint8ClampedArray,
  w: number,
  method: Method | "gray16",
  photo?: Tuning,
  threshold = 145,
) {
  const pixels = new Float32Array(data.length / 4);
  for (let i = 0; i < pixels.length; i++) {
    const n = i * 4;
    pixels[i] =
      255 +
      ((data[n] * 0.299 + data[n + 1] * 0.587 + data[n + 2] * 0.114 - 255) *
        data[n + 3]) /
        255;
  }
  if (photo) {
    // Apply local contrast before diffusion. Never sharpen the quantization noise.
    const source = photo.sharpness ? pixels.slice() : undefined;
    // Native grayscale depth changes the energy command only.
    const gamma = method === "gray16" ? 1 : 1 + (photo.depth - 4) * 0.15;
    for (let i = 0; i < pixels.length; i++) {
      let v = pixels[i];
      if (source && i >= w && i + w < pixels.length && i % w && i % w < w - 1) {
        const mean =
          (source[i - 1] + source[i + 1] + source[i - w] + source[i + w]) / 4;
        v += ((v - mean) * photo.sharpness) / 100;
      }
      v = 128 + ((v - 128) * photo.contrast) / 100;
      pixels[i] = 255 * Math.pow(Math.max(0, Math.min(1, v / 255)), gamma);
    }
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
    const y =
      method === "gray16"
        ? Math.round(Math.min(255, Math.max(0, pixels[i])) / 17) * 17
        : pixels[i] < threshold
          ? 0
          : 255;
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
export function packGray(data: Uint8ClampedArray, depth: number): GrayBitmap {
  if (!data.length || data.length % (width * 4))
    throw Error("Incomplete gray row.");
  const bytes = new Uint8Array(data.length / 8);
  for (let i = 0; i < bytes.length; i++) {
    // The left pixel goes in the low nibble; white = 0, black = 15.
    const left = 15 - Math.round(data[8 * i] / 17);
    const right = 15 - Math.round(data[8 * i + 4] / 17);
    bytes[i] = left | (right << 4);
  }
  return {
    format: "gray16",
    width,
    height: bytes.length / (width / 2),
    bytes,
    depth,
  };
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
): Bitmap {
  canvas.width = width;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const p = config.padding,
    w = width - 2 * p;
  const decorated = doc.stationery && doc.stationery !== "Plain";
  let y = p + (decorated ? 28 : 0);
  const draws: (() => void)[] = [];
  const breaks: number[] = [];
  const gray = nativeGray(config);
  const softwareOffset = gray ? 0 : config.depth - 4;
  const photos: { top: number; image: ImageData }[] = [];
  for (const e of doc.elements) {
    const top = y;
    switch (e.kind) {
      case "illustration":
        draws.push(() => {
          ctx.save();
          ctx.translate(p, top);
          ctx.scale(w / 360, w / 360);
          ctx.beginPath();
          ctx.rect(0, 0, 360, e.height ?? 360);
          ctx.clip();
          e.draw(ctx);
          ctx.restore();
        });
        y += Math.ceil((w * (e.height ?? 360)) / 360);
        break;
      case "text": {
        const size = e.size ?? (e.face === "Handwritten" ? 28 : 24);
        const face = e.face ?? "Classic";
        const lh = Math.ceil(size * 1.4);
        if (config.thermal && face === "Classic") {
          const bitmap = thermalFont(size, config.bold);
          const value = e.value.normalize("NFC");
          // Fall back as a whole for scripts requiring shaping or bidi layout.
          if (bitmap.supports(value)) {
            const lines = wrap(value, w - 4, bitmap.measure);
            draws.push(() => {
              lines.forEach((line, i) => {
                const length = bitmap.measure(line);
                const x =
                  e.align === "center"
                    ? Math.floor((width - length) / 2)
                    : e.align === "right"
                      ? width - p - 2 - length
                      : p + 2;
                bitmap.draw(ctx, line, x, top + i * lh + size);
              });
            });
            y += lines.length * lh;
            break;
          }
        }
        const crisp = (config.crisp || config.thermal) && face === "Classic";
        const printFace = crisp ? (config.bold ? "CrispBold" : "Crisp") : face;
        const font = `${size}px "${fonts[printFace]}"`;
        ctx.font = font;
        const lines = wrap(e.value, w - 4, (t) => ctx.measureText(t).width);
        draws.push(() => {
          ctx.font = font;
          ctx.textAlign = e.align ?? "left";
          const x =
            e.align === "center"
              ? 192
              : e.align === "right"
                ? width - p - 2
                : p + 2;
          ctx.save();
          ctx.lineJoin = "round";
          // Thin serif stems can fall to one dot after thresholding. Reinforce
          // glyph outlines only, before thresholding, without changing layout.
          // Use the actual font weights for Print Sans to keep counters open.
          const stroke = crisp
            ? 0
            : (config.bold ? 0.85 : 0) +
              (gray ? 0.55 : config.printType === "text" ? 0.35 : 0) +
              Math.max(0, softwareOffset) * 0.18;
          if (stroke) ctx.lineWidth = stroke;
          lines.forEach((line, i) => {
            const baseline = top + i * lh + size;
            ctx.fillText(line, x, baseline, w - 4);
            if (stroke) ctx.strokeText(line, x, baseline, w - 4);
          });
          if (crisp) {
            // Retain marginal edges as solid dots without thickening every stem.
            const glyphs = ctx.getImageData(p, top, w, lines.length * lh);
            mono(
              glyphs.data,
              w,
              "threshold",
              undefined,
              crispThreshold + softwareOffset * 12,
            );
            ctx.putImageData(glyphs, p, top);
          }
          ctx.restore();
        });
        y += lines.length * lh;
        break;
      }
      case "image": {
        const h = scaledHeight(e.source, w);
        draws.push(() => {
          ctx.drawImage(e.source as CanvasImageSource, p, top, w, h);
          const img = ctx.getImageData(p, top, w, h);
          const thresholdOnly = e.ink || config.printType === "text";
          mono(
            img.data,
            w,
            thresholdOnly ? "threshold" : gray ? "gray16" : config.dithering,
            e.ink ? undefined : config,
            e.ink ? 145 + softwareOffset * 12 : 145,
          );
          if (gray && !e.ink) photos.push({ top, image: img });
          else ctx.putImageData(img, p, top);
        });
        y += h;
        break;
      }
      case "qr": {
        const { step, size, m } = qrLayout(
          e.url,
          e.compact ? Math.min(234, w) : w,
        );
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
    if (doc.paginated && e !== doc.elements.at(-1)) breaks.push(y - 4);
  }
  const height = y + p - 8 + (decorated ? 28 : 0);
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
    if (doc.borderStyle === "Double") {
      ctx.strokeRect(2, 2, width - 4, height - 4);
      ctx.strokeRect(6, 6, width - 12, height - 12);
    } else {
      ctx.setLineDash(doc.borderStyle === "Dotted" ? [2, 5] : [8, 5]);
      ctx.strokeRect(4, 4, width - 8, height - 8);
      ctx.setLineDash([]);
    }
  }
  if (decorated) {
    trim(ctx, doc.stationery, p + 10);
    trim(ctx, doc.stationery, height - p - 10);
  }
  draws.forEach((draw) => draw());
  const img = ctx.getImageData(0, 0, width, height);
  mono(img.data, width, "threshold", undefined, 145 + softwareOffset * 12);
  // Keep QR modules and text binary; restore only the quantized photo regions.
  for (const { top, image } of photos) {
    for (let row = 0; row < image.height; row++) {
      img.data.set(
        image.data.subarray(row * w * 4, (row + 1) * w * 4),
        ((top + row) * width + p) * 4,
      );
    }
  }
  ctx.putImageData(img, 0, 0);
  const bitmap = gray ? packGray(img.data, config.depth) : pack(img.data);
  return doc.paginated ? { ...bitmap, breaks } : bitmap;
}

// Split only at measured element boundaries. Never cut a QR, picture or line of type.
export function printSegments(bitmap: Bitmap, limit: number): Bitmap[] {
  if (!bitmap.breaks || bitmap.height <= limit) return [bitmap];
  const parts: Bitmap[] = [];
  const stride = bitmap.bytes.length / bitmap.height;
  let start = 0;
  while (start < bitmap.height) {
    const end =
      bitmap.height - start <= limit
        ? bitmap.height
        : bitmap.breaks.filter((y) => y > start && y <= start + limit).at(-1);
    if (!end)
      throw Error("A section is too long. Increase the printer height limit.");
    parts.push({
      ...bitmap,
      breaks: undefined,
      height: end - start,
      bytes: bitmap.bytes.slice(start * stride, end * stride),
    });
    start = end;
  }
  return parts;
}
