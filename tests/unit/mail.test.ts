import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
it("isolates owner, deduplicates, serializes claims, expires safely and archives", async () => {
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
      `
 insert into mailboxes(slug,owner_id) values('home','${uid}');`,
  );
  async function op(action: string, args: object = {}, owner = uid) {
    const rpc =
      action === "archive" || action === "favourite" ? "archive_op" : "mail_op";
    return (
      await db.query<{
        r: {
          error?: number;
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
  expect((await op("stats", {}, crypto.randomUUID())).error).toBe(403);
  await db.exec("set role anon");
  await expect(op("stats")).rejects.toThrow();
  await expect(op("archive")).rejects.toThrow();
  await expect(db.query("select * from letters")).rejects.toThrow();
  await db.exec("reset role");
  for (const i of [0, 1, 2]) {
    const args = {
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
  expect((await op("reserve", { fingerprint: "a", limit: 3 })).error).toBe(429);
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
