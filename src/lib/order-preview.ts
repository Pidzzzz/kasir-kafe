export type CartOption = {
  id: string;
  group: string;
  name: string;
  extraPrice: number;
};

export type CartLine = {
  key: string;
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
  options: CartOption[];
};

export function cartSubtotal(lines: CartLine[]): number {
  return lines.reduce((total, line) => total + line.unitPrice * line.qty, 0);
}

export function cashChange(total: number, cashReceived: number): number {
  return Math.max(0, cashReceived - total);
}

export function canPay(
  total: number,
  method: "cash" | "qris",
  cashReceived: number | null,
): boolean {
  if (total <= 0) return false;
  if (method === "qris") return true;
  return cashReceived !== null && cashReceived >= total;
}
