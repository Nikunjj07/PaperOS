import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { z } from "zod";
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function backend() {
  const env = z
    .object({
      SUPABASE_URL: z.url(),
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
    SUPABASE_SECRET_KEY,
    PAPEROS_OWNER_USER_ID: owner,
    PAPEROS_DEFAULT_MAILBOX_SLUG: box,
    PAPEROS_HOURLY_LIMIT: limit,
  } = env.data;
  const client = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }),
    },
  });
  async function op(action: string, args: object = {}) {
    const { data, error } = await client.rpc("mail_op", {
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
  return { owner, client, op, limit, storage: client.storage.from("paperos") };
}
export type Backend = ReturnType<typeof backend>;
export async function authorized({ client, owner }: Backend) {
  const token = (await cookies()).get("paperos")?.value;
  if (!token) return false;
  const { data, error } = await client.auth.getUser(token);
  return !error && data.user?.id === owner;
}
