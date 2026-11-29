"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/menu-input";
import { createClient } from "@/lib/supabase/server";

export type CreateOrderInput = {
  requestId: string;
  shiftId: string;
  items: { productId: string; qty: number; optionIds: string[] }[];
  method: "cash" | "qris";
  cashReceived: number | null;
  discount: number;
  approverId: string | null;
  pin: string | null;
  reason: string | null;
};

export type CreateOrderResult =
  | {
      ok: true;
      data: {
        orderId: string;
        queueNo: number;
        subtotal: number;
        discount: number;
        total: number;
        change: number | null;
        paymentMethod: "cash" | "qris";
        replayed: boolean;
      };
    }
  | { ok: false; code: string };

export async function createOrder(
  input: CreateOrderInput,
): Promise<CreateOrderResult> {
  const session = await getSession();
  if (session?.viewer?.role !== "cashier") {
    return { ok: false, code: "FORBIDDEN" };
  }

  if (
    !isUuid(input.requestId) ||
    !isUuid(input.shiftId) ||
    input.items.length === 0 ||
    input.items.some(
      (item) =>
        !isUuid(item.productId) ||
        !Number.isInteger(item.qty) ||
        item.qty <= 0 ||
        item.qty > 99 ||
        item.optionIds.some((id) => !isUuid(id)),
    )
  ) {
    return { ok: false, code: "INVALID_INPUT" };
  }

  if (input.method !== "cash" && input.method !== "qris") {
    return { ok: false, code: "INVALID_INPUT" };
  }

  const discount = input.discount ?? 0;
  if (!Number.isInteger(discount) || discount < 0) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (discount > 0 && (!isUuid(input.approverId) || !input.pin || !input.reason)) {
    return { ok: false, code: "INVALID_INPUT" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_order", {
    p_request_id: input.requestId,
    p_shift_id: input.shiftId,
    p_items: input.items.map((item) => ({
      product_id: item.productId,
      qty: item.qty,
      option_ids: item.optionIds,
    })),
    p_payment_method: input.method,
    p_cash_received: input.method === "cash" ? input.cashReceived : null,
    p_discount: discount,
    p_approver_id: discount > 0 ? input.approverId : null,
    p_pin: discount > 0 ? input.pin : null,
    p_reason: discount > 0 ? input.reason : null,
  });

  if (error) throw new Error(error.message);

  const result = data as
    | {
        ok: true;
        data: {
          order_id: string;
          queue_no: number;
          subtotal: number;
          discount: number;
          total: number;
          change: number | null;
          payment_method: "cash" | "qris";
          replayed: boolean;
        };
      }
    | { ok: false; code: string };

  if (!result?.ok) {
    return { ok: false, code: result?.code ?? "INVALID_INPUT" };
  }

  revalidatePath("/shift");
  revalidatePath("/dashboard");

  return {
    ok: true,
    data: {
      orderId: result.data.order_id,
      queueNo: result.data.queue_no,
      subtotal: result.data.subtotal,
      discount: result.data.discount,
      total: result.data.total,
      change: result.data.change,
      paymentMethod: result.data.payment_method,
      replayed: result.data.replayed,
    },
  };
}
