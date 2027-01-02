import { Photo, Doodle } from "./Media";
import SkyFields from "./SkyFields";
import { type Block, limits, templates, coordinates } from "@/lib/letters";
import {
  findPlaces,
  placePlaceholder,
  streets,
  snapshot,
  type Place,
} from "@/lib/street-map";
import { units } from "@/lib/render";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import { spotifyTrackId, type TrackInfo } from "@/lib/spotify";
export function Field({
  label,
  value,
  limit,
  onChange,
  rows,
  placeholder,
}: {
  label: string;
  value: string;
  limit: number;
  onChange: (s: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  const props = {
    value,
    placeholder,
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) =>
      onChange(units(e.target.value).slice(0, limit).join("")),
  };
  return (
    <label>
      <span className="row between">
        {label}
        <small aria-hidden>
          {units(value).length}/{limit}
        </small>
      </span>
      {rows ? <textarea rows={rows} {...props} /> : <input {...props} />}
    </label>
  );
}
type Music = Extract<Block, { kind: "Music" }>;
type AutoField = "title" | "artist" | "details" | "image";
function MusicFields({
  b,
  change,
  review,
}: {
  b: Music;
  change: (b: Block) => void;
  review: boolean;
}) {
  const id = spotifyTrackId(b.url);
  const [info, setInfo] = useState<TrackInfo>();
  const [loading, load] = useState(false);
  const [error, warn] = useState("");
  const [coverReady, ready] = useState(false);
  const [included, include] = useState(false);
  const cover = useRef<HTMLImageElement>(null);
  const auto = useRef(new Set<AutoField>());
  const edited = useRef(new Set<AutoField>());
  function link(url: string) {
    const next = { ...b, url };
    const nextId = spotifyTrackId(url);
    if (nextId !== id) {
      for (const key of auto.current) next[key] = "";
      auto.current.clear();
      edited.current.clear();
      setInfo(undefined);
      include(false);
      ready(false);
      warn("");
      load(!!nextId);
    }
    change(next);
  }
  function edit(key: AutoField, value: string) {
    edited.current.add(key);
    auto.current.delete(key);
    change({ ...b, [key]: value });
  }
  const complete = useEffectEvent(
    (requestedId: string, track: TrackInfo | null) => {
      if (review || id !== requestedId) return;
      load(false);
      if (!track) {
        warn("Couldn’t load Spotify details. Enter them below or try again.");
        return;
      }
      setInfo(track);
      const next = { ...b };
      for (const key of ["title", "artist", "details"] as const) {
        if (!b[key] && !edited.current.has(key) && track[key]) {
          next[key] = units(track[key]).slice(0, limits[key]).join("");
          auto.current.add(key);
        }
      }
      change(next);
    },
  );
  useEffect(() => {
    if (!id || !loading || review) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let track: TrackInfo | null = null;
      try {
        const response = await fetch("/api/spotify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(9000),
          ]),
        });
        if (response.ok) track = await response.json();
      } catch {
        /* The fields remain available for manual entry. */
      }
      if (!controller.signal.aborted) complete(id, track);
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, loading, review]);
  function toggleCover() {
    if (included) {
      auto.current.delete("image");
      include(false);
      change({ ...b, image: "" });
    } else if (cover.current && coverReady && !b.image) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 384;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(cover.current, 0, 0, 384, 384);
      auto.current.add("image");
      include(true);
      change({ ...b, image: canvas.toDataURL() });
    }
  }
  return (
    <>
      <label>
        Music link
        <input
          type="url"
          placeholder="Spotify, YouTube or Apple Music"
          value={b.url}
          maxLength={350}
          onChange={(e) => link(e.target.value.trim())}
        />
      </label>
      <div aria-live="polite">
        {loading ? (
          <small>Looking up Spotify track…</small>
        ) : error ? (
          <div className="row">
            <small>{error}</small>
            <button
              type="button"
              onClick={() => {
                warn("");
                load(true);
              }}
            >
              Retry lookup
            </button>
          </div>
        ) : info && id ? (
          <div className="flex items-center gap-3">
            {info.cover && (
              <Image
                ref={cover}
                src={info.cover}
                alt=""
                width={72}
                height={72}
                unoptimized
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                className="rounded-md shrink-0"
                onLoad={() => ready(true)}
                onError={(e) => {
                  ready(false);
                  e.currentTarget.hidden = true;
                }}
              />
            )}
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <a
                href={`https://open.spotify.com/track/${id}`}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Open on Spotify ↗
              </a>
              <p>
                <strong>{info.title}</strong> · {info.artist}
              </p>
              {info.details && <small>{info.details}</small>}
            </div>
          </div>
        ) : (
          <small>
            Paste a Spotify track link to fill in song details automatically.
          </small>
        )}
      </div>
      <Field
        label="Song title"
        limit={limits.title}
        value={b.title}
        onChange={(title) => edit("title", title)}
      />
      <Field
        label="Artist"
        limit={limits.artist}
        value={b.artist}
        onChange={(artist) => edit("artist", artist)}
      />
      {(id || b.details || b.receipt) && (
        <Field
          label="Album, year and duration (optional)"
          limit={limits.details}
          value={b.details ?? ""}
          onChange={(details) => edit("details", details)}
        />
      )}
      <strong>Artwork (optional)</strong>
      {(included || (coverReady && !b.image)) && (
        <button type="button" onClick={toggleCover}>
          {included ? "Remove Spotify cover" : "Include Spotify cover"}
        </button>
      )}
      {!included && <Photo change={(image) => edit("image", image)} />}
    </>
  );
}
type Souvenir = Extract<Block, { kind: "Souvenir" }>;
function SouvenirFields({
  b,
  change,
}: {
  b: Souvenir;
  change: (block: Block) => void;
}) {
  const [query, setQuery] = useState("");
  const [places, list] = useState<Place[]>([]);
  const [notice, status] = useState("");
  const [busy, load] = useState(false);
  const source = useRef<HTMLCanvasElement | null>(null);
  const story = useRef({ text: "", day: "" });
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const postcard = b.template === "Memory Postcard",
    poster = b.template === "Map Poster";
  const latest = useRef(b);
  useLayoutEffect(() => {
    latest.current = b;
  }, [b]);
  function update(fields: Partial<Souvenir>) {
    latest.current = { ...latest.current, ...fields };
    change(latest.current);
  }
  function crop(template: Souvenir["template"]) {
    if (!source.current) return "";
    const image = snapshot(
      source.current,
      template === "Map Poster"
        ? 480
        : template === "Memory Postcard"
          ? 144
          : 288,
    );
    status(
      image
        ? ""
        : "No streets in this view. Choose a nearby town or another place.",
    );
    return image;
  }
  async function run(task: (signal: AbortSignal) => Promise<void>) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    load(true);
    status("");
    try {
      await task(
        AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      );
    } catch {
      if (!controller.signal.aborted)
        status("Couldn’t load this place. Check the coordinates or try again.");
    } finally {
      if (!controller.signal.aborted) load(false);
    }
  }
  async function select(place: Place, signal: AbortSignal) {
    source.current = null;
    update({ image: "", location: "" });
    const map = await streets(place, signal);
    signal.throwIfAborted();
    source.current = map;
    list([]);
    update({
      location: units(place.name.split(", ")[0])
        .slice(0, limits.location)
        .join(""),
      lat: place.lat,
      lon: place.lon,
      image: crop(b.template),
    });
  }
  function search() {
    list([]);
    void run(async (signal) => {
      const results = await findPlaces(query.trim(), signal);
      signal.throwIfAborted();
      if (!results.length)
        status("No matches. Try a town or latitude, longitude.");
      else if (!results[0].name) await select(results[0], signal);
      else list(results);
    });
  }
  return (
    <>
      <fieldset className="stack min-w-0" disabled={busy}>
        <legend className="label mb-3">01 / Choose a template</legend>
        {templates.map((t, i) => (
          <button
            key={t}
            type="button"
            aria-pressed={b.template === t}
            className="flex-col !items-start text-left"
            onClick={() => {
              if (t === b.template) return;
              if (
                b.photo &&
                !confirm("Switch templates and remove the postcard photo?")
              )
                return;
              if (!poster) story.current = { text: b.text, day: b.day };
              update({
                template: t,
                image: crop(t),
                photo: "",
                ...(t === "Map Poster" ? { text: "", day: "" } : story.current),
              });
            }}
          >
            <strong>{t}</strong>
            <small>
              {
                [
                  "Street map, coordinates, date and memory",
                  "Large street map with a place name and coordinates",
                  "Photograph, small map and handwritten note",
                ][i]
              }
            </small>
          </button>
        ))}
        <hr />
        <h3>02 / Find your place</h3>
        <small>
          Place searches go to Photon. Coordinates skip search. OpenFreeMap
          receives the map area. Choose a public place to avoid sharing a
          private address.
        </small>
        <label>
          Place or coordinates
          <input
            value={query}
            maxLength={140}
            placeholder={placePlaceholder}
            onChange={(e) => {
              setQuery(e.target.value);
              list([]);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim()) search();
            }}
          />
        </label>
        <button disabled={!query.trim()} onClick={search}>
          {busy ? "Loading…" : "Find place"}
        </button>
        {places.map((p, i) => (
          <button
            className="flex-col"
            key={i}
            onClick={() => run((signal) => select(p, signal))}
          >
            <span className="[overflow-wrap:anywhere]">{p.name}</span>
            <small>{coordinates(p.lat, p.lon)}</small>
          </button>
        ))}
        {notice && <p role="alert">{notice}</p>}
        {b.image && (
          <>
            <strong>{coordinates(b.lat, b.lon)}</strong>
            <Field
              label="Printed place name"
              limit={limits.location}
              value={b.location}
              onChange={(location) => update({ location })}
            />
          </>
        )}
        {!poster && (
          <>
            <hr />
            <h3>03 / {postcard ? "Your postcard" : "Your memory"}</h3>
            {postcard && <Photo change={(photo) => update({ photo })} />}
            <label>
              Visit date (optional)
              <input
                type="date"
                value={b.day}
                onChange={(e) => update({ day: e.target.value })}
              />
            </label>
            <Field
              label={postcard ? "Handwritten note" : "Memory"}
              rows={4}
              limit={limits.postcard}
              value={b.text}
              onChange={(text) => update({ text })}
            />
          </>
        )}
      </fieldset>
    </>
  );
}
export default function Editor({
  b,
  change,
  review,
}: {
  b: Block;
  change: (b: Block) => void;
  review: boolean;
}) {
  const photo =
    "image" in b && b.kind !== "Doodle" && b.kind !== "Music" ? (
      <Photo change={(image) => change({ ...b, image })} />
    ) : null;
  switch (b.kind) {
    case "Comic":
      return (
        <>
          {b.num > 0 && (
            <>
              <h3 aria-live="polite">
                #{b.num} · {b.title}
              </h3>
              <figure className="comic-sample">
                <Image
                  unoptimized
                  src={b.image}
                  alt={`xkcd: ${b.title}`}
                  width={360}
                  height={360}
                  className="w-full h-auto"
                />
                <figcaption>
                  <small>
                    <a
                      className="underline"
                      href={`https://xkcd.com/${b.num}/`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      xkcd by Randall Munroe
                    </a>
                  </small>
                </figcaption>
              </figure>
            </>
          )}
          {b.alt && (
            <>
              <label className="row">
                <input
                  type="checkbox"
                  checked={b.includeAlt}
                  onChange={(e) =>
                    change({ ...b, includeAlt: e.target.checked })
                  }
                />
                Print hover text
              </label>
              <details>
                <summary>Read hover text</summary>
                <p>{b.alt}</p>
              </details>
            </>
          )}
          <Field
            label="Personal message (optional)"
            rows={3}
            value={b.message}
            limit={limits.message}
            onChange={(message) => change({ ...b, message })}
          />
        </>
      );
    case "Planetarium":
      return <SkyFields b={b} change={change} />;
    case "Souvenir":
      return <SouvenirFields b={b} change={change} />;
    case "Text":
      return (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Lettering
              <select
                value={b.face}
                onChange={(e) =>
                  change({ ...b, face: e.target.value as typeof b.face })
                }
              >
                {["Classic", "Handwritten", "Typewriter"].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <label>
              Alignment
              <select
                value={b.align}
                onChange={(e) =>
                  change({ ...b, align: e.target.value as typeof b.align })
                }
              >
                <option value="left">Left</option>
                <option value="center">Centre</option>
                <option value="right">Right</option>
              </select>
            </label>
          </div>
          <Field
            label="Your message"
            rows={7}
            value={b.text}
            limit={limits.text}
            onChange={(text) => change({ ...b, text })}
            placeholder="Dear friend…"
          />
        </>
      );
    case "Doodle":
    case "Photograph":
      return (
        <>
          {b.kind === "Doodle" ? (
            <Doodle change={(image) => change({ ...b, image })} />
          ) : (
            photo
          )}
          <Field
            label="Caption (optional)"
            rows={2}
            limit={limits.caption}
            value={b.caption}
            onChange={(caption) => change({ ...b, caption })}
          />
        </>
      );
    case "Postcard":
      return (
        <>
          {photo}
          <Field
            label="Postcard message"
            limit={limits.postcard}
            value={b.text}
            rows={4}
            onChange={(text) => change({ ...b, text })}
          />
          <Field
            label="Location (optional)"
            limit={limits.location}
            value={b.location}
            onChange={(location) => change({ ...b, location })}
          />
        </>
      );
    case "Location":
      return (
        <Field
          label="Location"
          limit={limits.location}
          value={b.location}
          onChange={(location) => change({ ...b, location })}
        />
      );
    case "Music":
      const receipt = b.receipt;
      function updateReceipt(fields: Partial<NonNullable<Music["receipt"]>>) {
        if (receipt && b.kind === "Music")
          change({ ...b, receipt: { ...receipt, ...fields } });
      }
      return (
        <>
          {receipt && <h3>01 / The track</h3>}
          <MusicFields b={b} change={change} review={review} />
          <label>
            Favourite timestamp (optional)
            <input
              value={b.time}
              placeholder="m:ss"
              maxLength={6}
              onChange={(e) => change({ ...b, time: e.target.value })}
            />
          </label>
          {receipt ? (
            <>
              <hr />
              <h3>02 / The story</h3>
              <Field
                label="Dedication (optional)"
                rows={3}
                limit={limits.message}
                value={receipt.dedication}
                onChange={(dedication) => updateReceipt({ dedication })}
              />
              <Field
                label="Listening memory (optional)"
                rows={4}
                limit={limits.memory}
                value={receipt.memory}
                onChange={(memory) => updateReceipt({ memory })}
              />
              <div className="grid sm:grid-cols-2 gap-3">
                <label>
                  Listening date (optional)
                  <input
                    type="date"
                    value={receipt.day}
                    onChange={(e) => updateReceipt({ day: e.target.value })}
                  />
                </label>
                <Field
                  label="Where (optional)"
                  limit={limits.location}
                  value={receipt.place}
                  onChange={(place) => updateReceipt({ place })}
                />
              </div>
            </>
          ) : (
            <>
              <Field
                label="Favourite lyrics (optional)"
                rows={3}
                limit={limits.lyrics}
                value={b.lyrics}
                onChange={(lyrics) => change({ ...b, lyrics })}
              />
              <Field
                label="Personal message (optional)"
                rows={3}
                limit={limits.message}
                value={b.message}
                onChange={(message) => change({ ...b, message })}
              />
            </>
          )}
        </>
      );
    case "Divider":
      return <hr />;
  }
}
