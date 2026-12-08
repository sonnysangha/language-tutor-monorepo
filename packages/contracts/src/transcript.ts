export interface TranscriptFragment {
  type: "session.input_transcript.delta" | "session.output_transcript.delta";
  delta: string;
  start_ms: number;
  end_ms: number;
}

export interface TranscriptTurn {
  id: string;
  learner: boolean;
  text: string;
}

export function buildTranscriptTurns(value: unknown): TranscriptTurn[] {
  const fragments = (Array.isArray(value) ? value : [])
    .filter(
      (entry): entry is TranscriptFragment =>
        Boolean(entry) &&
        (entry.type === "session.input_transcript.delta" ||
          entry.type === "session.output_transcript.delta") &&
        typeof entry.delta === "string" &&
        Number.isFinite(entry.start_ms) &&
        Number.isFinite(entry.end_ms)
    )
    .sort((a, b) => a.start_ms - b.start_ms);

  const turns: Array<TranscriptTurn & { end: number }> = [];
  for (const fragment of fragments) {
    const learner = fragment.type === "session.input_transcript.delta";
    const previous = turns.at(-1);
    if (
      previous &&
      previous.learner === learner &&
      fragment.start_ms - previous.end < 2500
    ) {
      previous.text += fragment.delta;
      previous.end = Math.max(previous.end, fragment.end_ms);
    } else {
      turns.push({
        id: `${fragment.start_ms}-${fragment.type}-${turns.length}`,
        learner,
        text: fragment.delta,
        end: fragment.end_ms,
      });
    }
  }

  return turns
    .map(({ id, learner, text }) => ({ id, learner, text: text.trim() }))
    .filter((turn) => Boolean(turn.text));
}
