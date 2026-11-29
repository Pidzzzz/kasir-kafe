"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function changePin(formData: FormData) {
  const session = await getSession();
  if (session?.viewer?.role !== "owner") redirect("/login");

  const currentPin = String(formData.get("current_pin") ?? "");
  const newPin = String(formData.get("new_pin") ?? "");
  const confirmPin = String(formData.get("confirm_pin") ?? "");

  if (!/^\d{6}$/.test(newPin)) {
    redirect("/settings?error=PIN+baru+harus+6+digit");
  }
  if (newPin !== confirmPin) {
    redirect("/settings?error=Konfirmasi+PIN+tidak+sama");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_pin", {
    p_current_pin: currentPin === "" ? null : currentPin,
    p_new_pin: newPin,
  });

  if (error) {
    redirect("/settings?error=Gagal+menghubungi+database");
  }

  const result = data as { ok: boolean; code?: string };
  if (!result?.ok) {
    const message =
      result?.code === "DEMO_RESTRICTED"
        ? "Mode demo: PIN tidak bisa diubah."
        : result?.code === "PIN_INVALID"
          ? "PIN lama salah."
          : result?.code === "PIN_LOCKED"
            ? "Persetujuan dikunci 15 menit. Coba lagi nanti."
            : "PIN ditolak. Periksa lagi.";
    redirect(`/settings?error=${encodeURIComponent(message)}`);
  }

  redirect("/settings?ok=PIN+diperbarui");
}
