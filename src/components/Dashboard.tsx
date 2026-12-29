"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bluetooth, Printer, Mail } from "lucide-react";
import { Brand } from "./Header";
import { Settings } from "./Settings";
import { Archive } from "./Archive";
import { api } from "@/lib/api";
import {
  browserRender,
  defaults,
  type Letter,
  type Preferences,
} from "@/lib/letters";
import { compatibility, SC03h } from "@/lib/printer";
import { calibration, tests } from "@/lib/calibration";
import type { Bitmap } from "@/lib/render";
type Stats = {
  available: number;
  printed: number;
  scheduled: number;
  last: string | null;
  settings: Preferences;
  active: "claimed" | "printing" | "uncertain" | null;
  token: string | null;
};
const upcoming = [
  "Music Memories",
  "Location Souvenirs",
  "Pocket Planetarium",
  "The Visitor Archive",
  "The Infinite Rabbit Hole",
  "The Case File",
];
const tabs = [
  "Applications",
  "Mailbox",
  "Archive",
  "Printer",
  "Settings",
] as const;
export default function Dashboard() {
  const router = useRouter();
  const [tab, go] = useState<(typeof tabs)[number]>("Applications");
  const [stats, show] = useState<Stats>(),
    [offline, fail] = useState("");
  const [connected, status] = useState(false),
    [busy, wait] = useState(false),
    [later, defer] = useState(false);
  const [error, warn] = useState(""),
    [message, note] = useState("");
  const [driver] = useState(() => new SC03h(status));
  const lock = useRef(false),
    generation = useRef(0);
  const refresh = useCallback(async () => {
    const n = ++generation.current;
    try {
      const result = await api<Stats>("stats");
      if (n === generation.current) {
        show(result);
        fail("");
      }
    } catch (e) {
      if (n === generation.current) {
        fail((e as Error).message);
        if ((e as Error).message.startsWith("Session expired"))
          router.replace("/login");
      }
    }
  }, [router]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!lock.current) refresh();
    }, 10000);
    const first = setTimeout(refresh, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
      driver.disconnect();
    };
  }, [driver, refresh]);
  const prefs = stats?.settings ?? defaults;
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    note("");
    try {
      await fn();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Operation failed. Please retry.");
    } finally {
      await refresh();
      lock.current = false;
      wait(false);
    }
  }
  const transmit = (bitmap: Bitmap) =>
    driver.print(bitmap, prefs.density, (n) => note(`Printing… ${n}%`));
  async function blind(retry = false) {
    if (!driver.isConnected() || !stats || offline)
      throw Error("Reconnect and refresh before printing.");
    note("Preparing your letter…");
    const { content, date, token } = await api<{
      content: Letter;
      date: string;
      token: string;
    }>(retry ? "retry" : "claim", retry ? { token: stats.token } : {});
    let bitmap: Bitmap;
    try {
      bitmap = (await browserRender(content, prefs, date.slice(0, 10))).bitmap;
    } catch {
      await api("release", { token });
      throw Error(
        "Preparation failed. Check paper limits, padding and storage.",
      );
    }
    if (!driver.isConnected()) {
      await api("release", { token });
      throw Error("Printer disconnected before printing.");
    }
    await api("start", { token });
    defer(false);
    try {
      await transmit(bitmap);
    } finally {
      await api("uncertain", { token });
    }
    note("");
  }
  const ready = connected && !busy && !stats?.active && !offline;
  return (
    <>
      <header>
        <Brand />
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api("logout");
              driver.disconnect();
              router.replace("/login");
              router.refresh();
            })
          }
        >
          Sign out
        </button>
      </header>
      <main className={`shell stack ${prefs.effects ? "effects" : ""}`}>
        <div className="row between">
          <h1>
            {tab === "Applications"
              ? "PaperOS"
              : tab === "Mailbox"
                ? "Letters from Everywhere"
                : tab}
          </h1>
          <div className="row">
            <small>
              {connected
                ? `Connected · ${driver.device?.name}`
                : "Printer disconnected"}
            </small>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (connected) driver.disconnect();
                  else await driver.connect();
                })
              }
            >
              <Bluetooth size={16} />
              {connected ? "Disconnect" : "Connect printer"}
            </button>
          </div>
        </div>
        <div className="row">
          {tabs.map((t) => (
            <button
              key={t}
              aria-pressed={t === tab}
              disabled={busy}
              onClick={() => {
                go(t);
                warn("");
                note("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {offline && (
          <div className="error row between">
            {offline}
            <button onClick={refresh}>Refresh</button>
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!error && message && <p role="status">{message}</p>}
        {!stats && !offline && <p>Checking mailbox…</p>}
        {stats && (
          <>
            {tab === "Applications" && (
              <section className="grid sm:grid-cols-2 gap-4">
                <button className="panel appLink" onClick={() => go("Mailbox")}>
                  <Mail />
                  <h3>Letters from Everywhere</h3>
                  <small>{stats.available} ready · Open mailbox →</small>
                </button>
                {upcoming.map((name) => (
                  <article className="panel" key={name}>
                    <small>Upcoming</small>
                    <h3>{name}</h3>
                  </article>
                ))}
              </section>
            )}
            {tab === "Mailbox" && (
              <section className="panel stack text-center">
                <div className="grid grid-cols-3 gap-2">
                  {(["available", "scheduled", "printed"] as const).map((k) => (
                    <div key={k}>
                      <h2>{stats[k]}</h2>
                      <small className="capitalize">{k}</small>
                    </div>
                  ))}
                </div>
                <hr />
                {!connected && (
                  <p>Turn on your SC03h and choose Connect printer.</p>
                )}
                {busy ? (
                  <p>Operation in progress…</p>
                ) : stats.active === "uncertain" ? (
                  later ? (
                    <button onClick={() => defer(false)}>
                      Resolve previous print
                    </button>
                  ) : (
                    <>
                      <h2>Did your letter print successfully?</h2>
                      <div className="row justify-center">
                        <button
                          className="primary"
                          onClick={() =>
                            run(async () => {
                              await api("confirm", { token: stats.token });
                              note("Archived.");
                            })
                          }
                        >
                          Yes, archive it
                        </button>
                        <button
                          disabled={!connected || !!offline}
                          onClick={() => run(() => blind(true))}
                        >
                          Print again
                        </button>
                        <button onClick={() => defer(true)}>
                          Resolve later
                        </button>
                      </div>
                    </>
                  )
                ) : stats.active ? (
                  <p>
                    A print is in progress. If interrupted, check back in{" "}
                    {stats.active === "claimed" ? "two" : "five"} minutes.
                  </p>
                ) : (
                  <>
                    {!stats.available && <h3>No letters ready to print.</h3>}
                    <button
                      className="primary text-lg"
                      disabled={!ready || !stats.available}
                      onClick={() => run(() => blind())}
                    >
                      <Printer />
                      Print Next Letter
                    </button>
                  </>
                )}
                <small>
                  Last successful print:{" "}
                  {stats.last ? new Date(stats.last).toLocaleString() : "Never"}
                </small>
              </section>
            )}
            {tab === "Settings" && <Settings initial={prefs} saved={refresh} />}
            {tab === "Archive" && (
              <Archive
                prefs={prefs}
                ready={ready}
                reprint={(b) =>
                  run(async () => {
                    await transmit(b);
                    note("Reprint sent. Check the paper.");
                  })
                }
              />
            )}
            {tab === "Printer" && (
              <section className="panel stack">
                <h2>Diagnostics & calibration</h2>
                <p>
                  {compatibility() || "Web Bluetooth available."}{" "}
                  {driver.device?.name}
                </p>
                <p>
                  SC03h · 384 dots · 1-bit image mode · AE30 / AE01 · paper,
                  lid, temperature and power alerts.
                </p>
                <small>
                  Allow about 12 mm extra feed. Check the printed 20 mm bar and
                  scan the QR code. Test transfers never change the mailbox.
                </small>
                {!connected && (
                  <div className="row">
                    <button
                      disabled={busy}
                      onClick={() => run(() => driver.connect(true))}
                    >
                      Show all Bluetooth devices
                    </button>
                    {driver.device && (
                      <button
                        disabled={busy}
                        onClick={() => run(() => driver.connect(false, true))}
                      >
                        Reconnect
                      </button>
                    )}
                  </div>
                )}
                <div className="row">
                  {tests.map((t) => (
                    <button
                      key={t}
                      disabled={!ready}
                      onClick={() =>
                        run(async () => {
                          await transmit(await calibration(t, prefs));
                          note("Test sent. Check the paper.");
                        })
                      }
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
