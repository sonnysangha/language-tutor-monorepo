import { describe, expect, it, vi } from "vitest";
import { getLessonGuide, TutorTurnSchema, type TutorStage, type TutorTurn } from "@language-tutor/contracts";
import {
  applyDirectorGuards,
  assignPhrasesToGoals,
  autoCreditedGoals,
  buildDirectorInstructions,
  buildThisTurnBlock,
  characterRegister,
  directorTurnProblem,
  isBeginnerCosmetic,
  learnerLevelSignal,
  phraseConflictsWithCorrection,
  phraseForGoal,
  planBeat,
  readDirectorState,
  type DirectorState,
} from "./lesson-director.js";
import { createTutorChatResponder, type TutorChatMessage } from "./tutor-chat.js";

const askName = getLessonGuide("fr.m01.ask_name")!;
const askMenu = getLessonGuide("fr.m02.ask_menu")!;
const travel = getLessonGuide("de.m03.missed_connection")!;

function tutor(stage: TutorStage, goals: number[], complete = false, line = "Et toi ? (And you?)"): TutorChatMessage {
  return {
    role: "assistant",
    content: `Nice.\n${line}\n[progress: stage=${stage}; goals met=${goals.length ? goals.join(",") : "none"}; complete=${complete}]`,
  };
}
const user = (content: string): TutorChatMessage => ({ role: "user", content });

function state(over: Partial<DirectorState> = {}): DirectorState {
  return {
    learnerTurns: 3, stage: "expand", turnsInStage: 1, goals: [0], turnsSinceProgress: 0,
    recapAsked: false, recapAttempts: 0, recapPassed: false, level: "steady", levelReason: "",
    lastUser: "Comment tu t'appelles ?", lastIsEnglish: false, learnerAsked: true, copiedCharacterLine: false,
    learnerText: "", shownPhrases: [], previousPhrase: null, previousCharacterLine: null, corrections: [],
    ...over,
  };
}

const turn = (over: Partial<TutorTurn> = {}): TutorTurn => ({
  feedback: "Nice, that works.",
  correction: null,
  phrase: null,
  prompt: { text: "Je m'appelle Sally. Et toi ?", meaning: "I'm Sally. And you?" },
  stage: "expand",
  goalsMet: [0],
  lessonComplete: false,
  ...over,
});

describe("director state", () => {
  it("reads stage, turns in stage, recap and stall counters from the progress ledger", () => {
    const history = [
      tutor("warmup", []),
      user("Salut"),
      tutor("warmup", [0]),
      user("Comment tu t'appelles ?"),
      tutor("expand", [0]),
      user("Comment vous appelez-vous ?"),
    ];
    const s = readDirectorState(history);
    expect(s).toMatchObject({ learnerTurns: 3, stage: "expand", turnsInStage: 1, goals: [0], turnsSinceProgress: 1, recapAsked: false });
    // The opening counts as a warm-up reply but answered nothing.
    expect(readDirectorState([tutor("warmup", []), user("Salut")]).turnsInStage).toBe(1);
    const recap = readDirectorState([...history, tutor("recap", [0, 1, 2, 3]), user("Comment tu t'appelles ?")]);
    expect(recap).toMatchObject({ stage: "recap", recapAsked: true, recapAttempts: 1, recapPassed: false });
    const done = readDirectorState([...history, tutor("recap", [0, 1, 2, 3], true), user("Merci !")]);
    expect(done).toMatchObject({ recapPassed: true, recapAsked: false });
  });

  it("classifies learner level from recent messages", () => {
    expect(learnerLevelSignal(["sorry i don't speak french, what do i say?"]).level).toBe("struggling");
    expect(learnerLevelSignal(["oui", "help"]).level).toBe("struggling");
    expect(learnerLevelSignal(["Bonjour", "Salut", "Oui"]).level).toBe("struggling");
    expect(learnerLevelSignal(["Bonjour Sally !", "Je m'appelle Sam"]).level).toBe("steady");
    expect(learnerLevelSignal([
      "Bonjour, je voudrais un grand café au lait s'il vous plaît",
      "Je préfère quelque chose de pas trop sucré, et avec du lait d'avoine",
    ]).level).toBe("strong");
    expect(learnerLevelSignal([
      "Bonjour, je voudrais un grand café au lait s'il vous plaît",
      "Je préfère quelque chose de pas trop sucré, et avec du lait d'avoine",
    ], 1).level).toBe("steady");
  });
});

