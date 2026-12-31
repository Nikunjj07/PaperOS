import { createHmac, randomBytes, randomInt } from "node:crypto";
import { z } from "zod";

export const senderCookie = "paperos-sender";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const invitationCode = z
  .string()
  .max(24)
  .transform((value) => value.trim().replace(/[- ]/g, "").toUpperCase())
  .pipe(z.string().regex(/^[A-HJ-NP-Z2-9]{8}$/));

export function digest(kind: "code" | "session" | "attempt", value: string) {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw Error("Missing server configuration");
  return createHmac("sha256", key)
    .update(`paperos:invite:${kind}:${value}`)
    .digest("hex");
}

export function issueCode() {
  const value = Array.from(
    { length: 8 },
    () => alphabet[randomInt(alphabet.length)],
  ).join("");
  return {
    code: `${value.slice(0, 4)}-${value.slice(4)}`,
    codeHash: digest("code", value),
  };
}

export function newSession() {
  const token = randomBytes(32).toString("hex");
  return { token, sessionHash: digest("session", token) };
}
