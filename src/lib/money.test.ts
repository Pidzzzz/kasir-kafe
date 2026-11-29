import { describe, expect, it } from "vitest";
import { formatRupiah } from "./money";

describe("formatRupiah", () => {
  it("memformat nol", () => {
    expect(formatRupiah(0)).toBe("Rp 0");
  });

  it("memakai titik sebagai pemisah ribuan", () => {
    expect(formatRupiah(1000)).toBe("Rp 1.000");
    expect(formatRupiah(1250000)).toBe("Rp 1.250.000");
  });

  it("menulis nominal negatif untuk selisih kas", () => {
    expect(formatRupiah(-15000)).toBe("-Rp 15.000");
  });
});