describe("beat planner", () => {
  it("keeps every stage for at least two learner turns", () => {
    expect(planBeat(askName, state({ stage: "warmup", turnsInStage: 1, goals: [] }), [0])).toMatchObject({ kind: "elicit", stage: "warmup", goal: 1 });
    expect(planBeat(askName, state({ stage: "warmup", turnsInStage: 2, goals: [] }), [0])).toMatchObject({ kind: "elicit", stage: "expand", goal: 1 });
    expect(planBeat(askName, state({ stage: "warmup", turnsInStage: 3, goals: [] }), [])).toMatchObject({ stage: "warmup", goal: 0 });
  });

  it("elicits goals in order and starts the twist only after the core goals", () => {
    expect(planBeat(askName, state({ stage: "expand", turnsInStage: 2 }), [0, 1])).toMatchObject({ kind: "elicit", stage: "expand", goal: 2 });
    expect(planBeat(askName, state({ stage: "expand", turnsInStage: 1 }), [0, 1, 2])).toMatchObject({ kind: "elicit", stage: "expand" });
    expect(planBeat(askName, state({ stage: "expand", turnsInStage: 2 }), [0, 1, 2])).toMatchObject({ kind: "twist-intro", stage: "twist", goal: 3 });
  });

  it("gives strong learners the twist sooner", () => {
    const strong = state({ stage: "expand", turnsInStage: 2, level: "strong" });
    expect(planBeat(askName, strong, [0, 1])).toMatchObject({ kind: "twist-intro", goal: 2 });
    expect(planBeat(askName, { ...strong, level: "steady" }, [0, 1])).toMatchObject({ kind: "elicit", goal: 2 });
    // ...but never skips expand, even with the core goals done in warm-up.
    expect(planBeat(askName, { ...strong, stage: "warmup" }, [0, 1, 2])).toMatchObject({ kind: "elicit", stage: "expand" });
  });

  it("asks the recap check after the twist, then judges it and never re-asks a passed recap", () => {
    expect(planBeat(askName, state({ stage: "twist", turnsInStage: 1 }), [0, 1, 2, 3])).toMatchObject({ kind: "twist", stage: "twist" });
    expect(planBeat(askName, state({ stage: "twist", turnsInStage: 2 }), [0, 1, 2, 3])).toMatchObject({ kind: "recap-check", stage: "recap", phrase: null });
    expect(planBeat(askName, state({ stage: "recap", recapAsked: true }), [0, 1, 2, 3])).toMatchObject({ kind: "recap-judge" });
    expect(planBeat(askName, state({ stage: "recap", recapPassed: true }), [0, 1, 2, 3])).toMatchObject({ kind: "free-chat", stage: "recap" });
  });

  it("moves on when a goal stalls or a stage runs long", () => {
    expect(planBeat(askName, state({ stage: "expand", turnsInStage: 2, turnsSinceProgress: 3 }), [0])).toMatchObject({ goal: 2 });
    expect(planBeat(askName, state({ stage: "expand", turnsInStage: 2, turnsSinceProgress: 3, level: "struggling" }), [0])).toMatchObject({ goal: 1 });
    expect(planBeat(askName, state({ stage: "expand", turnsInStage: 5 }), [0])).toMatchObject({ kind: "twist-intro" });
    expect(planBeat(askName, state({ stage: "twist", turnsInStage: 5 }), [0, 1])).toMatchObject({ kind: "recap-check", missing: [2, 3] });
  });

  it("assigns one distinct Phrase Bank card per goal and skips cards already used or shown", () => {
    const assigned = assignPhrasesToGoals(askName);
    expect(askName.keyPhrases[assigned[0]!]!.register).toBe("core");
    expect(askName.keyPhrases[assigned[1]!]!.register).toBe("polite");
    const used = assigned.filter((index) => index !== null);
    expect(new Set(used).size).toBe(used.length);
    const polite = askName.keyPhrases[assigned[1]!]!;
    expect(phraseForGoal(askName, 1, { learnerText: "", shownPhrases: [], level: "steady" })).toBe(polite);
    expect(phraseForGoal(askName, 1, { learnerText: "comment vous appelez vous", shownPhrases: [], level: "steady" })).toBeNull();
    const shown = ["comment vous appelez vous"];
    expect(phraseForGoal(askName, 1, { learnerText: "", shownPhrases: shown, level: "steady" })).toBeNull();
    expect(phraseForGoal(askName, 1, { learnerText: "", shownPhrases: shown, level: "struggling" })).toBe(polite);
    // Listening goals get no card.
    expect(assignPhrasesToGoals(askMenu)[1]).toBeNull();
  });

  it("auto-credits a listening goal once the learner replies to it in the target language", () => {
    expect(autoCreditedGoals(askMenu, state({ goals: [0], lastUser: "Je vais prendre le chocolat chaud", learnerTurns: 3 }))).toEqual([1]);
    expect(autoCreditedGoals(askMenu, state({ goals: [0], lastUser: "what do you mean", lastIsEnglish: true }))).toEqual([]);
    expect(autoCreditedGoals(askName, state({ goals: [0] }))).toEqual([]);
  });

  it("detects the character's register from the sample dialogue", () => {
    expect(characterRegister(askName)?.form).toBeDefined();
    expect(characterRegister({ trackSlug: "de", sampleDialogue: [{ speaker: "tutor", text: "Was darf ich Ihnen bringen?", translation: "" }] })).toEqual({ form: "Sie", label: "polite" });
    expect(characterRegister({ trackSlug: "es", sampleDialogue: [{ speaker: "tutor", text: "¿Y tú, qué tal?", translation: "" }] })).toEqual({ form: "tú", label: "casual" });
  });
});

