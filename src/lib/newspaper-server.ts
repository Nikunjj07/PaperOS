import { createHmac, timingSafeEqual } from "node:crypto";
import { Parser } from "htmlparser2";
import { MoonPhase } from "astronomy-engine";
import { z } from "zod";
import { dailyComic } from "./comics";
import { Problem, type Backend } from "./server";
import { skyTimeIST } from "./letters";
import {
  cities,
  citySchema,
  hasWeather,
  issueRequest,
  issueNumber,
  articleLink,
  newspaperBlock,
  type IssueResponse,
  type Section,
  type Paper,
} from "./newspaper";

type PublicPaper = IssueResponse["paper"];
type Unsigned = Omit<PublicPaper, "proof">;
const request = issueRequest.extend({ city: citySchema.default("Delhi") });
type Request = z.infer<typeof request>;
const snapshot = z.strictObject({
  paper: newspaperBlock.shape.paper,
  missing: z.array(z.string().max(40)).max(8),
});

// Parse in schema order before signing: JSONB may have reordered object keys.
function signature(paper: Unsigned) {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw Error("Missing server configuration");
  const canonical = newspaperBlock.shape.paper.parse({
    ...paper,
    proof: "0".repeat(64),
  });
  return createHmac("sha256", key)
    .update("paperos:issue:1:" + JSON.stringify(canonical))
    .digest();
}
export function verifiedIssue(paper: Paper) {
  return (
    paper.edition === "Personal Gazette" ||
    timingSafeEqual(signature(paper), Buffer.from(paper.proof, "hex"))
  );
}
function sign(paper: Unsigned): PublicPaper {
  return { ...paper, proof: signature(paper).toString("hex") };
}
async function read(url: string) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(5500),
    redirect: "error",
    cache: "no-store",
    headers: { "User-Agent": "PaperOS/1.0 (https://letters.nikunjkabra.me)" },
  });
  if (!r.ok || !r.body) throw Error("Source unavailable");
  const reader = r.body.getReader(),
    chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((length += value.length) > 1500000) throw Error("Feed too large");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(chunks).toString("utf8");
}
const feeds = {
  "Morning Post": [
    "https://feeds.bbci.co.uk/news/world/rss.xml",
    "BBC World",
    "bbc",
  ],
  "Curious Times": [
    "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
    "BBC Science",
    "bbc",
  ],
  "Slow Times": [
    "https://www.goodnewsnetwork.org/feed/",
    "Good News Network",
    "goodnewsnetwork.org",
  ],
  "Afternoon Nonsense": [
    "https://rss.upi.com/news/odd_news.rss",
    "UPI · Odd News",
    "upi.com",
  ],
} as const;
export function headlines(xml: string, edition: Request["edition"]) {
  const [, source, host] = feeds[edition];
  const results: Section[] = [];
  let item = false,
    tag = "",
    title = "",
    link = "";
  const parser = new Parser(
    {
      onopentag(name) {
        if (name === "item") {
          item = true;
          title = "";
          link = "";
        }
        tag = name;
      },
      ontext(s) {
        if (item && tag === "title") title += s;
        if (item && tag === "link") link += s;
      },
      onclosetag(name) {
        tag = "";
        if (name !== "item") return;
        item = false;
        const url = link.trim().split("#")[0];
        const text = title.replace(/\s+/g, " ").trim();
        if (!text || text.length > 160 || !articleLink.safeParse(url).success)
          return;
        const hostname = new URL(url).hostname;
        if (
          host === "bbc"
            ? !["www.bbc.com", "www.bbc.co.uk"].includes(hostname)
            : hostname !== "www." + host
        )
          return;
        if (results.length < (edition === "Morning Post" ? 2 : 1))
          results.push({ heading: source, text, url });
      },
    },
    { xmlMode: true },
  );
  parser.end(xml);
  if (!results.length) throw Error("No headlines");
  return results;
}
async function weather({ day, city }: Request) {
  const [lat, lon] = cities[city];
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=Asia%2FKolkata&start_date=${day}&end_date=${day}`;
  const temp = z.array(z.number().min(-60).max(65)).length(1);
  const clock = z
    .array(z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/))
    .length(1);
  const d = z
    .object({
      time: z.tuple([z.literal(day)]),
      temperature_2m_max: temp,
      temperature_2m_min: temp,
      precipitation_probability_max: z.tuple([z.number().min(0).max(100)]),
      sunrise: clock,
      sunset: clock,
    })
    .parse(JSON.parse(await read(url)).daily);
  return {
    city,
    summary: `${Math.round(d.temperature_2m_min[0])}–${Math.round(d.temperature_2m_max[0])}°C · Rain ${d.precipitation_probability_max[0]}%\nSun ${d.sunrise[0].slice(-5)} to ${d.sunset[0].slice(-5)}`,
  };
}
async function rates() {
  const data = z
    .object({
      date: z.iso.date(),
      rates: z.object({ INR: z.number().positive() }),
    })
    .parse(
      JSON.parse(
        await read(
          "https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR",
        ),
      ),
    );
  return {
    heading: "Markets · Frankfurter",
    text: `1 USD = ${data.rates.INR.toFixed(2)} INR · ${data.date}`,
  };
}
async function history(day: string, seed: number) {
  const date = day.slice(5).replace("-", "/");
  const data = z
    .object({
      selected: z.array(z.object({ year: z.number(), text: z.string() })),
    })
    .parse(
      JSON.parse(
        await read(
          `https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${date}`,
        ),
      ),
    );
  const events = data.selected.filter(
    (e) => e.text.length <= 155 && e.year < Number(day.slice(0, 4)),
  );
  const event = events[seed % events.length];
  if (!event) throw Error("No event");
  return {
    heading: "On this day · Wikipedia",
    text: `${event.year} — ${event.text}`,
  };
}
const discoveries = [
  [
    "Axolotl",
    "Axolotls can regrow limbs, including the nerves and bones inside.",
  ],
  ["Venus", "One rotation of Venus takes longer than one trip around the Sun."],
  ["Octopus", "An octopus has three hearts. Two pump blood through its gills."],
  [
    "Antikythera mechanism",
    "A shipwreck yielded a bronze calculator that predicted eclipses over 2,000 years ago.",
  ],
  [
    "Tardigrade",
    "Some water bears curl up into a dry state called a tun to survive extreme conditions.",
  ],
  ["Petrichor", "The smell of rain on dry ground has a name: petrichor."],
  ["Wombat", "Wombats leave cube-shaped droppings."],
  [
    "Bioluminescence",
    "Some tiny marine organisms flash blue when disturbed by a breaking wave.",
  ],
] as const;
const songs = [
  "Here Comes the Sun · The Beatles",
  "Sunset Lover · Petit Biscuit",
  "Iktara · Kavita Seth",
  "Bloom · The Paper Kites",
  "River · Leon Bridges",
  "Kasoor · Prateek Kuhad",
  "Friday Morning · Khruangbin",
];
const poems = [
  "A spoon taps the cup.\nOutside, the first bus kneels\nto let the morning in.",
  "Two socks on the line\nlean into the same breeze,\nthen change their minds.",
  "At the kitchen sill\na basil leaf holds the light\nlong after sunset.",
  "Between two buildings\na rectangle of sky\nfits in my pocket.",
  "The train pulls away.\nA paper cup rolls slowly\nback to its station.",
];
const oddHistory = [
  "In 1858, London’s Great Stink drove Parliament to tackle the city’s sewage problem.",
  "In 1932, Australian soldiers were sent to control emus. The birds proved hard to catch.",
  "In 1919, a wave of molasses swept through Boston’s North End.",
  "In 1835, a New York newspaper ran a series claiming there were bat people on the Moon.",
];
const extras = [
  "The Moon drifts about 3.8 cm farther from Earth every year.",
  "A cloud can weigh hundreds of tonnes. Its droplets are spread across a huge volume.",
  "Light from the Sun takes just over eight minutes to reach Earth.",
  "At the equator, Earth spins at about 1,670 kilometres an hour.",
];
export async function makeIssue(
  input: Request,
): Promise<Omit<IssueResponse, "saved">> {
  const { edition, day } = input;
  const seed = Math.floor(Date.parse(day) / 86400000);
  const pick = <T>(arr: readonly T[], salt = 0) =>
    arr[(seed + salt) % arr.length];
  const missing: string[] = [];
  const optional = async <T>(name: string, work: Promise<T>) => {
    try {
      return await work;
    } catch {
      missing.push(name);
      return undefined;
    }
  };
  const morning = edition === "Morning Post",
    odd = edition === "Afternoon Nonsense";
  const [news, forecast, fx, past, comic] = await Promise.all([
    optional(
      "Headlines",
      read(feeds[edition][0]).then((xml) => headlines(xml, edition)),
    ),
    hasWeather(edition) ? optional("Weather", weather(input)) : undefined,
    morning ? optional("Markets", rates()) : undefined,
    morning ? optional("History", history(day, seed)) : undefined,
    morning || odd ? optional("Comic", dailyComic(seed)) : undefined,
  ]);
  const sections: Section[] = [...(news ?? [])];
  let fortune: string | undefined;
  if (morning) {
    if (fx) sections.push(fx);
    if (past) sections.push(past);
    if (!past) sections.push({ heading: "Science desk", text: pick(extras) });
  } else if (edition === "Curious Times") {
    const phase = MoonPhase(new Date(`${day}T21:00:00+05:30`));
    const [topic, fact] = pick(discoveries);
    const a = 2 + (seed % 8),
      b = 3 + (Math.floor(seed / 8) % 7);
    sections.push(
      {
        heading: "Space · 9 pm IST",
        text: `The Moon is ${phase < 180 ? "waxing" : "waning"}, ${Math.round(50 * (1 - Math.cos((phase * Math.PI) / 180)))}% illuminated.`,
      },
      { heading: "Strange but true", text: fact },
      {
        heading: "Wikipedia discovery",
        text: topic,
        url:
          "https://en.wikipedia.org/wiki/" +
          encodeURIComponent(topic.replaceAll(" ", "_")),
      },
      {
        heading: "Number puzzle",
        text: `What comes next? ${a}, ${a + b}, ${a + 3 * b}, ${a + 6 * b}, …`,
        answer: `${a + 10 * b} (+${4 * b})`,
      },
    );
  } else if (edition === "Slow Times") {
    const song = pick(songs);
    sections.push(
      { heading: "A little poem", text: pick(poems) },
      {
        heading: "Scan to find a song",
        text: song,
        url:
          "https://open.spotify.com/search/" +
          encodeURIComponent(song.replace(" · ", " ")),
      },
      {
        heading: "Reflection",
        text: pick([
          "Who made this week easier?",
          "Which everyday sound feels like home?",
          "What have you learned to do slowly?",
          "What small kindness do you remember?",
        ]),
      },
    );
  } else {
    sections.push(
      { heading: "Odd history", text: pick(oddHistory) },
      {
        heading: "Classifieds · fiction",
        text: pick([
          "Wanted: left shoes with experience in ballroom dancing.",
          "For sale: one invisible bicycle. Collection point unknown.",
          "Lost: my train of thought. Last seen near the fridge.",
          "To let: a sunny windowsill. Cats preferred.",
        ]),
      },
      {
        heading: "Horoscope · for fun",
        text: pick([
          "Mercury suggests carrying a spare spoon.",
          "Beware of chairs that swivel too easily.",
          "An umbrella will play a supporting role in your day.",
          "Your lucky number is the one on your bus ticket.",
        ]),
      },
    );
    fortune = pick([
      "A shortcut will introduce you to a good bakery.",
      "A lost pen returns with stories.",
      "The next cup of tea is on your side.",
      "Trust the dog at the crossroads.",
      "You will win a small argument with a jar.",
    ]);
  }
  if (issueNumber(day).sunday)
    sections.push({ heading: "Sunday extra", text: pick(extras, 1) });
  if (missing.length)
    sections.push({
      heading: "Desk notice",
      text: `Unavailable: ${missing.sort().join(", ")}.`,
    });
  return {
    paper: sign({ edition, day, sections, comic, fortune, weather: forecast }),
    missing,
  };
}

// Only today's issues can fetch live data. Older issues are immutable snapshots.
const pending = new Map<string, Promise<IssueResponse>>();
export async function newspaper(db: Backend, body: unknown) {
  const input = request.parse(body);
  const { day, edition } = input;
  const today = skyTimeIST(new Date()).day;
  if (day > today) throw new Problem(400, "Choose today or an earlier date.");
  const key = { day, edition, city: hasWeather(edition) ? input.city : "" };
  const load = async () => {
    const { data, error } = await db.issues
      .select("snapshot")
      .match(key)
      .maybeSingle();
    if (error) return undefined;
    if (!data) return null;
    const { paper, missing } = snapshot.parse(data.snapshot);
    if (paper.edition !== edition || paper.day !== day)
      throw new Problem(503, "Issue unavailable.");
    return { paper: sign(paper), missing, saved: true };
  };
  const existing = await load();
  if (existing) return existing;
  if (day !== today)
    throw new Problem(
      404,
      "No saved issue for this edition, city and date. Try another date.",
    );
  const id = JSON.stringify(key);
  const generating = pending.get(id);
  if (generating) return generating;
  const build = async () => {
    const result = await makeIssue(input);
    if (existing === null) {
      const { error } = await db.issues.insert({ ...key, snapshot: result });
      if (!error) return { ...result, saved: true };
      if (error.code === "23505") {
        const winner = await load();
        if (winner) return winner;
      }
    }
    return { ...result, saved: false };
  };
  const task = build().finally(() => pending.delete(id));
  pending.set(id, task);
  return task;
}
