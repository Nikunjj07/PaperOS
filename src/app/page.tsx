import Link from "next/link";
import { ArrowUpRight, Heart } from "lucide-react";
import { Header } from "@/components/Header";
import { Art, Postmarks } from "@/components/Art";
const cards = [
  ["Letter", "Write something you’d like me to read."],
  ["Photograph", "Share a moment from your life."],
  ["Doodle", "Draw me something, anything."],
  ["Postcard", "Send a little piece of where you are."],
  ["Music", "Share a song that reminds you of something."],
  ["Time Capsule", "Write today, deliver sometime in the future."],
  ["Surprise", "Mix and match everything together."],
];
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
          {cards.map(([title, desc], id) => (
            <Link
              href={"/send/" + title.toLowerCase().replace(" ", "-")}
              key={title}
              className="card"
            >
              <span className="num">0{id + 1}</span>
              <span className="arrow">
                <ArrowUpRight size={17} />
              </span>
              <Art id={id} />
              <h2>{title}</h2>
              <p>{desc}</p>
            </Link>
          ))}
        </div>
        <footer>
          <i />
          <Heart size={15} fill="currentColor" />
          <i />
        </footer>
      </main>
    </>
  );
}
