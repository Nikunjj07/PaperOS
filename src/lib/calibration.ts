import { fonts, render, type Element, type Config } from "./render";
export const tests = ["Test text", "Test image", "Calibration strip"] as const;
export async function calibration(
  test: (typeof tests)[number],
  config: Config,
) {
  await Promise.all(
    Object.values(fonts).map((f) => document.fonts.load(`24px "${f}"`)),
  );
  const scene = document.createElement("canvas");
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
  const elements: Element[] =
    test === "Test text"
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
