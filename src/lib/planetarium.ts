import {
  AstroTime,
  Body,
  EclipticLongitude,
  Equator,
  Illumination,
  KM_PER_AU,
  MoonPhase,
  Observer,
  RotateVector,
  Rotation_EQJ_HOR,
  Vector,
} from "astronomy-engine";
import catalog from "./sky-catalog.json";
import type { Element } from "./render";
import { skyDefaults, type Appearance } from "./letters";

type Pen = CanvasRenderingContext2D;
type XY = [number, number];
const rad = Math.PI / 180;
const planets = [
  Body.Mercury,
  Body.Venus,
  Body.Earth,
  Body.Mars,
  Body.Jupiter,
  Body.Saturn,
  Body.Uranus,
  Body.Neptune,
];
function circle(ctx: Pen, x: number, y: number, r: number, fill = false) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  if (fill) ctx.fill();
  else ctx.stroke();
}
function label(ctx: Pen, value: string, x: number, y: number, size = 19) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${size}px "Print Sans Bold", sans-serif`;
  ctx.fillText(value, x, y);
}
// Fixed J2000 label anchors in degrees, selected for the small chart.
const constellations: [string, number, number][] = [
  ["Orion", 84, -4],
  ["Leo", 158, 17],
  ["Taurus", 66, 18],
  ["Gemini", 105, 25],
  ["Ursa Major", 166, 55],
  ["Cygnus", 306, 41],
  ["Crux", 187, -60],
  ["Lyra", 282, 36],
  ["Virgo", 197, -5],
  ["Scorpius", 250, -30],
  ["Boötes", 220, 30],
  ["Carina", 130, -63],
  ["Cassiopeia", 15, 61],
  ["Aquila", 297, 4],
  ["Pegasus", 345, 22],
  ["Centaurus", 200, -45],
  ["Perseus", 51, 45],
  ["Auriga", 88, 40],
  ["Andromeda", 12, 38],
  ["Aries", 38, 22],
];
const brightStars: [string, number, number][] = [
  ["Sirius", 101.287, -16.716],
  ["Canopus", 95.988, -52.696],
  ["Arcturus", 213.915, 19.183],
  ["Vega", 279.235, 38.784],
  ["Capella", 79.172, 45.998],
  ["Rigel", 78.634, -8.202],
  ["Procyon", 114.825, 5.225],
  ["Altair", 297.696, 8.868],
  ["Antares", 247.352, -26.432],
  ["Spica", 201.298, -11.161],
  ["Polaris", 37.955, 89.264],
  ["Achernar", 24.429, -57.237],
];

// Write binary dots at device resolution so scaling cannot merge adjacent dots.
function stipple(
  ctx: Pen,
  r: number,
  ink: (x: number, y: number, i: number, j: number) => boolean,
) {
  const { a, e, f } = ctx.getTransform(),
    size = Math.round(360 * a);
  const img = ctx.getImageData(e, f, size, size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) / a - 180,
        y = (j + 0.5) / a - 180;
      if (x * x + y * y <= r * r && ink(x, y, i, j)) {
        const k = (j * size + i) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = 0;
      }
    }
  ctx.putImageData(img, e, f);
}

function chart(
  ctx: Pen,
  date: Date,
  lat: number,
  lon: number,
  opt: Appearance,
) {
  const observer = new Observer(lat, lon, 0);
  const time = new AstroTime(date),
    rot = Rotation_EQJ_HOR(time, observer);
  function project([ra, dec]: number[]): XY | null {
    const c = Math.cos(dec * rad);
    const v = RotateVector(
      rot,
      new Vector(
        c * Math.cos(ra * rad),
        c * Math.sin(ra * rad),
        Math.sin(dec * rad),
        time,
      ),
    );
    if (v.z < 0) return null;
    const r = (152 * Math.acos(Math.min(1, v.z))) / (Math.PI / 2);
    const angle = Math.atan2(v.y, v.x);
    return [180 + r * Math.sin(angle), 180 - r * Math.cos(angle)];
  }
  const ink = opt.dark ? "white" : "black",
    paper = opt.dark ? "black" : "white";
  if (opt.dark) stipple(ctx, 152, (_x, _y, i, j) => (i + j) % 2 === 0);
  circle(ctx, 180, 180, 152);
  circle(ctx, 180, 180, 158);
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36;
    const radius = i % 3 ? 156 : 160;
    ctx.beginPath();
    ctx.moveTo(180 + 152 * Math.cos(a), 180 + 152 * Math.sin(a));
    ctx.lineTo(180 + radius * Math.cos(a), 180 + radius * Math.sin(a));
    ctx.stroke();
  }
  if (opt.compass) {
    label(ctx, "N", 180, 11);
    label(ctx, "S", 180, 349);
    label(ctx, "E", 11, 180);
    label(ctx, "W", 349, 180);
  }
  ctx.strokeStyle = ctx.fillStyle = ink;
  if (opt.grid) {
    ctx.lineWidth = opt.dark ? 2 : 1.4;
    ctx.setLineDash([2, 6]);
    circle(ctx, 180, 180, 51);
    circle(ctx, 180, 180, 102);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(180, 180);
      ctx.lineTo(180 + 151 * Math.cos(a), 180 + 151 * Math.sin(a));
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  ctx.lineWidth = opt.dark ? 2.4 : 1.5;
  if (opt.lines)
    for (const line of catalog.lines) {
      let last: XY | null = null;
      for (const coords of line) {
        const p = project(coords);
        if (p && last) {
          ctx.beginPath();
          ctx.moveTo(...last);
          ctx.lineTo(...p);
          ctx.stroke();
        }
        last = p;
      }
    }
  const occupied: XY[] = [];
  for (const star of catalog.stars) {
    if (star[2] > [0, 2.9, 3.75, 4.25][opt.density]) continue;
    const p = project(star);
    if (!p) continue;
    const radius = Math.max(1.4, 3.8 - star[2] * 0.62) + (opt.dark ? 0.6 : 0);
    circle(ctx, ...p, radius, true);
    if (star[2] < 1.6) {
      occupied.push(p);
      ctx.fillRect(p[0] - radius - 2, p[1] - 1, radius * 2 + 4, 2);
      ctx.fillRect(p[0] - 1, p[1] - radius - 2, 2, radius * 2 + 4);
    }
  }
  if (opt.planets)
    for (const planet of planets) {
      if (planet === Body.Earth) continue;
      const eq = Equator(planet, date, observer, false, true);
      const p = project([eq.ra * 15, eq.dec]);
      if (p) {
        circle(ctx, ...p, 6);
        circle(ctx, ...p, 2, true);
        occupied.push(p);
      }
    }
  // Curve short names along a shallow arc and keep clear of bright objects.
  const labels: { x: number; y: number; w: number }[] = [];
  function annotate([name, ra, dec]: [string, number, number], star: boolean) {
    const p = project([ra, dec]);
    if (!p) return;
    ctx.save();
    ctx.font = star ? '15px "Print Sans Bold"' : '17px "Print Sans Bold"';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const chars = Array.from(name);
    const widths = chars.map((ch) => ctx.measureText(ch).width + 0.7);
    const w = widths.reduce((a, b) => a + b, 0) / 2;
    for (const dy of [-15, 16, -25, 26]) {
      const x = p[0],
        y = p[1] + dy;
      if (
        Math.hypot(Math.abs(x - 180) + w, Math.abs(y - 180) + 12) > 149 ||
        occupied.some(
          ([u, v]) => Math.abs(x - u) < w + 5 && Math.abs(y - v) < 14,
        ) ||
        labels.some(
          (l) => Math.abs(x - l.x) < w + l.w + 6 && Math.abs(y - l.y) < 24,
        )
      )
        continue;
      labels.push({ x, y, w });
      ctx.strokeStyle = paper;
      ctx.lineWidth = opt.dark ? 2.6 : 4;
      ctx.lineJoin = "round";
      for (const outline of [true, false]) {
        let left = -w;
        for (let i = 0; i < chars.length; i++) {
          const dx = left + widths[i] / 2;
          ctx.save();
          ctx.translate(x + dx, y + (star ? 0 : (dx * dx) / 380));
          if (!star) ctx.rotate(dx / 190);
          if (outline) ctx.strokeText(chars[i], 0, 0);
          else ctx.fillText(chars[i], 0, 0);
          ctx.restore();
          left += widths[i];
        }
      }
      break;
    }
    ctx.restore();
  }
  if (opt.stars)
    for (const s of brightStars) if (labels.length < 3) annotate(s, true);
  if (opt.names)
    for (const c of constellations) if (labels.length < 6) annotate(c, false);
}
export function lunar(date: Date) {
  const phase = MoonPhase(date);
  const info = Illumination(Body.Moon, date);
  const names = [
    "New Moon",
    "Waxing Crescent",
    "First Quarter",
    "Waxing Gibbous",
    "Full Moon",
    "Waning Gibbous",
    "Last Quarter",
    "Waning Crescent",
  ];
  return {
    name: names[Math.round(phase / 45) % 8],
    waxing: phase < 180,
    fraction: info.phase_fraction,
    km: Math.round(info.geo_dist * KM_PER_AU),
  };
}
// Approximate near-side maria on a north-up disk: centre and ellipse radii.
const maria = [
  [-45, -71, 48, 38],
  [-96, -30, 34, 65],
  [-81, 2, 36, 29],
  [-58, -24, 36, 24],
  [-37, 47, 28, 21],
  [-82, 55, 17, 15],
  [40, -62, 30, 26],
  [68, -20, 34, 25],
  [109, -42, 13, 17],
  [98, 12, 17, 28],
  [73, 34, 15, 14],
  [12, -19, 18, 13],
];
function moon(ctx: Pen, m: ReturnType<typeof lunar>) {
  const r = 143;
  stipple(ctx, r, (x, y, i, j) => {
    const edge = Math.sqrt(r * r - y * y);
    const shadow = (m.waxing ? x : -x) < edge * (1 - 2 * m.fraction);
    const u = x + 3 * Math.sin(y * 0.16) + 2 * Math.cos(x * 0.44 + y * 0.6);
    const v = y + 4 * Math.cos(x * 0.15) + 2 * Math.sin(y * 0.49 - x * 0.58);
    const sea = maria.some(
      ([cx, cy, w, h]) => ((u - cx) / w) ** 2 + ((v - cy) / h) ** 2 < 1,
    );
    const grain = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
    const noise =
      (Math.imul(grain ^ (grain >>> 13), 1274126177) >>> 0) / 4294967296;
    const limb = (x * x + y * y) / (r * r);
    const tone =
      (shadow ? 0.37 : 0.035) +
      (sea ? (shadow ? 0.11 : 0.19) : 0) +
      0.085 * limb ** 4;
    return (i + j) % 2 === 0 && noise < Math.min(1, tone * 2);
  });
  circle(ctx, 180, 180, r);
  circle(ctx, 180, 180, 148);
  ctx.setLineDash([2, 7]);
  circle(ctx, 180, 180, 153);
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let y = -r; y <= r; y++) {
    const x =
      (m.waxing ? 1 : -1) * Math.sqrt(r * r - y * y) * (1 - 2 * m.fraction);
    ctx.lineTo(180 + x, 180 + y);
  }
  ctx.stroke();
  ctx.save();
  circle(ctx, 180, 180, 141);
  ctx.clip();
  for (const [x, y] of [
    [-20, 99],
    [-49, -24],
    [-110, -48],
  ]) {
    ctx.strokeStyle = "white";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        len = 12 + ((i * 17) % 49);
      ctx.beginPath();
      ctx.moveTo(180 + x, 180 + y);
      ctx.lineTo(180 + x + len * Math.cos(a), 180 + y + len * Math.sin(a));
      ctx.stroke();
    }
  }
  for (const [x, y, size] of [
    [-20, 99, 6],
    [-49, -24, 7],
    [-110, -48, 5],
    [-17, 119, 8],
    [-22, -110, 6],
    [29, 72, 6],
    [48, 35, 5],
    [6, 21, 7],
    [3, 33, 5],
    [67, 79, 5],
    [-87, 42, 4],
    [110, 53, 4],
    [48, -88, 4],
    [82, -58, 4],
    [78, 27, 3],
    [-61, 78, 4],
    [-111, 8, 3],
  ]) {
    ctx.save();
    ctx.translate(180 + x, 180 + y);
    ctx.rotate(Math.atan2(y, x));
    ctx.scale(Math.sqrt(1 - (x * x + y * y) / (r * r)), 1);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "white";
    circle(ctx, 0, 0, size + 1);
    ctx.strokeStyle = "black";
    ctx.beginPath();
    ctx.arc(0, 0, size, 0.2, 4.6);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
function planetIcon(ctx: Pen, i: number, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "white";
  circle(ctx, 0, 0, r + 3, true);
  ctx.fillStyle = "black";
  ctx.lineWidth = 2;
  circle(ctx, 0, 0, r);
  ctx.save();
  ctx.clip();
  if (i === 0 || i === 3) {
    for (const [u, v, s] of [
      [-3, -2, 2],
      [3, 3, 1.6],
      [3, -4, 1],
    ])
      circle(ctx, u, v, s, i === 3);
    if (i === 3) ctx.fillRect(-r, -r, 2 * r, 4);
  } else if (i === 2) {
    for (const path of [
      [-10, -7, -3, -8, 1, -4, -4, 0, -3, 3, -8, 1],
      [1, -8, 9, -6, 9, 0, 6, 1, 3, 8, 0, 2, -1, -2, 3, -4],
    ]) {
      ctx.beginPath();
      for (let k = 0; k < path.length; k += 2) ctx.lineTo(path[k], path[k + 1]);
      ctx.fill();
    }
  } else {
    ctx.rotate([0, -0.5, 0, 0, 0.16, -0.42, 1.24, -0.24][i]);
    const step = i === 4 ? 5 : i === 7 ? 3 : 7;
    for (let h = -r + 3; h < r; h += step) {
      ctx.beginPath();
      ctx.moveTo(-r, h);
      ctx.quadraticCurveTo(0, h + (i === 1 ? 9 : 3), r, h);
      ctx.stroke();
    }
    if (i === 4) {
      ctx.beginPath();
      ctx.ellipse(4, 4, 4, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (i === 7) {
      ctx.fillStyle = "white";
      circle(ctx, -3, 3, 2, true);
    }
  }
  ctx.restore();
  if (i === 5 || i === 6) {
    ctx.rotate(i === 5 ? -0.42 : 1.24);
    ctx.beginPath();
    ctx.ellipse(0, 0, i === 5 ? 19 : 13, 4, 0, -0.95, Math.PI + 0.95);
    ctx.strokeStyle = "white";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "black";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}
function solar(ctx: Pen, date: Date, names: boolean) {
  circle(ctx, 180, 180, 9);
  circle(ctx, 180, 180, 4, true);
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.translate(180, 180);
    ctx.rotate((i * Math.PI) / 6);
    ctx.fillRect(12, -1, i % 2 ? 4 : 7, 2);
    ctx.restore();
  }
  const positions = planets.map((_, i) => {
    const a = EclipticLongitude(planets[i], date) * rad;
    const r = 33 + 19 * i;
    ctx.lineWidth = 1.6;
    circle(ctx, 180, 180, r);
    return {
      x: 180 + r * Math.cos(a),
      y: 180 - r * Math.sin(a),
      r: [7, 9, 10, 8, 13, 10, 9, 9][i],
    };
  });
  const boxes = [
    { x: 180, y: 180, w: 18, h: 18 },
    ...positions.map(({ x, y, r }, i) => ({
      x,
      y,
      w: i === 5 ? 20 : r + 2,
      h: r + 3,
    })),
  ];
  positions.forEach(({ x, y, r }, i) => {
    ctx.save();
    ctx.translate(x, y);
    if (
      positions.some(
        (p, k) =>
          k !== i &&
          Math.hypot(p.x - x, p.y - y) < boxes[i + 1].w + boxes[k + 1].w,
      )
    )
      ctx.scale(0.65, 0.65);
    planetIcon(ctx, i, 0, 0, r);
    ctx.restore();
  });
  if (!names) return;
  for (const [i, p] of positions.entries()) {
    const name = planets[i];
    ctx.font = '16px "Print Sans Bold"';
    const w = ctx.measureText(name).width / 2 + 2;
    for (const [dx, dy] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const x = Math.max(w + 1, Math.min(359 - w, p.x + dx * (p.r + w + 5))),
        y = p.y + dy * (p.r + 14);
      if (
        y < 11 ||
        y > 349 ||
        boxes.some(
          (b) => Math.abs(x - b.x) < w + b.w && Math.abs(y - b.y) < 10 + b.h,
        )
      )
        continue;
      boxes.push({ x, y, w, h: 10 });
      ctx.fillStyle = "white";
      ctx.fillRect(x - w, y - 9, w * 2, 18);
      ctx.fillStyle = "black";
      label(ctx, name, x, y, 16);
      break;
    }
  }
}
export type SkyInput = {
  appearance?: Appearance;
  template: "Star Map" | "Moon Memory" | "Solar System Snapshot";
  lat: number;
  lon: number;
  location: string;
  day: string;
  clock: string;
  offset: number;
  text: string;
};
export function skyElements(b: SkyInput): Element[] {
  const elements: Element[] = [];
  const line = (value: string, size = 22) =>
    elements.push({ kind: "text", value, align: "center", size });
  elements.push(
    {
      kind: "text",
      value: "POCKET PLANETARIUM",
      face: "Typewriter",
      align: "center",
      size: 24,
    },
    { kind: "rule" },
  );
  line(b.template, b.template === "Solar System Snapshot" ? 27 : 34);
  const date = new Date(
    Date.parse(`${b.day}T${b.clock}:00Z`) - b.offset * 60000,
  );
  if (!Number.isFinite(+date) || b.day < "1900-01-01" || b.day > "2100-12-31")
    return elements;
  const pad = (n: number) => String(n).padStart(2, "0");
  const offset = Math.abs(b.offset);
  const zone = `UTC${b.offset < 0 ? "-" : "+"}${pad(Math.floor(offset / 60))}:${pad(offset % 60)}`;
  if (b.template === "Star Map") {
    if (!b.location.trim()) return elements;
    elements.push({
      kind: "illustration",
      draw: (ctx) =>
        chart(ctx, date, b.lat, b.lon, b.appearance ?? skyDefaults),
    });
    line(b.location, 27);
  } else if (b.template === "Moon Memory") {
    const m = lunar(date);
    elements.push({ kind: "illustration", draw: (ctx) => moon(ctx, m) });
    line(m.name, 27);
    line(`${(m.fraction * 100).toFixed(1)}% illuminated`);
    line(`${m.km.toLocaleString("en-US")} km from Earth`, 20);
  } else {
    elements.push({
      kind: "illustration",
      draw: (ctx) => solar(ctx, date, b.appearance?.planetNames ?? false),
    });
    line("Orbits not to scale", 18);
  }
  elements.push({ kind: "rule" });
  line(`${b.day}   ${b.clock}`, 22);
  line(zone, 18);
  if (b.text)
    elements.push({
      kind: "text",
      face: "Handwritten",
      align: "center",
      value: b.text,
      size: 28,
    });
  return elements;
}
