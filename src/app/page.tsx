import { redirect } from "next/navigation";
import { homePath } from "@/lib/access";
import { getSession } from "@/lib/auth";

export default async function HomePage() {
  const session = await getSession();
  if (!session?.viewer) redirect("/login");
  redirect(homePath(session.viewer.role));
}

