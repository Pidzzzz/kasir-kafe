import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@/lib/access";
import { homePath } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

export type Viewer = {
  id: string;
  name: string;
  role: Role;
};

export type Session = {
  userId: string;
  /** null jika akun auth ada tetapi baris profiles belum dibuat. */
  viewer: Viewer | null;
};

/**
 * Pengguna terverifikasi + baris profilnya. `getUser()` memeriksa ke server auth,
 * jadi cookie yang dipalsukan tidak lolos.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, role")
    .eq("id", user.id)
    .maybeSingle();

  return { userId: user.id, viewer: profile ?? null };
});

export async function requireRole(role: Role): Promise<Viewer> {
  const session = await getSession();
  if (!session?.viewer) redirect("/login");
  if (session.viewer.role !== role) redirect(homePath(session.viewer.role));
  return session.viewer;
}
