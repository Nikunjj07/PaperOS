import Composer from "@/components/Composer";

export const metadata = { title: "Music Memories · PaperOS" };

export default function MusicMemories() {
  return <Composer initial="Music" capsule={false} receipt />;
}
