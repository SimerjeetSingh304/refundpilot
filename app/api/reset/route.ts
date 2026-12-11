import { db } from "@/lib/tools";

// Demo only: clears refunds except the seeded ORD-101 (kept as the "already refunded" example)
export async function POST() {
  const { error } = await db.from("refunds").delete().neq("order_id", "ORD-101");
  if (error) return Response.json({ ok: false }, { status: 500 });
  return Response.json({ ok: true });
}
