import { useEffect, useRef, useState } from "react";
import { browserRender, type Letter, type Preferences } from "@/lib/letters";
import { type Bitmap } from "@/lib/render";
import { api } from "@/lib/api";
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
  const [items, list] = useState<{ id: string; printed_at: string }[]>([]);
  const preview = useRef<HTMLDivElement>(null);
  const [bitmap, set] = useState<Bitmap>(),
    [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    api<{ items: typeof items }>("archive", { offset })
      .then((result) => {
        if (active) list(result.items);
      })
      .catch((e) => warn(e.message));
    return () => {
      active = false;
    };
  }, [offset]);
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
        {!items.length && <p>No more printed letters.</p>}
        {items.map((item) => (
          <button key={item.id} disabled={busy} onClick={() => open(item.id)}>
            View · {new Date(item.printed_at).toLocaleString()}
          </button>
        ))}
        <div className="row">
          {offset > 0 && (
            <button onClick={() => page(offset - 20)}>Newer</button>
          )}
          {items.length === 20 && (
            <button onClick={() => page(offset + 20)}>Older</button>
          )}
        </div>
        {error && <p className="error">{error}</p>}
      </section>
      <section className="preview stack">
        <div ref={preview} className="slip" />
        {busy ? (
          "Loading…"
        ) : bitmap ? (
          <button disabled={!ready} onClick={() => reprint(bitmap)}>
            Reprint archived letter
          </button>
        ) : (
          "Choose a printed letter."
        )}
      </section>
    </div>
  );
}
