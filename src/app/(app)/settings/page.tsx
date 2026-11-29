import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { StagePage } from "@/components/stage-page";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  await requireRole("owner");

  return (
    <StagePage
      eyebrow="Owner"
      title="Pengaturan PIN"
      lead="PIN 6 digit untuk menyetujui void dan diskon. Disimpan sebagai hash dan hanya diperiksa lewat RPC."
      items={[
        "PIN awal dibuat lewat seed, lalu diganti di halaman ini.",
        "Ganti PIN meminta PIN lama terlebih dahulu.",
        "PIN tidak pernah dikirim ke browser dan tidak masuk log.",
        "Mode demo menolak perubahan PIN.",
      ]}
    />
  );
}
