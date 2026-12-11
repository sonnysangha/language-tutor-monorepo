/** Shared caller for the OpenAI Responses API with a strict JSON-schema output (typed chat, call feedback). */

export type TutorReasoningEffort = "none" | "low" | "medium";

export const RESPONSES_MODEL = "gpt-6-luna";

export interface ResponsesCallParams {
  instructions: string;
  input: Array<{ role: "user" | "assistant"; content: string }>;
  schemaName: string;
  schema: object;
  effort: TutorReasoningEffort;
  maxOutputTokens: number;
  timeoutMs: number;
}

export type ResponsesCaller = (params: ResponsesCallParams) => Promise<string>;

/** Returns the model's output text; throws on an HTTP error, an empty reply or a timeout. */
export function createResponsesCaller(config: {
  openaiApiKey: string;
  fetchImpl?: typeof fetch;
  /** Names the feature in error messages, e.g. "Tutor chat". */
  label?: string;
}): ResponsesCaller {
  const doFetch = config.fetchImpl ?? fetch;
  const label = config.label ?? "Tutor chat";

  return async (params) => {
    const response = await doFetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: RESPONSES_MODEL,
        instructions: params.instructions,
        input: params.input,
        store: false,
        reasoning: { effort: params.effort },
        max_output_tokens: params.maxOutputTokens,
        text: {
          format: {
            type: "json_schema",
            name: params.schemaName,
            strict: true,
            schema: params.schema,
          },
        },
      }),
      signal: AbortSignal.timeout(params.timeoutMs),
    });

    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`${label} provider failed (${response.status}).`);
    }
    const result = await response.json() as {
      output?: Array<{ type: string; content?: Array<{ type: string; text?: string }> }>;
    };
    const reply = result.output?.flatMap((item) => item.type === "message"
      ? item.content?.filter((part) => part.type === "output_text").map((part) => part.text ?? "") ?? []
      : []).join("\n").trim();
    if (!reply) throw new Error(`${label} provider returned no reply.`);
    return reply;
  };
}
