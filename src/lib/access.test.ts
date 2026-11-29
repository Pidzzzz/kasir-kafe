import { describe, expect, it } from "vitest";
import { canAccess, homePath } from "./access";

describe("canAccess", () => {
  it("menolak kasir membuka halaman owner", () => {
    for (const path of ["/dashboard", "/menu", "/logs", "/settings"]) {
      expect(canAccess("cashier", path)).toBe(false);
    }
  });

  it("mengizinkan kasir membuka pos dan shift", () => {
    expect(canAccess("cashier", "/pos")).toBe(true);
    expect(canAccess("cashier", "/shift")).toBe(true);
    expect(canAccess("cashier", "/pos/checkout")).toBe(true);
  });

  it("mengizinkan owner membuka semua halaman owner", () => {
    for (const path of ["/dashboard", "/menu", "/logs", "/settings"]) {
      expect(canAccess("owner", path)).toBe(true);
    }
  });

  it("menolak owner membuka halaman kasir", () => {
    expect(canAccess("owner", "/pos")).toBe(false);
  });

  it("mengabaikan garis miring di akhir", () => {
    expect(canAccess("cashier", "/pos/")).toBe(true);
    expect(canAccess("cashier", "/dashboard/")).toBe(false);
  });

  it("tidak tertipu awalan yang mirip", () => {
    expect(canAccess("cashier", "/dashboardx")).toBe(false);
  });
});

describe("homePath", () => {
  it("mengarahkan tiap peran ke halaman awalnya", () => {
    expect(homePath("owner")).toBe("/dashboard");
    expect(homePath("cashier")).toBe("/pos");
  });
});
