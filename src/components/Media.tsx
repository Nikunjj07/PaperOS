import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { Camera, Upload, RotateCw, Undo2, Redo2, Eraser } from "lucide-react";
type Change = (image: string) => void;
const initial = {
  angle: 0,
  ratio: 0,
  zoom: 100,
  x: 50,
  y: 50,
  brightness: 100,
  contrast: 100,
};
export function Photo({ change }: { change: Change }) {
  // Image decoding may finish after a Spotify lookup or another field edit.
  const commit = useRef<Change | null>(change);
  useLayoutEffect(() => {
    commit.current = change;
    return () => {
      commit.current = null;
    };
  }, [change]);
  const original = useRef<HTMLCanvasElement | null>(null),
    display = useRef<HTMLCanvasElement>(null);
  const [settings, set] = useState(initial),
    [loaded, ready] = useState(false),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  function adjust(s: typeof initial) {
    const src = original.current!,
      dest = display.current!;
    set(s);
    const rotated = s.angle % 180 !== 0;
    const w = rotated ? src.height : src.width,
      h = rotated ? src.width : src.height;
    const ratio = s.ratio || w / h;
    if (!s.ratio && (ratio < 0.1 || ratio > 20)) {
      warn(
        "Choose a square, portrait or landscape crop for this extreme aspect ratio.",
      );
      dest.width = 1;
      dest.height = 1;
      commit.current?.("");
      return;
    }
    warn("");
    const cw = (Math.min(w, h * ratio) * 100) / s.zoom,
      ch = cw / ratio;
    dest.width = Math.max(
      1,
      Math.min(
        384,
        Math.floor(Math.sqrt(215000 * ratio)),
        Math.round(1500 * ratio),
      ),
    );
    dest.height = Math.min(1500, Math.max(1, Math.round(dest.width / ratio)));
    const ctx = dest.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, dest.width, dest.height);
    ctx.imageSmoothingQuality = "high";
    ctx.scale(dest.width / cw, dest.height / ch);
    ctx.translate(
      w / 2 - ((w - cw) * s.x) / 100,
      h / 2 - ((h - ch) * s.y) / 100,
    );
    ctx.rotate((s.angle * Math.PI) / 180);
    ctx.filter = `brightness(${s.brightness}%) contrast(${s.contrast}%)`;
    ctx.drawImage(src, -src.width / 2, -src.height / 2);
    commit.current?.(dest.toDataURL());
  }
  async function load(file?: File) {
    if (!file) return;
    wait(true);
    warn("");
    try {
      if (
        !/^image\/(jpeg|png|webp|avif|gif|bmp|heic)$/.test(file.type) ||
        file.size > 16000000
      )
        throw Error();
      const image = await createImageBitmap(file);
      try {
        if (!commit.current) return;
        if (image.width * image.height > 50000000) throw Error();
        const scale = Math.min(1, 2048 / Math.max(image.width, image.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(image.width * scale));
        c.height = Math.max(1, Math.round(image.height * scale));
        c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
        original.current = c;
        ready(true);
        adjust(initial);
      } finally {
        image.close();
      }
    } catch {
      warn("Couldn’t read that image. Try a JPEG, PNG or WebP under 16 MB.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <div className="row">
        {[false, true].map((camera) => (
          <label className="btn" key={String(camera)}>
            {camera ? (
              <>
                <Camera size={17} />
                Camera
              </>
            ) : (
              <>
                <Upload size={17} />
                {loaded ? "Replace" : "Choose photo"}
              </>
            )}
            <input
              type="file"
              className="sr-only"
              disabled={busy}
              accept="image/*"
              capture={camera ? "environment" : undefined}
              onChange={(e) => {
                load(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        ))}
        {loaded && (
          <button
            onClick={() => {
              ready(false);
              original.current = null;
              change("");
            }}
          >
            Remove image
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      {busy && "Processing…"}
      <canvas
        hidden={!loaded}
        className="mx-auto max-w-full max-h-72 object-contain"
        ref={display}
      />
      {loaded && (
        <>
          <div className="row">
            <select
              className="flex-1"
              aria-label="Crop"
              value={settings.ratio}
              onChange={(e) => adjust({ ...settings, ratio: +e.target.value })}
            >
              <option value={0}>Original shape</option>
              <option value={1}>Square</option>
              <option value={0.75}>Portrait</option>
              <option value={4 / 3}>Landscape</option>
            </select>
            <button
              onClick={() =>
                adjust({ ...settings, angle: (settings.angle + 90) % 360 })
              }
            >
              <RotateCw size={16} />
              Rotate
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(["zoom", "x", "y", "brightness", "contrast"] as const).map(
              (k) => (
                <label key={k}>
                  {
                    {
                      zoom: "Crop zoom",
                      x: "Horizontal",
                      y: "Vertical",
                      brightness: "Brightness",
                      contrast: "Contrast",
                    }[k]
                  }{" "}
                  · {settings[k]}
                  <input
                    type="range"
                    min={k === "zoom" ? 100 : 0}
                    max={
                      k === "zoom" ? 300 : k === "x" || k === "y" ? 100 : 200
                    }
                    value={settings[k]}
                    onChange={(e) =>
                      adjust({ ...settings, [k]: +e.target.value })
                    }
                  />
                </label>
              ),
            )}
          </div>
        </>
      )}
    </div>
  );
}
export function Doodle({ change }: { change: Change }) {
  const ref = useRef<HTMLCanvasElement>(null),
    pointer = useRef<number | null>(null);
  const [size, brush] = useState(6),
    [erase, toggle] = useState(false);
  const [past, save] = useState<ImageData[]>([]),
    [future, redo] = useState<ImageData[]>([]);
  function ctx() {
    return ref.current!.getContext("2d", { willReadFrequently: true })!;
  }
  function snapshot() {
    return ctx().getImageData(0, 0, 384, 320);
  }
  function publish() {
    const img = snapshot();
    change(
      img.data.some((v, i) => i % 4 === 3 && v > 120)
        ? ref.current!.toDataURL()
        : "",
    );
  }
  function restore(source: ImageData[], undo: boolean) {
    const before = snapshot();
    ctx().putImageData(source.at(-1)!, 0, 0);
    save(undo ? past.slice(0, -1) : [...past, before]);
    redo(undo ? [...future, before] : future.slice(0, -1));
    publish();
  }
  function push() {
    save([...past.slice(-29), snapshot()]);
    redo([]);
  }
  function draw(e: PointerEvent<HTMLCanvasElement>, start = false) {
    const rect = e.currentTarget.getBoundingClientRect(),
      c = ctx();
    const x = ((e.clientX - rect.left) * 384) / rect.width,
      y = ((e.clientY - rect.top) * 320) / rect.height;
    if (start) {
      if (pointer.current !== null) return;
      pointer.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      push();
      c.globalCompositeOperation = erase ? "destination-out" : "source-over";
      c.lineWidth = size;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(x + 0.01, y);
    }
    if (pointer.current !== e.pointerId) return;
    c.lineTo(x, y);
    c.stroke();
    c.beginPath();
    c.moveTo(x, y);
  }
  return (
    <div className="stack">
      <div className="row">
        <button aria-pressed={erase} onClick={() => toggle(!erase)}>
          <Eraser size={16} />
          {erase ? "Use pen" : "Eraser"}
        </button>
        <button
          aria-label="Undo"
          disabled={!past.length}
          onClick={() => restore(past, true)}
        >
          <Undo2 size={16} />
        </button>
        <button
          aria-label="Redo"
          disabled={!future.length}
          onClick={() => restore(future, false)}
        >
          <Redo2 size={16} />
        </button>
        <button
          onClick={() => {
            if (confirm("Clear your drawing?")) {
              push();
              ctx().clearRect(0, 0, 384, 320);
              publish();
            }
          }}
        >
          Clear
        </button>
      </div>
      <label>
        Brush · {size} px
        <input
          type="range"
          min={2}
          max={36}
          value={size}
          onChange={(e) => brush(+e.target.value)}
        />
      </label>
      <canvas
        ref={ref}
        aria-label="Drawing surface"
        className="w-full bg-white touch-none outline outline-stone-300 rounded cursor-crosshair"
        width={384}
        height={320}
        onPointerDown={(e) => draw(e, true)}
        onPointerMove={(e) => draw(e)}
        onLostPointerCapture={(e) => {
          if (e.pointerId === pointer.current) {
            pointer.current = null;
            publish();
          }
        }}
      />
    </div>
  );
}
