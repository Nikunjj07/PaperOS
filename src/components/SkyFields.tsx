import { useState } from "react";
import { Moon, Orbit, Stars } from "lucide-react";
import {
  coordinates,
  limits,
  skyTemplates,
  skyDefaults,
  type Block,
} from "@/lib/letters";
import { findPlaces, type Place } from "@/lib/street-map";
import { units } from "@/lib/render";

type Sky = Extract<Block, { kind: "Planetarium" }>;
const icons = [Stars, Moon, Orbit];
const zones = Array.from({ length: 105 }, (_, i) => (i - 48) * 15);
const two = (n: number) => String(n).padStart(2, "0");

function PlaceSearch({ choose }: { choose: (place: Place) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [message, status] = useState("");
  const [busy, load] = useState(false);
  async function search() {
    load(true);
    status("");
    setResults([]);
    try {
      const places = await findPlaces(query.trim(), AbortSignal.timeout(12000));
      setResults(places);
      if (!places.length) status("Try a nearby town or coordinates.");
    } catch {
      status(
        "Search unavailable. Try decimal latitude, longitude between −85 and 85, and −180 and 180.",
      );
    } finally {
      load(false);
    }
  }
  return (
    <>
      <label>
        Place or coordinates
        <input
          placeholder="Jaipur or 26.9124, 75.7873"
          value={query}
          maxLength={140}
          disabled={busy}
          onChange={(e) => {
            setQuery(e.target.value);
            setResults([]);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && query.trim()) void search();
          }}
        />
      </label>
      <small>
        Photon receives place searches. Decimal coordinates skip search. Only
        the selected name and coordinates go into your star map.
      </small>
      <button disabled={busy || !query.trim()} onClick={search}>
        {busy ? "Searching…" : "Find place"}
      </button>
      {message && <small role="status">{message}</small>}
      {results.map((p, i) => (
        <button
          key={i}
          className="flex-col"
          onClick={() => {
            choose(p);
            setResults([]);
            setQuery("");
          }}
        >
          {p.name || "Use coordinates"}
          <small>{coordinates(p.lat, p.lon)}</small>
        </button>
      ))}
    </>
  );
}

