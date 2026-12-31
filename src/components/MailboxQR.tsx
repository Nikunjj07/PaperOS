import QR from "qrcode";
import { useState } from "react";
import Image from "next/image";
import { download } from "./Downloads";

export function MailboxQR() {
  const [code, setCode] = useState("");
  const [message, note] = useState("");
  const url = typeof window === "undefined" ? "" : window.location.origin + "/";
  async function toggle() {
    note("");
    if (code) return setCode("");
    try {
      setCode(
        await QR.toDataURL(url, {
          width: 512,
          margin: 4,
          errorCorrectionLevel: "M",
        }),
      );
    } catch {
      note("Could not generate QR. Try again.");
    }
  }
  return (
    <div className="stack items-center">
      <button aria-expanded={!!code} onClick={toggle}>
        {code ? "Hide mailbox QR" : "Share mailbox QR"}
      </button>
      {code && (
        <>
          <Image
            width={216}
            height={216}
            unoptimized
            src={code}
            alt="QR code for the public sending page"
          />
          <small className="break-all">{url}</small>
          <small>
            This QR opens the public site. Share an invitation code separately
            for sending.
          </small>
          <div className="row justify-center">
            <button onClick={() => download(code, "paperos-mailbox.png")}>
              Download QR
            </button>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  note("Link copied.");
                } catch {
                  note("Copy the link above.");
                }
              }}
            >
              Copy link
            </button>
          </div>
        </>
      )}
      {message && <small role="status">{message}</small>}
    </div>
  );
}
