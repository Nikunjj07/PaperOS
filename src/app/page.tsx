import Link from "next/link";
import { Heart, Newspaper, ArrowRight } from "lucide-react";
import { Header } from "@/components/Header";
import { Art, Postmarks } from "@/components/Art";

const collections = [
  {
    name: "Letters & postcards",
    cards: [
      ["Letter", "/send/letter", 0, "Write me a few lines."],
      ["Doodle", "/send/doodle", 2, "Draw something by hand."],
      ["Postcard", "/send/postcard", 3, "Send a photo and a note."],
      ["Surprise", "/send/surprise", 6, "Mix notes, photos and songs."],
    ],
  },
  {
    name: "Paper keepsakes",
    cards: [
      ["Music Memories", "/music-memories", 4, "Share a song and its story."],
      [
        "Location Souvenirs",
        "/location-souvenirs",
        7,
        "Map a place you remember.",
      ],
      [
        "Pocket Planetarium",
        "/pocket-planetarium",
        8,
        "Capture a moment in the sky.",
      ],
      [
        "Miniature Comic Strips",
        "/miniature-comics",
        9,
        "Pick a random xkcd comic.",
      ],
    ],
  },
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
        {collections.map(({ name, cards }) => (
          <section key={name} aria-label={name}>
            <div className="label choose">
              <i />
              {name}
              <i />
            </div>
            <div className="cards">
              {cards.map(([title, href, art, description]) => (
                <Link key={href} href={href} className="card">
                  <Art id={art} />
                  <h2>{title}</h2>
                  <p>{description}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
        <Link className="news-link" href="/daily-newspaper">
          <Newspaper size={42} strokeWidth={1.5} />
          <span>
            <span className="label">Daily newspaper</span>
            <h2>The Paper Post</h2>
          </span>
          <span>Five editions. A new stamp every day.</span>
          <ArrowRight size={22} />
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
