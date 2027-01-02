import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorized, backend, Problem } from "@/lib/server";
import { send, hydrate } from "@/lib/media";
import { preferences, defaults } from "@/lib/letters";
import { lookupTrack } from "@/lib/spotify-server";
import { trackIdPattern } from "@/lib/spotify";
import { randomComic } from "@/lib/comics";
import { newspaper } from "@/lib/newspaper-server";
import { citySchema, hasWeather, publicEdition } from "@/lib/newspaper";
import { defaultLimits } from "@/lib/sending-limits";
import {
  senderCookie,
  issueCode,
  newSession,
  invitationCode,
  digest,
} from "@/lib/invitations";
const limits = {
  dailyLimit: z.int().min(1).max(20).nullable(),
  weeklyLimit: z.int().min(1).max(140).nullable(),
  totalLimit: z.int().min(1).max(2147483647).nullable(),
};
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function read(req: NextRequest, max: number) {
  if (req.headers.get("content-type") !== "application/json" || !req.body)
    throw new Problem(400, "Expected JSON.");
  const reader = req.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if ((size += value.length) > max) {
      await reader.cancel();
      throw new Problem(413, "Submission too large. Reduce the images.");
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString()) as unknown;
  } catch {
    throw new Problem(400, "Invalid JSON.");
  }
}
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  try {
    if (req.headers.get("sec-fetch-site") === "cross-site")
      throw new Problem(403, "Open PaperOS directly.");
    const { action } = await params;
    const token = req.cookies.get(senderCookie)?.value;
    const sessionHash =
      token && /^[a-f0-9]{64}$/.test(token) ? digest("session", token) : null;
    if (action === "send" && !sessionHash)
      throw new Problem(403, "Unlock sending with an invitation code.");
    const body = await read(req, action === "send" ? 3900000 : 4096);
    if (action === "comic") {
      const { previous } = z
        .strictObject({ previous: z.int().min(0).max(1000000) })
        .parse(body);
      try {
        return reply(await randomComic(previous));
      } catch {
        return reply(
          { error: "Couldn’t find a printable xkcd comic. Try again." },
          502,
        );
      }
    }
    if (action === "spotify") {
      const { id } = z
        .strictObject({ id: z.string().regex(trackIdPattern) })
        .parse(body);
      try {
        return reply(await lookupTrack(id));
      } catch {
        return reply(
          { error: "Couldn’t load Spotify details. Enter them manually." },
          502,
        );
      }
    }
    const jar = await cookies();
    if (action === "logout") {
      jar.delete("paperos");
      return reply({});
    }
    const db = backend();
    if (action === "newspaper") return reply(await newspaper(db, body));
    if (action === "issues") {
      const { edition, city, month } = z
        .strictObject({
          edition: publicEdition,
          city: citySchema,
          month: z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/),
        })
        .parse(body);
      const start = month + "-01";
      const end = new Date(start + "T00:00:00Z");
      end.setUTCMonth(end.getUTCMonth() + 1);
      const { data, error } = await db.issues
        .select("day")
        .eq("edition", edition)
        .eq("city", hasWeather(edition) ? city : "")
        .gte("day", start)
        .lt("day", end.toISOString().slice(0, 10))
        .limit(31);
      if (error) throw new Problem(503, "The issue archive is unavailable.");
      return reply({ days: data.map((row) => row.day) });
    }
    if (action === "login") {
      const credentials = z
        .strictObject({
          email: z.email(),
          password: z.string().min(1).max(500),
        })
        .parse(body);
      const { data, error } = await db.auth.signInWithPassword(credentials);
      if (error || !data.session || data.user.id !== db.owner)
        throw new Problem(
          401,
          "Owner sign-in failed. Check email and password.",
        );
      jar.set("paperos", data.session.access_token, {
        httpOnly: true,
        sameSite: "strict",
        secure: req.nextUrl.protocol === "https:",
        path: "/",
        maxAge: data.session.expires_in,
      });
      return reply({});
    }
    if (action === "prefs")
      return reply(
        preferences.parse({ ...defaults, ...(await db.op("prefs")) }),
      );
    const ip = process.env.VERCEL
      ? (
          req.headers.get("x-vercel-forwarded-for") ??
          req.headers.get("x-forwarded-for") ??
          "unknown"
        )
          .split(",")[0]
          .trim()
      : "local";
    if (action === "access") {
      return reply(
        sessionHash
          ? await db.op("access", { sessionHash })
          : { allowed: false },
      );
    }
    if (action === "redeem") {
      const result = z.strictObject({ code: invitationCode }).safeParse(body);
      if (!result.success)
        throw new Problem(400, "Enter your eight-character invitation code.");
      const session = newSession();
      await db.op("redeem", {
        codeHash: digest("code", result.data.code),
        fingerprint: digest("attempt", ip),
        sessionHash: session.sessionHash,
      });
      jar.set(senderCookie, session.token, {
        httpOnly: true,
        sameSite: "strict",
        secure: req.nextUrl.protocol === "https:" || !!process.env.VERCEL,
        path: "/api",
        maxAge: 365 * 86400,
      });
      return reply({});
    }
    if (action === "send") {
      if (!sessionHash || !(await db.op("access", { sessionHash })).allowed)
        throw new Problem(
          403,
          "Sending access ended. Enter a new invitation code.",
        );
      await send(db, body, ip, sessionHash);
      return reply({}, 201);
    }
    if (!(await authorized(db)))
      throw new Problem(401, "Session expired. Sign in again.");
    if (action === "limits") {
      const args = z.strictObject({ id: z.uuid(), ...limits }).parse(body);
      return reply(await db.op("limits", args));
    }
    if (action === "invite" || action === "replace") {
      const args = (
        action === "invite"
          ? z.strictObject({
              label: z.string().trim().min(1).max(60),
              dailyLimit: limits.dailyLimit.default(defaultLimits.dailyLimit),
              weeklyLimit: limits.weeklyLimit.default(null),
              totalLimit: limits.totalLimit.default(null),
            })
          : z.strictObject({ id: z.uuid() })
      ).parse(body);
      const { code, codeHash } = issueCode();
      const { id } = await db.op(action, { ...args, codeHash });
      return reply({ id, code });
    }
    if (action === "invitations" || action === "revoke") {
      const args = (
        action === "revoke"
          ? z.strictObject({ id: z.uuid() })
          : z.strictObject({})
      ).parse(body);
      return reply(await db.op(action, args));
    }
    const name = z
      .enum([
        "save",
        "stats",
        "archive",
        "favourite",
        "view",
        "claim",
        "retry",
        "start",
        "continue",
        "release",
        "uncertain",
        "confirm",
      ])
      .parse(action);
    const args = (
      name === "save"
        ? preferences
        : name === "archive"
          ? z.strictObject({
              offset: z.int().nonnegative().max(1000000),
              favourites: z.boolean().optional(),
            })
          : name === "favourite"
            ? z.strictObject({ id: z.uuid(), favourite: z.boolean() })
            : name === "view"
              ? z.strictObject({ id: z.uuid() })
              : name === "claim" || name === "stats"
                ? z.strictObject({})
                : z.strictObject({ token: z.uuid() })
    ).parse(body);
    const data = await db.op(name, args);
    if (name === "stats")
      return reply({
        ...data,
        settings: preferences.parse({
          ...defaults,
          ...(data.settings as object),
        }),
      });
    if (["view", "claim", "retry"].includes(name)) {
      try {
        return reply(await hydrate(db, data));
      } catch {
        if (data.token) await db.op("release", { token: data.token });
        throw new Problem(
          503,
          "Letter unavailable. Check private storage and retry.",
        );
      }
    }
    return reply(data);
  } catch (e) {
    if (e instanceof Problem) {
      const response = reply({ error: e.message }, e.status);
      if (e.retryAfter)
        response.headers.set("Retry-After", String(e.retryAfter));
      return response;
    }
    if (e instanceof z.ZodError)
      return reply(
        { error: "Check the required fields, limits and delivery time." },
        400,
      );
    return reply({ error: "Connection failed. Please try again." }, 503);
  }
}
