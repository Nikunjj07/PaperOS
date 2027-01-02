import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { z } from "zod";
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter?: number,
  ) {
    super(message);
  }
}
export function backend() {
  const env = z
    .object({
      SUPABASE_URL: z.url(),
      SUPABASE_PUBLISHABLE_KEY: z.string().min(10),
      SUPABASE_SECRET_KEY: z.string().min(10),
      PAPEROS_OWNER_USER_ID: z.uuid(),
      PAPEROS_DEFAULT_MAILBOX_SLUG: z.string().min(1).default("home"),
      PAPEROS_HOURLY_LIMIT: z.coerce.number().int().positive().default(20),
    })
    .safeParse(process.env);
  if (!env.success)
    throw new Problem(
      503,
      "Mailbox is not configured. The owner needs to connect Supabase.",
    );
  const {
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY,
    PAPEROS_OWNER_USER_ID: owner,
    PAPEROS_DEFAULT_MAILBOX_SLUG: box,
    PAPEROS_HOURLY_LIMIT: limit,
  } = env.data;
  const connect = (key: string) =>
    createClient(SUPABASE_URL, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }),
      },
    });
  // Keep the owner session separate from privileged RPC and storage calls.
  const client = connect(SUPABASE_SECRET_KEY);
  const auth = connect(SUPABASE_PUBLISHABLE_KEY).auth;
  async function op(action: string, args: object = {}) {
    const rpc =
      action === "continue"
        ? "continue_strip"
        : action === "archive" || action === "favourite"
          ? "archive_op"
          : "mail_op";
    const { data, error } = await client.rpc(rpc, {
      box,
      owner_uid: owner,
      action,
      args,
    });
    if (error || !data)
      throw new Problem(
        503,
        "Mailbox unreachable. Check the connection and mailbox setup.",
      );
    if (data.error) {
      if (action === "redeem") {
        if (data.error === 429)
          throw new Problem(429, "Too many attempts. Try again in 15 minutes.");
        throw new Problem(
          403,
          "Invalid or already used code. Check it or ask for a new one.",
        );
      }
      if (data.error === 403 && (action === "reserve" || action === "send"))
        throw new Problem(
          403,
          "Sending access ended. Enter a new invitation code.",
        );
      if (data.error === 429) {
        const limits: Record<string, string> = {
          daily:
            "You’ve reached your daily letter limit. Try again after midnight IST.",
          weekly:
            "You’ve reached your weekly letter limit. Your allowance resets on Monday at midnight IST.",
          total:
            "You’ve used all the letters on this invitation. Ask the mailbox owner for more.",
          mailbox:
            "This mailbox has reached its daily limit. Try again after midnight IST.",
        };
        if (Object.hasOwn(limits, data.reason))
          throw new Problem(429, limits[data.reason], data.retryAfter);
      }
      const messages: Record<number, string> = {
        403: "Mailbox unavailable.",
        404: "No letter available.",
        409: "Mailbox changed. Refresh and try again.",
        422: "Choose a future delivery time.",
        423: "Submissions are paused.",
        429: "Too many submissions. Try again in an hour.",
      };
      throw new Problem(data.error, messages[data.error] ?? "Mailbox error.");
    }
    return data as Record<string, unknown>;
  }
  return {
    owner,
    auth,
    op,
    limit,
    storage: client.storage.from("paperos"),
    issues: client.from("newspaper_issues"),
  };
}
export type Backend = ReturnType<typeof backend>;
export async function authorized({ auth, owner }: Backend) {
  const token = (await cookies()).get("paperos")?.value;
  if (!token) return false;
  const { data, error } = await auth.getUser(token);
  return !error && data.user?.id === owner;
}
