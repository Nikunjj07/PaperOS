// Read-only application connectivity check. Never print credentials or row contents.
import { createClient } from "@supabase/supabase-js";

const {
  SUPABASE_URL: url,
  SUPABASE_PUBLISHABLE_KEY: publishable,
  SUPABASE_SECRET_KEY: secret,
  PAPEROS_OWNER_USER_ID: owner,
  PAPEROS_DEFAULT_MAILBOX_SLUG: slug = "home",
} = process.env;

class FailedCheck extends Error {}
function check(ok, label) {
  if (!ok) throw new FailedCheck(label);
  console.log("PASS:", label);
}

async function main() {
  check(url && publishable && secret, "Connection variables present");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const server = createClient(url, secret, options);
  const publicClient = createClient(url, publishable, options);
  const settings = await fetch(`${url}/auth/v1/settings`, {
    headers: { apikey: publishable },
  });
  check(settings.ok && (await settings.json()).disable_signup, "Public signups disabled");
  const bucket = await server.storage.getBucket("paperos");
  check(bucket.data?.public === false, "Private paperos bucket");
  const anonymous = await publicClient.from("mailboxes").select("id").limit(1);
  check(anonymous.error?.code === "42501", "Anonymous mailbox access denied");
  const invitations = await publicClient.from("invitations").select("id").limit(1);
  check(invitations.error?.code === "42501", "Anonymous invitation access denied");
  const rows = await server.from("mailboxes").select("owner_id").eq("slug", slug).limit(1);
  check(!rows.error, "Server can read mailbox table");
  if (!owner || !rows.data.length) {
    console.log("PENDING: configure the owner UUID and create the owner mailbox.");
    process.exitCode = 2;
    return;
  }
  check(rows.data[0].owner_id === owner, "Mailbox ownership matches");
  const result = await server.rpc("mail_op", {
    box: slug, owner_uid: owner, action: "prefs", args: {},
  });
  check(!result.error && result.data && !result.data.error, "Mailbox preferences accessible");
  const access = await server.rpc("mail_op", {
    box: slug, owner_uid: owner, action: "access", args: {},
  });
  check(!access.error && access.data?.allowed === false, "Sending locked without an invitation");
}

main().catch((error) => {
  console.error("Check failed:", error instanceof FailedCheck ? error.message : "connection error");
  process.exitCode = 1;
});
