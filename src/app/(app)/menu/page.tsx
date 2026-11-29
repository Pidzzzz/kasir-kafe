import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { StagePage } from "@/components/stage-page";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage() {
  await requireRole("owner");

  return (
    <StagePage
      eyebrow="Owner"
      title="Kelola menu"
      lead="Tambah, ubah, dan nonaktifkan kategori, produk, serta opsi. Menu tidak dihapus agar riwayat transaksi tetap utuh."
      items={[
        "Kategori dan produk dengan harga integer rupiah.",
        "Opsi per produk: gula, es, topping; maksimal satu per grup, boleh kosong.",
        "Menonaktifkan produk menyembunyikannya dari kasir tanpa menghapus riwayat.",
        "Mode demo menolak perubahan menu langsung dari database.",
      ]}
    />
  );
}
