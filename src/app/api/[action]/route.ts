import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorized, backend, Problem } from "@/lib/server";
import { send, hydrate } from "@/lib/media";
import { preferences, defaults } from "@/lib/letters";
import { lookupTrack } from "@/lib/spotify-server";
import { trackIdPattern } from "@/lib/spotify";
import { randomComic } from "@/lib/comics";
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
    if (action === "send") {
      await send(
        db,
        body,
        process.env.VERCEL
          ? (req.headers.get("x-vercel-forwarded-for") ??
              req.headers.get("x-forwarded-for") ??
              "unknown")
          : "local",
      );
      return reply({}, 201);
    }
    if (!(await authorized(db)))
      throw new Problem(401, "Session expired. Sign in again.");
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
    if (e instanceof Problem) return reply({ error: e.message }, e.status);
    if (e instanceof z.ZodError)
      return reply(
        { error: "Check the required fields, limits and delivery time." },
        400,
      );
    return reply({ error: "Connection failed. Please try again." }, 503);
  }
}
