import { useEffect, useState, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { api } from "@/lib/api";
import { describeLimits, type SendingLimits } from "@/lib/sending-limits";
type Access = { allowed: false } | ({ allowed: true } & SendingLimits);

export function SendingAccess({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<Access>();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [retry, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    api<Access>("access")
      .then((result) => {
        if (active) setAccess(result);
      })
      .catch(() => {
        if (active)
          warn(
            "Couldn’t check sending access. Your preview is still available.",
          );
      });
    return () => {
      active = false;
    };
  }, [retry]);
  async function redeem() {
    if (busy) return;
    setBusy(true);
    warn("");
    try {
      await api("redeem", { code });
      setCode("");
      const result = await api<Access>("access");
      if (!result.allowed)
        throw Error(
          "This browser didn’t save access. Allow cookies and ask for a replacement code.",
        );
      setAccess(result);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (access?.allowed)
    return (
      <>
        <small>
          Sending unlocked on this browser. {describeLimits(access)}.
          {access.dailyLimit && " Daily limits reset at midnight IST."}
          {access.weeklyLimit &&
            " Weekly limits reset on Monday at midnight IST."}{" "}
          Scheduled letters count when submitted.
        </small>
        {children}
      </>
    );
  return (
    <div className="stack">
      <hr />
      <h3 className="row">
        <LockKeyhole size={18} />
        Invite-only sending
      </h3>
      <p>
        Anyone can preview and download. Use an invitation code to send to this
        mailbox.
      </p>
      {access === undefined ? (
        error ? (
          <button
            onClick={() => {
              warn("");
              refresh((v) => v + 1);
            }}
          >
            Check again
          </button>
        ) : (
          <small role="status">Checking access…</small>
        )
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void redeem();
          }}
        >
          <label>
            Invitation code
            <input
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={24}
              placeholder="XXXX-XXXX"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={busy}
            />
          </label>
          <small>
            Redeem once on a private browser. Anyone using it can send for up to
            a year, unless access is revoked.
          </small>
          <button
            className="primary"
            type="submit"
            disabled={busy || !code.trim()}
          >
            {busy ? "Checking code…" : "Unlock sending"}
          </button>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
