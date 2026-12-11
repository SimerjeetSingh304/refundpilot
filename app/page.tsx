"use client";
import { useChat } from "@ai-sdk/react";
import { useState } from "react";

type ToolPart = { type: string; state?: string; input?: unknown; output?: unknown };

export default function Home() {
  const { messages, sendMessage, status, stop, error, regenerate } = useChat();
  const [input, setInput] = useState("");
  const busy = status === "submitted" || status === "streaming";

  return (
    <main className="max-w-2xl mx-auto p-4">
      <h1 className="text-xl font-bold mb-4">RefundPilot</h1>

      {messages.map((m) => (
        <div key={m.id} className="mb-4">
          <b>{m.role === "user" ? "Customer" : "Agent"}</b>
          {m.parts.map((p, i) => {
            if (p.type === "text")
              return <p key={i} className="whitespace-pre-wrap">{p.text}</p>;
            if (p.type.startsWith("tool-")) {
              const t = p as ToolPart;
              return (
                <div key={i} className="border border-gray-600 rounded p-2 my-1 text-xs bg-gray-800 text-gray-100">
                  <div className="font-semibold">
                    {t.type.replace("tool-", "")} · {t.state}
                  </div>
                  <pre className="whitespace-pre-wrap break-all">
                    in: {JSON.stringify(t.input)}
                    {"\n"}out: {JSON.stringify(t.output)}
                  </pre>
                </div>
              );
            }
            return null;
          })}
        </div>
      ))}

      {busy && <p className="text-sm text-gray-500">Agent soch raha hai...</p>}
      {error && (
        <p className="text-sm text-red-600">
          Error aaya.{" "}
          <button className="underline" onClick={() => regenerate()}>Retry</button>
        </p>
      )}

      <form
        className="flex gap-2 mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim() || busy) return;
          sendMessage({ text: input });
          setInput("");
        }}
      >
        <input
          className="border p-2 flex-1"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="ORD-101 damaged aaya, refund chahiye"
        />
        {busy ? (
          <button type="button" className="border px-3" onClick={stop}>Stop</button>
        ) : (
          <button type="submit" className="border px-3">Send</button>
        )}
      </form>
    </main>
  );
}
