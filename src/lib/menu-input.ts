const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Nama/grup: dipangkas, tidak boleh kosong, maksimal 60 karakter. */
export function cleanText(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/\s+/g, " ");
  if (!text || text.length > 60) return null;
  return text;
}

/**
 * Harga diketik orang: "25000", "25.000", "Rp 25.000".
 * Hanya menerima angka dan titik ribuan; hasil integer rupiah, tidak pernah float.
 */
export function parseRupiah(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null;
  const digits = value.replace(/^rp\.?\s*/i, "").replace(/[.\s]/g, "");
  if (!/^\d{1,9}$/.test(digits)) return null;
  return Number(digits);
}
