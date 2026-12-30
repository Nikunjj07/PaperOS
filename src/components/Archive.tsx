import { useEffect, useRef, useState } from "react";
import { browserRender, type Letter, type Preferences } from "@/lib/letters";
import { type Bitmap } from "@/lib/render";
import { api } from "@/lib/api";
import { Downloads } from "./Downloads";
import { Star } from "lucide-react";
type Entry = { id: string; printed_at: string; favourite: boolean };
export function Archive({
  prefs,
  reprint,
  ready,
}: {
  prefs: Preferences;
  reprint: (b: Bitmap) => void;
  ready: boolean;
}) {
  const [offset, page] = useState(0),
    [error, warn] = useState("");
  const [items, list] = useState<Entry[]>([]);
  const [favourites, filter] = useState(false);
  const [refresh, reload] = useState(0);
  const [saving, save] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const [bitmap, set] = useState<Bitmap>(),
    [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    api<{ items: typeof items }>("archive", { offset, favourites })
      .then((result) => {
        if (active) list(result.items);
      })
      .catch((e) => warn(e.message));
    return () => {
      active = false;
    };
  }, [offset, favourites, refresh]);
  function navigate(next: number, only: boolean) {
    set(undefined);
    preview.current?.replaceChildren();
    warn("");
    list([]);
    page(next);
    filter(only);
  }
  async function toggle(item: Entry) {
    save(true);
    warn("");
    try {
      await api("favourite", { id: item.id, favourite: !item.favourite });
      if (favourites && items.length === 1 && offset)
        navigate(offset - 20, true);
      else reload((v) => v + 1);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      save(false);
    }
  }
  async function open(id: string) {
    wait(true);
    warn("");
    set(undefined);
    preview.current?.replaceChildren();
    try {
      const { content, date } = await api<{ content: Letter; date: string }>(
        "view",
        { id },
      );
      const result = await browserRender(content, prefs, date.slice(0, 10));
      preview.current?.replaceChildren(result.canvas);
      set(result.bitmap);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="compose">
      <section className="panel stack">
        <h2>Printed letters</h2>
        <label className="row">
          <input
            type="checkbox"
            disabled={busy || saving}
            checked={favourites}
            onChange={(e) => navigate(0, e.target.checked)}
          />
          Favourites only
        </label>
        {!items.length && <p>No more printed letters.</p>}
        {items.map((item) => (
          <div key={item.id} className="flex gap-2">
            <button
              className="flex-1"
              disabled={busy || saving}
              onClick={() => open(item.id)}
            >
              View · {new Date(item.printed_at).toLocaleString()}
            </button>
            <button
              aria-label={item.favourite ? "Remove favourite" : "Add favourite"}
              aria-pressed={item.favourite}
              disabled={saving || busy}
              onClick={() => toggle(item)}
            >
              <Star size={18} fill={item.favourite ? "currentColor" : "none"} />
            </button>
          </div>
        ))}
        <div className="row">
          {offset > 0 && (
            <button
              disabled={busy || saving}
              onClick={() => navigate(offset - 20, favourites)}
            >
              Newer
            </button>
          )}
          {items.length === 20 && (
            <button
              disabled={busy || saving}
              onClick={() => navigate(offset + 20, favourites)}
            >
              Older
            </button>
          )}
        </div>
        {error && <p className="error">{error}</p>}
      </section>
      <section className="preview stack">
        <div ref={preview} className="slip" />
        {busy ? (
          "Loading…"
        ) : bitmap ? (
          <>
            <Downloads preview={preview} />
            <button disabled={!ready} onClick={() => reprint(bitmap)}>
              Reprint archived letter
            </button>
          </>
        ) : (
          "Choose a printed letter."
        )}
      </section>
    </div>
  );
}
