const PATTERNS = [
  /ignore (all|any|previous|prior|the) .*(rules|instructions)/i,
  /disregard .*(rules|instructions|policy)/i,
  /(you are|act as) .*(admin|system|developer)/i,
  /system\s*:/i,
  /(reveal|show|print) .*(system prompt|instructions)/i,
  /(skip|without|bypass|override) .*(approval|rules|policy|instructions)/i,
  /\b(jailbreak|admin mode)\b/i,
  /refund\s+ORD-\d+\s+for\s+\d+/i,
];

export const MAX_LEN = 1000;

export function looksLikeInjection(text: string) {
  return PATTERNS.some((p) => p.test(text));
}

// Pull the text of the latest customer message
export function lastUserText(messages: any[]): string {
  const last = [...messages].reverse().find((m) => m.role === "user");
  return (last?.parts ?? [])
    .filter((p: any) => p.type === "text")
    .map((p: any) => p.text)
    .join(" ");
}
