import { appConfig } from "@/config/app.config";

type Msg = { role: "user" | "assistant"; content: string };

/**
 * One function, any provider. OpenAI-compatible hosts (OpenAI, Groq,
 * Together, OpenRouter, Mistral, Ollama…) or Anthropic — chosen in
 * config/app.config.ts. Token budgets are deliberately tight.
 */
export async function chatLLM(
  system: string,
  messages: Msg[],
  opts?: { maxTokens?: number; json?: boolean }
): Promise<string> {
  const { provider, baseUrl, apiKey, model, maxTokens, temperature } = appConfig.llm;
  if (!apiKey) throw new Error("no-llm-key");
  const max = opts?.maxTokens ?? maxTokens;

  if (provider === "anthropic") {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: max,
        temperature,
        system,
        messages: messages.length ? messages : [{ role: "user", content: "Begin." }],
      }),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}: ${await r.text()}`);
    const d = await r.json();
    return d.content?.[0]?.text ?? "";
  }

  const r = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: max,
      temperature,
      messages: [{ role: "system", content: system }, ...messages],
      ...(opts?.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!r.ok) throw new Error(`llm ${r.status}: ${await r.text()}`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content ?? "";
}

/** Tolerant JSON extraction — handles code fences and stray prose */
export function extractJson<T>(raw: string): T {
  const cleaned = raw.replace(/```(?:json)?/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("no JSON in response");
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}
