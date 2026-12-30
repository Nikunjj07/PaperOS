import { useEffect, useRef, useState } from "react";
import { thermalFont } from "@/lib/thermal-font";
import { nativeGray } from "@/lib/render";
import { grayEnergy } from "@/lib/gray";
import { preferences, type Preferences } from "@/lib/letters";
import { api } from "@/lib/api";
export function Settings({
  initial,
  saved,
}: {
  initial: Preferences;
  saved: () => void;
}) {
  const [p, set] = useState(initial),
    [message, note] = useState("");
  const sample = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = sample.current?.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 320, 66);
    ctx.fillStyle = "black";
    const font = thermalFont(24, p.bold);
    font.draw(ctx, "Hello from PaperOS!", 10, 26);
    font.draw(ctx, "Aa Bb · 0123456789", 10, 55);
  }, [p.thermal, p.bold]);
  function update(value: Partial<Preferences>) {
    set({ ...p, ...value });
    note("");
  }
  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("save", preferences.parse(p));
          saved();
          note("Preferences saved.");
        } catch (e) {
          note((e as Error).message);
        }
      }}
    >
      <h2>Mailbox & printer</h2>
      <label className="row">
        <input
          type="checkbox"
          checked={p.accepting}
          onChange={(e) => update({ accepting: e.target.checked })}
        />
        Accept new letters
      </label>
      <label>
        Maximum bitmap height · {p.maxHeight / 8} mm
        <input
          type="number"
          min={600}
          max={3200}
          required
          value={p.maxHeight || ""}
          onChange={(e) => update({ maxHeight: +e.target.value })}
        />
      </label>
      <small>
        600–3200 dots. Changing the limit or padding may prevent older letters
        from fitting. Restore previous settings if needed.
      </small>
      <label>
        Padding · {p.padding} dots
        <input
          type="range"
          min={8}
          max={32}
          value={p.padding}
          onChange={(e) => update({ padding: +e.target.value })}
        />
      </label>
      <hr />
      <h3>Print appearance</h3>
      <fieldset className="stack">
        <legend className="mb-2">Print type</legend>
        <div className="row">
          {(["text", "image"] as const).map((type) => (
            <button
              type="button"
              key={type}
              aria-pressed={p.printType === type}
              onClick={() =>
                update({
                  printType: type,
                  nativeGray: type === "image" && p.nativeGray,
                })
              }
            >
              {type === "text" ? "Text" : "Image"}
            </button>
          ))}
        </div>
        <small>
          {p.printType === "text"
            ? "Stronger lettering and solid black or white images. Letters use the 1-bit image command. Try hardware text mode in Printer → Sticky note comparison."
            : "For photographs and mixed letters. Choose how to print shades below."}
        </small>
      </fieldset>
      {p.printType === "image" && (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={p.nativeGray}
              onChange={(e) => update({ nativeGray: e.target.checked })}
            />
            Native grayscale · 16 shades (experimental)
          </label>
          <small>
            {p.nativeGray
              ? "Uses the SC03h grayscale protocol for the entire page. Save, then open Printer to test this depth before printing letters. Uncheck to return to monochrome."
              : "Monochrome uses black dots to simulate shades. This is the default."}
          </small>
        </>
      )}
      <label>
        Print depth · {p.depth}/7
        <input
          type="range"
          min={1}
          max={7}
          step={1}
          value={p.depth}
          onChange={(e) => update({ depth: +e.target.value })}
        />
        <span className="row between">
          <small>Light</small>
          <small>Dark</small>
        </span>
      </label>
      <small>
        {nativeGray(p)
          ? `Android reference · energy ${grayEnergy(p.depth)}. Start at 4 (4100). Levels 5–7 increase heat. The preview shows the dots only.`
          : "Depth adjusts the printed dots at normal energy. The scale is specific to PaperOS."}
      </small>
      <label>
        Regular text font
        <select
          value={p.thermal ? "thermal" : p.crisp ? "crisp" : "classic"}
          onChange={(e) =>
            update({
              thermal: e.target.value === "thermal",
              crisp: e.target.value === "crisp",
            })
          }
        >
          <option value="classic">Classic · serif</option>
          <option value="crisp">Crisp text · sans serif</option>
          <option value="thermal">Thermal · 203 dpi bitmap</option>
        </select>
      </label>
      {p.thermal && (
        <>
          <canvas
            ref={sample}
            width={320}
            height={66}
            className="max-w-full"
            aria-label="Thermal font sample"
          />
          <small>
            Whole-dot lettering with a two-dot minimum stroke. Bold adds one dot
            of width. Depth won’t change the bitmap. Text blocks outside the
            supported Latin set use Crisp text.
          </small>
        </>
      )}
      <small>
        Handwriting and typewriter styles stay unchanged. Line breaks may
        change.
      </small>
      <label className="row">
        <input
          type="checkbox"
          checked={p.bold}
          onChange={(e) => update({ bold: e.target.checked })}
        />
        Bold text
      </label>
      <label>
        Image contrast · {p.contrast}%
        <input
          type="range"
          min={75}
          max={150}
          value={p.contrast}
          onChange={(e) => update({ contrast: +e.target.value })}
        />
      </label>
      <label>
        Image sharpness · {p.sharpness}%
        <input
          type="range"
          min={0}
          max={100}
          value={p.sharpness}
          onChange={(e) => update({ sharpness: +e.target.value })}
        />
      </label>
      {p.printType === "image" && !p.nativeGray && (
        <label>
          Photo dithering
          <select
            value={p.dithering}
            onChange={(e) =>
              update({ dithering: e.target.value as Preferences["dithering"] })
            }
          >
            <option value="atkinson">Atkinson</option>
            <option value="floyd">Floyd–Steinberg</option>
            <option value="threshold">Threshold</option>
          </select>
        </label>
      )}
      <label className="row">
        <input
          type="checkbox"
          checked={p.effects}
          onChange={(e) => update({ effects: e.target.checked })}
        />
        Dashboard animations
      </label>
      <button className="primary">Save preferences</button>
      <p role="status">{message}</p>
    </form>
  );
}
