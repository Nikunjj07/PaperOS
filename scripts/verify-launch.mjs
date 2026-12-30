// Explicit live smoke test. Uses only a generated, future-dated request.
// Requires production server credentials in the environment, never on the command line.
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { randomUUID } from "node:crypto";

const {
  SUPABASE_URL,
  SUPABASE_SECRET_KEY,
  PAPEROS_OWNER_USER_ID: owner,
  PAPEROS_DEFAULT_MAILBOX_SLUG: home = "home",
} = process.env;
const origin = process.argv[3];
if (
  process.argv[2] !== "--live" ||
  !/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin) ||
  !owner
)
  throw Error(
    "Expected --live https://your-production-domain.vercel.app and a configured owner.",
  );
const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const key = randomUUID(),
  slug = `check-${key}`,
  id = randomUUID();
const bucket = db.storage.from("paperos");
let stage = "start";
function check(ok, label) {
  stage = label;
  if (!ok) throw Error(label);
  console.log("PASS:", label);
}
async function post(action, body = {}) {
  stage = `HTTP ${action}`;
  return fetch(`${origin}/api/${action}`, {
    redirect: "error",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
}
async function op(action, args = {}) {
  stage = `isolated RPC ${action}`;
  const r = await db.rpc("mail_op", {
    box: slug,
    owner_uid: owner,
    action,
    args,
  });
  if (r.error || !r.data) throw Error(stage);
  return r.data;
}
async function main() {
  const box = await db
    .from("mailboxes")
    .select("id")
    .eq("slug", home)
    .eq("owner_id", owner)
    .single();
  check(box.data?.id, "Owner mailbox matched");
  const homeId = box.data.id;
  const prefs = await post("prefs");
  check(
    prefs.ok && (await prefs.json()).accepting === true,
    "Public intake enabled",
  );
  for (const route of [
    "stats",
    "claim",
    "view",
    "archive",
    "save",
    "confirm",
  ]) {
    check((await post(route)).status === 401, `Anonymous ${route} denied`);
  }
  const png = await sharp({
    create: { width: 180, height: 36, channels: 3, background: "#778899" },
  })
    .png()
    .toBuffer();
  const scheduled = new Date(Date.now() + 7 * 86400000).toISOString();
  const letter = {
    version: 1,
    format: "Surprise",
    sender: "",
    signature: "",
    occasion: "",
    border: false,
    scheduled,
    blocks: [
      {
        kind: "Text",
        text: "PaperOS launch check",
        face: "Handwritten",
        align: "center",
      },
      {
        kind: "Photograph",
        image: "data:image/png;base64," + png.toString("base64"),
        caption: "Test",
      },
    ],
  };
  const fixture = await db
    .from("mailboxes")
    .insert({ id, owner_id: owner, slug });
  check(!fixture.error, "Isolated test mailbox created");
  const rows = () =>
    db
      .from("letters")
      .select("id,content,status")
      .in("mailbox", [homeId, id])
      .eq("request_id", key);
  try {
    const sent = await post("send", { key, letter });
    check(
      sent.status === 201,
      `Hosted text and PNG submission (${sent.status})`,
    );
    check(
      (await post("send", { key, letter })).status === 201,
      "Duplicate request handled",
    );
    const one = await rows().single();
    check(
      one.data?.status === "pending" &&
        one.data.content.scheduled === scheduled,
      "One scheduled fixture stored",
    );
    // Only the newly generated request moves. Never claim from the real mailbox.
    const move = await db
      .from("letters")
      .update({ mailbox: id })
      .eq("request_id", key)
      .eq("mailbox", homeId)
      .eq("status", "pending")
      .select("id")
      .single();
    check(move.data?.id === one.data.id, "Test letter isolated");
    check((await op("claim")).error === 404, "Future letter excluded");
    const due = await db
      .from("letters")
      .update({ available_at: new Date(Date.now() - 1000).toISOString() })
      .eq("mailbox", id)
      .eq("request_id", key);
    check(!due.error, "Test letter made due in isolation");
    const claims = await Promise.all([op("claim"), op("claim")]);
    const winner = claims.find((c) => c.token);
    check(
      winner && claims.some((c) => c.error === 409),
      "Concurrent claims have one winner",
    );
    check(
      winner.content.blocks[0].text === letter.blocks[0].text,
      "Claimed text matched",
    );
    const path = winner.content.blocks[1].image;
    check(
      path.startsWith(owner + "/") && path.endsWith(".png"),
      "Private attachment reference",
    );
    const file = await bucket.download(path);
    const raw = await sharp(Buffer.from(await file.data.arrayBuffer()))
      .raw()
      .toBuffer();
    check(
      raw.equals(await sharp(png).raw().toBuffer()),
      "Private image pixel roundtrip",
    );
    const publicRead = await fetch(bucket.getPublicUrl(path).data.publicUrl);
    check(!publicRead.ok, "Public image access denied");
    await op("release", { token: winner.token });
    check(
      (await op("stats")).available === 1,
      "Released without printing or confirming delivery",
    );
  } finally {
    const existing = await rows();
    if (existing.error) throw Error("Could not verify cleanup");
    for (const row of existing.data) {
      const path = row.content.blocks[1]?.image;
      if (
        path &&
        path.startsWith(owner + "/") &&
        /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.png$/.test(path)
      ) {
        const removed = await bucket.remove([path]);
        check(!removed.error && removed.data.length === 1, "Removed test PNG");
      }
    }
    const clean = await db
      .from("letters")
      .delete()
      .in("mailbox", [homeId, id])
      .eq("request_id", key);
    const gone = await db
      .from("mailboxes")
      .delete()
      .eq("id", id)
      .eq("slug", slug)
      .eq("owner_id", owner)
      .select("id")
      .single();
    check(
      !clean.error && gone.data?.id === id && (await rows()).data?.length === 0,
      "Test rows removed",
    );
  }
}
main().catch((error) => {
  console.error(
    "Launch check failed:",
    error.message.startsWith("Hosted text") ? error.message : stage,
    "Fixture reference:",
    key,
  );
  process.exitCode = 1;
});
