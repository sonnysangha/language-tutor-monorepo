import { describe, expect, it } from "vitest";
import { buildTranscriptTurns } from "@language-tutor/contracts/transcript";

const input = (delta: string, start_ms: number, end_ms: number) => ({ type: "session.input_transcript.delta", delta, start_ms, end_ms });
const output = (delta: string, start_ms: number, end_ms: number) => ({ type: "session.output_transcript.delta", delta, start_ms, end_ms });

describe("buildTranscriptTurns barge-in folding", () => {
  it("keeps the learner's sentence whole when the tutor interjects mid-pause", () => {
    const turns = buildTranscriptTurns([
      output("Tu parles anglais ?", 0, 1500),
      input("Je parle le", 3000, 3900),
      output("Got it", 4400, 4800),
      input(" anglais", 4700, 5300),
      output(". You're saying you speak English.", 8000, 9500),
    ]);
    expect(turns.map((t) => [t.learner, t.text])).toEqual([
      [false, "Tu parles anglais ?"],
      [true, "Je parle le anglais"],
      [false, "Got it. You're saying you speak English."],
    ]);
  });

  it("leaves a real short reply alone when the learner answers after it", () => {
    const turns = buildTranscriptTurns([
      input("Bonjour !", 0, 800),
      output("Très bien !", 1500, 2300),
      input("Je m'appelle Sonny.", 3600, 4800),
    ]);
    expect(turns.map((t) => t.text)).toEqual(["Bonjour !", "Très bien !", "Je m'appelle Sonny."]);
  });

  it("keeps two tutor turns apart after a long pause when nothing was folded", () => {
    const turns = buildTranscriptTurns([
      input("Salut", 0, 500),
      output("Salut !", 1000, 1600),
      output("Tu es là ?", 9000, 9800),
    ]);
    expect(turns.map((t) => t.text)).toEqual(["Salut", "Salut !", "Tu es là ?"]);
  });
});

describe("barge-in folding counts words, not punctuation", () => {
  it("folds a three-word interjection written with spaced punctuation", () => {
    const turns = buildTranscriptTurns([
      { type: "session.output_transcript.delta", delta: "Comment tu t'appelles ?", start_ms: 0, end_ms: 1200 },
      { type: "session.input_transcript.delta", delta: "Je m'appelle Paul. Et", start_ms: 2500, end_ms: 3800 },
      { type: "session.output_transcript.delta", delta: "Parfait ! Enchant ée,", start_ms: 4200, end_ms: 4900 },
      { type: "session.input_transcript.delta", delta: " toi", start_ms: 4400, end_ms: 4700 },
      { type: "session.output_transcript.delta", delta: " Paul ! Tu viens d'où ?", start_ms: 6000, end_ms: 7200 },
    ]);
    expect(turns.map((t) => t.text)).toEqual([
      "Comment tu t'appelles ?",
      "Je m'appelle Paul. Et toi",
      "Parfait ! Enchant ée, Paul ! Tu viens d'où ?",
    ]);
  });
});
