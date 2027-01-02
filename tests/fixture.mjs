// Isolated, loopback-only Supabase HTTP contract fixture. Never imported by the application.
import { PGlite } from "@electric-sql/pglite";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const db = new PGlite();
const uid = "12121212-aaaa-4444-9999-121212121212";
const user = {
  id: uid,
  email: "owner@example.org",
  aud: "authenticated",
  role: "authenticated",
};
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
    readFileSync(
      "supabase/migrations/20270101010000_sending_limits.sql",
      "utf8",
    ) +
    readFileSync("supabase/migrations/20270102010000_newspaper.sql", "utf8") +
    `
insert into mailboxes(slug,owner_id) values('home','${uid}');`,
);
const files = new Map();
createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const reply = (x, status = 200) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(x));
  };
  try {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const data = Buffer.concat(chunks);
    if (path === "/") return reply({});
    const expectedKey = path.startsWith("/auth/")
      ? "test-public-key"
      : "test-only-key";
    if (req.headers.apikey !== expectedKey) return reply({}, 401);
    if (path === "/rest/v1/newspaper_issues") {
      const params = new URL(req.url, "http://127.0.0.1").searchParams;
      const day = params.get("day")?.slice(3);
      if (params.get("select") === "day") return reply([{ day: "2027-01-01" }]);
      const edition = params.get("edition")?.slice(3);
      const city = params.get("city")?.slice(3);
      const paper = {
        edition,
        day,
        proof: "0".repeat(64),
        sections: [
          {
            heading: "Fixture desk",
            text: "A miniature paper for the test press.",
            url: "https://www.bbc.com/news/test",
          },
          {
            heading: "Number puzzle",
            text: "What comes next? 1, 3, 7, 13",
            answer: "21",
          },
        ],
        ...(city
          ? { weather: { city, summary: "10–18°C · Example forecast" } }
          : {}),
      };
      return reply([{ snapshot: { paper, missing: [] } }]);
    }
    if (path === "/auth/v1/token") {
      const login = JSON.parse(data);
      if (login.password !== "fixture") return reply({}, 401);
      return reply({
        user:
          login.email === user.email
            ? user
            : { ...user, id: crypto.randomUUID() },
        access_token: "fixture-access",
        refresh_token: "fixture-refresh",
        expires_in: 3600,
        token_type: "bearer",
      });
    }
    if (
      path === "/auth/v1/user" &&
      req.headers.authorization === "Bearer fixture-access"
    )
      return reply(user);
    if (
      path === "/rest/v1/rpc/mail_op" ||
      path === "/rest/v1/rpc/archive_op" ||
      path === "/rest/v1/rpc/continue_strip"
    ) {
      const { box, owner_uid, action, args } = JSON.parse(data);
      const rpc = path.endsWith("/continue_strip")
        ? "continue_strip"
        : path.endsWith("/archive_op")
          ? "archive_op"
          : "mail_op";
      const r = await db.query(`select ${rpc}($1,$2,$3,$4) result`, [
        box,
        owner_uid,
        action,
        JSON.stringify(args),
      ]);
      return reply(r.rows[0].result);
    }
    if (path.startsWith("/storage/v1/object/")) {
      const key = path.split("/").at(-1);
      if (req.method === "POST") {
        const start = data.indexOf(Buffer.from("89504e470d0a1a0a", "hex")),
          end = data.lastIndexOf(Buffer.from("49454e44ae426082", "hex"));
        if (start < 0 || end < 0) return reply({}, 400);
        files.set(key, data.subarray(start, end + 8));
        return reply({ Key: key });
      }
      if (files.has(key)) {
        res.setHeader("content-type", "image/png");
        return res.end(files.get(key));
      }
    }
    reply({}, 404);
  } catch (e) {
    console.error(e.name, e.code);
    reply({}, 500);
  }
}).listen(3112, "127.0.0.1");
