"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Trash2,
  Send,
  Shuffle,
} from "lucide-react";
import { Header } from "./Header";
import Editor, { Field } from "./Editor";
import {
  draft,
  defaults,
  formats,
  limits,
  submission,
  browserRender,
  combined,
  fresh,
  type Block,
  type Format,
  type Preferences,
} from "@/lib/letters";
import { api, ApiError } from "@/lib/api";
import { SendingAccess } from "./SendingAccess";
import { lengthMM, feed, stationeryStyles, borderStyles } from "@/lib/render";
import { Downloads } from "./Downloads";
function until(value: string) {
  const mins = Math.ceil((Date.parse(value) - Date.now()) / 60000);
  if (!Number.isFinite(mins) || mins <= 0)
    return "Choose a future date and time.";
  return `Arrives in about ${Math.floor(mins / 1440)}d ${Math.floor(mins / 60) % 24}h ${mins % 60}m.`;
}
export default function Composer({
  initial,
  capsule,
  receipt = false,
}: {
  initial: Format;
  capsule: boolean;
  receipt?: boolean;
}) {
  const [letter, set] = useState(() => {
    const value = draft(initial);
    const track = value.blocks[0];
    if (receipt && track.kind === "Music")
      track.receipt = { dedication: "", memory: "", place: "", day: "" };
    return value;
  });
  const souvenir = initial === "Souvenir";
  const sky = initial === "Planetarium";
  const first = letter.blocks[0];
  const comic = first?.kind === "Comic" ? first : null;
  const [picking, pick] = useState(false);
  const [comicError, comicWarn] = useState("");
  async function shuffle() {
    if (!comic || picking) return;
    pick(true);
    comicWarn("");
    try {
      const art = await api<
        Pick<typeof comic, "num" | "title" | "image" | "alt" | "proof">
      >("comic", { previous: comic.num });
      set((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) =>
          b.kind === "Comic" ? { ...b, ...art } : b,
        ),
      }));
      measure(0);
      warn("");
    } catch (e) {
      comicWarn(e instanceof Error ? e.message : "Try picking again.");
    } finally {
      pick(false);
    }
  }
  const item = comic
    ? "comic"
    : sky
      ? "sky print"
      : souvenir
        ? "souvenir"
        : receipt
          ? "receipt"
          : "letter";
  const title = comic
    ? "Miniature Comic Strips"
    : sky
      ? "Pocket Planetarium"
      : souvenir
        ? "Location Souvenirs"
        : receipt
          ? "Music Memories"
          : capsule
            ? "Time Capsule"
            : initial;
  const [ids, identify] = useState(["first"]);
  const [prefs, configure] = useState(defaults);
  const [anonymous, anon] = useState(false),
    [scheduled, schedule] = useState(capsule),
    [date, when] = useState("");
  const [problem, warn] = useState(""),
    [notice, notify] = useState(""),
    [previewError, invalid] = useState("");
  const [review, check] = useState(false),
    [busy, wait] = useState(false),
    [sent, done] = useState(false);
  const preview = useRef<HTMLDivElement>(null),
    key = useRef(""),
    sending = useRef(false);
  const [height, measure] = useState(0);
  const [accessCheck, recheck] = useState(0);
  const surprise = letter.format === "Surprise";
  useEffect(() => {
    api<Preferences>("prefs")
      .then(configure)
      .catch((e) => notify(e.message));
  }, []);
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const { canvas } = await browserRender(
          letter,
          prefs,
          new Date().toISOString().slice(0, 10),
        );
        if (alive) {
          preview.current?.replaceChildren(canvas);
          measure(canvas.height);
          invalid("");
        }
      } catch (e) {
        if (alive) {
          preview.current?.replaceChildren();
          measure(0);
          invalid(e instanceof Error ? e.message : "Preview failed.");
        }
      }
    }, 160);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [letter, prefs]);
  function update(fields: Partial<typeof letter>) {
    set((prev) => ({ ...prev, ...fields }));
    measure(0);
    warn("");
  }
  function swap(i: number, j: number) {
    const blocks = [...letter.blocks],
      order = [...ids];
    [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
    [order[i], order[j]] = [order[j], order[i]];
    update({ blocks });
    identify(order);
  }
  async function submit() {
    if (sending.current) return;
    warn("");
    if (scheduled && !Number.isFinite(Date.parse(date)))
      return warn("Select a future date and time.");
    if (
      souvenir &&
      letter.blocks[0].kind === "Souvenir" &&
      !letter.blocks[0].image
    )
      return warn("Choose a place and load its map first.");
    const result = submission.safeParse({
      ...letter,
      scheduled: scheduled ? new Date(date).toISOString() : null,
      sender: anonymous ? "" : letter.sender.trim(),
    });
    if (!result.success) return warn(result.error.issues[0].message);
    if (!review) {
      check(true);
      window.scrollTo(0, 0);
      return;
    }
    sending.current = true;
    wait(true);
    try {
      key.current ||= crypto.randomUUID();
      await api("send", { key: key.current, letter: result.data });
      done(true);
      window.scrollTo(0, 0);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) recheck((v) => v + 1);
      warn(e instanceof Error ? e.message : "Could not send. Try again.");
    } finally {
      sending.current = false;
      wait(false);
    }
  }
  if (sent)
    return (
      <main className="grid min-h-[90vh] place-items-center text-center p-5">
        <h1 className={sky ? "lowercase" : undefined}>
          Your {item} is on its way.
        </h1>
      </main>
    );
  return (
    <>
      <Header />
      <main className={sky ? "shell stack sky-composer" : "shell stack"}>
        <Link href="/" className="row muted w-fit">
          <ArrowLeft size={16} />
          All formats
        </Link>
        <h1>{review ? `Review your ${item}` : title}</h1>
        {comic && !review && (
          <p>
            Pick a random xkcd comic. Check the lettering in the preview, then
            shuffle or send it with a note.
          </p>
        )}
        {sky && !review && (
          <p>Choose a moment and see what the sky looked like on paper.</p>
        )}
        {souvenir && !review && (
          <p>Choose a place and turn its streets into a keepsake on paper.</p>
        )}
        {receipt && !review && (
          <p>
            Pick a song and tell me where it takes you. I’ll get your story on
            paper with a QR code to listen along.
          </p>
        )}
        <div className="compose">
          <section className="panel stack">
            <div className="stack" hidden={review}>
              {comic && (
                <>
                  <button
                    className="primary"
                    disabled={picking}
                    onClick={shuffle}
                  >
                    <Shuffle size={18} />
                    {picking
                      ? "Finding a comic…"
                      : comic.num
                        ? "Shuffle"
                        : "Pick random"}
                  </button>
                  {comicError && (
                    <p className="error" role="alert">
                      {comicError}
                    </p>
                  )}
                </>
              )}
              {capsule && (
                <label>
                  What goes inside?
                  <select
                    value={letter.format}
                    onChange={(e) => {
                      if (
                        JSON.stringify(letter.blocks) !==
                          JSON.stringify(draft(letter.format).blocks) &&
                        !confirm(
                          "Switch formats and replace the current content?",
                        )
                      )
                        return;
                      const format = e.target.value as Format;
                      update({ format, blocks: draft(format).blocks });
                      identify([crypto.randomUUID()]);
                    }}
                  >
                    {formats.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
              )}
              {letter.blocks.map((b, i) => (
                <div className="stack" key={ids[i]}>
                  {surprise && (
                    <div className="row between">
                      <h3>{b.kind}</h3>
                      <div className="row">
                        <button
                          aria-label="Move up"
                          disabled={!i}
                          onClick={() => swap(i, i - 1)}
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          aria-label="Move down"
                          disabled={i === ids.length - 1}
                          onClick={() => swap(i, i + 1)}
                        >
                          <ArrowDown size={16} />
                        </button>
                        <button
                          aria-label="Remove block"
                          onClick={() => {
                            if (confirm("Remove this block?")) {
                              update({
                                blocks: letter.blocks.filter((_, j) => i !== j),
                              });
                              identify(ids.filter((_, j) => i !== j));
                            }
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  )}
                  <Editor
                    b={b}
                    review={review}
                    change={(block) => {
                      set((prev) => ({
                        ...prev,
                        blocks: prev.blocks.map((v, j) =>
                          j === i ? block : v,
                        ),
                      }));
                      measure(0);
                      warn("");
                    }}
                  />
                  {surprise && <hr />}
                </div>
              ))}
              {surprise && (
                <>
                  <small>
                    {combined(letter.blocks)}/{limits.text} characters ·{" "}
                    {ids.length}/{limits.blocks} blocks · up to 3 images
                  </small>
                  <div className="row">
                    {(
                      [
                        "Text",
                        "Photograph",
                        "Doodle",
                        "Music",
                        "Location",
                        "Divider",
                      ] as Block["kind"][]
                    ).map((kind) => (
                      <button
                        key={kind}
                        disabled={ids.length >= limits.blocks}
                        onClick={() => {
                          identify([...ids, crypto.randomUUID()]);
                          update({ blocks: [...letter.blocks, fresh(kind)] });
                        }}
                      >
                        + {kind}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <hr />
              <h3>Stationery</h3>
              <label>
                Paper design
                <select
                  value={letter.stationery ?? "Plain"}
                  onChange={(e) =>
                    update({
                      stationery: e.target.value as typeof letter.stationery,
                    })
                  }
                >
                  {stationeryStyles.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <Field
                label="Custom heading (optional)"
                value={letter.heading ?? ""}
                limit={40}
                onChange={(heading) => update({ heading })}
              />
              {!anonymous && (
                <Field
                  label="Signature (optional)"
                  value={letter.signature}
                  limit={limits.signature}
                  onChange={(signature) => update({ signature })}
                />
              )}
              <label className="row">
                <input
                  type="checkbox"
                  checked={letter.border}
                  onChange={(e) => update({ border: e.target.checked })}
                />
                Decorative border
              </label>
              {letter.border && (
                <label>
                  Border style
                  <select
                    value={letter.borderStyle ?? "Dashed"}
                    onChange={(e) =>
                      update({
                        borderStyle: e.target
                          .value as typeof letter.borderStyle,
                      })
                    }
                  >
                    {borderStyles.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              )}
              <hr />
              <h3>Sender & delivery</h3>
              <label className="row">
                <input
                  type="checkbox"
                  checked={anonymous}
                  onChange={(e) => {
                    anon(e.target.checked);
                    update({ sender: "", signature: "" });
                  }}
                />
                Send anonymously
              </label>
              {anonymous ? (
                <small>
                  Your name and signature won’t be included. Check your content
                  for identifying details.
                </small>
              ) : (
                <Field
                  label="Your name (optional)"
                  limit={limits.sender}
                  value={letter.sender}
                  onChange={(sender) => update({ sender })}
                />
              )}
              {!capsule && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={scheduled}
                    onChange={(e) => {
                      schedule(e.target.checked);
                      update({ occasion: "" });
                    }}
                  />
                  Schedule delivery
                </label>
              )}
              {scheduled && (
                <>
                  <label>
                    Delivery date and time
                    <input
                      type="datetime-local"
                      value={date}
                      onChange={(e) => when(e.target.value)}
                    />
                  </label>
                  <small>
                    {date
                      ? `${Intl.DateTimeFormat().resolvedOptions().timeZone} · ${until(date)}`
                      : "Choose a future date in your local time zone."}
                  </small>
                  <Field
                    label="Occasion (optional)"
                    limit={limits.occasion}
                    value={letter.occasion}
                    onChange={(occasion) => update({ occasion })}
                  />
                </>
              )}
            </div>
            {review && (
              <>
                <h2>Ready to send?</h2>
                <p>
                  {sky || souvenir || receipt || comic ? title : letter.format}{" "}
                  · {letter.sender.trim() || "Anonymous"}
                </p>
                <p>
                  Delivery:{" "}
                  {scheduled
                    ? new Date(date).toLocaleString()
                    : "As soon as it’s sent"}
                </p>
                <button
                  disabled={busy}
                  onClick={() => {
                    check(false);
                    warn("");
                  }}
                >
                  Back to editing
                </button>
              </>
            )}
            {(!prefs.accepting || notice) && (
              <p className="error">{notice || "Submissions are paused."}</p>
            )}
            {(problem || previewError) && (
              <p role="alert" className="error">
                {previewError || problem}
              </p>
            )}
            {review ? (
              prefs.accepting && (
                <SendingAccess key={accessCheck}>
                  <button
                    className="primary"
                    disabled={busy || !height}
                    onClick={submit}
                  >
                    <Send size={17} />
                    {busy ? "Sending…" : `Send ${item}`}
                  </button>
                </SendingAccess>
              )
            ) : (
              <button
                className="primary"
                disabled={
                  busy || picking || (comic !== null && !comic.image) || !height
                }
                onClick={submit}
              >
                <Send size={17} />
                {`Review ${item}`}
              </button>
            )}
          </section>
          <aside className="stack preview">
            <span className="label">
              {receipt ? "Receipt preview" : "Thermal preview"}
            </span>
            {souvenir && (
              <small className="text-center">
                <a className="underline" href="https://openfreemap.org/">
                  OpenFreeMap
                </a>{" "}
                ·{" "}
                <a className="underline" href="https://openmaptiles.org/">
                  © OpenMapTiles
                </a>{" "}
                ·{" "}
                <a
                  className="underline"
                  href="https://www.openstreetmap.org/copyright"
                >
                  © OpenStreetMap contributors
                </a>
              </small>
            )}
            {comic && (
              <small className="text-center">
                <a
                  className="underline"
                  target="_blank"
                  rel="noreferrer"
                  href={
                    comic.num
                      ? `https://xkcd.com/${comic.num}/`
                      : "https://xkcd.com/"
                  }
                >
                  xkcd{comic.num ? ` #${comic.num}` : ""}
                </a>{" "}
                by Randall Munroe ·{" "}
                <a
                  className="underline"
                  target="_blank"
                  rel="noreferrer"
                  href="https://creativecommons.org/licenses/by-nc/2.5/"
                >
                  CC BY-NC 2.5
                </a>
              </small>
            )}
            <div
              className="slip"
              hidden={!!comic && !comic.image}
              ref={preview}
            />
            {review && !!height && <Downloads preview={preview} />}
            <small aria-live="polite">
              {comic && !comic.image
                ? "Pick a comic to see it on paper."
                : height
                  ? `${lengthMM(height).toFixed(1)} mm + ~${feed} mm feed${prefs.nativeGray && prefs.printType === "image" ? " · 16 shades + ~2 mm lead-in" : ""}`
                  : previewError || "Preparing preview…"}
            </small>
          </aside>
        </div>
      </main>
    </>
  );
}
