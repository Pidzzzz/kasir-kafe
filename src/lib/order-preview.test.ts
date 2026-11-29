import { describe, expect, it } from "vitest";
import { canPay, cartSubtotal, cashChange } from "./order-preview";
import type { CartLine } from "./order-preview";

const line = (
  unitPrice: number,
  qty: number,
  key = `k${unitPrice}-${qty}`,
): CartLine => ({
  key,
  productId: key,
  name: "Uji",
  unitPrice,
  qty,
  options: [],
});

describe("cartSubtotal", () => {
  it("menjumlahkan harga satuan dikali qty", () => {
    expect(cartSubtotal([line(25000, 2), line(18000, 1, "b")])).toBe(68000);
  });

  it("keranjang kosong bernilai nol", () => {
    expect(cartSubtotal([])).toBe(0);
  });
});

describe("cashChange", () => {
  it("menghitung kembalian", () => {
    expect(cashChange(68000, 100000)).toBe(32000);
  });

  it("tidak pernah negatif", () => {
    expect(cashChange(68000, 50000)).toBe(0);
  });
});

describe("canPay", () => {
  it("tunai harus cukup", () => {
    expect(canPay(25000, "cash", 25000)).toBe(true);
    expect(canPay(25000, "cash", 24999)).toBe(false);
    expect(canPay(25000, "cash", null)).toBe(false);
  });

  it("QRIS tidak butuh uang tunai", () => {
    expect(canPay(25000, "qris", null)).toBe(true);
  });

  it("keranjang kosong tidak bisa dibayar", () => {
    expect(canPay(0, "qris", null)).toBe(false);
  });
});
