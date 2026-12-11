import { trace } from "@opentelemetry/api";
import { LangfuseSpanProcessor } from "@langfuse/otel";
import { BasicTracerProvider } from "@opentelemetry/sdk-trace-base";
import { LangfuseVercelAiSdkIntegration } from "@langfuse/vercel-ai-sdk";
import { registerTelemetry } from "ai";

export const langfuseSpanProcessor = new LangfuseSpanProcessor();

export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const provider = new BasicTracerProvider({
      spanProcessors: [langfuseSpanProcessor],
    });
    trace.setGlobalTracerProvider(provider);
    registerTelemetry(new LangfuseVercelAiSdkIntegration());
  }
}
