import { authorized, backend } from "@/lib/server";
import { redirect } from "next/navigation";
import Dashboard from "@/components/Dashboard";
export const dynamic = "force-dynamic";
export default async function Private() {
  let ok = false;
  try {
    ok = await authorized(backend());
  } catch {
    ok = false;
  }
  if (!ok) redirect("/login");
  return <Dashboard />;
}
