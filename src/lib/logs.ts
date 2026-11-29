import { createClient } from "./supabase/server";

export type AuditEntry = {
  id: string;
  action: "discount" | "void";
  amount: number;
  reason: string;
  createdAt: string;
  queueNo: number | null;
  actorName: string;
  approverName: string;
};

/** RLS: hanya owner yang bisa membaca audit_logs. */
export async function getAuditLogs(limit = 100): Promise<AuditEntry[]> {
  const supabase = await createClient();

  const { data: logs, error } = await supabase
    .from("audit_logs")
    .select("id, order_id, action, actor_id, approver_id, reason, amount, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error("Gagal memuat log.");
  if (!logs || logs.length === 0) return [];

  const orderIds = Array.from(new Set(logs.map((log) => log.order_id)));
  const userIds = Array.from(
    new Set(logs.flatMap((log) => [log.actor_id, log.approver_id])),
  );

  const [{ data: orders }, { data: profiles }] = await Promise.all([
    supabase.from("orders").select("id, queue_no").in("id", orderIds),
    supabase.from("profiles").select("id, name").in("id", userIds),
  ]);

  const queueById = new Map(
    (orders ?? []).map((order) => [order.id, order.queue_no]),
  );
  const nameById = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile.name]),
  );

  return logs.map((log) => ({
    id: log.id,
    action: log.action,
    amount: log.amount,
    reason: log.reason,
    createdAt: log.created_at,
    queueNo: queueById.get(log.order_id) ?? null,
    actorName: nameById.get(log.actor_id) ?? "—",
    approverName: nameById.get(log.approver_id) ?? "—",
  }));
}
