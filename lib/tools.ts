import { tool } from "ai";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { APPROVAL_THRESHOLD, REFUND_WINDOW_DAYS } from "@/lib/config";

export const db = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

// Single source of truth for refund eligibility.
// The agent reads it via lookup_order, and issue_refund re-checks it before paying.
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
  const withinRefundWindow =
    daysSinceDelivery !== null && daysSinceDelivery <= REFUND_WINDOW_DAYS;

  let blockReason: string | null = null;
  if (refund) blockReason = "Order was already refunded";
  else if (!delivered)
    blockReason = "Order is not delivered yet, it can only be cancelled by support";
  else if (!withinRefundWindow)
    blockReason = "The 30-day refund window has passed";

  const requiresSeniorApproval = data.amount >= APPROVAL_THRESHOLD;

  return {
    ...data,
    alreadyRefunded: !!refund,
    refundedAt: refund?.created_at ?? null,
    daysSinceDelivery,
    withinRefundWindow,
    eligibleForRefund: blockReason === null,
    blockReason,
    requiresSeniorApproval,
    approvalTier: requiresSeniorApproval ? "SENIOR_MANAGER" : "AUTO",
  };
}

export async function getPolicies() {
  const { data } = await db.from("policies").select("rule");
  return data ?? [];
}

export const tools = {
  lookup_order: tool({
    description:
      "Get order details (item, amount, status, delivery date) and system-computed refund eligibility by order id",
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
      "Issue a refund for an eligible order. The amount is read from the database, not provided by the model. " +
      "Refunds at or above the approval threshold automatically ask a human manager for approval; smaller ones are issued immediately.",
    inputSchema: z.object({
      orderId: z.string().regex(/^ORD-\d+$/),
      reason: z.string().min(3).max(200),
    }),
    needsApproval: async ({ orderId }) => {
      const order = await getOrder(orderId);
      // Nothing to approve if the order is missing or not eligible:
      // execute() below rejects it without moving any money.
      if ("error" in order || !order.eligibleForRefund) return false;
      return order.amount >= APPROVAL_THRESHOLD;
    },
    execute: async ({ orderId, reason }) => {
      // Re-check everything in code. Never trust only the LLM.
      const order = await getOrder(orderId);
      if ("error" in order) return { error: order.error };
      if (!order.eligibleForRefund)
        return { error: order.blockReason ?? "Order is not eligible for a refund" };

      const amount = order.amount;

      // The unique constraint on refunds.order_id is the real duplicate guard.
      const { error } = await db
        .from("refunds")
        .insert({ order_id: orderId, amount, reason });
      if (error) {
        if (error.code === "23505") return { error: "Order was already refunded" };
        return { error: "Could not save refund" };
      }

      await db.from("orders").update({ status: "refunded" }).eq("id", orderId);
      return {
        success: true,
        orderId,
        amount,
        autoApproved: amount < APPROVAL_THRESHOLD,
      };
    },
  }),
};