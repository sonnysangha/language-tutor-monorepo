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

type TimedTurn = TranscriptTurn & { start: number; end: number };

/** Longest tutor turn treated as a barge-in rather than a real reply. */
const BARGE_IN_MAX_WORDS = 3;
/** The learner's next fragment must start before the interjection ends (or this soon after). */
const BARGE_IN_OVERLAP_MS = 300;

/**
 * When the tutor starts talking during a learner's mid-sentence pause ("Je parle le" →
 * "Got it" → "anglais"), sorting by start time splits the learner's sentence around her
 * interjection. Fold the learner's continuation back into their turn and join the
 * interjection with the rest of her reply, so bubbles and call feedback see one sentence.
 */
function foldBargeIns(turns: TimedTurn[]): TimedTurn[] {
  const out: TimedTurn[] = [];
  let folded = false;
  for (const turn of turns) {
    const tutor = out.at(-1);
    const learner = out.at(-2);
    if (
      turn.learner &&
      tutor &&
      !tutor.learner &&
      learner?.learner &&
      (tutor.text.match(/\p{L}+/gu) ?? []).length <= BARGE_IN_MAX_WORDS &&
      turn.start < tutor.end + BARGE_IN_OVERLAP_MS
    ) {
      learner.text = joinText(learner.text, turn.text);
      learner.end = Math.max(learner.end, turn.end);
      folded = true;
      continue;
    }
    const previous = out.at(-1);
    if (folded && previous && !previous.learner && !turn.learner) {
      // The interjection and the rest of her reply are now adjacent: one tutor turn.
      previous.text = joinText(previous.text, turn.text);
      previous.end = Math.max(previous.end, turn.end);
      folded = false;
      continue;
    }
    folded = false;
    out.push({ ...turn });
  }
  return out;
}

function joinText(a: string, b: string): string {
  const tail = b.trimStart();
  return /^[.,!?;:…]/.test(tail) ? `${a.trimEnd()}${tail}` : `${a.trimEnd()} ${tail}`;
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

  const turns: TimedTurn[] = [];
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
        start: fragment.start_ms,
        end: fragment.end_ms,
      });
    }
  }

  return foldBargeIns(turns)
    .map(({ id, learner, text }) => ({ id, learner, text: text.trim() }))
    .filter((turn) => Boolean(turn.text));
}
