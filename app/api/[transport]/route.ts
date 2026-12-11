import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { getOrder, getPolicies } from "@/lib/tools";

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "lookup_order",
      {
        description: "Get order details and refund eligibility by order id",
        inputSchema: { orderId: z.string().regex(/^ORD-\d+$/) },
      },
      async ({ orderId }) => ({
        content: [{ type: "text", text: JSON.stringify(await getOrder(orderId)) }],
      })
    );
    server.registerTool(
      "check_refund_policy",
      {
        description: "Get all refund policy rules",
      },
      async () => ({
        content: [{ type: "text", text: JSON.stringify(await getPolicies()) }],
      })
    );
  }
);

export { handler as GET, handler as POST, handler as DELETE };
