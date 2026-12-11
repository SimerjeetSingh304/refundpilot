import { db } from "@/lib/tools";

// Demo only: clears refunds except the seeded ORD-101 (kept as the "already refunded" example)
export async function POST() {
  const { error } = await db.from("refunds").delete().neq("order_id", "ORD-101");
  if (error) return Response.json({ ok: false }, { status: 500 });

  const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  const { error: updateError } = await db
    .from("orders")
    .update({ delivered_at: threeDaysAgo, status: "delivered" })
    .in("id", ["ORD-104", "ORD-105", "ORD-106", "ORD-107"]);
  if (updateError) return Response.json({ ok: false }, { status: 500 });

  return Response.json({ ok: true });
}
