import { useState, type RefObject } from "react";
import { lengthMM } from "@/lib/render";

export function download(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
}

export function Downloads({
  preview,
}: {
  preview: RefObject<HTMLDivElement | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function save(pdf: boolean) {
    setBusy(true);
    setError(false);
    try {
      const canvas = preview.current?.querySelector("canvas");
      if (!canvas) throw Error();
      const image = canvas.toDataURL();
      if (!pdf) return download(image, "paperos.png");
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      const png = await doc.embedPng(image);
      const mm = 72 / 25.4;
      const width = lengthMM(canvas.width) * mm,
        height = lengthMM(canvas.height) * mm;
      const page = doc.addPage([56 * mm, height + 8 * mm]);
      page.drawImage(png, {
        x: (page.getWidth() - width) / 2,
        y: 4 * mm,
        width,
        height,
      });
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(await doc.save())], {
          type: "application/pdf",
        }),
      );
      download(url, "paperos.pdf");
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="row justify-center">
      <button disabled={busy} onClick={() => save(false)}>
        Download PNG
      </button>
      <button disabled={busy} onClick={() => save(true)}>
        Download PDF
      </button>
      {error && <small role="alert">Download failed. Try again.</small>}
    </div>
  );
}
