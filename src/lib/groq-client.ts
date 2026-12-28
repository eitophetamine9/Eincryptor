import { z } from "zod";
import type { ChatMessage } from "@/lib/prompt-guard";

export const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_MODEL = "llama-3.3-70b-versatile";

const GroqCompletionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable(),
        }),
      })
    )
    .min(1),
});

export async function callGroqJsonGrader(
  messages: readonly ChatMessage[],
  apiKey: string
): Promise<string> {
  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      temperature: 0.2,
      max_tokens: 512,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Groq upstream returned status ${response.status}.`);
  }

  const payload: unknown = await response.json();
  const parsed = GroqCompletionSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("Groq upstream returned an unexpected completion payload.");
  }

  const firstChoice = parsed.data.choices[0];
  const content = firstChoice?.message.content;
  if (!content) {
    throw new Error("Groq upstream returned an empty completion.");
  }

  return content;
}
