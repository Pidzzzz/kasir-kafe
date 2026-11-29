import { describe, expect, it } from "vitest";
import { cleanText, isUuid, parseRupiah } from "./menu-input";

describe("parseRupiah", () => {
  it("menerima angka, titik ribuan, dan awalan Rp", () => {
    expect(parseRupiah("25000")).toBe(25000);
    expect(parseRupiah("25.000")).toBe(25000);
    expect(parseRupiah("Rp 25.000")).toBe(25000);
    expect(parseRupiah("rp25000")).toBe(25000);
    expect(parseRupiah("0")).toBe(0);
  });

  it("menolak desimal, negatif, dan teks", () => {
    expect(parseRupiah("25.000,50")).toBeNull();
    expect(parseRupiah("-5000")).toBeNull();
    expect(parseRupiah("dua lima ribu")).toBeNull();
    expect(parseRupiah("")).toBeNull();
    expect(parseRupiah("1234567890")).toBeNull();
  });
});

describe("cleanText", () => {
  it("merapikan spasi berlebih", () => {
    expect(cleanText("  Kopi   Susu ")).toBe("Kopi Susu");
  });

  it("menolak kosong dan terlalu panjang", () => {
    expect(cleanText("   ")).toBeNull();
    expect(cleanText("x".repeat(61))).toBeNull();
  });
});

describe("isUuid", () => {
  it("membedakan uuid dari teks lain", () => {
    expect(isUuid("11111111-1111-4111-8111-111111111101")).toBe(true);
    expect(isUuid("1")).toBe(false);
    expect(isUuid(null)).toBe(false);
  });
});
