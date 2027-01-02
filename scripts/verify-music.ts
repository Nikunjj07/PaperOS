import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import sharp from "sharp";
import { backend, Problem } from "../src/lib/server";
import { send, hydrate } from "../src/lib/media";
import { randomComic } from "../src/lib/comics";
import { privatePaper } from "../src/lib/newspaper";
import { issueCode, newSession } from "../src/lib/invitations";
import { draft, fresh, skyDefaults, skyTemplates } from "../src/lib/letters";

let stage = "configuration";
async function verify() {
  const env = process.env;
  if (
    process.argv[2] !== "--live" ||
    !env.SUPABASE_SECRET_KEY ||
    !env.SUPABASE_URL
  )
    throw Error("Requires --live and hosted configuration");
  const id = randomUUID(),
    key = randomUUID(),
    slug = `check-${id}`;
  const home = env.PAPEROS_DEFAULT_MAILBOX_SLUG || "home";
  env.PAPEROS_DEFAULT_MAILBOX_SLUG = slug;
  const db = backend();
  const client = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const check = (ok: unknown, name: string) => {
    stage = name;
    if (!ok) throw Error(name);
    console.log("PASS:", name);
  };
  const owner = db.owner;
  const match = await client
    .from("mailboxes")
    .select("id")
    .eq("slug", home)
    .eq("owner_id", owner)
    .single();
  check(match.data?.id && home !== slug, "Owner mailbox matched");
  const png = await sharp({
    create: { width: 384, height: 384, channels: 3, background: "#9eb4db" },
  })
    .png()
    .toBuffer();
  const receipt = {
    dedication: "For Sam",
    memory: "Train ride",
    day: "2025-09-19",
    place: "Lisbon",
  };
  const track = {
    ...fresh("Music"),
    url: "https://open.spotify.com/track/" + "a".repeat(22),
    title: "Sample",
    artist: "Test",
    details: "Demo · 2025 · 3:12",
    time: "0:30",
    receipt,
    image: "data:image/png;base64," + png.toString("base64"),
  };
  const template = skyTemplates.find((t) => t === process.argv[3]);
  const comic =
    process.argv[3] === "Comic"
      ? {
          ...fresh("Comic"),
          ...(await randomComic(0)),
          includeAlt: true,
          message: "Fixture",
        }
      : null;
  const newspaper =
    process.argv[3] === "Newspaper"
      ? {
          kind: "Newspaper",
          paper: privatePaper("2027-01-01", ["Fixture", "", "", "", ""]),
        }
      : null;
  if (process.argv[3] && !template && !comic && !newspaper)
    throw Error("Unknown template");
  const star = template === "Star Map";
  const sky = {
    ...fresh("Planetarium"),
    template,
    day: "2024-02-14",
    clock: "21:42",
    offset: 330,
    lat: star ? 28.6139 : 0,
    lon: star ? 77.209 : 0,
    location: star ? "Delhi" : "",
    text: "Fixture",
    appearance: { ...skyDefaults, dark: star, planetNames: true },
  };
  const body = {
    key,
    letter: {
      ...(newspaper
        ? draft("Newspaper")
        : {
            ...draft(comic ? "Comic" : template ? "Planetarium" : "Music"),
            stationery: "Starlight",
            border: true,
            borderStyle: "Dotted",
            heading: "Fixture",
          }),
      scheduled: new Date(Date.now() + 86400000).toISOString(),
      blocks: [newspaper ?? comic ?? (template ? sky : track)],
    },
  };
  const fingerprint = createHash("sha256")
    .update(`${env.SUPABASE_SECRET_KEY}:${key}`)
    .digest("hex");
  const paths = new Set<string>();
  const isolated = {
    ...db,
    op: async (action: string, args: object = {}) => {
      const result = await db.op(action, args);
      if (action === "reserve" && !result.duplicate) {
        // A reservation may list stale uploads belonging to other mailboxes.
        result.stale = [];
        for (const path of (args as { paths: string[] }).paths) paths.add(path);
      }
      return result;
    },
  };
  const box = await client
    .from("mailboxes")
    .insert({ id, slug, owner_id: owner });
  check(!box.error, "Isolated hosted mailbox created");
  try {
    const { codeHash } = issueCode(),
      { sessionHash } = newSession();
    const invitation = await db.op("invite", { label: "Fixture", codeHash });
    await db.op("redeem", { codeHash, sessionHash, fingerprint: key });
    await send(isolated, body, key, sessionHash);
    await send(isolated, body, key, sessionHash);
    const probe = {
      key: randomUUID(),
      sessionHash,
      paths: [],
      fingerprint,
      limit: db.limit,
    };
    const blocked = () =>
      db
        .op("reserve", probe)
        .catch((e: unknown) =>
          e instanceof Problem && e.status === 429 ? e.retryAfter : undefined,
        );
    check(
      !!(await db.op("reserve", probe)).settings,
      "Back-to-back submissions allowed",
    );
    await db.op("limits", {
      id: invitation.id,
      dailyLimit: null,
      weeklyLimit: 1,
      totalLimit: null,
    });
    check(
      typeof (await blocked()) === "number",
      "Updated weekly cap preserves usage",
    );
    await db.op("revoke", { id: invitation.id });
    check(
      (await db.op("access", { sessionHash })).allowed === false,
      "Invitation revoked",
    );
    const stats = await db.op("stats");
    check(
      stats.scheduled === 1 &&
        stats.available === 0 &&
        paths.size === (template || newspaper ? 0 : 1),
      "Scheduling and duplicate handling",
    );
    const denied = (code: number) => (e: unknown) =>
      e instanceof Problem && e.status === code;
    check(
      (await db.op("claim").catch(denied(404))) === true,
      "Future submission excluded",
    );
    const due = await client
      .from("letters")
      .update({ available_at: new Date(Date.now() - 60000).toISOString() })
      .eq("mailbox", id)
      .eq("request_id", key)
      .select("id")
      .single();
    check(due.data?.id, "Fixture made due");
    const claims = await Promise.allSettled([db.op("claim"), db.op("claim")]);
    const winner = claims.find((c) => c.status === "fulfilled")?.value;
    check(
      winner?.token &&
        claims.some((c) => c.status === "rejected" && denied(409)(c.reason)),
      "Exclusive claim",
    );
    if (!winner) throw Error();
    const verifyContent = async (data: Record<string, unknown>) => {
      const { content } = await hydrate(db, data);
      if (newspaper) return isDeepStrictEqual(content.blocks[0], newspaper);
      if (
        content.stationery !== "Starlight" ||
        !content.border ||
        content.borderStyle !== "Dotted" ||
        content.heading !== "Fixture"
      )
        return false;
      const block = content.blocks[0];
      if (template) return isDeepStrictEqual(block, sky);
      if (block.kind !== "Music" && block.kind !== "Comic") return false;
      const expected = comic ?? track;
      const pixels = await sharp(
        Buffer.from(block.image.split(",")[1], "base64"),
      )
        .raw()
        .toBuffer();
      return (
        isDeepStrictEqual({ ...block, image: expected.image }, expected) &&
        pixels.equals(
          await sharp(Buffer.from(expected.image.split(",")[1], "base64"))
            .raw()
            .toBuffer(),
        )
      );
    };
    check(
      await verifyContent(winner),
      newspaper
        ? "Claimed private newspaper"
        : comic
          ? "Claimed comic, hover text, note and private pixels"
          : template
            ? `Claimed ${template} fields and appearance`
            : "Claimed receipt fields and private cover pixels",
    );
    if (!template && !newspaper) {
      const [path] = paths;
      const publicRead = await fetch(
        db.storage.getPublicUrl(path).data.publicUrl,
        { redirect: "error" },
      );
      check(
        [400, 401, 403, 404].includes(publicRead.status),
        "Public artwork access denied",
      );
    }
    const token = winner.token;
    await db.op("start", { token });
    if (newspaper) await db.op("continue", { token });
    const before = await db.op("archive", { offset: 0 });
    check(
      Array.isArray(before.items) &&
        before.items.length === 0 &&
        (await db.op("stats")).printed === 0,
      "No automatic confirmation",
    );
    // Exercise only the disposable fixture's database state machine. No device I/O.
    stage = "fixture confirmation";
    await db.op("confirm", { token });
    stage = "archive retrieval";
    const { items } = await db.op("archive", { offset: 0 });
    check(
      Array.isArray(items) &&
        items.length === 1 &&
        items[0].id === due.data?.id &&
        (await verifyContent(await db.op("view", { id: due.data?.id }))),
      "Synthetic confirmation and archive round trip",
    );
    const entry = { id: due.data?.id };
    const stars = async () => {
      const { items } = await db.op("archive", { offset: 0, favourites: true });
      if (!Array.isArray(items)) throw Error();
      return items;
    };
    await db.op("favourite", { ...entry, favourite: true });
    const flagged = await stars();
    check(
      flagged.length === 1 &&
        flagged[0].id === entry.id &&
        flagged[0].favourite,
      "Favourite saved and filtered",
    );
    await db.op("favourite", { ...entry, favourite: false });
    check((await stars()).length === 0, "Favourite removed");
  } finally {
    let removed = paths.size ? await db.storage.remove([...paths]) : null;
    if (removed?.error) removed = await db.storage.remove([...paths]);
    const staging = paths.size
      ? await client
          .from("staging")
          .delete()
          .in("path", [...paths])
      : null;
    const intake = await client
      .from("intake")
      .delete()
      .in("fingerprint", [fingerprint, `invite:${id}:${key}`]);
    const rows = await client
      .from("letters")
      .delete()
      .eq("mailbox", id)
      .eq("request_id", key);
    const gone = await client
      .from("mailboxes")
      .delete()
      .eq("id", id)
      .eq("slug", slug)
      .eq("owner_id", owner)
      .select("id")
      .single();
    const priorStage = stage;
    check(
      !removed?.error &&
        (!paths.size || removed?.data?.length === paths.size) &&
        !staging?.error &&
        !intake.error &&
        !rows.error &&
        gone.data?.id === id,
      "Fixture mailbox, content and intake cleanup",
    );
    stage = priorStage;
  }
}
verify().catch((e) => {
  console.error(
    "Verification failed",
    stage,
    e instanceof Problem ? e.status : "See last completed check",
  );
  process.exitCode = 1;
});
