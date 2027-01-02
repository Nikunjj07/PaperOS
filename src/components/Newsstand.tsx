"use client";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Printer,
  Send,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import {
  defaults,
  skyTimeIST,
  draft,
  browserRender,
  submission,
  type Preferences,
} from "@/lib/letters";
import { printSegments, feed, type Bitmap } from "@/lib/render";
import {
  editions,
  cities,
  descriptions,
  issueNumber,
  firstDay,
  hasWeather,
  personalFields,
  privatePaper,
  type Paper,
  type Edition,
  type IssueResponse,
} from "@/lib/newspaper";
import { emblem } from "@/lib/newspaper-print";
import { Downloads } from "./Downloads";
import { SendingAccess } from "./SendingAccess";

function Badge({ edition }: { edition: Edition }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 120, 80);
    emblem(c, edition, true);
  }, [edition]);
  return <canvas ref={ref} width={240} height={160} aria-hidden />;
}
function Calendar({
  today,
  day,
  edition,
  city,
  choose,
}: {
  today: string;
  day: string;
  edition: Edition;
  city: string;
  choose: (d: string) => void;
}) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [result, setResult] = useState<{
    key: string;
    days: string[];
    error?: string;
  }>();
  const key = [edition, city, month].join("/");
  useEffect(() => {
    let active = true;
    api<{ days: string[] }>("issues", { month, edition, city })
      .then(({ days }) => {
        if (active) setResult({ key, days });
      })
      .catch(() => {
        if (active)
          setResult({
            key,
            days: [],
            error:
              "Couldn’t load the archive. You can still generate today’s issue.",
          });
      });
    return () => {
      active = false;
    };
  }, [key, month, edition, city]);
  const first = new Date(month + "-01T00:00:00Z");
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const move = (n: number) =>
    setMonth(
      new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1))
        .toISOString()
        .slice(0, 7),
    );
  const current = result?.key === key ? result : undefined;
  return (
    <div className="stack">
      <div className="row between">
        <button
          aria-label="Previous month"
          disabled={month <= firstDay.slice(0, 7)}
          onClick={() => move(-1)}
        >
          <ChevronLeft size={16} />
        </button>
        <strong>
          {first.toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </strong>
        <button
          aria-label="Next month"
          disabled={month >= today.slice(0, 7)}
          onClick={() => move(1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="issue-calendar">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, "0")}`;
          return (
            <button
              key={date}
              style={
                i === 0
                  ? { gridColumnStart: 1 + ((first.getUTCDay() + 6) % 7) }
                  : undefined
              }
              disabled={date !== today && !current?.days.includes(date)}
              aria-pressed={date === day}
              aria-label={date}
              onClick={() => choose(date)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <small role="status">
        {!current
          ? "Checking the archive…"
          : (current.error ??
            "Choose a saved issue of this edition. Dates follow Indian Standard Time.")}
      </small>
    </div>
  );
}
type Owner = {
  prefs: Preferences;
  ready: boolean;
  busy: boolean;
  print: (bitmap: Bitmap) => void;
  available: number;
};
type Preview = { paper: Paper; bitmap: Bitmap; parts: number; notice: string };
export function Newsstand({ owner }: { owner?: Owner }) {
  const [today, setToday] = useState("");
  const [day, setDay] = useState("");
  const [edition, select] = useState<Edition>("Morning Post");
  const [city, setCity] = useState("Delhi");
  const [calendar, toggle] = useState(false);
  const [notes, write] = useState(personalFields.map(() => ""));
  const [config, configure] = useState(defaults);
  const [notice, notify] = useState("");
  const [error, warn] = useState("");
  const [preview, show] = useState<Preview>();
  const [name, sign] = useState("");
  const [delivery, schedule] = useState("");
  const [working, wait] = useState(false);
  const [review, check] = useState(false);
  const [sent, done] = useState(false);
  const [access, refresh] = useState(0);
  const slip = useRef<HTMLDivElement>(null);
  const requestKey = useRef("");
  const busy = working || !!owner?.busy;
  const personal = edition === "Personal Gazette";
  const prefs = owner?.prefs ?? config;
  const issue = day ? issueNumber(day) : undefined;
  const isOwner = !!owner;
  useEffect(() => {
    const tick = () => {
      const d = skyTimeIST(new Date()).day;
      setToday(d);
      setDay((prev) => prev || d);
    };
    tick();
    const id = setInterval(tick, 60000);
    if (!isOwner)
      api<Preferences>("prefs")
        .then(configure)
        .catch(() => notify("Mailbox unavailable. Downloads still work."));
    return () => clearInterval(id);
  }, [isOwner]);
  function reset() {
    show(undefined);
    warn("");
    check(false);
    requestKey.current = "";
    slip.current?.replaceChildren();
  }
  function letter(paper: Paper) {
    return {
      ...draft("Newspaper"),
      sender: name.trim(),
      blocks: [{ kind: "Newspaper" as const, paper }],
    };
  }
  async function generate() {
    if (!day || busy) return;
    reset();
    wait(true);
    toggle(false);
    try {
      const result = personal
        ? undefined
        : await api<IssueResponse>("newspaper", { edition, day, city });
      const paper =
        result?.paper ??
        privatePaper(
          day,
          notes.map((n) => n.trim()),
        );
      const issueLetter = submission.parse(letter(paper));
      const { canvas, bitmap } = await browserRender(issueLetter, prefs, day);
      const parts = printSegments(bitmap, prefs.maxHeight).length;
      const info = result
        ? [
            result.saved
              ? "Saved in the public issue archive."
              : "This copy hasn’t been archived.",
            result.missing.length
              ? `Unavailable: ${result.missing.join(", ")}.`
              : "",
          ].join(" ")
        : "Private preview. Your entries stay in this tab until you send or download.";
      slip.current?.replaceChildren(canvas);
      show({ paper, bitmap, parts, notice: info });
      requestKey.current = crypto.randomUUID();
    } catch (e) {
      warn(
        e instanceof ApiError
          ? e.message
          : "Couldn’t prepare this issue. Check your entries and try again.",
      );
    } finally {
      wait(false);
    }
  }
  async function send() {
    if (!preview || busy) return;
    const chosen = delivery ? Date.parse(delivery) : null;
    if (chosen !== null && (!Number.isFinite(chosen) || chosen <= Date.now()))
      return warn("Choose a future delivery time.");
    wait(true);
    warn("");
    try {
      await api("send", {
        key: requestKey.current,
        letter: {
          ...letter(preview.paper),
          scheduled: chosen === null ? null : new Date(chosen).toISOString(),
        },
      });
      done(true);
      write(personalFields.map(() => ""));
      reset();
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) refresh((v) => v + 1);
      warn(e instanceof Error ? e.message : "Couldn’t send the paper.");
    } finally {
      wait(false);
    }
  }
  if (sent)
    return (
      <section className="panel stack">
        <h2>Your newspaper is on its way.</h2>
        <button
          onClick={() => {
            done(false);
            sign("");
            schedule("");
            setDay(today);
          }}
        >
          Make another issue
        </button>
      </section>
    );
  return (
    <div className="newsstand stack">
      <div className="news-title">
        <span className="label">Daily miniature newspaper</span>
        <h1>The Paper Post</h1>
        <p>All the news that fits on a receipt.</p>
      </div>
      {!review && (
        <div className="editions" role="group" aria-label="Choose your edition">
          {editions.map((item) => (
            <button
              key={item}
              aria-pressed={edition === item}
              disabled={busy}
              onClick={() => {
                if (item === edition) return;
                reset();
                select(item);
                setDay(today);
                toggle(false);
              }}
            >
              <Badge edition={item} />
              <strong>The {item}</strong>
              <small>{descriptions[item]}</small>
            </button>
          ))}
        </div>
      )}
      <div className="compose">
        <section className="panel stack">
          <div>
            <div className="label">
              {issue &&
                `Vol. ${issue.volume} · Issue ${issue.issue}${issue.sunday ? " · Sunday special" : ""}`}
            </div>
            <h2>The {edition}</h2>
            <p className="muted">{issue?.date} · IST</p>
          </div>
          {!review && (
            <fieldset disabled={busy} className="stack">
              {hasWeather(edition) && (
                <label>
                  Weather city
                  <select
                    value={city}
                    onChange={(e) => {
                      reset();
                      setCity(e.target.value);
                    }}
                  >
                    {Object.keys(cities).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              )}
              {personal ? (
                <>
                  <label>
                    Issue date
                    <input
                      type="date"
                      min={firstDay}
                      max={today}
                      value={day}
                      onChange={(e) => {
                        reset();
                        setDay(e.target.value);
                      }}
                    />
                  </label>
                  <small>
                    Fill in any section or leave room to write on paper. This
                    edition stays out of the public archive.
                  </small>
                  {personalFields.map((label, i) => (
                    <label key={label}>
                      {label}
                      <input
                        maxLength={96}
                        value={notes[i]}
                        onChange={(e) => {
                          reset();
                          write(
                            notes.map((n, j) => (i === j ? e.target.value : n)),
                          );
                        }}
                      />
                    </label>
                  ))}
                  {owner && (
                    <button
                      onClick={() => {
                        reset();
                        write(
                          notes.map((n, i) =>
                            i === 0
                              ? `Mailbox: ${owner.available} ready to print`
                              : n,
                          ),
                        );
                      }}
                    >
                      Use mailbox count for today’s plans
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div className="row">
                    <button
                      aria-expanded={calendar}
                      onClick={() => toggle(!calendar)}
                    >
                      <CalendarDays size={16} />
                      Previous issues
                    </button>
                    {day !== today && (
                      <button
                        onClick={() => {
                          reset();
                          setDay(today);
                          toggle(false);
                        }}
                      >
                        Today
                      </button>
                    )}
                  </div>
                  {calendar && (
                    <Calendar
                      today={today}
                      day={day}
                      city={city}
                      edition={edition}
                      choose={(d) => {
                        reset();
                        setDay(d);
                        toggle(false);
                      }}
                    />
                  )}
                </>
              )}
              {!owner && (
                <label>
                  Your name (optional)
                  <input
                    placeholder="Anonymous"
                    value={name}
                    maxLength={30}
                    onChange={(e) => {
                      sign(e.target.value);
                      reset();
                    }}
                  />
                </label>
              )}
              <button
                className="primary"
                disabled={!day || day < firstDay || day > today}
                onClick={generate}
              >
                {working
                  ? "Preparing issue…"
                  : day === today || personal
                    ? "Generate newspaper"
                    : "Open saved issue"}
              </button>
            </fieldset>
          )}
          {preview && (
            <>
              <p className="muted">{preview.notice}</p>
              {preview.paper.edition !== "Personal Gazette" && (
                <details>
                  <summary>Read this issue & sources</summary>
                  {preview.paper.weather && (
                    <p>
                      {preview.paper.weather.city} ·{" "}
                      {preview.paper.weather.summary} ·{" "}
                      <a
                        href="https://open-meteo.com/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open-Meteo
                      </a>
                    </p>
                  )}
                  {preview.paper.sections.map((s, i) => (
                    <p key={i}>
                      <strong>{s.heading}</strong>
                      <br />
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noreferrer">
                          {s.text}
                        </a>
                      ) : (
                        s.text
                      )}
                      {s.answer && <span> · Answer: {s.answer}</span>}
                    </p>
                  ))}
                  {preview.paper.comic && (
                    <p>
                      <a
                        href={`https://xkcd.com/${preview.paper.comic.num}/`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        xkcd · {preview.paper.comic.title}
                      </a>{" "}
                      by Randall Munroe ·{" "}
                      <a
                        href="https://creativecommons.org/licenses/by-nc/2.5/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        CC BY-NC 2.5
                      </a>
                    </p>
                  )}
                </details>
              )}
              {owner ? (
                <>
                  <button
                    disabled={!owner.ready}
                    className="primary"
                    onClick={() => owner.print(preview.bitmap)}
                  >
                    <Printer size={16} />
                    Print this issue
                  </button>
                  {!owner.ready && (
                    <small>
                      Connect an idle printer and complete any required tests
                      first.
                    </small>
                  )}
                </>
              ) : (
                <>
                  {review && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        warn("");
                        check(false);
                      }}
                    >
                      Back to editing
                    </button>
                  )}
                  {notice || !prefs.accepting ? (
                    <p>{notice || "Submissions are paused."}</p>
                  ) : review ? (
                    <>
                      <label>
                        Schedule delivery (optional)
                        <input
                          type="datetime-local"
                          disabled={busy}
                          value={delivery}
                          onChange={(e) => schedule(e.target.value)}
                        />
                      </label>
                      <small>
                        Leave blank for immediate delivery. Times use your
                        device’s time zone.
                      </small>
                      <SendingAccess key={access}>
                        <button
                          disabled={busy}
                          className="primary"
                          onClick={send}
                        >
                          <Send size={16} />
                          {working ? "Sending…" : "Send newspaper"}
                        </button>
                      </SendingAccess>
                    </>
                  ) : (
                    <button onClick={() => check(true)}>
                      Review newspaper
                    </button>
                  )}
                </>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </section>
        <aside className="stack preview">
          <span className="label">Thermal preview</span>
          {!preview && (
            <div className="news-empty">
              <Badge edition={edition} />
              <h3>The {edition}</h3>
              <p>{issue?.date}</p>
              <hr />
              <small>
                {working
                  ? "Preparing the presses…"
                  : "Generate an issue to preview the print."}
              </small>
            </div>
          )}
          <div className="slip" ref={slip} hidden={!preview} />
          {preview && (
            <>
              <small>
                {Math.ceil(preview.bitmap.height / 8)} mm +{" "}
                {preview.parts * feed} mm feed · {preview.parts}{" "}
                {preview.parts === 1 ? "strip" : "strips"}
              </small>
              <Downloads preview={slip} />
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
