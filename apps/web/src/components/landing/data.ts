import type { LangCode } from "@/components/app";

/*
 * Landing copy that is specific to each tutor. Lesson titles, phrases and
 * settings come from the real catalog (content/tracks/* and the lesson
 * guides in @language-tutor/contracts). Nothing here is a statistic.
 */

export const LANGS: LangCode[] = ["fr", "de", "es"];

/** The hero demo: lesson 1 of Elementary (A2), "Order a drink politely". */
export interface DemoScript {
  lessonTitle: string;
  setting: string;
  role: string;
  open: { text: string; meaning: string };
  learner: string;
  note: { lead: string; body: string };
  fix: { original: string; better: string };
  phrase: { text: string; meaning: string };
  next: { text: string; meaning: string };
}

export const DEMOS: Record<LangCode, DemoScript> = {
  fr: {
    lessonTitle: "Order a drink politely",
    setting: "An espresso bar near Place Bellecour, Lyon",
    role: "Sally is the barista. You order.",
    open: {
      text: "Bonjour ! Qu’est-ce que je vous sers ?",
      meaning: "Hello! What can I get you?",
    },
    learner: "Je veux un café.",
    note: {
      lead: "Je veux",
      body: " gets you a coffee, but it sounds blunt at a counter. Je voudrais is the polite way to ask.",
    },
    fix: { original: "Je veux un café.", better: "Je voudrais un café." },
    phrase: { text: "C’est tout, merci !", meaning: "That’s all, thank you!" },
    next: {
      text: "Très bien. Sur place ou à emporter ?",
      meaning: "Very good. For here or to go?",
    },
  },
  de: {
    lessonTitle: "Order a drink politely",
    setting: "A specialty coffee bar in Berlin-Mitte",
    role: "Lukas is behind the counter. You order.",
    open: { text: "Hallo! Was darf es sein?", meaning: "Hello! What can I get you?" },
    learner: "Ein Kaffee, bitte.",
    note: {
      lead: "Kaffee",
      body: " is masculine, and here it’s the thing you’re ordering, so ein becomes einen.",
    },
    fix: { original: "Ein Kaffee, bitte.", better: "Einen Kaffee, bitte." },
    phrase: { text: "Das war’s, danke!", meaning: "That’s all, thanks!" },
    next: {
      text: "Gern! Zum Hiertrinken oder zum Mitnehmen?",
      meaning: "Gladly! To drink here or to go?",
    },
  },
  es: {
    lessonTitle: "Order a drink politely",
    setting: "A morning coffee bar in Madrid",
    role: "Lucía is at the bar. You order.",
    open: { text: "¡Buenos días! ¿Qué le pongo?", meaning: "Good morning! What can I get you?" },
    learner: "Quiero un café con leche.",
    note: {
      lead: "Quiero",
      body: " is clear, just very direct. In a Madrid bar, ¿Me pone…? sounds like a local.",
    },
    fix: {
      original: "Quiero un café con leche.",
      better: "¿Me pone un café con leche, por favor?",
    },
    phrase: { text: "Nada más, gracias.", meaning: "Nothing else, thank you." },
    next: {
      text: "Perfecto. ¿Para tomar aquí o para llevar?",
      meaning: "Perfect. For here or to go?",
    },
  },
};

/** Tutor cards: one line about how each tutor coaches, plus a phrase from the course. */
export const TUTOR_CARDS: Record<
  LangCode,
  { line: string; phrase: { text: string; meaning: string } }
> = {
  fr: {
    line: "Will remind you, kindly, that je voudrais beats je veux at any counter.",
    phrase: {
      text: "« Qu’est-ce que vous recommandez ? »",
      meaning: "What do you recommend?",
    },
  },
  de: {
    line: "Explains why ein turns into einen, one case at a time.",
    phrase: { text: "„Wie viel kostet das?“", meaning: "How much does that cost?" },
  },
  es: {
    line: "Orders the way Madrid does, and tells you what changes in Latin America.",
    phrase: {
      text: "«¿Puede repetirlo más despacio?»",
      meaning: "Could you repeat that more slowly?",
    },
  },
};

/** The three modules of every course (same lesson titles in each language). */
export interface ModuleInfo {
  number: 1 | 2 | 3;
  level: string;
  summary: string;
  lessons: string[];
  /** The last lesson's phrase, per language. */
  capstone: Record<LangCode, { text: string; meaning: string }>;
}

export const MODULES: ModuleInfo[] = [
  {
    number: 1,
    level: "Beginner · A1",
    summary: "Hello, names, how you are and where you’re from.",
    lessons: [
      "Say hello",
      "Say your name",
      "Ask someone’s name",
      "Ask how someone is",
      "Reply how you are",
      "Say where you’re from",
      "Ask where someone is from",
      "Say which language you speak",
      "Say goodbye",
      "Meet someone",
    ],
    capstone: {
      fr: { text: "Bonjour ! Je m’appelle Alex. Et toi ?", meaning: "Hello! My name is Alex. And you?" },
      de: { text: "Hallo! Ich heiße Alex. Und du?", meaning: "Hello! My name is Alex. And you?" },
      es: { text: "¡Hola! Me llamo Alex. ¿Y tú?", meaning: "Hello! My name is Alex. And you?" },
    },
  },
  {
    number: 2,
    level: "Elementary · A2",
    summary: "A café from start to finish: ordering, prices, the menu and paying.",
    lessons: [
      "Order a drink politely",
      "Ask for the price",
      "Ask to see the menu",
      "Ask for a recommendation",
      "Ask for a different size",
      "Check an ingredient",
      "Choose between two drinks",
      "Say where you’ll have your order",
      "Ask to pay by card",
      "Complete a café role-play",
    ],
    capstone: {
      fr: { text: "L’addition, s’il vous plaît.", meaning: "The bill, please." },
      de: { text: "Die Rechnung, bitte.", meaning: "The bill, please." },
      es: { text: "La cuenta, por favor.", meaning: "The bill, please." },
    },
  },
  {
    number: 3,
    level: "Intermediate · B1",
    summary: "Travel going wrong: lost bags, missed trains and changed plans.",
    lessons: [
      "Describe a problem and ask for help",
      "Ask someone to repeat more slowly",
      "Clarify a misunderstanding",
      "Explain why you missed a connection",
      "Ask about the next departure",
      "Compare two alternatives",
      "Ask whether your ticket is valid",
      "Request a change politely",
      "Repeat the new plan back to confirm",
      "Complete a travel role-play",
    ],
    capstone: {
      fr: { text: "J’ai raté mon train. Je peux prendre le suivant ?", meaning: "I missed my train. Can I take the next one?" },
      de: { text: "Ich habe meinen Zug verpasst. Kann ich den nächsten nehmen?", meaning: "I missed my train. Can I take the next one?" },
      es: { text: "He perdido mi tren. ¿Puedo tomar el siguiente?", meaning: "I missed my train. Can I take the next one?" },
    },
  },
];

export const LESSONS_PER_COURSE = MODULES.reduce((n, m) => n + m.lessons.length, 0);
export const TOTAL_LESSONS = LESSONS_PER_COURSE * LANGS.length;

/** Same four steps as the lesson overview page; shown with a real lesson. */
export interface StepsLesson {
  slug: LangCode;
  tutorName: string;
  title: string;
  minutes: number;
  setting: string;
  brief: string;
  goals: string[];
  opener: { text: string; meaning: string };
  keyPhrases: { phrase: string; meaning: string }[];
}
