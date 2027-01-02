import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/Header";
import { Newsstand } from "@/components/Newsstand";

export const metadata = { title: "The Paper Post · PaperOS" };
export default function Newspaper() {
  return (
    <>
      <Header />
      <main className="shell stack">
        <Link href="/" className="muted row w-fit">
          <ArrowLeft size={16} />
          All formats
        </Link>
        <Newsstand />
      </main>
    </>
  );
}
