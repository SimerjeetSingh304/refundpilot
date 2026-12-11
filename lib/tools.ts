import { tool } from "ai";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";

export const db = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export const tools = {
  lookup_order: tool({
    description: "Get order details (item, amount, status, delivery date) by order id",
    inputSchema: z.object({ orderId: z.string().regex(/^ORD-\d+$/) }),
    execute: async ({ orderId }) => {
      const { data, error } = await db
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();
      if (error) return { error: "Order not found" };
      return data;
    },
  }),
  check_refund_policy: tool({
    description: "Get all refund policy rules",
    inputSchema: z.object({}),
    execute: async () => {
      const { data } = await db.from("policies").select("rule");
      return data ?? [];
    },
  }),
};
