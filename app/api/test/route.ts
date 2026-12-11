import { db } from "@/lib/tools";

export async function GET() {
  const { data, error } = await db.from("orders").select("*");
  return Response.json({ data, error });
}
