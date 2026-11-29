import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { StagePage } from "@/components/stage-page";

export const metadata: Metadata = { title: "Kasir" };

export default async function PosPage() {
  await requireRole("cashier");

  return (
    <StagePage
      eyebrow="Kasir"
      title="Transaksi"
      lead="Pilih menu dan opsi, total dihitung database, lalu terima pembayaran. Nomor antrean naik satu tiap transaksi dalam shift ini."
      items={[
        "Buka shift dengan modal awal sebelum transaksi pertama.",
        "Keranjang dengan opsi gula, es, dan topping; harga salinan dari database.",
        "Pembayaran tunai menghitung kembalian; QRIS dicatat setelah kasir memeriksa.",
        "Kirim ulang aman: satu request_id menghasilkan tepat satu transaksi.",
      ]}
    />
  );
}
