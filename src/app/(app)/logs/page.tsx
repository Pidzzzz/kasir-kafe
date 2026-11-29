import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { StagePage } from "@/components/stage-page";

export const metadata: Metadata = { title: "Log" };

export default async function LogsPage() {
  await requireRole("owner");

  return (
    <StagePage
      eyebrow="Owner"
      title="Log void dan diskon"
      lead="Setiap pembatalan dan diskon meninggalkan jejak: kasir, penyetuju, alasan, nominal, dan waktu."
      items={[
        "Void hanya selama shift transaksi masih aktif.",
        "Persetujuan memakai PIN supervisor, bukan kata sandi owner.",
        "Lima PIN salah mengunci persetujuan sementara.",
        "Data tidak pernah dihapus; pembatalan hanya mengubah status menjadi void.",
      ]}
    />
  );
}
