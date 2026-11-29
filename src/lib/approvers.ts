import { createClient } from "./supabase/server";

export type Approver = { id: string; name: string };

/** Hanya id dan nama owner; dipakai kasir untuk memilih penyetuju. */
export async function getApprovers(): Promise<Approver[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_approvers");

  if (error || !Array.isArray(data)) return [];

  return (data as { id: string; name: string }[]).map((row) => ({
    id: row.id,
    name: row.name,
  }));
}
