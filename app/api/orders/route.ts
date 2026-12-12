import { db } from "@/lib/tools";

// Demo only: lists the mock orders and refunds so the UI can show real database state.
export async function GET() {
  const { data: orders, error } = await db.from("orders").select("*").order("id");
  const { data: refunds } = await db
    .from("refunds")
    .select("order_id, amount, created_at");
  if (error) {
    return Response.json({ error: "Could not load orders" }, { status: 500 });
  }
  return Response.json(
    { orders: orders ?? [], refunds: refunds ?? [] },
    { headers: { "Cache-Control": "no-store" } }
  );
}