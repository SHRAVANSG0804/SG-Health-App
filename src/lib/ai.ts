import Anthropic from "@anthropic-ai/sdk";

export const COACH_MODEL = "claude-opus-5-5";

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

/**
 * Single Claude call. Uses low effort (chat-style work) and server-side refusal
 * fallbacks ("default") so a declined request is retried on a fallback model.
 */
export async function askClaude(opts: {
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  maxTokens?: number;
}) {
  const response = await getClient().beta.messages.create({
    model: COACH_MODEL,
    max_tokens: opts.maxTokens ?? 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: opts.system,
    messages: opts.messages,
  });
  if (response.stop_reason === "refusal") {
    return "Sorry — I can't help with that one. Try rephrasing, or consult a medical professional.";
  }
  return response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}
