import { useState } from "react";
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
      <label>
        Print density
        <select
          value={p.density}
          onChange={(e) =>
            update({ density: e.target.value as Preferences["density"] })
          }
        >
          <option value="light">Light</option>
          <option value="normal">Normal</option>
          <option value="dark">Dark</option>
        </select>
      </label>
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
