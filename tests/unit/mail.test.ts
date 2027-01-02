import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import {
  newSession,
  issueCode,
  invitationCode,
  digest,
} from "../../src/lib/invitations";
it("issues readable codes and independent browser secrets", () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", "fixture-only");
  try {
    const { code, codeHash } = issueCode();
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(digest("code", invitationCode.parse(code.toLowerCase()))).toBe(
      codeHash,
    );
    const { token, sessionHash } = newSession();
    expect(sessionHash).toBe(digest("session", token));
    expect(sessionHash).not.toBe(token);
  } finally {
    vi.unstubAllEnvs();
  }
});
const limitsMigration = readFileSync(
  "supabase/migrations/20270101010000_sending_limits.sql",
  "utf8",
);
async function fixture({ beforeLimits = false } = {}) {
  const db = new PGlite();
  const uid = crypto.randomUUID();
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create schema storage;create table auth.users(id uuid primary key);
 create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
 insert into auth.users values('${uid}');` +
      readFileSync("supabase/migrations/001_mail.sql", "utf8") +
      readFileSync(
        "supabase/migrations/20261231020000_archive_favourites.sql",
        "utf8",
      ) +
      readFileSync(
        "supabase/migrations/20261231130000_invite_sending.sql",
        "utf8",
      ) +
      (beforeLimits ? "" : limitsMigration) +
      readFileSync("supabase/migrations/20270102010000_newspaper.sql", "utf8") +
      `
 insert into mailboxes(slug,owner_id) values('home','${uid}');`,
  );
  async function op(action: string, args: object = {}, owner = uid) {
    const rpc =
      action === "continue"
        ? "continue_strip"
        : action === "archive" || action === "favourite"
          ? "archive_op"
          : "mail_op";
    return (
      await db.query<{
        r: {
          error?: number;
          reason?: string;
          retryAfter: number;
          id: string;
          allowed: boolean;
          token: string;
          available: number;
          scheduled: number;
          active: string;
          content: { i: number };
          items: { id: string }[];
        };
      }>(`select ${rpc}('home',$1,$2,$3) r`, [
        owner,
        action,
        JSON.stringify(args),
      ])
    ).rows[0].r;
  }
  return { db, op };
}
it("protects the issue archive and only extends a live newspaper print", async () => {
  const { db, op } = await fixture();
  try {
    await db.exec("set role anon");
    await expect(db.query("select * from newspaper_issues")).rejects.toThrow();
    await expect(op("continue")).rejects.toThrow();
    await db.exec("reset role; set role service_role");
    const insert = `insert into newspaper_issues values('2027-01-01','Morning Post','Delhi','{"paper":{"edition":"Morning Post","day":"2027-01-01"}}')`;
    await expect(
      db.exec(insert.replace('"paper":{', '"paper":{"notes":["private"],')),
    ).rejects.toThrow();
    await db.exec(insert);
    await expect(db.exec(insert)).rejects.toThrow();
    await expect(
      db.exec("update newspaper_issues set snapshot='{}'"),
    ).rejects.toThrow();
    await expect(
      db.exec(
        "insert into newspaper_issues values('2027-01-01','Personal Gazette','','{}')",
      ),
    ).rejects.toThrow();
    await db.exec(
      `insert into letters(mailbox,request_id,content) select id,gen_random_uuid(),'{"format":"Newspaper"}' from mailboxes`,
    );
    const claim = await op("claim");
    expect(await op("continue", claim)).toMatchObject({ error: 409 });
    await op("start", claim);
    expect(await op("continue", claim, crypto.randomUUID())).toMatchObject({
      error: 403,
    });
    expect(await op("continue", { token: crypto.randomUUID() })).toMatchObject({
      error: 409,
    });
    expect(await op("continue", claim)).toEqual({});
    await db.exec("update letters set changed=now()-interval '6 minutes'");
    expect(await op("continue", claim)).toMatchObject({ error: 409 });
    expect((await op("stats")).active).toBe("uncertain");
    expect((await op("archive", { offset: 0 })).items).toHaveLength(0);
    await op("confirm", { token: claim.token });
    const [archived] = (await op("archive", { offset: 0 })).items;
    expect((await op("view", { id: archived.id })).content).toMatchObject({
      format: "Newspaper",
    });
    expect(await op("continue", claim)).toMatchObject({ error: 409 });
  } finally {
    await db.close();
  }
}, 30000);
it("limits committed submissions per invitation and mailbox without linking senders to letters", async () => {
  const { db, op } = await fixture({ beforeLimits: true });
  try {
    const sessionHash = "1".repeat(64),
      codeHash = "2".repeat(64);
    const invite = await op("invite", { label: "One", codeHash });
    await op("redeem", { codeHash, sessionHash, fingerprint: "first" });
    // A browser unlocked before the upgrade keeps its access and receives defaults.
    await db.exec(limitsMigration);
    await db.exec("set role service_role");
    expect(await op("access", { sessionHash })).toMatchObject({
      allowed: true,
      dailyLimit: 3,
      weeklyLimit: null,
      totalLimit: null,
    });
    const request = () => ({
      key: crypto.randomUUID(),
      sessionHash,
      settings: {},
      content: { scheduled: "2099-01-01T00:00:00Z", sender: "" },
      paths: [],
      fingerprint: "first",
      limit: 50,
    });
    const a = request(),
      b = request();
    expect(await op("reserve", a)).toMatchObject({ settings: {} });
    expect(await op("reserve", b)).toMatchObject({ settings: {} });
    expect(
      await op("send", { ...a, settings: { changed: true } }),
    ).toMatchObject({ error: 409 });
    expect(await op("send", a)).toEqual({});
    expect(await op("send", a)).toEqual({ duplicate: true });
    // A second distinct letter can follow the first immediately.
    expect(await op("send", b)).toEqual({});
    expect(
      await op(
        "limits",
        { id: invite.id, dailyLimit: 1, weeklyLimit: null, totalLimit: null },
        crypto.randomUUID(),
      ),
    ).toMatchObject({ error: 403 });
    const race = await Promise.all([
      op("send", request()),
      op("send", request()),
    ]);
    expect(race).toContainEqual({});
    expect(race).toContainEqual(
      expect.objectContaining({ error: 429, reason: "daily" }),
    );
    expect(await op("reserve", a)).toEqual({ duplicate: true });
    const daily = await op("reserve", { ...request(), fingerprint: "new-ip" });
    expect(daily).toMatchObject({ error: 429, reason: "daily" });
    expect(daily.retryAfter).toBeGreaterThan(0);
    expect(daily.retryAfter).toBeLessThanOrEqual(86400);
    await op("limits", {
      id: invite.id,
      dailyLimit: null,
      weeklyLimit: 3,
      totalLimit: 4,
    });
    const replaced = await op("replace", {
      id: invite.id,
      codeHash: "3".repeat(64),
    });
    const next = "4".repeat(64);
    await op("redeem", {
      codeHash: "3".repeat(64),
      sessionHash: next,
      fingerprint: "new",
    });
    expect(await op("send", { ...request(), sessionHash: next })).toMatchObject(
      { error: 429, reason: "weekly" },
    );
    expect(await op("access", { sessionHash: next })).toMatchObject({
      dailyLimit: null,
      weeklyLimit: 3,
      totalLimit: 4,
    });
    const weekly = await op("reserve", { ...request(), sessionHash: next });
    expect(weekly.retryAfter).toBeGreaterThan(0);
    expect(weekly.retryAfter).toBeLessThanOrEqual(7 * 86400);
    const other = "5".repeat(64);
    await op("invite", {
      label: "Two",
      codeHash: "6".repeat(64),
      dailyLimit: null,
      weeklyLimit: null,
      totalLimit: null,
    });
    await op("redeem", {
      codeHash: "6".repeat(64),
      sessionHash: other,
      fingerprint: "second",
    });
    for (let i = 0; i < 17; i++)
      expect(await op("send", { ...request(), sessionHash: other })).toEqual(
        {},
      );
    expect(
      await op("reserve", { ...request(), sessionHash: other }),
    ).toMatchObject({ error: 429, reason: "mailbox" });
    expect(
      await op("send", { ...request(), sessionHash: other }),
    ).toMatchObject({ reason: "mailbox" });
    expect((await op("stats")).scheduled).toBe(20);
    expect(
      (await db.query("select content from letters limit 1")).rows[0],
    ).toEqual({ content: a.content });
    await db.exec(
      "update letters set created_at=date_trunc('day',now(),'Asia/Kolkata')-interval '1 second'",
    );
    await db.query(
      "update invitations set last_sent_on=date_trunc('week',now() at time zone 'Asia/Kolkata')::date-1 where id=$1",
      [replaced.id],
    );
    const last = { ...request(), sessionHash: next };
    expect(await op("send", last)).toEqual({});
    expect(await op("reserve", last)).toEqual({ duplicate: true });
    expect(await op("reserve", { ...request(), sessionHash: next })).toEqual({
      error: 429,
      reason: "total",
    });
    expect(
      await op("limits", {
        id: replaced.id,
        dailyLimit: 1,
        weeklyLimit: 2,
        totalLimit: null,
      }),
    ).toEqual({});
    expect(
      await op("reserve", { ...request(), sessionHash: next }),
    ).toMatchObject({ reason: "daily" });
    await db.query(
      "update invitations set last_sent_on=(now() at time zone 'Asia/Kolkata')::date-1 where id=$1",
      [replaced.id],
    );
    expect(
      await op("reserve", { ...request(), sessionHash: next }),
    ).toMatchObject({ settings: {} });
    const listed = JSON.stringify(await op("invitations"));
    expect(listed).not.toMatch(
      /sent_today|sent_week|sent_total|last_sent_on|session_hash/,
    );
    const once = await op("invite", {
      label: "Once",
      codeHash: "7".repeat(64),
      dailyLimit: null,
      totalLimit: 1,
    });
    const singleSession = "8".repeat(64);
    await op("redeem", {
      codeHash: "7".repeat(64),
      sessionHash: singleSession,
      fingerprint: "third",
    });
    const single = () => ({ ...request(), sessionHash: singleSession });
    expect(await op("send", single())).toEqual({});
    expect(await op("send", single())).toEqual({ error: 429, reason: "total" });
    await op("limits", {
      id: once.id,
      dailyLimit: null,
      weeklyLimit: null,
      totalLimit: null,
    });
    expect(await op("send", single())).toEqual({});
  } finally {
    await db.close();
  }
}, 30000);
it("isolates owner, deduplicates, serializes claims, expires safely and archives", async () => {
  const { db, op } = await fixture();
  expect((await op("stats", {}, crypto.randomUUID())).error).toBe(403);
  await db.exec("set role anon");
  await expect(op("stats")).rejects.toThrow();
  await expect(op("archive")).rejects.toThrow();
  await expect(db.query("select * from letters")).rejects.toThrow();
  await expect(db.query("select * from invitations")).rejects.toThrow();
  await db.exec("reset role;set role service_role");
  const codeHash = "a".repeat(64),
    sessionHash = "b".repeat(64);
  const credentials = { codeHash, sessionHash, fingerprint: "test" };
  expect((await op("reserve")).error).toBe(403);
  expect((await op("send", { sessionHash })).error).toBe(403);
  expect(
    (await op("invite", { label: "Test", codeHash }, crypto.randomUUID()))
      .error,
  ).toBe(403);
  const invite = await op("invite", {
    label: "Test",
    codeHash,
    dailyLimit: 4,
  });
  const pairOfClaims = await Promise.all([
    op("redeem", credentials),
    op("redeem", credentials),
  ]);
  expect(pairOfClaims.filter((x) => x.error === 403)).toHaveLength(1);
  expect((await op("access", { sessionHash })).allowed).toBe(true);
  const listed = await op("invitations");
  expect(listed.items).toMatchObject([
    { id: invite.id, status: "Redeemed", label: "Test" },
  ]);
  expect(JSON.stringify(listed)).not.toContain(sessionHash);
  expect(JSON.stringify(listed)).not.toContain(codeHash);
  for (let i = 0; i < 8; i++)
    expect((await op("redeem", credentials)).error).toBe(403);
  expect((await op("redeem", credentials)).error).toBe(429);
  const pendingCode = "c".repeat(64);
  const other = await op("invite", { label: "Other", codeHash: pendingCode });
  const replacement = await op("replace", {
    id: other.id,
    codeHash: "d".repeat(64),
  });
  const alt = { fingerprint: "other", sessionHash: "e".repeat(64) };
  expect((await op("redeem", { ...alt, codeHash: pendingCode })).error).toBe(
    403,
  );
  await op("redeem", { ...alt, codeHash: "d".repeat(64) });
  expect((await op("access", alt)).allowed).toBe(true);
  const inFlight = {
    ...alt,
    key: crypto.randomUUID(),
    settings: {},
    paths: [],
    limit: 3,
    content: { i: 99 },
  };
  expect(await op("reserve", inFlight)).toMatchObject({ settings: {} });
  await op("revoke", { id: replacement.id });
  expect((await op("access", alt)).allowed).toBe(false);
  expect((await op("send", inFlight)).error).toBe(403);
  await op("save", { accepting: false });
  expect((await op("reserve", { ...inFlight, sessionHash })).error).toBe(423);
  await op("save", {});
  for (const i of [0, 1, 2]) {
    const args = {
      sessionHash,
      key: crypto.randomUUID(),
      content: { i, scheduled: i ? null : "2099-01-01T00:00:00Z" },
      paths: [],
      settings: {},
      fingerprint: "a",
      limit: 3,
    };
    await op("reserve", args);
    await op("send", args);
    expect(await op("send", args)).toEqual({ duplicate: true });
  }
  expect(
    (await op("reserve", { sessionHash, fingerprint: "a", limit: 3 })).error,
  ).toBe(429);
  await db.exec(
    "update invitations set expires_at=now()-interval '1 hour' where redeemed_at is not null",
  );
  expect((await op("reserve", { sessionHash })).error).toBe(403);
  expect(await op("stats")).toMatchObject({
    available: 2,
    scheduled: 1,
    active: null,
  });
  const pair = await Promise.all([op("claim"), op("claim")]);
  expect(pair.map((p) => p.error ?? p.content.i).sort()).toEqual([1, 409]);
  const first = pair.find((p) => p.token)!;
  expect((await op("confirm", first)).error).toBe(409);
  await db.exec("update letters set changed=now()-interval '10 minutes'");
  const next = await op("claim");
  expect(next.content.i).toBe(1);
  expect((await op("start", first)).error).toBe(409);
  await op("start", next);
  await db.exec("update letters set changed=now()-interval '10 minutes'");
  expect((await op("stats")).active).toBe("uncertain");
  expect((await op("claim")).error).toBe(409);
  const retry = await op("retry", next);
  expect(retry.content.i).toBe(1);
  await op("release", retry);
  expect((await op("stats")).active).toBe("uncertain");
  const again = await op("retry", retry);
  await op("start", again);
  await op("uncertain", again);
  await op("confirm", again);
  expect((await op("confirm", again)).error).toBe(409);
  const archive = await op("archive", { offset: 0 });
  const favourite = { id: archive.items[0].id, favourite: true };
  expect((await op("favourite", favourite, crypto.randomUUID())).error).toBe(
    403,
  );
  const pending = await db.query<{ id: string }>(
    "select id from letters where status='pending' limit 1",
  );
  expect(
    (await op("favourite", { ...favourite, id: pending.rows[0].id })).error,
  ).toBe(404);
  await op("favourite", favourite);
  expect(
    (await op("archive", { offset: 0, favourites: true })).items,
  ).toMatchObject([favourite]);
  await op("favourite", { ...favourite, favourite: false });
  expect((await op("archive", { offset: 0, favourites: true })).items).toEqual(
    [],
  );
  expect((await op("view", archive.items[0])).content.i).toBe(1);
  expect((await op("claim")).content.i).toBe(2);
  await db.close();
}, 30000);
