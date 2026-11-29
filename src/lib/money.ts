export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}Rp ${Math.abs(rounded).toLocaleString("id-ID")}`;
}

/**
 * Isi kolom uang sambil diketik: hanya digit, dipisah titik ribuan.
 * String kosong dibiarkan kosong supaya placeholder tetap terlihat.
 */
export function formatAmountInput(value: string): string {
  const digits = value
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "");
  if (digits === "") return "";
  return Number(digits).toLocaleString("id-ID");
}
