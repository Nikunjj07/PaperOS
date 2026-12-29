import { notFound } from "next/navigation";
import { formats } from "@/lib/letters";
import Composer from "@/components/Composer";
export default async function SendPage({
  params,
}: {
  params: Promise<{ format: string }>;
}) {
  const { format } = await params;
  const capsule = format === "time-capsule";
  const initial = capsule
    ? "Letter"
    : formats.find((f) => f.toLowerCase() === format);
  if (!initial) notFound();
  return <Composer initial={initial} capsule={capsule} key={format} />;
}
