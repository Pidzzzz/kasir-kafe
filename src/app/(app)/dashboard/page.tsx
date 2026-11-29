import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { StagePage } from "@/components/stage-page";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requireRole("owner");

  return (
    <StagePage
      eyebrow="Owner"
      title="Dashboard"
      lead="Omzet harian, tunai versus QRIS, menu terlaris, dan selisih tiap shift. Batas hari memakai zona waktu Asia/Makassar."
      items={[
        "Omzet dari order berstatus paid; order void tidak dihitung.",
        "Pemisahan tunai dan QRIS per hari.",
        "Menu terlaris berdasarkan qty, bukan jumlah transaksi.",
        "Selisih per shift dan log void/diskon dengan alasan persetujuan.",
      ]}
    />
  );
}