describe("director prompts", () => {
  it("keeps the system prompt short and puts a hit/miss plan in THIS TURN", () => {
    const input = {
      lessonKey: "fr.m01.ask_name", trackSlug: "fr", locale: "fr-FR", title: "Ask someone's name",
      objective: "Ask someone's name", examplePhrase: "Comment tu t’appelles ?", englishMeaning: "What's your name?",
      pronunciationCue: null, tutorOpener: "Salut !", acceptableVariants: ["Comment tu t'appelles ?"],
      retryHint: "Start with Comment", completionRubric: "Asks a name", feedbackGuidance: null,
    };
    const system = buildDirectorInstructions(input, askName, "steady");
    expect(system).toContain("Cast: only you (Sally) and the learner");
    expect(system).toContain("beginner mode");
    expect(system.length).toBeLessThan(6000);
    const block = buildThisTurnBlock(askName, state({ stage: "warmup", turnsInStage: 1, goals: [], learnerTurns: 1, lastUser: "Salut" }));
    expect(block).toContain('Judge first: does the learner\'s latest message achieve goal 0: "Ask your tutor\'s name casually"');
    expect(block).toContain("If it does: stage = warmup; set up goal 1");
    expect(block).toContain("If it does not:");
    expect(block).toContain("The learner must ASK this");
    const recap = buildThisTurnBlock(askName, state({ stage: "recap", recapAsked: true, recapAttempts: 1, goals: [0, 1, 2, 3], corrections: ['"Comment tu t’appelles ?" (apostrophe)'] }));
    expect(recap).toContain("Never re-ask a check they passed");
    expect(recap).toContain("Corrections given in this chat");
  });
});

