"use client";
import Link from "next/link";
import { CircleHelp, LockKeyhole, X } from "lucide-react";
import { useRef } from "react";
export function Brand() {
  return (
    <Link href="/" className="brand">
      <svg
        width="45"
        height="34"
        viewBox="0 0 47 34"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden
      >
        <g transform="skewX(-10)">
          <rect x="15" y="6" width="32" height="23" rx="3" />
          <path d="M16 8l15 12 15-12M16 28l10-11m10 0 10 11M3 11h8M6 17h5M9 23h2" />
        </g>
      </svg>
      PaperOS
    </Link>
  );
}
export function Header() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <header>
      <Brand />
      <nav>
        <button className="plain" onClick={() => ref.current?.showModal()}>
          <CircleHelp size={17} />
          How it works
        </button>
        <Link className="owner" href="/login">
          <LockKeyhole size={15} />
          Owner login
        </Link>
      </nav>
      <dialog ref={ref} className="panel">
        <button
          className="plain float-right"
          aria-label="Close"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <h2>How it works</h2>
        <p>
          Choose a format and make something for me. The preview shows how it’ll
          look in black and white on my pocket printer.
        </p>
        <p>
          Anyone can preview and download. With an invitation code, you can sign
          it or stay anonymous and send it now or schedule delivery.
        </p>
        <p>
          I’ll see a count in my mailbox. When I press print, I’ll discover your
          letter on paper for the first time.
        </p>
      </dialog>
    </header>
  );
}
