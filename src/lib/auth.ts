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
 * Pengguna terverifikasi + baris profilnya.
 * getClaims() memverifikasi JWT di proses server (kunci publik di-cache), tanpa
 * round-trip ke auth server. getUser() hanya dipakai bila klaim tidak terbaca.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();

  let userId: string | null = null;

  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const sub = claims?.claims?.sub;
  if (!claimsError && typeof sub === "string") {
    userId = sub;
  }

  if (!userId) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  }

  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, role")
    .eq("id", userId)
    .maybeSingle();

  return { userId, viewer: profile ?? null };
});

export async function requireRole(role: Role): Promise<Viewer> {
  const session = await getSession();
  if (!session?.viewer) redirect("/login");
  if (session.viewer.role !== role) redirect(homePath(session.viewer.role));
  return session.viewer;
}
