"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isUuid, parseRupiah } from "@/lib/menu-input";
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

export async function voidOrder(formData: FormData) {
  const session = await getSession();
  if (session?.viewer?.role !== "cashier") redirect("/login");

  const orderId = formData.get("order_id");
  const approverId = formData.get("approver_id");
  const pin = String(formData.get("pin") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (!isUuid(orderId) || !isUuid(approverId)) {
    redirect("/shift?error=Data+void+tidak+lengkap");
  }
  if (reason.length < 3) {
    redirect("/shift?error=Alasan+void+wajib+diisi");
  }
  if (!/^\d{6}$/.test(pin)) {
    redirect("/shift?error=PIN+harus+6+digit");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("void_order", {
    p_order_id: orderId,
    p_approver_id: approverId,
    p_pin: pin,
    p_reason: reason,
  });

  if (error) redirect("/shift?error=Gagal+menghubungi+database");

  const result = data as { ok: boolean; code?: string };
  if (!result?.ok) {
    const message =
      result?.code === "PIN_INVALID"
        ? "PIN supervisor salah."
        : result?.code === "PIN_LOCKED"
          ? "Persetujuan dikunci 15 menit setelah 5 kali salah."
          : result?.code === "ORDER_NOT_VOIDABLE"
            ? "Transaksi ini sudah void atau tidak bisa dibatalkan."
            : result?.code === "NO_ACTIVE_SHIFT"
              ? "Shift sudah ditutup; transaksi tidak bisa di-void."
              : "Void ditolak.";
    redirect(`/shift?error=${encodeURIComponent(message)}`);
  }

  revalidatePath("/shift");
  revalidatePath("/dashboard");
  redirect("/shift?ok=Transaksi+di-void+dan+tercatat");
}

export type CloseState =
  | { status: "idle" }
  | { status: "note"; expected: number; actual: number; difference: number }
  | {
      status: "closed";
      expected: number;
      actual: number;
      difference: number;
    }
  | { status: "error"; message: string };

export async function closeShift(
  _previous: CloseState,
  formData: FormData,
): Promise<CloseState> {
  const session = await getSession();
  if (session?.viewer?.role !== "cashier") {
    return { status: "error", message: "Sesi berakhir. Masuk ulang." };
  }

  const shiftId = formData.get("shift_id");
  if (!isUuid(shiftId)) {
    return { status: "error", message: "Shift tidak valid. Muat ulang halaman." };
  }

  const rawCash = String(formData.get("actual_cash") ?? "").trim();
  const actualCash = rawCash === "" ? null : parseRupiah(rawCash);
  if (actualCash === null && rawCash !== "") {
    return { status: "error", message: "Uang fisik harus angka rupiah." };
  }

  const note = String(formData.get("note") ?? "").trim();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("close_shift", {
    p_shift_id: shiftId,
    p_actual_cash: actualCash,
    p_note: note === "" ? null : note,
  });

  if (error) {
    return {
      status: "error",
      message: "Gagal menghubungi database. Coba lagi.",
    };
  }

  const result = data as {
    ok: boolean;
    code?: string;
    data?: { expected_cash: number; actual_cash: number; difference: number };
  };

  if (result?.ok && result.data) {
    // Sengaja tanpa revalidate: kartu ringkasan tutup shift harus tetap terlihat.
    return {
      status: "closed",
      expected: result.data.expected_cash,
      actual: result.data.actual_cash,
      difference: result.data.difference,
    };
  }

  if (result?.code === "NOTE_REQUIRED" && result.data) {
    return {
      status: "note",
      expected: result.data.expected_cash,
      actual: result.data.actual_cash,
      difference: result.data.difference,
    };
  }

  return {
    status: "error",
    message:
      result?.code === "NO_ACTIVE_SHIFT"
        ? "Shift sudah tertutup."
        : "Tutup shift ditolak.",
  };
}
