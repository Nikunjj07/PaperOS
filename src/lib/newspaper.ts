import { z } from "zod";

export const editions = [
  "Morning Post",
  "Curious Times",
  "Slow Times",
  "Afternoon Nonsense",
  "Personal Gazette",
] as const;
export type Edition = (typeof editions)[number];
export const descriptions: Record<Edition, string> = {
  "Morning Post": "Weather, headlines, markets, history and a comic.",
  "Curious Times": "Science, the night sky, odd facts and a puzzle.",
  "Slow Times": "Good news, a poem, a song and a quiet moment.",
  "Afternoon Nonsense": "Odd news, a comic, absurd ads and a fortune.",
  "Personal Gazette": "Your plans, birthdays, memories and notes.",
};
export const personalFields = [
  "Today's plans",
  "Birthdays",
  "A memory",
  "A goal",
  "A message from your past self",
] as const;
export const firstDay = "2027-01-01";
export const issueDay = z.iso.date().refine((day) => day >= firstDay);
export const publicEdition = z.enum(editions).exclude(["Personal Gazette"]);
export const issueRequest = z.strictObject({
  edition: publicEdition,
  day: issueDay,
});
export const cities = {
  Delhi: [28.6139, 77.209],
  Mumbai: [19.076, 72.8777],
  Bengaluru: [12.9716, 77.5946],
  Kolkata: [22.5726, 88.3639],
  Chennai: [13.0827, 80.2707],
  Hyderabad: [17.385, 78.4867],
  Pune: [18.5204, 73.8567],
  Ahmedabad: [23.0225, 72.5714],
  Chandigarh: [30.7333, 76.7794],
  Kochi: [9.9312, 76.2673],
} as const;
export const citySchema = z.enum(
  Object.keys(cities) as [keyof typeof cities, ...(keyof typeof cities)[]],
);
export function hasWeather(edition: Edition) {
  return edition === "Morning Post" || edition === "Slow Times";
}
export function issueNumber(day: string) {
  const year = Number(day.slice(0, 4)),
    start = Date.UTC(year, 0, 1);
  const date = new Date(day + "T00:00:00Z");
  const number = 1 + (+date - start) / 86400000;
  const days = (Date.UTC(year + 1, 0, 1) - start) / 86400000;
  return {
    number,
    days,
    volume: String(year - 2026).padStart(2, "0"),
    issue: String(number).padStart(3, "0"),
    sunday: date.getUTCDay() === 0,
    date: date.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }),
  };
}
export const articleLink = z
  .string()
  .max(240)
  .regex(
    /^https:\/\/(?:www\.bbc\.(?:com|co\.uk)|www\.goodnewsnetwork\.org|www\.upi\.com|en\.wikipedia\.org|open\.spotify\.com)\/[^\s\\]+$/,
  );
const section = z.strictObject({
  heading: z.string().trim().min(1).max(40),
  text: z.string().trim().min(1).max(210),
  url: articleLink.optional(),
  answer: z.string().max(32).optional(),
});
export type Section = z.infer<typeof section>;
export const issueData = issueRequest.extend({
  sections: z.array(section).min(1).max(8),
  comic: z
    .strictObject({
      num: z.int().positive().max(1000000),
      title: z.string().max(120),
      alt: z.string().max(500),
      proof: z.string().regex(/^[a-f0-9]{64}$/),
      image: z
        .string()
        .max(1200000)
        .regex(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/),
    })
    .optional(),
  fortune: z.string().max(95).optional(),
});
export type IssueData = z.infer<typeof issueData>;
export const forecast = z.strictObject({
  city: citySchema,
  summary: z.string().max(100),
});
export type Forecast = z.infer<typeof forecast>;
export const newspaperBlock = z.strictObject({
  kind: z.literal("Newspaper"),
  paper: z.discriminatedUnion("edition", [
    issueData.extend({
      proof: z.string().regex(/^[a-f0-9]{64}$/),
      weather: forecast.optional(),
    }),
    z.strictObject({
      edition: z.literal("Personal Gazette"),
      day: issueDay,
      notes: z.array(z.string().trim().max(96)).length(personalFields.length),
    }),
  ]),
});
export type Paper = z.infer<typeof newspaperBlock>["paper"];
export type IssueResponse = {
  paper: Exclude<Paper, { edition: "Personal Gazette" }>;
  saved: boolean;
  missing: string[];
};
export function privatePaper(day: string, notes: string[]): Paper {
  return { edition: "Personal Gazette", day, notes };
}
