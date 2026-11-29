import { getSession } from "./auth";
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

export type ShiftOrder = {
  id: string;
  queueNo: number;
  total: number;
  discount: number;
  method: "cash" | "qris";
  status: "paid" | "void";
  createdAt: string;
};

export type ShiftBundle = { shift: ShiftSummary; orders: ShiftOrder[] };

/**
 * Shift aktif + transaksinya dalam SATU query (embed PostgREST), supaya
 * perpindahan halaman tidak menunggu dua round-trip database.
 */
export async function getShiftBundle(): Promise<ShiftBundle | null> {
  const session = await getSession();
  if (!session) return null;

  const supabase = await createClient();
  type ShiftRow = {
    id: string;
    opening_cash: number;
    opened_at: string;
    orders: {
      id: string;
      queue_no: number;
      total: number;
      discount: number;
      payment_method: "cash" | "qris";
      status: "paid" | "void";
      created_at: string;
    }[];
  };

  const { data, error } = await supabase
    .from("shifts")
    .select(
      "id, opening_cash, opened_at, orders(id, queue_no, total, discount, payment_method, status, created_at)",
    )
    .eq("cashier_id", session.userId)
    .is("closed_at", null)
    .maybeSingle<ShiftRow>();

  if (error) throw new Error("Gagal memuat shift.");

  if (!data) return null;

  const orders = (data.orders ?? [])
    .map((order) => ({
      id: order.id,
      queueNo: order.queue_no,
      total: order.total,
      discount: order.discount,
      method: order.payment_method,
      status: order.status,
      createdAt: order.created_at,
    }))
    .sort((a, b) => a.queueNo - b.queueNo);

  const paid = orders.filter((order) => order.status === "paid");
  const cashSales = paid
    .filter((order) => order.method === "cash")
    .reduce((sum, order) => sum + order.total, 0);
  const qrisSales = paid
    .filter((order) => order.method === "qris")
    .reduce((sum, order) => sum + order.total, 0);

  return {
    shift: {
      id: data.id,
      openingCash: data.opening_cash,
      openedAt: data.opened_at,
      orderCount: paid.length,
      cashSales,
      qrisSales,
      totalSales: cashSales + qrisSales,
    },
    orders,
  };
}

/** Ringkasan saja, kalau daftar transaksi tidak dibutuhkan. */
export async function getActiveShift(): Promise<ShiftSummary | null> {
  const bundle = await getShiftBundle();
  return bundle?.shift ?? null;
}