export default function SkyFields({
  b,
  change,
}: {
  b: Sky;
  change: (block: Block) => void;
}) {
  const star = b.template === "Star Map";
  const [place, setPlace] = useState<Place | null>(null);
  const update = (fields: Partial<Sky>) => change({ ...b, ...fields });
  const options = b.appearance ?? skyDefaults;
  const style = (patch: Partial<typeof options>) =>
    update({ appearance: { ...options, ...patch } });
  function choose(p: Place) {
    setPlace(p);
    update({
      location: units(p.name.split(",")[0] || "My sky")
        .slice(0, limits.location)
        .join(""),
      lat: p.lat,
      lon: p.lon,
    });
  }
  function now() {
    const instant = new Date();
    const offset = -instant.getTimezoneOffset();
    const local = new Date(+instant + offset * 60000).toISOString();
    update({ day: local.slice(0, 10), clock: local.slice(11, 16), offset });
  }
  return (
    <>
      <div className="stack rounded-xl bg-[#17273d] p-4">
        <span className="text-[#efd295] font-mono text-sm tracking-widest">
          01 / SKY PRINT
        </span>
        {skyTemplates.map((template, i) => {
          const Icon = icons[i];
          return (
            <button
              key={template}
              className="!justify-start text-left"
              aria-pressed={b.template === template}
              onClick={() => {
                if (b.template === template) return;
                if (star && place) setPlace({ ...place, name: b.location });
                const p = template === "Star Map" ? place : null;
                update({
                  template,
                  lat: p?.lat ?? 0,
                  lon: p?.lon ?? 0,
                  location: p?.name ?? "",
                });
              }}
            >
              <Icon className="shrink-0" size={21} />
              {template}
            </button>
          );
        })}
      </div>
      <h3>02 / Your moment</h3>
      <button onClick={now}>Use current date and time</button>
      <div className="grid sm:grid-cols-2 gap-3">
        <label>
          Date
          <input
            type="date"
            min="1900-01-01"
            max="2100-12-31"
            value={b.day}
            onChange={(e) => update({ day: e.target.value })}
          />
        </label>
        <label>
          Time
          <input
            type="time"
            value={b.clock}
            onChange={(e) => update({ clock: e.target.value })}
          />
        </label>
      </div>
      <label>
        UTC offset
        <select
          value={b.offset}
          onChange={(e) => update({ offset: Number(e.target.value) })}
        >
          {zones.map((n) => (
            <option key={n} value={n}>
              UTC{n < 0 ? "−" : "+"}
              {two(Math.floor(Math.abs(n) / 60))}:{two(Math.abs(n) % 60)}
            </option>
          ))}
        </select>
      </label>
      <small>
        Choose the offset in effect at that place and date, including daylight
        saving. For India use UTC+05:30.
      </small>
      {star ? (
        <>
          <h3>03 / Observing place</h3>
          <PlaceSearch choose={choose} />
          {place && (
            <>
              <strong>{coordinates(b.lat, b.lon)}</strong>
              <label>
                Printed place name
                <input
                  value={b.location}
                  onChange={(e) =>
                    update({
                      location: units(e.target.value)
                        .slice(0, limits.location)
                        .join(""),
                    })
                  }
                />
              </label>
            </>
          )}
          <h3>04 / Star map appearance</h3>
          <div className="grid grid-cols-2 gap-2">
            {["Light", "Dark"].map((theme, i) => (
              <button
                key={theme}
                aria-pressed={options.dark === !!i}
                onClick={() => style({ dark: !!i })}
              >
                {theme}
              </button>
            ))}
          </div>
          {options.dark && (
            <small>
              Dark uses a charcoal dot pattern. It heats more of the print head
              than Light.
            </small>
          )}
          {(
            [
              ["lines", "Constellation lines"],
              ["names", "Constellation names"],
              ["grid", "Celestial grid"],
              ["compass", "Compass directions"],
              ["planets", "Planets above the horizon"],
              ["stars", "Bright star names"],
            ] as const
          ).map(([key, title]) => (
            <label className="row" key={key}>
              <input
                type="checkbox"
                checked={options[key]}
                onChange={(e) => style({ [key]: e.target.checked })}
              />
              {title}
            </label>
          ))}
          <label>
            Star density
            <select
              value={options.density}
              onChange={(e) => style({ density: Number(e.target.value) })}
            >
              <option value="1">Minimal</option>
              <option value="2">Balanced</option>
              <option value="3">Detailed</option>
            </select>
          </label>
          <small>Only prominent labels with room to fit are printed.</small>
          <small>
            Look up with north at the top and east on the left. The chart shows
            bright stars above the horizon, even in daylight.{" "}
            <a
              className="underline"
              href="/sky-catalog-license.txt"
              target="_blank"
              rel="noreferrer"
            >
              Star catalogue credits
            </a>
          </small>
        </>
      ) : (
        <>
          {b.template === "Solar System Snapshot" && (
            <label className="row">
              <input
                type="checkbox"
                checked={options.planetNames}
                onChange={(e) => style({ planetNames: e.target.checked })}
              />
              Planet names
            </label>
          )}
          <small>
            {b.template === "Moon Memory"
              ? "The Moon is drawn north up. Phase, illumination and distance are calculated. Surface details are illustrated."
              : "Miniature planets show their directions from the Sun. Sizes and orbital spacing are illustrative."}
          </small>
        </>
      )}
      <label>
        Dedication (optional)
        <textarea
          rows={3}
          value={b.text}
          onChange={(e) =>
            update({
              text: units(e.target.value).slice(0, limits.message).join(""),
            })
          }
        />
        <small>
          {units(b.text).length}/{limits.message}
        </small>
      </label>
    </>
  );
}
