import { createClient } from "./supabase/server";

export type ShiftSummary = {
  id: string;
  openingCash: number;
  openedAt: string;
  orderCount: number;
  cashSales: number;
  qrisSales: number;
  totalSales: number;
};

/** Shift aktif milik kasir yang login. RLS membatasi ke shift sendiri. */export async function getActiveShift(): Promise<ShiftSummary | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: shift } = await supabase
    .from("shifts")
    .select("id, opening_cash, opened_at")
    .eq("cashier_id", user.id)
    .is("closed_at", null)
    .maybeSingle();

  if (!shift) return null;

  const { data: orders } = await supabase
    .from("orders")
    .select("total, payment_method, status")
    .eq("shift_id", shift.id);

  const paid = (orders ?? []).filter((order) => order.status === "paid");
  const cashSales = paid
    .filter((order) => order.payment_method === "cash")
    .reduce((sum, order) => sum + order.total, 0);
  const qrisSales = paid
    .filter((order) => order.payment_method === "qris")
    .reduce((sum, order) => sum + order.total, 0);

  return {
    id: shift.id,
    openingCash: shift.opening_cash,
    openedAt: shift.opened_at,
    orderCount: paid.length,
    cashSales,
    qrisSales,
    totalSales: cashSales + qrisSales,
  };
}

export type ShiftOrder = {
  id: string;
  queueNo: number;
  total: number;
  discount: number;
  method: "cash" | "qris";
  status: "paid" | "void";
  createdAt: string;
};

export async function getShiftOrders(shiftId: string): Promise<ShiftOrder[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, queue_no, total, discount, payment_method, status, created_at")
    .eq("shift_id", shiftId)
    .order("queue_no", { ascending: true });

  if (error) throw new Error("Gagal memuat transaksi shift.");

  return (data ?? []).map((row) => ({
    id: row.id,
    queueNo: row.queue_no,
    total: row.total,
    discount: row.discount,
    method: row.payment_method,
    status: row.status,
    createdAt: row.created_at,
  }));
}