describe("director guards", () => {
  const ctx = (over: Partial<DirectorState> = {}, guide = askName) => ({ guide, state: state(over), tutorName: "Sally" });

  it("merges goals monotonically and never credits a repeated character line", () => {
    expect(applyDirectorGuards(turn({ goalsMet: [2] }), ctx({ goals: [0, 1] })).goalsMet).toEqual([0, 1, 2]);
    expect(applyDirectorGuards(turn({ goalsMet: [7] }), ctx({ goals: [0] })).goalsMet).toEqual([0]);
    expect(applyDirectorGuards(turn({ goalsMet: [0, 1] }), ctx({ goals: [0], copiedCharacterLine: true })).goalsMet).toEqual([0]);
  });

  it("keeps the stage on the plan: no skipping, no going back", () => {
    const s = { stage: "expand" as const, turnsInStage: 2, goals: [0, 1] };
    expect(applyDirectorGuards(turn({ stage: "recap", goalsMet: [0, 1] }), ctx(s)).stage).toBe("expand");
    expect(applyDirectorGuards(turn({ stage: "twist", goalsMet: [0, 1, 2] }), ctx(s)).stage).toBe("twist");
    expect(applyDirectorGuards(turn({ stage: "warmup", goalsMet: [0, 1] }), ctx(s)).stage).toBe("expand");
    // Model credited the last core goal but stayed in expand: allowed.
    expect(applyDirectorGuards(turn({ stage: "expand", goalsMet: [0, 1, 2] }), ctx(s)).stage).toBe("expand");
  });

  it("completes only when answering the recap check, and stays complete", () => {
    const recap = { stage: "recap" as const, recapAsked: true, recapAttempts: 1, learnerTurns: 7, goals: [0, 1, 2, 3] };
    expect(applyDirectorGuards(turn({ lessonComplete: true, stage: "recap" }), ctx(recap))).toMatchObject({ lessonComplete: true, stage: "recap" });
    expect(applyDirectorGuards(turn({ lessonComplete: true }), ctx({ stage: "twist", turnsInStage: 2, learnerTurns: 7 })).lessonComplete).toBe(false);
    expect(applyDirectorGuards(turn({ lessonComplete: true }), ctx({ ...recap, learnerTurns: 4 })).lessonComplete).toBe(false);
    expect(applyDirectorGuards(turn({ lessonComplete: true }), ctx({ ...recap, lastIsEnglish: true })).lessonComplete).toBe(false);
    expect(applyDirectorGuards(turn({ lessonComplete: false, stage: "twist" }), ctx({ stage: "recap", recapPassed: true }))).toMatchObject({ lessonComplete: true, stage: "recap" });
  });

  it("drops the phrase card on the recap check", () => {
    const phrase = { text: "Et vous ?", meaning: "And you?", soundsLike: "ay VOO" };
    expect(applyDirectorGuards(turn({ phrase, stage: "recap", goalsMet: [0, 1, 2, 3] }), ctx({ stage: "twist", turnsInStage: 2, goals: [0, 1, 2, 3] })).phrase).toBeNull();
  });

  it("drops a phrase card that competes with the correction", () => {
    expect(phraseConflictsWithCorrection("Comment vous appelez-vous ?", "Comment tu t'appelles ?")).toBe(true);
    expect(phraseConflictsWithCorrection("Pour emporter ?", "Je voudrais un café")).toBe(false);
    const result = applyDirectorGuards(turn({
      correction: { yourText: "coment tu tapel", better: "Comment tu t'appelles ?", why: "Comment has two m's." },
      phrase: { text: "Comment vous appelez-vous ?", meaning: "What is your name? (polite)", soundsLike: null },
    }), ctx());
    expect(result.correction).not.toBeNull();
    expect(result.phrase).toBeNull();
  });

  it("ignores capitals, punctuation, apostrophes and harmless accents for beginners only", () => {
    expect(isBeginnerCosmetic("comment tu tappelles", "Comment tu t'appelles ?")).toBe(true);
    expect(isBeginnerCosmetic("enchante", "Enchanté !")).toBe(true);
    expect(isBeginnerCosmetic("coment tu tapel", "Comment tu t'appelles ?")).toBe(false);
    expect(isBeginnerCosmetic("schon", "schön")).toBe(false);
    const cosmetic = { yourText: "comment tu tappelles", better: "Comment tu t'appelles ?", why: "Apostrophe." };
    expect(applyDirectorGuards(turn({ correction: cosmetic }), ctx()).correction).toBeNull();
    const b1 = { yourText: "ich habe meinen anschluss verpasst weil der zug spat war", better: "Ich habe meinen Anschluss verpasst, weil der Zug spät war.", why: "Umlaut." };
    expect(applyDirectorGuards(turn({ correction: b1 }), ctx({ goals: [] }, travel)).correction).not.toBeNull();
  });

  it("retries a turn that praises the recap answer but asks the check again", () => {
    const recap = { stage: "recap" as const, recapAsked: true, recapAttempts: 1, learnerTurns: 7, goals: [0, 1, 2, 3], lastUser: "Comment tu t'appelles ?", learnerAsked: true };
    const loop = turn({ stage: "recap", feedback: "Perfect, you asked my name correctly.", prompt: { text: "Tu es nouveau ici ?", meaning: "Are you new here?" } });
    expect(directorTurnProblem(loop, ctx(recap))).toContain("set lessonComplete true");
    const notYet = turn({ stage: "recap", feedback: "Nice try, but ask my name instead. Start with “Comment…”", prompt: { text: "Tu es nouveau ici ?", meaning: "Are you new here?" } });
    expect(directorTurnProblem(notYet, ctx(recap))).toBeNull();
    expect(directorTurnProblem({ ...loop, lessonComplete: true }, ctx(recap))).toBeNull();
    // While the recap is open, the character never asks the core question for the learner.
    const stolen = turn({ stage: "recap", feedback: "Start with “Comment…”", prompt: { text: "Je suis Sally. Comment tu t’appelles ?", meaning: "I'm Sally. What's your name?" } });
    expect(directorTurnProblem(stolen, ctx({ ...recap, lastUser: "merci" }))).toContain("learner's job");
  });

  it("retries a turn where the character asks the question the learner must ask", () => {
    const stolen = turn({ prompt: { text: "Je m'appelle Sally. Et vous, comment vous appelez-vous ?", meaning: "I'm Sally. And you, what's your name?" } });
    expect(directorTurnProblem(stolen, ctx({ stage: "expand", turnsInStage: 1, goals: [0] }))).toContain("learner's job");
    // Once the polite question is done, asking the learner's name back is the next goal.
    expect(directorTurnProblem(stolen, ctx({ stage: "expand", turnsInStage: 1, goals: [0, 1, 2] }))).toBeNull();
  });

  it("retries a character line that quizzes the learner", () => {
    const quiz = turn({ prompt: { text: "Mein Tag war gut. Wie begrüßt du mich?", meaning: "My day was good. How do you greet me?" } });
    expect(directorTurnProblem(quiz, ctx())).toContain("quizzes");
  });

  it("retries a turn that invents a new character outside the twist", () => {
    const extra = turn({ prompt: { text: "Voici mon amie Claire. Tu t'appelles comment ?", meaning: "This is my friend Claire. What's your name?" } });
    expect(directorTurnProblem(extra, ctx({ stage: "expand", turnsInStage: 1, goals: [0] }))).toContain("new character");
    expect(directorTurnProblem(extra, ctx({ stage: "twist", turnsInStage: 1, goals: [0, 1, 2] }))).toBeNull();
  });
});

