import { Photo, Doodle } from "./Media";
import { type Block, limits } from "@/lib/letters";
import { units } from "@/lib/render";
import { useEffect, useEffectEvent, useRef, useState } from "react";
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
