import { createClient } from "./supabase/server";

const TIME_ZONE = "Asia/Makassar";
/** WITA tidak memakai DST: UTC+8 sepanjang tahun. */
const OFFSET_HOURS = 8;

export type TopProduct = { name: string; qty: number; revenue: number };

export type ShiftDifference = {
  id: string;
  cashierName: string;
  openedAt: string;
  closedAt: string | null;
  expected: number | null;
  actual: number | null;
  difference: number | null;
};

export type TodaySummary = {
  dateLabel: string;
  revenue: number;
  cash: number;
  qris: number;
  orderCount: number;
  averageTicket: number;
};

export type DashboardData = {
  today: TodaySummary;
  topProducts: TopProduct[];
  shifts: ShiftDifference[];
};

function startOfToday(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year")?.value ?? 0);
  const month = Number(parts.find((part) => part.type === "month")?.value ?? 1);
  const day = Number(parts.find((part) => part.type === "day")?.value ?? 1);

  return new Date(
    Date.UTC(year, month - 1, day, 0, 0, 0) - OFFSET_HOURS * 60 * 60 * 1000,
  );
}

export function todayLabel(): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export async function getDashboard(): Promise<DashboardData> {
  const supabase = await createClient();
  const start = startOfToday();
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, total, payment_method, status, created_at")
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString());

  if (error) throw new Error("Gagal memuat omzet.");

  const paid = (orders ?? []).filter((order) => order.status === "paid");
  const cash = paid
    .filter((order) => order.payment_method === "cash")
    .reduce((sum, order) => sum + order.total, 0);
  const qris = paid
    .filter((order) => order.payment_method === "qris")
    .reduce((sum, order) => sum + order.total, 0);
  const revenue = cash + qris;

  const orderIds = paid.map((order) => order.id);
  const [{ data: items }, { data: shifts }, { data: profiles }] =
    await Promise.all([
      orderIds.length > 0
        ? supabase
            .from("order_items")
            .select("product_name, unit_price, qty")
            .in("order_id", orderIds)
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("shifts")
        .select("id, cashier_id, opened_at, closed_at, expected_cash, actual_cash, difference")
        .order("opened_at", { ascending: false })
        .limit(8),
      supabase.from("profiles").select("id, name"),
    ]);

  const totals = new Map<string, TopProduct>();
  for (const item of items ?? []) {
    const current = totals.get(item.product_name) ?? {
      name: item.product_name,
      qty: 0,
      revenue: 0,
    };
    current.qty += item.qty;
    current.revenue += item.unit_price * item.qty;
    totals.set(item.product_name, current);
  }

  const nameById = new Map((profiles ?? []).map((row) => [row.id, row.name]));

  return {
    today: {
      dateLabel: todayLabel(),
      revenue,
      cash,
      qris,
      orderCount: paid.length,
      averageTicket: paid.length > 0 ? Math.round(revenue / paid.length) : 0,
    },
    topProducts: Array.from(totals.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5),
    shifts: (shifts ?? []).map((shift) => ({
      id: shift.id,
      cashierName: nameById.get(shift.cashier_id) ?? "—",
      openedAt: shift.opened_at,
      closedAt: shift.closed_at,
      expected: shift.expected_cash,
      actual: shift.actual_cash,
      difference: shift.difference,
    })),
  };
}
