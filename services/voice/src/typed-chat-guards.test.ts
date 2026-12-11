import { describe, expect, it, vi } from "vitest";
import { getLessonGuide, tutorTurnToText, type TutorTurn } from "@language-tutor/contracts";
import { buildTextTutorInstructions } from "./prompt-builder.js";
import {
  analyzeLessonHistory,
  buildLessonStateNote,
  capFeedback,
  castProblem,
  createTutorChatResponder,
  dedupeFeedback,
  parseTutorReply,
  turnProblem,
  type CastContext,
  type TutorChatMessage,
} from "./tutor-chat.js";

const turn = (over: Partial<TutorTurn> = {}): TutorTurn => ({
  feedback: "Nice.",
  correction: null,
  phrase: null,
  prompt: { text: "¿Y tú?", meaning: "And you?" },
  stage: "expand",
  goalsMet: [],
  lessonComplete: false,
  ...over,
});
const assistant = (over: Partial<TutorTurn>): TutorChatMessage => ({ role: "assistant", content: tutorTurnToText(turn(over)) });
const user = (content: string): TutorChatMessage => ({ role: "user", content });

const lessonInput = {
  lessonKey: "es.m01.ask_name", trackSlug: "es", locale: "es-ES", title: "Ask their name", objective: "Ask someone's name",
  examplePhrase: "¿Cómo te llamas?", englishMeaning: "What's your name?", pronunciationCue: null, tutorOpener: "¡Hola!",
  acceptableVariants: [], retryHint: "x", completionRubric: "x", feedbackGuidance: null,
};

function mockResponder(drafts: TutorTurn[], lessonKey = "es.m01.ask_name", trackSlug = "es") {
  const fetchImpl = vi.fn(async () => new Response(JSON.stringify({
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(drafts.shift()) }] }],
  })));
  const respond = createTutorChatResponder({
    openaiApiKey: "test-key",
    fetchImpl: fetchImpl as unknown as typeof fetch,
    catalog: {
      getTutorChatLesson: async () => ({
        lessonKey, trackSlug, locale: "es-ES",
        lesson: {
          title: lessonInput.title, objective: lessonInput.objective, examplePhrase: lessonInput.examplePhrase,
          englishMeaning: lessonInput.englishMeaning, pronunciationCue: null, tutorOpener: "¡Hola!", acceptableVariants: [],
          retryHint: "x", completionRubric: "x", feedbackGuidance: null,
        },
      }),
    },
  });
  return { fetchImpl, respond };
}

