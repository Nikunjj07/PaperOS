"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bluetooth,
  Printer,
  Mail,
  Disc3,
  MapPinned,
  Orbit,
  PanelsTopLeft,
  Newspaper,
} from "lucide-react";
import Link from "next/link";
import { Brand } from "./Header";
import { Settings } from "./Settings";
import { Archive } from "./Archive";
import { MailboxQR } from "./MailboxQR";
import { Invitations } from "./Invitations";
import { Newsstand } from "./Newsstand";
import { api } from "@/lib/api";
import {
  browserRender,
  defaults,
  type Letter,
  type Preferences,
} from "@/lib/letters";
import { compatibility, SC03h } from "@/lib/printer";
import { grayEnergy } from "@/lib/gray";
import { browserNoteSample, calibration, tests } from "@/lib/calibration";
import { nativeGray, feed, printSegments, type Bitmap } from "@/lib/render";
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
  "The Visitor Archive",
  "The Infinite Rabbit Hole",
  "The Case File",
];
const tabs = [
  "Applications",
  "Mailbox",
  "Newspaper",
  "Invitations",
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
  // Fast Refresh preserves state but invalidates memoized values. Recreate the
  // driver on code updates so an old print signature cannot survive an upgrade.
  const [sample, setSample] = useState<number>();
  const driver = useMemo(
    () =>
      new SC03h((on) => {
        status(on);
        if (!on) setSample(undefined);
      }, warn),
    [],
  );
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
  const gray = nativeGray(prefs);
  const needsTest = gray && !driver.grayReady(prefs.depth);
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
  async function transmit(bitmap: Bitmap, token?: string) {
    const parts = printSegments(bitmap, prefs.maxHeight);
    for (const [index, part] of parts.entries()) {
      if (
        index &&
        !window.confirm(
          `Check the paper and printer temperature. Continue with strip ${index + 1} of ${parts.length}? Cancel to stop.`,
        )
      )
        throw Error(
          "Stopped between strips. Check the paper before retrying the whole issue.",
        );
      if (index && token) await api("continue", { token });
      else if (index) {
        if ((await api<Stats>("stats")).active !== null)
          throw Error(
            "Printing paused for safety. Inspect the paper before retrying.",
          );
      }
      await driver.print(part, (n) =>
        note(
          parts.length > 1
            ? `Printing strip ${index + 1}/${parts.length}… ${n}%`
            : `Printing… ${n}%`,
        ),
      );
    }
  }
  async function blind(retry = false) {
    if (!driver.isConnected() || !stats || offline || needsTest)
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
      await transmit(bitmap, token);
    } finally {
      await api("uncertain", { token });
    }
    note("");
  }
  const idle = connected && !busy && !stats?.active && !offline;
  const ready = idle && !needsTest;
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
        {needsTest &&
          (tab === "Mailbox" || tab === "Archive" || tab === "Newspaper") && (
            <p className="panel">
              Grayscale needs a confirmed strip for this connection and depth.{" "}
              <button disabled={busy} onClick={() => go("Printer")}>
                Open printer tests
              </button>{" "}
              Or turn off Native grayscale in Settings for monochrome.
            </p>
          )}
        {stats && (
          <>
            {tab === "Invitations" && <Invitations />}
            {tab === "Newspaper" && (
              <Newsstand
                key={JSON.stringify(prefs)}
                owner={{
                  prefs,
                  ready,
                  busy,
                  available: stats.available,
                  print: (bitmap) =>
                    run(async () => {
                      const latest = await api<Stats>("stats");
                      if (
                        latest.active ||
                        JSON.stringify(latest.settings) !==
                          JSON.stringify(prefs)
                      )
                        throw Error(
                          "Mailbox changed. Check your settings before printing.",
                        );
                      await transmit(bitmap);
                      note("Transfer finished. Check the paper.");
                    }),
                }}
              />
            )}
            {tab === "Applications" && (
              <section className="grid sm:grid-cols-2 gap-4">
                <button className="panel appLink" onClick={() => go("Mailbox")}>
                  <Mail />
                  <h3>Letters from Everywhere</h3>
                  <small>{stats.available} ready · Open mailbox →</small>
                </button>
                <Link className="panel appLink" href="/music-memories">
                  <Disc3 />
                  <h3>Music Memories</h3>
                  <small>Create a music receipt →</small>
                </Link>
                <Link className="panel appLink" href="/location-souvenirs">
                  <MapPinned />
                  <h3>Location Souvenirs</h3>
                  <small>Create a souvenir →</small>
                </Link>
                <Link className="panel appLink" href="/pocket-planetarium">
                  <Orbit />
                  <h3>Pocket Planetarium</h3>
                  <small>Create a sky print →</small>
                </Link>
                <Link className="panel appLink" href="/miniature-comics">
                  <PanelsTopLeft />
                  <h3>Miniature Comic Strips</h3>
                  <small>Pick a random xkcd comic →</small>
                </Link>
                <button
                  className="panel appLink"
                  onClick={() => go("Newspaper")}
                >
                  <Newspaper />
                  <h3>The Paper Post</h3>
                  <small>Print today’s newspaper →</small>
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
                          disabled={!connected || !!offline || needsTest}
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
                <MailboxQR />
              </section>
            )}
            {tab === "Settings" && <Settings initial={prefs} saved={refresh} />}
            {tab === "Archive" && (
              <Archive
                key={JSON.stringify(prefs)}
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
                  SC03h · 384 dots ·{" "}
                  {prefs.printType === "text"
                    ? "Text"
                    : gray
                      ? "Native grayscale"
                      : "Image"}{" "}
                  · depth {prefs.depth}/7 ·{" "}
                  {gray
                    ? `Android reference · energy ${grayEnergy(prefs.depth)}`
                    : "fixed normal energy"}
                </p>
                <div className="stack">
                  <h3>Sticky note comparison</h3>
                  <p>
                    Print one short note using the printer’s experimental text
                    mode or its usual 1-bit image mode. Both use the same
                    pixels, energy 5000 and speed 10.
                  </p>
                  <small>
                    {prefs.thermal
                      ? `Thermal font · ${prefs.bold ? "bold" : "regular"}.`
                      : "Crisp text sample."}{" "}
                    Start with a cool printer. Let it cool before comparing.
                    This clears grayscale approval for this connection.
                  </small>
                  <div className="row">
                    {(["text", "image"] as const).map((mode) => (
                      <button
                        key={mode}
                        disabled={!idle}
                        onClick={() =>
                          run(async () => {
                            const bitmap = await browserNoteSample(prefs);
                            setSample(undefined);
                            await driver.testNote(bitmap, mode, (n) =>
                              note(`Printing ${mode} sample… ${n}%`),
                            );
                            note(
                              `Sent the ${mode} sample. Check the checkbox, the lettering and both horizontal lines.`,
                            );
                          })
                        }
                      >
                        Print note · {mode} mode
                      </button>
                    ))}
                  </div>
                </div>
                {gray && (
                  <div className="stack">
                    <h3>Check 16 shades</h3>
                    {prefs.depth > 4 && (
                      <strong>
                        Energy setting is {(prefs.depth - 4) * 15}% above level
                        4. Start at 4 and allow full cooling between tests.
                      </strong>
                    )}
                    <p>
                      Experimental on this printer. Run one short strip at depth{" "}
                      {prefs.depth}. Check for separated bars fading from black
                      on the left to white on the right, on clean white paper.
                    </p>
                    <div
                      className="flex gap-1 bg-white p-3"
                      aria-label="Expected shade order"
                    >
                      {Array.from({ length: 16 }, (_, i) => (
                        <span
                          key={i}
                          className="h-7 flex-1"
                          style={{
                            background: `rgb(${i * 17} ${i * 17} ${i * 17})`,
                          }}
                        />
                      ))}
                    </div>
                    <small>
                      Stop if inverted, solid, blank, garbled or unusually hot.
                      Switch off the printer and disable Native grayscale in
                      Settings. Never retry a hot printer.
                    </small>
                    {stats.active && (
                      <p>
                        Resolve the current job first. For an uncertain retry
                        you can switch to monochrome in Settings.
                      </p>
                    )}
                    {connected && sample === prefs.depth ? (
                      <div className="row">
                        <button
                          disabled={!idle}
                          className="primary"
                          onClick={() =>
                            run(async () => {
                              driver.confirmGray(prefs.depth);
                              setSample(undefined);
                              note(
                                "Grayscale confirmed for this connection and depth.",
                              );
                            })
                          }
                        >
                          Bars printed correctly
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => {
                            driver.disconnect();
                            go("Settings");
                            note(
                              "Grayscale not approved. Turn off Native grayscale and save.",
                            );
                          }}
                        >
                          Failed · disconnect
                        </button>
                      </div>
                    ) : (
                      <button
                        disabled={!idle}
                        onClick={() =>
                          run(async () => {
                            if (
                              prefs.depth > 4 &&
                              !window.confirm(
                                `Depth ${prefs.depth} now increases head energy to ${grayEnergy(prefs.depth)} (level 4: 4100). Only proceed with a cool printer. Print one short test strip?`,
                              )
                            )
                              return;
                            setSample(undefined);
                            await driver.testGray(prefs.depth, (n) =>
                              note(`Testing grayscale… ${n}%`),
                            );
                            setSample(prefs.depth);
                            note("Inspect the paper before confirming.");
                          })
                        }
                      >
                        Print grayscale test
                      </button>
                    )}
                    {connected && !needsTest && (
                      <small>Grayscale ready for this connection.</small>
                    )}
                  </div>
                )}
                <small>
                  {gray
                    ? `Allow about 2 mm lead-in and ${feed} mm extra feed.`
                    : `Depth comparison prints seven samples at one heat setting. Allow about ${feed} mm extra feed.`}{" "}
                  Each separate test feeds paper. Print quality check combines
                  text, solid marks and mountains in one print.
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
                  {tests
                    .filter((t) => !gray || t !== "Depth comparison")
                    .map((t) => (
                      <button
                        key={t}
                        disabled={!ready}
                        onClick={() =>
                          run(async () => {
                            await transmit(await calibration(t, prefs));
                            note(
                              t === "Print quality check"
                                ? "Check the paper: three solid squares and continuous lines should appear between the text and mountains."
                                : "Test sent. Check the paper.",
                            );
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
