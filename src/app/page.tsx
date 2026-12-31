import Link from "next/link";
import {
  ArrowUpRight,
  Heart,
  Disc3,
  MapPinned,
  Orbit,
  PanelsTopLeft,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Art, Postmarks } from "@/components/Art";
const cards = [
  ["Letter", "Write something you’d like me to read.", 0],
  ["Doodle", "Draw me something, anything.", 2],
  ["Postcard", "Send a little piece of where you are.", 3],
  ["Surprise", "Mix and match everything together.", 6],
] as const;
export default function Home() {
  return (
    <>
      <Header />
      <main className="home">
        <div className="hero">
          <Postmarks />
          <h1>
            Letters from <em>Everywhere</em>
          </h1>
          <p>Send me something. I’ll discover it on paper.</p>
        </div>
        <div className="label choose">
          <i />
          Choose a format
          <i />
        </div>
        <div className="cards">
          {cards.map(([title, desc, art], id) => (
            <Link
              href={"/send/" + title.toLowerCase().replace(" ", "-")}
              key={title}
              className="card"
            >
              <span className="num">0{id + 1}</span>
              <span className="arrow">
                <ArrowUpRight size={17} />
              </span>
              <Art id={art} />
              <h2>{title}</h2>
              <p>{desc}</p>
            </Link>
          ))}
        </div>
        <Link
          href="/music-memories"
          className="panel flex items-center gap-4 mt-6"
        >
          <Disc3 size={44} className="shrink-0 text-[var(--red)]" />
          <div className="flex-1">
            <h2>Music Memories</h2>
            <p>Turn a song, its cover and a memory into a printed receipt.</p>
          </div>
          <ArrowUpRight className="shrink-0" />
        </Link>
        <Link
          href="/location-souvenirs"
          className="panel flex items-center gap-4 mt-4"
        >
          <MapPinned size={44} className="shrink-0 text-[var(--red)]" />
          <div className="flex-1">
            <h2>Location Souvenirs</h2>
            <p>Send a street map, a miniature poster or a photo postcard.</p>
          </div>
          <ArrowUpRight className="shrink-0" />
        </Link>
        <Link
          href="/pocket-planetarium"
          className="panel flex items-center gap-4 mt-4"
        >
          <Orbit size={44} className="shrink-0 text-[var(--red)]" />
          <div className="flex-1">
            <h2>Pocket Planetarium</h2>
            <p>
              Keep a star map, a Moon phase or the planets from a special
              moment.
            </p>
          </div>
          <ArrowUpRight className="shrink-0" />
        </Link>
        <Link
          href="/miniature-comics"
          className="panel flex items-center gap-4 mt-4"
        >
          <PanelsTopLeft size={44} className="shrink-0 text-[var(--red)]" />
          <div className="flex-1">
            <h2>Miniature Comic Strips</h2>
            <p>Pick a random xkcd comic and send it with a note.</p>
          </div>
          <ArrowUpRight className="shrink-0" />
        </Link>
        <footer>
          <i />
          <Heart size={15} fill="currentColor" />
          <i />
        </footer>
      </main>
    </>
  );
}
