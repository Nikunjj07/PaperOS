import atlas from "./thermal-font.json";

// PaperOS Thermal, derived from DM Sans (SIL OFL, public/fonts/dm-sans-OFL.txt).
// One bitmap pixel is one head dot. See scripts/build-thermal-font.mjs.
const cache = new Map<string, Uint8Array>();
export function thermalFont(size: number, bold: boolean) {
  const strike = size < 24 ? 20 : size < 30 ? 24 : 30;
  const table: Record<string, string> = atlas[strike];
  const extra = bold ? 1 : 0;
  const gap = strike === 30 ? 3 : 2;
  const space = Math.round(strike / 4);
  function glyph(ch: string) {
    const encoded = table[ch];
    let bytes = cache.get(encoded);
    if (!bytes) {
      bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      cache.set(encoded, bytes);
    }
    return bytes;
  }
  function measure(line: string) {
    let width = 0;
    for (const c of line) width += table[c] ? glyph(c)[0] + extra + gap : space;
    return Math.max(0, width - (table[line.at(-1) ?? ""] ? gap : 0));
  }
  function draw(
    ctx: CanvasRenderingContext2D,
    line: string,
    x: number,
    baseline: number,
  ) {
    let pen = Math.round(x);
    for (const c of line) {
      if (!table[c]) {
        pen += space;
        continue;
      }
      const bytes = glyph(c);
      const [width, height, offset] = bytes;
      const top = Math.round(baseline) - strike + offset;
      for (let y = 0; y < height; y++) {
        let start = -1;
        for (let column = 0; column <= width; column++) {
          const i = y * width + column;
          if (column < width && bytes[3 + (i >> 3)] & (1 << (i % 8))) {
            if (start < 0) start = column;
          } else if (start >= 0) {
            ctx.fillRect(pen + start, top + y, column - start + extra, 1);
            start = -1;
          }
        }
      }
      pen += width + extra + gap;
    }
  }
  return {
    supports: (text: string) =>
      [...text].every((c) => !!table[c] || /\s/u.test(c)),
    measure,
    draw,
  };
}
