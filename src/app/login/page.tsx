"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Brand } from "@/components/Header";
import { api } from "@/lib/api";
export default function Login() {
  const router = useRouter();
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  return (
    <>
      <header>
        <Brand />
      </header>
      <main className="shell max-w-md">
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            wait(true);
            warn("");
            try {
              await api(
                "login",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              router.replace("/dashboard");
              router.refresh();
            } catch (e) {
              warn((e as Error).message);
              wait(false);
            }
          }}
        >
          <span className="label">Private mailbox</span>
          <h1>Owner login</h1>
          <label>
            Email
            <input type="email" autoComplete="username" required name="email" />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              name="password"
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button disabled={busy} className="primary">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </main>
    </>
  );
}
