import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import {
  defaultLimits,
  describeLimits,
  type SendingLimits as Limits,
} from "@/lib/sending-limits";

const presets: { name: string; limits: Limits }[] = [
  { name: "Standard", limits: defaultLimits },
  {
    name: "Close friend",
    limits: { dailyLimit: 5, weeklyLimit: 20, totalLimit: null },
  },
  {
    name: "Friend",
    limits: { dailyLimit: 3, weeklyLimit: 10, totalLimit: null },
  },
  {
    name: "Guest",
    limits: { dailyLimit: 1, weeklyLimit: 3, totalLimit: null },
  },
  {
    name: "One letter",
    limits: { dailyLimit: null, weeklyLimit: null, totalLimit: 1 },
  },
  {
    name: "No individual limits",
    limits: { dailyLimit: null, weeklyLimit: null, totalLimit: null },
  },
];
const fields = [
  { name: "dailyLimit", label: "Per day", max: 20 },
  { name: "weeklyLimit", label: "Per week", max: 140 },
  { name: "totalLimit", label: "Total", max: 2147483647 },
] as const;
function LimitFields({
  values = defaultLimits,
  disabled,
}: {
  values?: Limits;
  disabled: boolean;
}) {
  const [limits, setLimits] = useState<Limits>(values);
  const [preset, setPreset] = useState(
    () =>
      presets.find((p) =>
        fields.every(({ name }) => p.limits[name] === values[name]),
      )?.name ?? "Custom",
  );
  return (
    <fieldset disabled={disabled} className="stack">
      <label>
        Sending limits
        <select
          value={preset}
          onChange={(e) => {
            setPreset(e.target.value);
            const pick = presets.find((p) => p.name === e.target.value);
            if (pick) setLimits(pick.limits);
          }}
        >
          {presets.map((p) => (
            <option key={p.name}>{p.name}</option>
          ))}
          <option>Custom</option>
        </select>
      </label>
      <div className="grid grid-cols-3 gap-2">
        {fields.map(({ name, label, max }) => (
          <label key={name}>
            {label}
            <input
              type="number"
              name={name}
              min={1}
              max={max}
              placeholder="∞"
              value={limits[name] ?? ""}
              onChange={(e) => {
                setPreset("Custom");
                setLimits({
                  ...limits,
                  [name]: e.target.value === "" ? null : e.target.valueAsNumber,
                });
              }}
            />
          </label>
        ))}
      </div>
      <small>
        Leave a field blank for no limit. Total covers the life of this
        invitation. The mailbox accepts up to 20 letters a day across all
        invitations.
      </small>
    </fieldset>
  );
}
function readLimits(form: HTMLFormElement): Limits {
  const data = new FormData(form);
  const read = (name: keyof Limits) =>
    data.get(name) ? Number(data.get(name)) : null;
  return {
    dailyLimit: read("dailyLimit"),
    weeklyLimit: read("weeklyLimit"),
    totalLimit: read("totalLimit"),
  };
}
type Entry = Limits & {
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
  const [editing, edit] = useState<string>();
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
    action: "invite" | "replace" | "revoke" | "refresh" | "limits",
    item?: Entry,
    limits?: Limits,
  ) {
    if (busy) return;
    if (
      item &&
      action !== "limits" &&
      !confirm(
        `${action === "replace" ? "Replace the code for" : "Revoke access for"} ${item.label}? Any existing code or browser access will stop working immediately.`,
      )
    )
      return;
    wait(true);
    warn("");
    mark(false);
    try {
      if (action === "limits") {
        await api("limits", { id: item?.id, ...limits });
        edit(undefined);
      } else if (action === "revoke") {
        await api("revoke", { id: item?.id });
        if (issued?.id === item?.id) show(undefined);
      } else if (action !== "refresh") {
        const result = await api<Issued>(
          action,
          item ? { id: item.id } : { label: label.trim(), ...limits },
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
              void manage("invite", undefined, readLimits(e.currentTarget));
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
            <LimitFields disabled={busy} />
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
          Daily limits reset at midnight IST and weekly limits reset on Mondays.
          Anonymous and scheduled letters count when submitted. Editing limits
          or replacing a code keeps previous usage.
        </small>
        {!items.length && !busy && !error && <p>No invitations yet.</p>}
        {items.map((item) => (
          <article className="stack" key={item.id}>
            <hr />
            <div className="row between">
              <div className="min-w-0 break-all">
                <strong>{item.label}</strong>
                <p>{item.status}</p>
                {item.status !== "Revoked" && <p>{describeLimits(item)}</p>}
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
                    disabled={busy}
                    onClick={() =>
                      edit(editing === item.id ? undefined : item.id)
                    }
                    aria-expanded={editing === item.id}
                  >
                    {editing === item.id ? "Cancel" : "Edit limits"}
                  </button>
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
            {editing === item.id && item.status !== "Revoked" && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void manage("limits", item, readLimits(e.currentTarget));
                }}
              >
                <LimitFields disabled={busy} values={item} />
                <button type="submit" className="primary" disabled={busy}>
                  Save limits
                </button>
              </form>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
