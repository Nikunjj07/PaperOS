import { Photo, Doodle } from "./Media";
import { type Block, limits } from "@/lib/letters";
import { units } from "@/lib/render";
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
export default function Editor({
  b,
  change,
}: {
  b: Block;
  change: (b: Block) => void;
}) {
  const photo =
    "image" in b && b.kind !== "Doodle" ? (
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
      return (
        <>
          <label>
            Music link
            <input
              type="url"
              placeholder="Spotify, YouTube or Apple Music"
              value={b.url}
              maxLength={350}
              onChange={(e) => change({ ...b, url: e.target.value })}
            />
          </label>
          <Field
            label="Song title"
            limit={limits.title}
            value={b.title}
            onChange={(title) => change({ ...b, title })}
          />
          <Field
            label="Artist"
            limit={limits.artist}
            value={b.artist}
            onChange={(artist) => change({ ...b, artist })}
          />
          <strong>Artwork (optional)</strong>
          {photo}
          <label>
            Favourite timestamp (optional)
            <input
              value={b.time}
              placeholder="m:ss"
              maxLength={6}
              onChange={(e) => change({ ...b, time: e.target.value })}
            />
          </label>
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
      );
    case "Divider":
      return <hr />;
  }
}
