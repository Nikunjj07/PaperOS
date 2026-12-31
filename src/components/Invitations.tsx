import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type Entry = {
  id: string;
  label: string;
  status: "Pending" | "Redeemed" | "Revoked" | "Expired";
  created: string;
  expires: string | null;
};
type Issued = { code: string; id: string };
const list = () => api<{ items: Entry[] }>("invitations");

export function Invitations() {
  const [items, setItems] = useState<Entry[]>([]);
  const [issued, show] = useState<Issued>();
  const [label, name] = useState("");
  const [busy, wait] = useState(true);
  const [error, warn] = useState("");
  const [copied, mark] = useState(false);
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    let active = true;
    list()
      .then((r) => {
        if (active) setItems(r.items);
      })
      .catch((e) => {
        if (active) warn(e.message);
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function manage(
    action: "invite" | "replace" | "revoke" | "refresh",
    item?: Entry,
  ) {
    if (busy) return;
    if (
      item &&
      !confirm(
        `${action === "replace" ? "Replace the code for" : "Revoke access for"} ${item.label}? Any existing code or browser access will stop working immediately.`,
      )
    )
      return;
    wait(true);
    warn("");
    mark(false);
    try {
      if (action === "revoke") {
        await api("revoke", { id: item?.id });
        if (issued?.id === item?.id) show(undefined);
      } else if (action !== "refresh") {
        const result = await api<Issued>(
          action,
          item ? { id: item.id } : { label: label.trim() },
        );
        show(result);
        name("");
        top.current?.scrollIntoView({ block: "start" });
      }
      const result = await list();
      setItems(result.items);
      if (
        action === "refresh" &&
        issued &&
        !result.items.some((i) => i.id === issued.id && i.status === "Pending")
      )
        show(undefined);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <section ref={top} className="panel stack">
        <h2>Invite a sender</h2>
        <p>
          Share a code privately. The first browser to redeem it can send for up
          to one year. Your label stays separate from letters.
        </p>
        {issued ? (
          <div className="stack">
            <small>Copy this code now. It won’t be shown again.</small>
            <output className="text-2xl font-mono tracking-widest select-all">
              {issued.code}
            </output>
            <div className="row">
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(issued.code);
                    mark(true);
                  } catch {
                    warn("Select the code above to copy it manually.");
                  }
                }}
              >
                {copied ? "Copied" : "Copy code"}
              </button>
              <button onClick={() => show(undefined)}>Done</button>
            </div>
          </div>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void manage("invite");
            }}
          >
            <label>
              Private label
              <input
                value={label}
                onChange={(e) => name(e.target.value)}
                maxLength={60}
                placeholder="e.g. Sam"
                disabled={busy}
              />
            </label>
            <button
              type="submit"
              className="primary"
              disabled={!label.trim() || busy}
            >
              Generate code
            </button>
          </form>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>
      <section className="panel stack">
        <div className="row between">
          <h2>Sending access</h2>
          <button disabled={busy} onClick={() => manage("refresh")}>
            Refresh invitations
          </button>
        </div>
        <small>
          Replacing a code also revokes the old browser. Previously accepted
          letters stay in the mailbox.
        </small>
        {!items.length && !busy && !error && <p>No invitations yet.</p>}
        {items.map((item) => (
          <article className="stack" key={item.id}>
            <hr />
            <div className="row between">
              <div className="min-w-0 break-all">
                <strong>{item.label}</strong>
                <p>{item.status}</p>
                <small>
                  Created {new Date(item.created).toLocaleDateString()}
                  {item.status === "Redeemed" && item.expires
                    ? ` · Expires ${new Date(item.expires).toLocaleDateString()}`
                    : ""}
                </small>
              </div>
              {item.status !== "Revoked" && (
                <div className="row">
                  <button
                    disabled={busy || !!issued}
                    onClick={() => manage("replace", item)}
                  >
                    Replace
                  </button>
                  {item.status !== "Expired" && (
                    <button
                      disabled={busy}
                      onClick={() => manage("revoke", item)}
                    >
                      Revoke
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
