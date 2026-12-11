import { google } from "@ai-sdk/google";
import { groq } from "@ai-sdk/groq";

export function getModel() {
  const name = process.env.MODEL!;
  return process.env.PROVIDER === "groq" ? groq(name) : google(name);
}
