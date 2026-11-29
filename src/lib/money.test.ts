import { describe, expect, it } from "vitest";
import { formatAmountInput, formatRupiah } from "./money";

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

describe("formatAmountInput", () => {
  it("menambahkan titik ribuan saat diketik", () => {
    expect(formatAmountInput("1200000")).toBe("1.200.000");
    expect(formatAmountInput("25000")).toBe("25.000");
    expect(formatAmountInput("100")).toBe("100");
  });

  it("membuang nol di depan dan karakter selain angka", () => {
    expect(formatAmountInput("0001200")).toBe("1.200");
    expect(formatAmountInput("12.000abc")).toBe("12.000");
    expect(formatAmountInput("Rp 25.000")).toBe("25.000");
  });

  it("membiarkan kosong", () => {
    expect(formatAmountInput("")).toBe("");
    expect(formatAmountInput("abc")).toBe("");
  });

  it("nol tunggal tetap nol", () => {
    expect(formatAmountInput("0")).toBe("0");
  });
});