describe("director responder", () => {
  it("keeps the TutorTurn shape and reply text, and sends the THIS TURN block", async () => {
    const lesson = {
      title: "Ask someone's name", objective: "Ask someone's name", examplePhrase: "Comment tu t’appelles ?",
      englishMeaning: "What's your name?", pronunciationCue: "koh-MAHN too tah-PEL", tutorOpener: "Salut !",
      acceptableVariants: ["Comment tu t'appelles ?"], retryHint: "Start with Comment", completionRubric: "Asks a name",
      feedbackGuidance: null,
    };
    const getTutorChatLesson = vi.fn().mockResolvedValue({ lessonKey: "fr.m01.ask_name", trackSlug: "fr", locale: "fr-FR", lesson });
    const modelTurn = {
      feedback: "Great question, you asked my name casually.",
      correction: null,
      phrase: { text: "Comment vous appelez-vous ?", meaning: "What is your name? (polite)", soundsLike: null },
      prompt: { text: "Je m'appelle Sally ! Et toi ?", meaning: "I'm Sally! And you?" },
      stage: "recap", goalsMet: [0], lessonComplete: true,
    };
    const provider = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(modelTurn) }] }],
    }));
    const respond = createTutorChatResponder({ catalog: { getTutorChatLesson }, openaiApiKey: "k", fetchImpl: provider, director: true });
    const out = await respond("fr.m01.ask_name", "user", [{ role: "user", content: "Comment tu t'appelles ?" }]);
    expect(TutorTurnSchema.parse(out.turn)).toBeTruthy();
    expect(out.turn).toMatchObject({ stage: "warmup", goalsMet: [0], lessonComplete: false });
    expect(out.turn?.phrase?.soundsLike).toBe("koh-MAHN voo zah-play VOO");
    expect(out.reply).toContain("[progress: stage=warmup; goals met=0; complete=false]");
    const body = JSON.parse(String(provider.mock.calls[0]![1]!.body));
    expect(body.instructions).toContain("THIS TURN");
    expect(body.instructions).not.toContain("LESSON STATE");
  });
});
