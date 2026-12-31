import Composer from "@/components/Composer";

export const metadata = { title: "Miniature Comic Strips · PaperOS" };

export default function MiniatureComics() {
  return <Composer initial="Comic" capsule={false} />;
}
