"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { parseRupiah } from "@/lib/menu-input";
import { createClient } from "@/lib/supabase/server";

export async function openShift(formData: FormData) {
  const session = await getSession();
  if (session?.viewer?.role !== "cashier") redirect("/login");

  const openingCash = parseRupiah(formData.get("opening_cash"));
  if (openingCash === null) {
    redirect("/shift?error=Modal+awal+harus+angka+rupiah");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_shift", {
    p_opening_cash: openingCash,
  });

  if (error) {
    redirect("/shift?error=Gagal+membuka+shift.+Coba+lagi");
  }

  const result = data as { ok: boolean; code?: string };
  if (!result?.ok) {
    const message =
      result?.code === "SHIFT_ALREADY_OPEN"
        ? "Masih ada shift yang belum ditutup."
        : "Shift tidak bisa dibuka. Periksa modal awal.";
    redirect(`/shift?error=${encodeURIComponent(message)}`);
  }

  revalidatePath("/shift");
  revalidatePath("/pos");
  redirect("/pos?ok=Shift+dibuka");
}
