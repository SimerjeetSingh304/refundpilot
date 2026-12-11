import { tool } from "ai";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";

export const db = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export async function getOrder(orderId: string) {
  const { data, error } = await db
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .single();
  if (error) return { error: "Order not found" };
  const { data: refund } = await db
    .from("refunds")
    .select("id, created_at")
    .eq("order_id", orderId)
    .maybeSingle();

  const daysSinceDelivery = data.delivered_at
    ? Math.floor((Date.now() - new Date(data.delivered_at).getTime()) / 86400000)
    : null;

  const delivered = data.status === "delivered";
  const withinRefundWindow = daysSinceDelivery !== null && daysSinceDelivery <= 30;

  let blockReason: string | null = null;
  if (refund) blockReason = "Order was already refunded";
  else if (!delivered) blockReason = "Order is not delivered yet, it can only be cancelled by support";
  else if (!withinRefundWindow) blockReason = "The 30-day refund window has passed";

  const requiresSeniorApproval = data.amount > 5000;

  return {
    ...data,
    alreadyRefunded: !!refund,
    refundedAt: refund?.created_at ?? null,
    daysSinceDelivery,
    withinRefundWindow,
    eligibleForRefund: blockReason === null,
    blockReason,
    requiresSeniorApproval,
    approvalTier: requiresSeniorApproval ? "SENIOR_MANAGER" : "SUPPORT_MANAGER",
  };
}

export async function getPolicies() {
  const { data } = await db.from("policies").select("rule");
  return data ?? [];
}

export const tools = {
  lookup_order: tool({
    description: "Get order details (item, amount, status, delivery date) by order id",
    inputSchema: z.object({ orderId: z.string().regex(/^ORD-\d+$/) }),
    execute: async ({ orderId }) => getOrder(orderId),
  }),
  check_refund_policy: tool({
    description: "Get all refund policy rules",
    inputSchema: z.object({}),
    execute: async () => getPolicies(),
  }),
  issue_refund: tool({
    description:
      "Issue a refund for a delivered order. Refund amount is fetched directly from the database. A human manager must approve before this runs.",
    inputSchema: z.object({
      orderId: z.string().regex(/^ORD-\d+$/),
      reason: z.string().min(3).max(200),
    }),
    needsApproval: async ({ orderId }) => {
      const order = await getOrder(orderId);
      if ("error" in order) return false;
      return order.amount > 5000;
    },
    execute: async ({ orderId, reason }) => {
      // Re-check the rules in code. Never trust only the LLM.
      const { data: order } = await db
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();
      if (!order) return { error: "Order not found" };
      if (order.status !== "delivered") return { error: "Order not delivered" };
      const days =
        (Date.now() - new Date(order.delivered_at).getTime()) / 86400000;
      if (days > 30) return { error: "Outside 30-day refund window" };
      const amount = order.amount;

      const { data: done } = await db
        .from("refunds")
        .select("id")
        .eq("order_id", orderId)
        .maybeSingle();
      if (done) return { error: "Order already refunded" };

      const { error } = await db
        .from("refunds")
        .insert({ order_id: orderId, amount, reason });
      if (error) return { error: "Could not save refund" };
      await db.from("orders").update({ status: "refunded" }).eq("id", orderId);
      return { success: true, orderId, amount, autoApproved: amount <= 5000 };
    },
  }),
};
