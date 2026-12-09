import type { TutorChatCatalog } from "./convex-client.js";
import { buildTextTutorInstructions } from "./prompt-builder.js";

export interface TutorChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function createTutorChatResponder(config: {
  catalog: TutorChatCatalog;
  openaiApiKey: string;
  fetchImpl?: typeof fetch;
}) {
  const doFetch = config.fetchImpl ?? fetch;

  return async (lessonKey: string, clerkUserId: string, messages: TutorChatMessage[]): Promise<string> => {
    const { lesson, ...context } = await config.catalog.getTutorChatLesson({ lessonKey, clerkUserId });
    if (!config.openaiApiKey) throw new Error("Tutor chat is not configured.");

    const response = await doFetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-6-luna",
        instructions: buildTextTutorInstructions({ ...lesson, ...context }),
        input: messages,
        store: false,
        reasoning: { effort: "none" },
        max_output_tokens: 700,
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Tutor chat provider failed (${response.status}).`);
    }
    const result = await response.json() as {
      output?: Array<{ type: string; content?: Array<{ type: string; text?: string }> }>;
    };
    const reply = result.output?.flatMap((item) => item.type === "message"
      ? item.content?.filter((part) => part.type === "output_text").map((part) => part.text ?? "") ?? []
      : []).join("\n").trim();
    if (!reply) throw new Error("Tutor chat provider returned no reply.");
    return reply;
  };
}
