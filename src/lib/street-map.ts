import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

export type Place = { lat: number; lon: number; name: string };
export function point(lat: number, lon: number) {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 85 ||
    Math.abs(lon) > 180
  )
    throw Error(
      "Choose a latitude between −85 and 85 and longitude between −180 and 180.",
    );
  return { lat: +lat.toFixed(4), lon: +lon.toFixed(4) };
}

export const placePlaceholder = "Delhi or 28.6139, 77.2090";

export async function findPlaces(
  query: string,
  signal: AbortSignal,
): Promise<Place[]> {
  const pair = query.match(/^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/);
  if (pair) return [{ ...point(+pair[1], +pair[2]), name: "" }];
  const response = await fetch(
    `https://photon.komoot.io/api/?limit=5&q=${encodeURIComponent(query)}`,
    { signal },
  );
  if (!response.ok) throw Error();
  const { features } = await response.json();
  return features.flatMap(
    ({
      geometry,
      properties: p,
    }: {
      geometry: { coordinates: number[] };
      properties: Record<string, string>;
    }) => {
      const [lon, lat] = geometry.coordinates;
      if (!p.name || Math.abs(lat) > 85) return [];
      return [
        {
          ...point(lat, lon),
          name: [...new Set([p.name, p.state, p.country].filter(Boolean))].join(
            ", ",
          ),
        },
      ];
    },
  );
}

// Web Mercator tile coordinates. Draw only streets, never labels or satellite imagery.
export async function streets({ lat, lon }: Place, signal: AbortSignal) {
  const metadata = await fetch("https://tiles.openfreemap.org/planet", {
    signal,
  });
  const pattern = (await metadata.json()).tiles[0];
  if (
    !/^https:\/\/tiles\.openfreemap\.org\/planet\/[\w-]+\/\{z\}\/\{x\}\/\{y\}\.pbf$/.test(
      pattern,
    )
  )
    throw Error();
  const n = 2 ** 14,
    scale = 640;
  const x = ((lon + 180) / 360) * n,
    y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 480;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 384, 480);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const tiles: Promise<void>[] = [];
  async function tile(i: number, j: number) {
    const url = pattern.replace("{z}/{x}/{y}", `14/${(i + n) % n}/${j}`);
    const res = await fetch(url, { signal, redirect: "error" });
    if (!res.ok) throw Error();
    const layer = new VectorTile(new Pbf(await res.arrayBuffer())).layers
      .transportation;
    if (!layer) return;
    const left = 192 + (i - x) * scale,
      top = 240 + (j - y) * scale;
    for (let k = 0; k < layer.length; k++) {
      const f = layer.feature(k),
        road = String(f.properties.class);
      if (
        f.type !== 2 ||
        !/^(motorway|trunk|primary|secondary|tertiary|minor|service|residential|living_street|unclassified)$/.test(
          road,
        )
      )
        continue;
      ctx.lineWidth = /^(motorway|trunk|primary|secondary)$/.test(road)
        ? 4
        : road === "service"
          ? 1.5
          : 2.3;
      ctx.beginPath();
      for (const line of f.loadGeometry()) {
        line.forEach((p, index) => {
          const px = left + (p.x * scale) / f.extent,
            py = top + (p.y * scale) / f.extent;
          if (index) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        });
      }
      ctx.stroke();
    }
  }
  for (
    let i = Math.floor(x - 192 / scale);
    i <= Math.floor(x + 192 / scale);
    i++
  )
    for (
      let j = Math.floor(y - 240 / scale);
      j <= Math.floor(y + 240 / scale);
      j++
    )
      tiles.push(tile(i, j));
  await Promise.all(tiles);
  return canvas;
}

export function snapshot(source: HTMLCanvasElement, height: number) {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = height;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(source, 0, (height - 480) / 2);
  if (!ctx.getImageData(0, 0, 384, height).data.some((v) => v < 120)) return "";
  ctx.beginPath();
  ctx.arc(192, height / 2, 9, 0, 2 * Math.PI);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "white";
  ctx.stroke();
  ctx.fill();
  return c.toDataURL();
}
