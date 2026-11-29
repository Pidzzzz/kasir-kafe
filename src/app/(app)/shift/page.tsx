import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { StagePage } from "@/components/stage-page";

export const metadata: Metadata = { title: "Shift" };

export default async function ShiftPage() {
  await requireRole("cashier");

  return (
    <StagePage
      eyebrow="Kasir"
      title="Shift"
      lead="Buka shift dengan modal awal, tutup dengan hitungan uang fisik. Selisih dihitung sistem, bukan diketik kasir."
      items={[
        "Modal awal wajib diisi; satu shift aktif per kasir.",
        "Uang fisik diisi sebelum angka sistem ditampilkan.",
        "Hitungan terkunci setelah dikirim — tidak bisa diubah setelah tahu selisih.",
        "Selisih selain nol wajib alasan sebelum shift bisa ditutup.",
      ]}
    />
  );
}