describe("same cast: no twist or new person too early or instead of an answer", () => {
  const ctx: CastContext = {
    tutorName: "Lucía", previousStage: "warmup", previousGoals: [], stepCount: 4, learnerAsked: true,
    lastUser: "¡Hola! Sí, creo que sí. ¿Cuál es tu nombre?", earlierFeedback: [],
  };
  const personaSwitch = turn({
    stage: "expand",
    goalsMet: [0],
    feedback: "Great question! Now a new person joins: the older cooking instructor, so use the polite form with her.",
    prompt: { text: "Buenas tardes, soy la profesora de cocina. ¿Necesita ayuda?", meaning: "Good afternoon, I'm the cooking teacher. Do you need help?" },
  });

  it("rejects a new person on the turn the learner asked the character something", () => {
    expect(castProblem(personaSwitch, ctx)).toContain("answer it at the START of prompt.text");
  });

  it("rejects the twist or a new person before half the goals are met", () => {
    const early = castProblem(personaSwitch, { ...ctx, learnerAsked: false, lastUser: "Me llamo Sonny." });
    expect(early).toContain("too early for a new person");
    const twist = turn({ stage: "twist", goalsMet: [0], prompt: { text: "¡Uy, se apagó la luz! ¿Qué hacemos?", meaning: "Oops, the light went out! What do we do?" } });
    expect(castProblem(twist, { ...ctx, previousStage: "expand", learnerAsked: false, lastUser: "Vale." })).toContain("too early for the twist");
    // Forced by the app (the stage ran long): no retry for the goal gate.
    expect(castProblem(twist, { ...ctx, previousStage: "expand", learnerAsked: false, lastUser: "Vale.", twistForced: true })).toBeNull();
    // Enough goals: fine.
    expect(castProblem({ ...twist, goalsMet: [0, 2] }, { ...ctx, previousStage: "expand", learnerAsked: false, lastUser: "Vale." })).toBeNull();
  });

  it("requires the character's own name when the learner asks it", () => {
    const noName = turn({ goalsMet: [0], prompt: { text: "¡Qué bien! ¿Estás lista para cocinar?", meaning: "Great! Ready to cook?" } });
    expect(castProblem(noName, ctx)).toContain("Me llamo Lucía");
    const answered = turn({ goalsMet: [0], prompt: { text: "Me llamo Lucía. ¿Y tú?", meaning: "My name is Lucía. And you?" } });
    expect(castProblem(answered, ctx)).toBeNull();
    // "¿Cómo se llama el plato?" asks about a dish, not the character's name.
    expect(castProblem(noName, { ...ctx, lastUser: "¿Cómo se llama el plato?" })).toBeNull();
  });

  it("retries a persona switch once and keeps the in-scene answer", async () => {
    const { fetchImpl, respond } = mockResponder([
      personaSwitch,
      turn({ stage: "expand", goalsMet: [0], feedback: "Nice question! Now react to my name with a short sentence.", prompt: { text: "Me llamo Lucía. ¿Y tú, cómo te llamas?", meaning: "My name is Lucía. And you, what's your name?" } }),
    ]);
    const reply = await respond("es.m01.ask_name", "user_1", [user("¡Hola! Sí, creo que sí. ¿Cuál es tu nombre?")]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(reply.turn?.prompt.text).toBe("Me llamo Lucía. ¿Y tú, cómo te llamas?");
    const retryInstructions = JSON.parse(String((fetchImpl.mock.calls[1] as unknown as [string, RequestInit])[1].body)).instructions as string;
    expect(retryInstructions).toContain("was rejected");
  });

  it("states the same-cast rules in the typed prompt", () => {
    const prompt = buildTextTutorInstructions(lessonInput);
    expect(prompt).toContain("The twist changes circumstances, not who the learner talks to");
    expect(prompt).toContain("No twist before half the Practice Goals are met");
  });
});

describe("feedback never repeats a sentence or an unrelated pronunciation tip", () => {
  const tip = "The “ll” sounds like the “y” in “yes.”";

  it("drops a tip for a sound the learner did not write, and a tip given before", () => {
    expect(dedupeFeedback(`Nice, “Soy Sonny” works. ${tip}`, [], "Soy Sonny.")).toBe("Nice, “Soy Sonny” works.");
    expect(dedupeFeedback(`Great intro! ${tip}`, [], "Me llamo Sonny.")).toBe(`Great intro! ${tip}`);
    expect(dedupeFeedback("Great intro! Double “ll” usually sounds like the “y” in “yes”.", [`Nice. ${tip}`], "Me llamo Sonny."))
      .toBe("Great intro!");
  });

  it("drops a sentence repeated from earlier feedback but never empties it", () => {
    expect(dedupeFeedback("Good job. Answer her question with “Me llamo…”.", ["Answer her question with “Me llamo…”."])).toBe("Good job.");
    expect(dedupeFeedback("Answer her question with “Me llamo…”.", ["Answer her question with “Me llamo…”."])).toBe("Answer her question with “Me llamo…”.");
  });

  it("applies in typed chat through parseTutorReply", () => {
    const raw = JSON.stringify(turn({ feedback: `Nice, you introduced yourself. ${tip}` }));
    const parsed = parseTutorReply(raw, { lastUserMessage: "Soy Sonny.", earlierFeedback: [`Welcome! ${tip}`] }).turn!;
    expect(parsed.feedback).toBe("Nice, you introduced yourself.");
  });
});

describe("a goal is met only by a correct use", () => {
  const options = { stepCount: 4, previousGoals: [], previousStage: "warmup" as const, stageReplies: 1, lastUserMessage: "Me llamo es Sonny." };
  const corrected = JSON.stringify(turn({
    goalsMet: [0],
    correction: { yourText: "Me llamo es Sonny.", better: "Me llamo Sonny.", why: "Leave out “es” after “Me llamo”." },
    prompt: { text: "¿Perdona? ¿Otra vez?", meaning: "Sorry? Once more?" },
  }));

  it("holds new goals on a turn with a real correction (typed chat)", () => {
    expect(parseTutorReply(corrected, { ...options, holdGoalsOnCorrection: true }).turn?.goalsMet).toEqual([]);
    expect(parseTutorReply(corrected, options).turn?.goalsMet).toEqual([0]);
  });

  it("still credits a goal when the only fix is cosmetic", () => {
    const cosmetic = JSON.stringify(turn({
      goalsMet: [0],
      correction: { yourText: "me llamo sonny", better: "Me llamo Sonny.", why: "Capitals." },
    }));
    expect(parseTutorReply(cosmetic, { ...options, lastUserMessage: "me llamo sonny", holdGoalsOnCorrection: true }).turn?.goalsMet).toEqual([0]);
  });

  it("tells the model to invite one correct retry", () => {
    expect(buildTextTutorInstructions(lessonInput)).toContain("If this reply has a correction (outside the recap check, 15c), add no goal this turn and do not end the lesson");
  });
});

describe("the character goes first when the next goal needs it", () => {
  it("asks for the character's parting wish when the next goal is to respond to it", () => {
    const guide = getLessonGuide("fr.m01.say_goodbye")!;
    const last = guide.practiceSteps.length - 1;
    const goals = guide.practiceSteps.map((_, index) => index).filter((index) => index !== last);
    const history = [assistant({ stage: "twist", goalsMet: goals }), user("Toi aussi, bonne journée !")];
    const note = buildLessonStateNote(analyzeLessonHistory(history), guide);
    expect(note).toContain(`Next goal "${guide.practiceSteps[last]}" needs your character to go first`);
  });

  it("rejects asking the learner to wish the character something", () => {
    const wishBack = turn({ prompt: { text: "Je te souhaite une belle journée ! Et toi, tu me souhaites aussi une bonne journée ?", meaning: "Have a nice day! And you, do you wish me a good day too?" } });
    expect(turnProblem(wishBack, "Sally")).toContain("gives its own wish");
  });

  it("drops a sentence that replays the opener", () => {
    const raw = JSON.stringify(turn({ prompt: { text: "Merci pour ce café ! Tu pars où maintenant ?", meaning: "Thanks for the coffee! Where are you off to now?" } }));
    const parsed = parseTutorReply(raw, { lastUserMessage: "Merci, c'était sympa.", earlierLines: ["Merci pour ce café, c'était super sympa !"] }).turn!;
    expect(parsed.prompt).toEqual({ text: "Tu pars où maintenant ?", meaning: "Where are you off to now?" });
  });
});

describe("the completion recap stays short", () => {
  it("caps feedback at 3 sentences and about 40 words", () => {
    const long = "You can now say goodbye, thank someone, wish them a good day, and return the wish. You used “À bientôt !”, “Bonne journée !” and “Merci, toi aussi !”. Remember “bonne journée”. Use “Bonjour” when arriving and “Bonne journée” when leaving.";
    const capped = capFeedback(long);
    expect(capped.split(/(?<=[.!?])\s+/).length).toBeLessThanOrEqual(3);
    expect(capped.split(/\s+/).length).toBeLessThanOrEqual(40);
    expect(capped.startsWith("You can now say goodbye")).toBe(true);
  });

  it("applies to the closing typed reply", () => {
    const raw = JSON.stringify(turn({
      stage: "recap", goalsMet: [0, 1, 2, 3], lessonComplete: true,
      feedback: "You can now ask a name. You used “¿Cómo te llamas?” and “Encantado”. The fix was leaving out “es”. Use “usted” with strangers. Great work today.",
      prompt: { text: "¡Encantada, Sonny! ¡Hasta luego!", meaning: "Nice to meet you, Sonny! See you later!" },
    }));
    const parsed = parseTutorReply(raw, {
      stepCount: 4, previousGoals: [0, 1, 2], previousStage: "twist", stageReplies: 2, learnerTurns: 6,
      lastUserMessage: "Me llamo Sonny. ¡Encantado!", earlierFeedback: [], holdGoalsOnCorrection: true,
    }).turn!;
    expect(parsed.lessonComplete).toBe(true);
    expect(parsed.feedback).toBe("You can now ask a name. You used “¿Cómo te llamas?” and “Encantado”. The fix was leaving out “es”.");
  });

  it("states the recap limit in the typed prompt", () => {
    expect(buildTextTutorInstructions(lessonInput)).toContain("max 3 short sentences, 40 words");
  });
});

describe("typed-chat review fixes", () => {
  it("does not treat ordinary advice about meeting someone new as a cast change", async () => {
    const { NEW_PERSON } = await import("./tutor-chat.js");
    expect(NEW_PERSON.test("Use “Enchanté” when you meet someone new.")).toBe(false);
    expect(NEW_PERSON.test("A new person joins you: Camille, a student your age.")).toBe(true);
  });

  it("does not waste a retry on a twist the app forces while the learner asked something", async () => {
    const { castProblem } = await import("./tutor-chat.js");
    const turn = { feedback: "Nice.", correction: null, phrase: null, prompt: { text: "Me llamo Lucía. ¡Uy, se acabó el aceite!", meaning: "" }, stage: "twist", goalsMet: [0], lessonComplete: false } as never;
    const ctx = { tutorName: "Lucía", previousStage: "expand", previousGoals: [0], stepCount: 4, learnerAsked: true, lastUser: "¿Cómo te llamas?", earlierFeedback: [], twistForced: true } as never;
    expect(castProblem(turn, ctx)).toBeNull();
  });

  it("rejects a farewell on a reply whose goals the app holds for a correction", async () => {
    const { heldCloseProblem } = await import("./tutor-chat.js");
    const turn = { feedback: "", correction: { yourText: "Bon journée", better: "Bonne journée", why: "" }, phrase: null, prompt: { text: "Au revoir !", meaning: "" }, lessonComplete: false } as never;
    expect(heldCloseProblem(turn, true)).toContain("lessonComplete false");
    expect(heldCloseProblem(turn, false)).toBeNull();
  });

  it("credits goals on a recap-check pass with a small-slip correction", async () => {
    const { sanitizeTutorTurn } = await import("./tutor-chat.js");
    const raw = { feedback: "Well done.", correction: { yourText: "Je m'apelle Paul", better: "Je m'appelle Paul", why: "Two p's in appelle." }, phrase: null, prompt: { text: "Enchantée !", meaning: "Nice to meet you!" }, stage: "recap", goalsMet: [0, 1, 2], lessonComplete: true } as never;
    const base = { stepCount: 3, previousGoals: [0, 1], lastUserMessage: "Je m'apelle Paul", targetAttempt: true, holdGoalsOnCorrection: true, stageReplies: 1, learnerTurns: 7 };
    expect(sanitizeTutorTurn(raw, { ...base, previousStage: "recap" }).goalsMet).toEqual([0, 1, 2]);
    expect(sanitizeTutorTurn(raw, { ...base, previousStage: "expand" }).goalsMet).toEqual([0, 1]);
  });
});
