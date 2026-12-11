import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TRACKS_DIR = join(ROOT, "content", "tracks");
const MEDIA_DIR = join(ROOT, "content", "media");

type TrackSlug = "fr" | "de" | "es";

interface CurriculumRow {
  moduleNumber: 1 | 2 | 3;
  position: number;
  slug: string;
  title: string;
  objective: string;
  englishMeaning: string;
  fr: {
    phrase: string;
    cue: string;
    opener: string;
    variants: string[];
    retryHint: string;
    rubric: string;
    feedback?: string;
    /** Per-language override when the English meaning names language-specific details (e.g. a city). */
    englishMeaning?: string;
  };
  de: {
    phrase: string;
    cue: string;
    opener: string;
    variants: string[];
    retryHint: string;
    rubric: string;
    feedback?: string;
    /** Per-language override when the English meaning names language-specific details (e.g. a city). */
    englishMeaning?: string;
  };
  es: {
    phrase: string;
    cue: string;
    opener: string;
    variants: string[];
    retryHint: string;
    rubric: string;
    feedback?: string;
    /** Per-language override when the English meaning names language-specific details (e.g. a city). */
    englishMeaning?: string;
  };
}

const ROWS: CurriculumRow[] = [
  // Module 1: Beginner (1..10)
  {
    moduleNumber: 1,
    position: 1,
    slug: "hello",
    title: "Say hello",
    objective: "Greet the tutor",
    englishMeaning: "Hello!",
    fr: {
      phrase: "Bonjour !",
      cue: "bohn-ZHOOR",
      opener: "Bonjour !",
      variants: ["Bonjour", "Salut", "Bonsoir"],
      retryHint: "Try saying bonjour, then repeat the phrase once.",
      rubric:
        "Hear a recognizable French greeting. Accept bonjour and appropriate equivalents such as salut. If a learner says hello in English, model bonjour and invite another try. Acknowledgments and silence do not meet the tutor's criterion.",
      feedback: "Nice. Try saying the two parts together: bon-jour.",
    },
    de: {
      phrase: "Hallo!",
      cue: "HAH-loh",
      opener: "Hallo!",
      variants: ["Hallo", "Guten Tag", "Hi"],
      retryHint: "Try saying Hallo with a clear 'ah' sound.",
      rubric:
        "Hear a recognizable German greeting such as Hallo or Guten Tag. Do not accept English hello, silence, or filler.",
      feedback: "Great start. Keep the 'a' open: HAH-loh.",
    },
    es: {
      phrase: "¡Hola!",
      cue: "OH-lah",
      opener: "¡Hola!",
      variants: ["Hola", "Buenos días", "Buenas tardes"],
      retryHint: "Try saying Hola — remember the 'h' is silent.",
      rubric:
        "Hear a recognizable Spanish greeting such as Hola or Buenos días. Do not accept English hello, silence, or filler.",
      feedback: "Nice! Keep the h completely silent: OH-lah.",
    },
  },
  {
    moduleNumber: 1,
    position: 2,
    slug: "say_name",
    title: "Say your name",
    objective: "State your name",
    englishMeaning: "My name is Alex.",
    fr: {
      phrase: "Je m’appelle Alex.",
      cue: "zhuh mah-PEL Alex",
      opener: "Bonsoir ! Je m’appelle Sally. Et toi ?",
      variants: ["Je m'appelle", "Moi c'est", "Je suis"],
      retryHint: "Say 'Je m’appelle' followed by your name.",
      rubric:
        "Hear the learner introduce themselves in French using Je m'appelle <name> or Moi c'est <name>.",
    },
    de: {
      phrase: "Ich heiße Alex.",
      cue: "ikh HIGH-seh Alex",
      opener: "Hallo! Ich heiße Lukas. Und du?",
      variants: ["Ich heiße", "Ich bin", "Mein Name ist"],
      retryHint: "Say 'Ich heiße' followed by your name.",
      rubric:
        "Hear the learner introduce themselves in German using Ich heiße <name>, Ich bin <name>, or Mein Name ist <name>.",
    },
    es: {
      phrase: "Me llamo Alex.",
      cue: "meh YAH-moh Alex",
      opener: "¡Hola! Me llamo Lucía. ¿Y tú?",
      variants: ["Me llamo", "Soy", "Mi nombre es"],
      retryHint: "Say 'Me llamo' followed by your name.",
      rubric:
        "Hear the learner introduce themselves in Spanish using Me llamo <name>, Soy <name>, or Mi nombre es <name>.",
    },
  },
  {
    moduleNumber: 1,
    position: 3,
    slug: "ask_name",
    title: "Ask someone’s name",
    objective: "Ask the tutor’s name",
    englishMeaning: "What is your name?",
    fr: {
      phrase: "Comment tu t’appelles ?",
      cue: "koh-MAHN tü tah-PEL",
      opener: "Bonjour ! Tu veux connaître mon prénom ? Demande-moi !",
      variants: ["Comment tu t'appelles", "Comment vous appelez-vous", "Tu t'appelles comment"],
      retryHint: "Try asking: Comment tu t’appelles ?",
      rubric: "Hear the learner ask the tutor's name in French.",
    },
    de: {
      phrase: "Wie heißt du?",
      cue: "vee HIGHST doo",
      opener: "Hallo! Frag mich gern nach meinem Namen.",
      variants: ["Wie heißt du", "Wie heißen Sie", "Wie ist dein Name"],
      retryHint: "Try asking: Wie heißt du?",
      rubric: "Hear the learner ask the tutor's name in German.",
    },
    es: {
      phrase: "¿Cómo te llamas?",
      cue: "KOH-moh teh YAH-mahs",
      opener: "¡Hola! Pregúntame cómo me llamo.",
      variants: ["Cómo te llamas", "Cómo se llama", "Cuál es tu nombre"],
      retryHint: "Try asking: ¿Cómo te llamas?",
      rubric: "Hear the learner ask the tutor's name in Spanish.",
    },
  },
  {
    moduleNumber: 1,
    position: 4,
    slug: "ask_how_they_are",
    title: "Ask how someone is",
    objective: "Ask how the tutor is",
    englishMeaning: "How are you?",
    fr: {
      phrase: "Ça va ?",
      cue: "sah VAH",
      opener: "Salut ! Demande-moi comment je vais.",
      variants: ["Ça va", "Comment ça va", "Comment vas-tu", "Comment allez-vous"],
      retryHint: "Try a rising tone: Ça va ?",
      rubric: "Hear the learner ask how the tutor is doing in French.",
    },
    de: {
      phrase: "Wie geht’s dir?",
      cue: "vee GAYTS deer",
      opener: "Hallo! Frag mich, wie es mir geht.",
      variants: ["Wie geht's dir", "Wie geht es dir", "Wie geht's", "Wie geht es Ihnen"],
      retryHint: "Try asking: Wie geht’s dir?",
      rubric: "Hear the learner ask how the tutor is doing in German.",
    },
    es: {
      phrase: "¿Cómo estás?",
      cue: "KOH-moh ehs-TAHS",
      opener: "¡Hola! Pregúntame cómo estoy.",
      variants: ["Cómo estás", "Qué tal", "Cómo está"],
      retryHint: "Try asking: ¿Cómo estás?",
      rubric: "Hear the learner ask how the tutor is doing in Spanish.",
    },
  },
  {
    moduleNumber: 1,
    position: 5,
    slug: "reply_how_you_are",
    title: "Reply how you are",
    objective: "Reply when asked how you are",
    englishMeaning: "I’m doing well, thank you.",
    fr: {
      phrase: "Ça va bien, merci.",
      cue: "sah vah byan mehr-SEE",
      opener: "Bonjour ! Ça va ?",
      variants: ["Ça va bien", "Très bien, merci", "Ça va, merci", "Bien, merci"],
      retryHint: "Reply with: Ça va bien, merci.",
      rubric: "Hear a polite French response stating how they are doing.",
    },
    de: {
      phrase: "Mir geht’s gut, danke.",
      cue: "meer gayts goot DAHN-keh",
      opener: "Hallo! Wie geht’s dir?",
      variants: ["Mir geht's gut, danke", "Mir geht es gut", "Gut, danke", "Sehr gut, danke"],
      retryHint: "Reply with: Mir geht’s gut, danke.",
      rubric: "Hear a polite German response stating how they are doing.",
    },
    es: {
      phrase: "Estoy bien, gracias.",
      cue: "ehs-TOY byehn GRAH-syahs",
      opener: "¡Hola! ¿Cómo estás?",
      variants: ["Estoy bien, gracias", "Muy bien, gracias", "Bien, gracias"],
      retryHint: "Reply with: Estoy bien, gracias.",
      rubric: "Hear a polite Spanish response stating how they are doing.",
    },
  },
  {
    moduleNumber: 1,
    position: 6,
    slug: "say_origin",
    title: "Say where you’re from",
    objective: "Say where you’re from",
    englishMeaning: "I’m from London.",
    fr: {
      phrase: "Je viens de Londres.",
      cue: "zhuh vyan duh LOHN-druh",
      opener: "Bonjour ! Tu viens d’où ?",
      variants: ["Je viens de", "Je viens du", "Je viens des", "Je suis de"],
      retryHint: "Say 'Je viens de' plus your city or country.",
      rubric: "Hear the learner say where they are from in French.",
    },
    de: {
      phrase: "Ich komme aus London.",
      cue: "ikh KOM-meh ows LON-don",
      opener: "Hallo! Woher kommst du?",
      variants: ["Ich komme aus", "Ich bin aus"],
      retryHint: "Say 'Ich komme aus' plus your city or country.",
      rubric: "Hear the learner say where they are from in German.",
    },
    es: {
      phrase: "Soy de Londres.",
      cue: "soy deh LOHN-drehs",
      opener: "¡Hola! ¿De dónde eres?",
      variants: ["Soy de", "Vengo de"],
      retryHint: "Say 'Soy de' plus your city or country.",
      rubric: "Hear the learner say where they are from in Spanish.",
    },
  },
  {
    moduleNumber: 1,
    position: 7,
    slug: "ask_origin",
    title: "Ask where someone is from",
    objective: "Ask where someone is from",
    englishMeaning: "Where are you from?",
    fr: {
      phrase: "Tu viens d’où ?",
      cue: "tü vyan doo",
      opener: "J’adore voyager ! Demande-moi d’où je viens.",
      variants: ["Tu viens d'où", "D'où viens-tu", "Vous venez d'où"],
      retryHint: "Try asking: Tu viens d’où ?",
      rubric: "Hear the learner ask where the tutor is from in French.",
    },
    de: {
      phrase: "Woher kommst du?",
      cue: "voh-HAIR komst doo",
      opener: "Ich reise gern! Frag mich, woher ich komme.",
      variants: ["Woher kommst du", "Woher kommen Sie", "Wo kommst du her"],
      retryHint: "Try asking: Woher kommst du?",
      rubric: "Hear the learner ask where the tutor is from in German.",
    },
    es: {
      phrase: "¿De dónde eres?",
      cue: "deh DOHN-deh EH-rehs",
      opener: "¡Me encanta viajar! Pregúntame de dónde soy.",
      variants: ["De dónde eres", "De dónde es", "De dónde vienes"],
      retryHint: "Try asking: ¿De dónde eres?",
      rubric: "Hear the learner ask where the tutor is from in Spanish.",
    },
  },
  {
    moduleNumber: 1,
    position: 8,
    slug: "say_language",
    title: "Say which language you speak",
    objective: "Say which language you speak",
    englishMeaning: "I speak English.",
    fr: {
      phrase: "Je parle anglais.",
      cue: "zhuh parl ahn-GLAY",
      opener: "Quelles langues parles-tu ?",
      variants: ["Je parle anglais", "Je parle français", "Je parle un peu français"],
      retryHint: "Say 'Je parle' followed by a language like anglais or français.",
      rubric: "Hear the learner state a language they speak in French.",
    },
    de: {
      phrase: "Ich spreche Englisch.",
      cue: "ikh SHPREH-kheh ENG-lish",
      opener: "Welche Sprachen sprichst du?",
      variants: ["Ich spreche Englisch", "Ich spreche Deutsch", "Ich spreche ein bisschen Deutsch"],
      retryHint: "Say 'Ich spreche' followed by Englisch or Deutsch.",
      rubric: "Hear the learner state a language they speak in German.",
    },
    es: {
      phrase: "Hablo inglés.",
      cue: "AH-bloh een-GLEHS",
      opener: "¿Qué idiomas hablas?",
      variants: ["Hablo inglés", "Hablo español", "Hablo un poco de español"],
      retryHint: "Say 'Hablo' followed by inglés or español.",
      rubric: "Hear the learner state a language they speak in Spanish.",
    },
  },
  {
    moduleNumber: 1,
    position: 9,
    slug: "say_goodbye",
    title: "Say goodbye",
    objective: "Say goodbye",
    englishMeaning: "Goodbye!",
    fr: {
      phrase: "Au revoir !",
      cue: "oh ruh-VWAHR",
      opener: "Merci pour cette conversation ! À bientôt !",
      variants: ["Au revoir", "À bientôt", "Salut", "Bonne journée"],
      retryHint: "Try saying: Au revoir !",
      rubric: "Hear a recognizable French farewell.",
    },
    de: {
      phrase: "Tschüss!",
      cue: "chüss",
      opener: "Danke für das Gespräch! Bis bald!",
      variants: ["Tschüss", "Auf Wiedersehen", "Bis bald", "Ciao"],
      retryHint: "Try saying: Tschüss!",
      rubric: "Hear a recognizable German farewell.",
    },
    es: {
      phrase: "¡Hasta luego!",
      cue: "AHS-tah LWEH-goh",
      opener: "¡Gracias por hablar conmigo! ¡Nos vemos!",
      variants: ["Hasta luego", "Adiós", "Nos vemos", "Chao"],
      retryHint: "Try saying: ¡Hasta luego!",
      rubric: "Hear a recognizable Spanish farewell.",
    },
  },
  {
    moduleNumber: 1,
    position: 10,
    slug: "meet_someone",
    title: "Meet someone",
    objective: "Greet, introduce yourself, and ask a question",
    englishMeaning: "Hello! My name is Alex. And you?",
    fr: {
      phrase: "Bonjour ! Je m’appelle Alex. Et toi ?",
      cue: "bohn-ZHOOR, zhuh mah-PEL Alex, ay twah",
      opener: "Bonjour ! On ne se connaît pas encore.",
      variants: ["Bonjour, je m'appelle", "Salut, je m'appelle", "Et toi", "Comment tu t'appelles"],
      retryHint: "Combine a greeting, 'Je m’appelle ...', and a question like 'Et toi ?'.",
      rubric:
        "Capstone: Hear the learner greet, introduce themselves, and ask a follow-up question in French.",
    },
    de: {
      phrase: "Hallo! Ich heiße Alex. Und du?",
      cue: "HAH-loh, ikh HIGH-seh Alex, oont doo",
      opener: "Hallo! Wir kennen uns noch nicht.",
      variants: ["Hallo, ich heiße", "Und du", "Wie heißt du"],
      retryHint: "Combine Hallo, 'Ich heiße ...', and 'Und du?' or 'Wie heißt du?'.",
      rubric:
        "Capstone: Hear the learner greet, introduce themselves, and ask a follow-up question in German.",
    },
    es: {
      phrase: "¡Hola! Me llamo Alex. ¿Y tú?",
      cue: "OH-lah, meh YAH-moh Alex, ee too",
      opener: "¡Hola! Todavía no nos conocemos.",
      variants: ["Hola, me llamo", "Y tú", "Cómo te llamas"],
      retryHint: "Combine ¡Hola!, 'Me llamo ...', and '¿Y tú?' or '¿Cómo te llamas?'.",
      rubric:
        "Capstone: Hear the learner greet, introduce themselves, and ask a follow-up question in Spanish.",
    },
  },

  // Module 2: Intermediate — Café (1..10)
  {
    moduleNumber: 2,
    position: 1,
    slug: "order_drink",
    title: "Order a drink politely",
    objective: "Order a drink politely",
    englishMeaning: "A coffee, please.",
    fr: {
      phrase: "Un café, s’il vous plaît.",
      cue: "uhn kah-FAY seel voo PLAY",
      opener: "Bonjour ! Qu’est-ce que je vous sers ?",
      variants: ["Un café, s'il vous plaît", "Je voudrais un café", "Un thé, s'il vous plaît"],
      retryHint: "Order politely using 's’il vous plaît'.",
      rubric: "Hear the learner politely order a drink in French.",
    },
    de: {
      phrase: "Einen Kaffee, bitte.",
      cue: "EYE-nen KAH-feh BIT-teh",
      opener: "Hallo! Was darf es sein?",
      variants: ["Einen Kaffee, bitte", "Ich hätte gern einen Kaffee", "Einen Tee, bitte"],
      retryHint: "Order politely using 'bitte'.",
      rubric: "Hear the learner politely order a drink in German.",
    },
    es: {
      phrase: "Un café, por favor.",
      cue: "oon kah-FEH por fah-BOR",
      opener: "¡Hola! ¿Qué le pongo?",
      variants: ["Un café, por favor", "Quisiera un café", "Un té, por favor"],
      retryHint: "Order politely using 'por favor'.",
      rubric: "Hear the learner politely order a drink in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 2,
    slug: "ask_price",
    title: "Ask for the price",
    objective: "Ask for the price",
    englishMeaning: "How much does that cost?",
    fr: {
      phrase: "Ça coûte combien ?",
      cue: "sah koot kohm-BYAN",
      opener: "Voici notre croissant du jour !",
      variants: ["Ça coûte combien", "C'est combien", "Combien coûte"],
      retryHint: "Ask: Ça coûte combien ?",
      rubric: "Hear the learner ask for the price in French.",
    },
    de: {
      phrase: "Wie viel kostet das?",
      cue: "vee feel KOS-tet dahs",
      opener: "Hier ist unser frisches Croissant!",
      variants: ["Wie viel kostet das", "Was kostet das"],
      retryHint: "Ask: Wie viel kostet das?",
      rubric: "Hear the learner ask for the price in German.",
    },
    es: {
      phrase: "¿Cuánto cuesta?",
      cue: "KWAHN-toh KWEHS-tah",
      opener: "¡Aquí tiene nuestro cruasán recién hecho!",
      variants: ["Cuánto cuesta", "Cuánto es", "Qué precio tiene"],
      retryHint: "Ask: ¿Cuánto cuesta?",
      rubric: "Hear the learner ask for the price in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 3,
    slug: "ask_menu",
    title: "Ask to see the menu",
    objective: "Ask to see the menu",
    englishMeaning: "Do you have a menu?",
    fr: {
      phrase: "Vous avez un menu ?",
      cue: "voo zah-VAY uhn muh-NÜ",
      opener: "Bienvenue au café ! Je peux vous aider ?",
      variants: ["Vous avez un menu", "Vous avez la carte", "Je peux voir le menu"],
      retryHint: "Ask: Vous avez un menu ? or Vous avez la carte ?",
      rubric: "Hear the learner ask for the menu in French.",
    },
    de: {
      phrase: "Haben Sie eine Speisekarte?",
      cue: "HAH-ben zee EYE-neh SHPY-zeh-kar-teh",
      opener: "Willkommen im Café! Kann ich Ihnen helfen?",
      variants: ["Haben Sie eine Speisekarte", "Kann ich die Karte sehen", "Die Speisekarte, bitte"],
      retryHint: "Ask: Haben Sie eine Speisekarte?",
      rubric: "Hear the learner ask for the menu in German.",
    },
    es: {
      phrase: "¿Tiene un menú?",
      cue: "TYEH-neh oon meh-NOO",
      opener: "¡Bienvenido al café! ¿En qué puedo ayudarle?",
      variants: ["Tiene un menú", "Tiene la carta", "Puedo ver el menú"],
      retryHint: "Ask: ¿Tiene un menú? or ¿Tiene la carta?",
      rubric: "Hear the learner ask for the menu in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 4,
    slug: "ask_recommendation",
    title: "Ask for a recommendation",
    objective: "Ask for a recommendation",
    englishMeaning: "What do you recommend?",
    fr: {
      phrase: "Qu’est-ce que vous recommandez ?",
      cue: "kehs kuh voo ruh-koh-mahn-DAY",
      opener: "Nous avons plusieurs spécialités aujourd’hui.",
      variants: ["Qu'est-ce que vous recommandez", "Vous recommandez quoi", "Que me conseillez-vous"],
      retryHint: "Ask: Qu’est-ce que vous recommandez ?",
      rubric: "Hear the learner ask for a recommendation in French.",
    },
    de: {
      phrase: "Was empfehlen Sie?",
      cue: "vahs emp-FAY-len zee",
      opener: "Wir haben heute viele Spezialitäten.",
      variants: ["Was empfehlen Sie", "Was können Sie empfehlen"],
      retryHint: "Ask: Was empfehlen Sie?",
      rubric: "Hear the learner ask for a recommendation in German.",
    },
    es: {
      phrase: "¿Qué recomienda?",
      cue: "keh reh-koh-MYEHN-dah",
      opener: "Hoy tenemos varias especialidades de la casa.",
      variants: ["Qué recomienda", "Qué me recomienda", "Qué sugiere"],
      retryHint: "Ask: ¿Qué recomienda?",
      rubric: "Hear the learner ask for a recommendation in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 5,
    slug: "ask_different_size",
    title: "Ask for a different size",
    objective: "Ask for a different size",
    englishMeaning: "Do you have a smaller size?",
    fr: {
      phrase: "Vous avez une taille plus petite ?",
      cue: "voo zah-VAY ün tye plü puh-TEET",
      opener: "Voici un grand café.",
      variants: ["Vous avez une taille plus petite", "En plus petit", "Une plus petite taille"],
      retryHint: "Ask: Vous avez une taille plus petite ?",
      rubric: "Hear the learner request a smaller or different size in French.",
    },
    de: {
      phrase: "Haben Sie eine kleinere Größe?",
      cue: "HAH-ben zee EYE-neh KLY-neh-reh GRUR-seh",
      opener: "Hier ist ein großer Kaffee.",
      variants: ["Haben Sie eine kleinere Größe", "Geht das kleiner", "Eine Nummer kleiner"],
      retryHint: "Ask: Haben Sie eine kleinere Größe?",
      rubric: "Hear the learner request a smaller or different size in German.",
    },
    es: {
      phrase: "¿Tiene un tamaño más pequeño?",
      cue: "TYEH-neh oon tah-MAH-nyoh mahs peh-KEH-nyoh",
      opener: "Aquí tiene el tamaño grande.",
      variants: ["Tiene un tamaño más pequeño", "Más pequeño, por favor", "Tiene una talla más pequeña"],
      retryHint: "Ask: ¿Tiene un tamaño más pequeño? (tamaño is the word for drink sizes; talla is for clothes)",
      rubric: "Hear the learner request a smaller or different size in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 6,
    slug: "check_ingredient",
    title: "Check an ingredient",
    objective: "Check an ingredient",
    englishMeaning: "Is there milk in it?",
    fr: {
      phrase: "Il y a du lait dedans ?",
      cue: "eel yah dü lay duh-DAHN",
      opener: "Je peux vous préparer notre boisson maison.",
      variants: ["Il y a du lait dedans", "Est-ce qu'il y a du lait", "Ça contient du lait"],
      retryHint: "Ask: Il y a du lait dedans ?",
      rubric: "Hear the learner check for an ingredient in French.",
    },
    de: {
      phrase: "Ist da Milch drin?",
      cue: "ist dah milkh drin",
      opener: "Ich mache Ihnen gern unser Hausgetränk.",
      variants: ["Ist da Milch drin", "Enthält das Milch", "Ist Milch darin"],
      retryHint: "Ask: Ist da Milch drin?",
      rubric: "Hear the learner check for an ingredient in German.",
    },
    es: {
      phrase: "¿Lleva leche?",
      cue: "YEH-bah LEH-cheh",
      opener: "Le preparo nuestra bebida especial de la casa.",
      variants: ["Lleva leche", "Tiene leche", "Contiene leche"],
      retryHint: "Ask: ¿Lleva leche?",
      rubric: "Hear the learner check for an ingredient in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 7,
    slug: "choose_drink",
    title: "Choose between two drinks",
    objective: "Choose between two drinks",
    englishMeaning: "I prefer tea.",
    fr: {
      phrase: "Je préfère le thé.",
      cue: "zhuh pray-FAIR luh tay",
      opener: "Vous préférez le café ou le thé ?",
      variants: ["Je préfère le thé", "Je préfère le café", "Je prends le thé"],
      retryHint: "Say: Je préfère le thé.",
      rubric: "Hear the learner state a preference between drinks in French.",
    },
    de: {
      phrase: "Ich nehme lieber Tee.",
      cue: "ikh NAY-meh LEE-ber tay",
      opener: "Möchten Sie lieber Kaffee oder Tee?",
      variants: ["Ich nehme lieber Tee", "Ich nehme lieber Kaffee", "Lieber Tee, bitte"],
      retryHint: "Say: Ich nehme lieber Tee.",
      rubric: "Hear the learner state a preference between drinks in German.",
    },
    es: {
      phrase: "Prefiero el té.",
      cue: "preh-FYEH-roh ehl teh",
      opener: "¿Prefiere café o té?",
      variants: ["Prefiero el té", "Prefiero el café", "Me quedo con el té"],
      retryHint: "Say: Prefiero el té.",
      rubric: "Hear the learner state a preference between drinks in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 8,
    slug: "where_to_have_order",
    title: "Say where you’ll have your order",
    objective: "Say where you’ll have your order",
    englishMeaning: "For here, please.",
    fr: {
      phrase: "Sur place, s’il vous plaît.",
      cue: "sür plahs seel voo PLAY",
      opener: "C’est sur place ou à emporter ?",
      variants: ["Sur place, s'il vous plaît", "Sur place", "À emporter, s'il vous plaît"],
      retryHint: "Answer: Sur place, s’il vous plaît.",
      rubric: "Hear the learner indicate for-here or to-go in French.",
    },
    de: {
      phrase: "Zum Hiertrinken, bitte.",
      cue: "tsoom HEER-tring-ken BIT-teh",
      opener: "Zum Hiertrinken oder zum Mitnehmen?",
      variants: ["Zum Hiertrinken, bitte", "Hier, bitte", "Zum Mitnehmen, bitte"],
      retryHint: "Answer: Zum Hiertrinken, bitte.",
      rubric: "Hear the learner indicate for-here or to-go in German.",
    },
    es: {
      phrase: "Para tomar aquí, por favor.",
      cue: "PAH-rah toh-MAHR ah-KEE por fah-BOR",
      opener: "¿Es para tomar aquí o para llevar?",
      variants: ["Para tomar aquí, por favor", "Aquí, por favor", "Para llevar, por favor"],
      retryHint: "Answer: Para tomar aquí, por favor.",
      rubric: "Hear the learner indicate for-here or to-go in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 9,
    slug: "pay_by_card",
    title: "Ask to pay by card",
    objective: "Ask to pay by card",
    englishMeaning: "Can I pay by card?",
    fr: {
      phrase: "Je peux payer par carte ?",
      cue: "zhuh puh pay-YAY par kart",
      opener: "Cela fait quatre euros cinquante.",
      variants: ["Je peux payer par carte", "Vous acceptez la carte", "Par carte, s'il vous plaît"],
      retryHint: "Ask: Je peux payer par carte ?",
      rubric: "Hear the learner ask to pay by card in French.",
    },
    de: {
      phrase: "Kann ich mit Karte zahlen?",
      cue: "kahn ikh mit KAR-teh TSAH-len",
      opener: "Das macht vier Euro fünfzig.",
      variants: ["Kann ich mit Karte zahlen", "Geht Kartenzahlung", "Mit Karte, bitte"],
      retryHint: "Ask: Kann ich mit Karte zahlen?",
      rubric: "Hear the learner ask to pay by card in German.",
    },
    es: {
      phrase: "¿Puedo pagar con tarjeta?",
      cue: "PWEH-doh pah-GAR kohn tar-HEH-tah",
      opener: "Son cuatro euros con cincuenta.",
      variants: ["Puedo pagar con tarjeta", "Aceptan tarjeta", "Con tarjeta, por favor"],
      retryHint: "Ask: ¿Puedo pagar con tarjeta?",
      rubric: "Hear the learner ask to pay by card in Spanish.",
    },
  },
  {
    moduleNumber: 2,
    position: 10,
    slug: "cafe_roleplay",
    title: "Complete a café role-play",
    objective: "Order, answer a follow-up, and ask for the bill",
    englishMeaning: "The bill, please.",
    fr: {
      phrase: "L’addition, s’il vous plaît.",
      cue: "lah-dee-SYOHN seel voo PLAY",
      opener: "Bonjour ! Bienvenue au café. Que souhaitez-vous commander ?",
      variants: ["L'addition, s'il vous plaît", "Un café, s'il vous plaît", "Sur place"],
      retryHint: "Order a drink, answer the server's question, then ask: L’addition, s’il vous plaît.",
      rubric:
        "Capstone: Hear the learner order a drink, answer a follow-up (e.g. size or for-here), and ask for the bill in French.",
    },
    de: {
      phrase: "Die Rechnung, bitte.",
      cue: "dee REKH-noong, BIT-teh",
      opener: "Hallo! Willkommen im Café. Was möchten Sie bestellen?",
      variants: ["Die Rechnung, bitte", "Einen Kaffee, bitte", "Zum Hiertrinken"],
      retryHint: "Order a drink, answer the follow-up, then say: Die Rechnung, bitte.",
      rubric:
        "Capstone: Hear the learner order a drink, answer a follow-up, and ask for the bill in German.",
    },
    es: {
      phrase: "La cuenta, por favor.",
      cue: "lah KWEHN-tah por fah-BOR",
      opener: "¡Hola! Bienvenido al café. ¿Qué desea pedir?",
      variants: ["La cuenta, por favor", "Un café, por favor", "Para tomar aquí"],
      retryHint: "Order a drink, answer the follow-up, then say: La cuenta, por favor.",
      rubric:
        "Capstone: Hear the learner order a drink, answer a follow-up, and ask for the bill in Spanish.",
    },
  },

  // Module 3: Advanced — Travel Problem Solving (1..10)
  {
    moduleNumber: 3,
    position: 1,
    slug: "describe_problem",
    title: "Describe a problem and ask for help",
    objective: "Describe a problem and ask for help",
    englishMeaning: "I lost my bag. Can you help me?",
    fr: {
      phrase: "J’ai perdu mon sac. Vous pouvez m’aider ?",
      cue: "zhay pair-DÜ mohn sahk voo poo-VAY may-DAY",
      opener: "Bonjour, bureau d’information. Comment puis-je vous aider ?",
      variants: ["J'ai perdu mon sac", "Vous pouvez m'aider", "Pouvez-vous m'aider"],
      retryHint: "Explain the problem and ask: Vous pouvez m’aider ?",
      rubric: "Hear the learner describe a travel problem and ask for help in French.",
    },
    de: {
      phrase: "Ich habe meine Tasche verloren. Können Sie mir helfen?",
      cue: "ikh HAH-beh MY-neh TAH-sheh fair-LOH-ren KUR-nen zee meer HEL-fen",
      opener: "Guten Tag, Reiseinformation. Wie kann ich Ihnen helfen?",
      variants: ["Ich habe meine Tasche verloren", "Können Sie mir helfen"],
      retryHint: "Explain the problem and ask: Können Sie mir helfen?",
      rubric: "Hear the learner describe a travel problem and ask for help in German.",
    },
    es: {
      phrase: "He perdido mi bolso. ¿Puede ayudarme?",
      cue: "eh pehr-DEE-doh mee BOHL-soh PWEH-deh ah-yoo-DAR-meh",
      opener: "Buenos días, oficina de información. ¿Cómo puedo ayudarle?",
      variants: ["He perdido mi bolso", "Perdí mi bolso", "Puede ayudarme"],
      retryHint: "Explain the problem and ask: ¿Puede ayudarme?",
      rubric: "Hear the learner describe a travel problem and ask for help in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 2,
    slug: "repeat_slowly",
    title: "Ask someone to repeat more slowly",
    objective: "Ask someone to repeat more slowly",
    englishMeaning: "Could you repeat that more slowly?",
    fr: {
      phrase: "Vous pouvez répéter plus lentement ?",
      cue: "voo poo-VAY ray-pay-TAY plü lahnt-MAHN",
      opener: "Le train partira voie quatorze après le changement de quai à dix-sept heures vingt.",
      variants: ["Vous pouvez répéter plus lentement", "Pouvez-vous parler plus lentement", "Répétez plus lentement"],
      retryHint: "Ask: Vous pouvez répéter plus lentement ?",
      rubric: "Hear the learner politely ask the tutor to repeat more slowly in French.",
    },
    de: {
      phrase: "Können Sie das langsamer wiederholen?",
      cue: "KUR-nen zee dahs LAHNG-zah-mer vee-der-HOH-len",
      opener: "Der Zug fährt heute von Gleis vierzehn nach dem Gleiswechsel um siebzehn Uhr zwanzig ab.",
      variants: ["Können Sie das langsamer wiederholen", "Könnten Sie langsamer sprechen"],
      retryHint: "Ask: Können Sie das langsamer wiederholen?",
      rubric: "Hear the learner politely ask the tutor to repeat more slowly in German.",
    },
    es: {
      phrase: "¿Puede repetirlo más despacio?",
      cue: "PWEH-deh reh-peh-TEER-loh mahs dehs-PAH-syoh",
      opener: "El tren saldrá del andén catorce tras el cambio de vía a las diecisiete y veinte.",
      variants: ["Puede repetirlo más despacio", "Puede hablar más despacio", "Repita más despacio"],
      retryHint: "Ask: ¿Puede repetirlo más despacio?",
      rubric: "Hear the learner politely ask the tutor to repeat more slowly in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 3,
    slug: "clarify_misunderstanding",
    title: "Clarify a misunderstanding",
    objective: "Clarify a misunderstanding",
    englishMeaning: "I meant tomorrow morning.",
    fr: {
      phrase: "Je voulais dire demain matin.",
      cue: "zhuh voo-LAY deer duh-MAN mah-TAN",
      opener: "D’accord, je vous réserve donc pour ce soir ?",
      variants: ["Je voulais dire demain matin", "Non, demain matin", "Je parlais de demain matin"],
      retryHint: "Clarify with: Je voulais dire demain matin.",
      rubric: "Hear the learner clarify the misunderstanding in French.",
    },
    de: {
      phrase: "Ich meinte morgen früh.",
      cue: "ikh MINE-teh MOR-gen frü",
      opener: "In Ordnung, dann buche ich für heute Abend?",
      variants: ["Ich meinte morgen früh", "Nein, morgen früh", "Ich meinte morgen Vormittag"],
      retryHint: "Clarify with: Ich meinte morgen früh.",
      rubric: "Hear the learner clarify the misunderstanding in German.",
    },
    es: {
      phrase: "Quería decir mañana por la mañana.",
      cue: "keh-REE-ah deh-SEER mah-NYAH-nah por lah mah-NYAH-nah",
      opener: "Perfecto, ¿entonces reservo para esta noche?",
      variants: ["Quería decir mañana por la mañana", "No, mañana por la mañana"],
      retryHint: "Clarify with: Quería decir mañana por la mañana.",
      rubric: "Hear the learner clarify the misunderstanding in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 4,
    slug: "missed_connection",
    title: "Explain why you missed a connection",
    objective: "Explain why you missed a connection",
    englishMeaning: "I missed my connection because my train was delayed.",
    fr: {
      phrase: "J’ai raté ma correspondance parce que mon train était en retard.",
      cue: "zhay rah-TAY mah koh-rehs-pohn-DAHNS pars kuh mohn tran ay-TAY ahn ruh-TAR",
      opener: "Que s’est-il passé avec votre trajet ?",
      variants: ["J'ai raté ma correspondance", "Mon train était en retard"],
      retryHint: "Explain: J’ai raté ma correspondance parce que mon train était en retard.",
      rubric: "Hear the learner explain they missed a connection due to a delayed train in French.",
    },
    de: {
      phrase: "Ich habe meinen Anschluss verpasst, weil mein Zug Verspätung hatte.",
      cue: "ikh HAH-beh MY-nen AHN-shloos fair-PAHST vile mine tsook fair-SHPAY-toong HAH-teh",
      opener: "Was ist auf Ihrer Reise passiert?",
      variants: ["Ich habe meinen Anschluss verpasst", "Mein Zug hatte Verspätung"],
      retryHint: "Explain: Ich habe meinen Anschluss verpasst, weil mein Zug Verspätung hatte.",
      rubric: "Hear the learner explain they missed a connection due to a delayed train in German.",
    },
    es: {
      phrase: "Perdí mi conexión porque mi tren se retrasó.",
      cue: "pehr-DEE mee koh-nehk-SYOHN POR-keh mee trehn seh reh-trah-SOH",
      opener: "¿Qué ocurrió con su viaje?",
      variants: ["Perdí mi conexión", "Mi tren se retrasó", "He perdido mi conexión"],
      retryHint: "Explain: Perdí mi conexión porque mi tren se retrasó.",
      rubric: "Hear the learner explain they missed a connection due to a delayed train in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 5,
    slug: "next_departure",
    title: "Ask about the next departure",
    objective: "Ask about the next departure",
    englishMeaning: "What time does the next train leave?",
    fr: {
      phrase: "À quelle heure part le prochain train ?",
      cue: "ah kel ur par luh proh-SHAN tran",
      opener: "Je regarde les prochains départs pour vous.",
      variants: ["À quelle heure part le prochain train", "Quand part le prochain train"],
      retryHint: "Ask: À quelle heure part le prochain train ?",
      rubric: "Hear the learner ask about the next train departure in French.",
    },
    de: {
      phrase: "Wann fährt der nächste Zug?",
      cue: "vahn fairt dair NEKH-steh tsook",
      opener: "Ich schaue nach den nächsten Abfahrten für Sie.",
      variants: ["Wann fährt der nächste Zug", "Um wie viel Uhr fährt der nächste Zug"],
      retryHint: "Ask: Wann fährt der nächste Zug?",
      rubric: "Hear the learner ask about the next train departure in German.",
    },
    es: {
      phrase: "¿A qué hora sale el próximo tren?",
      cue: "ah keh OH-rah SAH-leh ehl PROHK-see-moh trehn",
      opener: "Voy a comprobar las próximas salidas para usted.",
      variants: ["A qué hora sale el próximo tren", "Cuándo sale el próximo tren"],
      retryHint: "Ask: ¿A qué hora sale el próximo tren?",
      rubric: "Hear the learner ask about the next train departure in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 6,
    slug: "compare_alternatives",
    title: "Compare two alternatives",
    objective: "Compare two alternatives",
    englishMeaning: "The bus is cheaper, but the train is faster.",
    fr: {
      phrase: "Le bus coûte moins cher, mais le train est plus rapide.",
      cue: "luh büs koot mwan shair may luh tran ay plü rah-PEED",
      opener: "Vous avez le choix entre le bus et le train. Qu’en pensez-vous ?",
      variants: ["Le bus coûte moins cher", "Le train est plus rapide", "Moins cher, mais plus rapide"],
      retryHint: "Compare both: Le bus coûte moins cher, mais le train est plus rapide.",
      rubric: "Hear the learner compare two travel options in French.",
    },
    de: {
      phrase: "Der Bus ist günstiger, aber der Zug ist schneller.",
      cue: "dair boos ist GÜN-stee-ger AH-ber dair tsook ist SHNEL-ler",
      opener: "Sie können den Bus oder den Zug nehmen. Was denken Sie?",
      variants: ["Der Bus ist günstiger", "Der Zug ist schneller", "Billiger, aber schneller"],
      retryHint: "Compare both: Der Bus ist günstiger, aber der Zug ist schneller.",
      rubric: "Hear the learner compare two travel options in German.",
    },
    es: {
      phrase: "El autobús es más barato, pero el tren es más rápido.",
      cue: "ehl ow-toh-BOOS ehs mahs bah-RAH-toh PEH-roh ehl trehn ehs mahs RAH-pee-doh",
      opener: "Tiene la opción del autobús o del tren. ¿Qué opina?",
      variants: ["El autobús es más barato", "El tren es más rápido"],
      retryHint: "Compare both: El autobús es más barato, pero el tren es más rápido.",
      rubric: "Hear the learner compare two travel options in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 7,
    slug: "check_ticket_validity",
    title: "Ask whether your ticket is valid",
    objective: "Ask whether your ticket is valid",
    englishMeaning: "Is my ticket valid for the next train?",
    fr: {
      phrase: "Est-ce que mon billet est valable pour le prochain train ?",
      cue: "ehs kuh mohn bee-YAY ay vah-LAH-bluh poor luh proh-SHAN tran",
      opener: "Le prochain train part dans trente minutes.",
      variants: ["Est-ce que mon billet est valable", "Mon billet fonctionne pour le prochain train"],
      retryHint: "Ask: Est-ce que mon billet est valable pour le prochain train ?",
      rubric: "Hear the learner ask if their ticket is valid for the next train in French.",
    },
    de: {
      phrase: "Gilt meine Fahrkarte auch für den nächsten Zug?",
      cue: "gilt MY-neh FAR-kar-teh owkh für dayn NEKH-sten tsook",
      opener: "Der nächste Zug fährt in dreißig Minuten ab.",
      variants: ["Gilt meine Fahrkarte", "Ist mein Ticket gültig"],
      retryHint: "Ask: Gilt meine Fahrkarte auch für den nächsten Zug?",
      rubric: "Hear the learner ask if their ticket is valid for the next train in German.",
    },
    es: {
      phrase: "¿Mi billete sirve para el próximo tren?",
      cue: "mee bee-YEH-teh SEER-beh PAH-rah ehl PROHK-see-moh trehn",
      opener: "El próximo tren sale dentro de treinta minutos.",
      variants: ["Mi billete sirve para el próximo tren", "Es válido mi billete"],
      retryHint: "Ask: ¿Mi billete sirve para el próximo tren?",
      rubric: "Hear the learner ask if their ticket is valid for the next train in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 8,
    slug: "request_change",
    title: "Request a change politely",
    objective: "Request a change politely",
    englishMeaning: "Could I change my reservation?",
    fr: {
      phrase: "Est-ce que je pourrais changer ma réservation ?",
      cue: "ehs kuh zhuh poo-RAY shahn-ZHAY mah ray-zair-vah-SYOHN",
      opener: "Je vois votre dossier à l’écran. Que souhaitez-vous faire ?",
      variants: ["Est-ce que je pourrais changer ma réservation", "Je voudrais modifier ma réservation"],
      retryHint: "Ask politely: Est-ce que je pourrais changer ma réservation ?",
      rubric: "Hear the learner politely request a reservation change in French.",
    },
    de: {
      phrase: "Könnte ich meine Reservierung ändern?",
      cue: "KURN-teh ikh MY-neh reh-zair-VEE-roong EN-dern",
      opener: "Ich sehe Ihre Buchung auf dem Bildschirm. Was möchten Sie tun?",
      variants: ["Könnte ich meine Reservierung ändern", "Kann ich meine Buchung umbuchen"],
      retryHint: "Ask politely: Könnte ich meine Reservierung ändern?",
      rubric: "Hear the learner politely request a reservation change in German.",
    },
    es: {
      phrase: "¿Podría cambiar mi reserva?",
      cue: "poh-DREE-ah kahm-BYAR mee reh-SEHR-bah",
      opener: "Tengo su reserva en pantalla. ¿Qué le gustaría hacer?",
      variants: ["Podría cambiar mi reserva", "Quisiera modificar mi reserva"],
      retryHint: "Ask politely: ¿Podría cambiar mi reserva?",
      rubric: "Hear the learner politely request a reservation change in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 9,
    slug: "confirm_new_plan",
    title: "Repeat the new plan back to confirm",
    objective: "Repeat the new plan back to confirm",
    englishMeaning: "If I understood correctly, I need to transfer.",
    fr: {
      phrase: "Si j’ai bien compris, je dois changer à Lyon.",
      englishMeaning: "If I understood correctly, I need to transfer in Lyon.",
      cue: "see zhay byan kohm-PREE zhuh dwah shahn-ZHAY ah lyohn",
      opener: "Votre nouveau train part à quinze heures avec une correspondance à Lyon.",
      variants: ["Si j'ai bien compris", "Je dois changer à Lyon", "Donc je change à Lyon"],
      retryHint: "Confirm with: Si j’ai bien compris, je dois changer à Lyon.",
      rubric: "Hear the learner repeat back and confirm the new transfer plan in French.",
    },
    de: {
      phrase: "Wenn ich Sie richtig verstanden habe, muss ich in Köln umsteigen.",
      englishMeaning: "If I understood correctly, I need to transfer in Cologne.",
      cue: "ven ikh zee RIKH-tikh fair-SHTAHN-den HAH-beh moos ikh in kurln OOM-shty-gen",
      opener: "Ihr neuer Zug fährt um fünfzehn Uhr mit Umstieg in Köln.",
      variants: ["Wenn ich Sie richtig verstanden habe", "Ich muss in Köln umsteigen"],
      retryHint: "Confirm with: Wenn ich Sie richtig verstanden habe, muss ich in Köln umsteigen.",
      rubric: "Hear the learner repeat back and confirm the new transfer plan in German.",
    },
    es: {
      phrase: "Si he entendido bien, tengo que hacer transbordo en Madrid.",
      englishMeaning: "If I understood correctly, I need to transfer in Madrid.",
      cue: "see eh ehn-tehn-DEE-doh byehn TEHN-goh keh ah-SEHR trahns-BOR-doh ehn mah-DREED",
      opener: "Su nuevo tren sale a las quince horas con transbordo en Madrid.",
      variants: ["Si he entendido bien", "Tengo que hacer transbordo en Madrid"],
      retryHint: "Confirm with: Si he entendido bien, tengo que hacer transbordo en Madrid.",
      rubric: "Hear the learner repeat back and confirm the new transfer plan in Spanish.",
    },
  },
  {
    moduleNumber: 3,
    position: 10,
    slug: "travel_roleplay",
    title: "Complete a travel role-play",
    objective: "Explain a missed train, handle a follow-up, and confirm an alternative",
    englishMeaning: "I missed my train. Can I take the next one?",
    fr: {
      phrase: "J’ai raté mon train. Je peux prendre le suivant ?",
      cue: "zhay rah-TAY mohn tran zhuh puh PRAHN-druh luh swee-VAHN",
      opener: "Bonjour, guichet SNCF. En quoi puis-je vous aider ?",
      variants: ["J'ai raté mon train", "Je peux prendre le suivant", "Si j'ai bien compris"],
      retryHint:
        "Explain you missed your train, ask about the next one, and confirm the agent's new itinerary.",
      rubric:
        "Capstone: Hear the learner explain a missed train, handle a follow-up question, and confirm the alternative plan in French.",
    },
    de: {
      phrase: "Ich habe meinen Zug verpasst. Kann ich den nächsten nehmen?",
      cue: "ikh HAH-beh MY-nen tsook fair-PAHST kahn ikh dayn NEKH-sten NAY-men",
      opener: "Guten Tag, Reisezentrum. Wie kann ich Ihnen helfen?",
      variants: ["Ich habe meinen Zug verpasst", "Kann ich den nächsten nehmen", "Verstanden"],
      retryHint:
        "Explain you missed your train, ask about taking the next one, and confirm the new itinerary.",
      rubric:
        "Capstone: Hear the learner explain a missed train, handle a follow-up question, and confirm the alternative plan in German.",
    },
    es: {
      phrase: "He perdido mi tren. ¿Puedo tomar el siguiente?",
      cue: "eh pehr-DEE-doh mee trehn PWEH-doh toh-MAR ehl see-GYEHN-teh",
      opener: "Buenos días, atención al viajero. ¿En qué puedo ayudarle?",
      variants: ["He perdido mi tren", "Puedo tomar el siguiente", "Si he entendido bien"],
      retryHint:
        "Explain you missed your train, ask about taking the next one, and confirm the new itinerary.",
      rubric:
        "Capstone: Hear the learner explain a missed train, handle a follow-up question, and confirm the alternative plan in Spanish.",
    },
  },
];

const VOICE_BY_TRACK: Record<TrackSlug, string> = {
  fr: "Eddy (French (France))",
  de: "Anna",
  es: "Eddy (Spanish (Spain))",
};

function synthesizeWav(phrase: string, track: TrackSlug, outPath: string): string {
  mkdirSync(dirname(outPath), { recursive: true });
  execFileSync("say", [
    "-v",
    VOICE_BY_TRACK[track],
    "--data-format=LEI16@22050",
    "--channels=1",
    "-o",
    outPath,
    phrase,
  ]);
  const buf = readFileSync(outPath);
  return createHash("sha256").update(buf).digest("hex");
}

const FORCE_AUDIO = process.argv.includes("--force-audio");

/**
 * Keep the revision number already in the lesson JSON. Seeding never rewrites
 * an existing revision, so a lesson whose text changed gets a bumped number by
 * hand (or by the seed workflow) and regenerating must not reset it to 1.
 */
function existingRevisionNumber(jsonPath: string): number {
  if (!existsSync(jsonPath)) return 1;
  try {
    const prev = JSON.parse(readFileSync(jsonPath, "utf8")) as { revisionNumber?: number };
    return typeof prev.revisionNumber === "number" && prev.revisionNumber >= 1 ? prev.revisionNumber : 1;
  } catch {
    return 1;
  }
}

function reusableAudioSha(jsonPath: string, audioPath: string, phrase: string): string | null {
  if (FORCE_AUDIO || !existsSync(jsonPath) || !existsSync(audioPath)) return null;
  try {
    const prev = JSON.parse(readFileSync(jsonPath, "utf8")) as { examplePhrase?: string };
    if (prev.examplePhrase !== phrase) return null;
    return createHash("sha256").update(readFileSync(audioPath)).digest("hex");
  } catch {
    return null;
  }
}

function main() {
  mkdirSync(TRACKS_DIR, { recursive: true });
  mkdirSync(MEDIA_DIR, { recursive: true });

  const manifest: Record<string, { file: string; sha256: string; bytes: number }> = {};
  let total = 0;

  for (const track of ["fr", "de", "es"] as const) {
    for (const row of ROWS) {
      const lang = row[track];
      const modStr = `m0${row.moduleNumber}`;
      const posStr = String(row.position).padStart(2, "0");
      const lessonKey = `${track}.${modStr}.${row.slug}`;
      const accessTier = row.moduleNumber === 1 && row.position === 1 ? "free" : "pro";

      const relAudio = `content/media/${track}/${lessonKey}.wav`;
      const absAudio = join(ROOT, relAudio);
      const outJson = join(TRACKS_DIR, track, modStr, `${posStr}.json`);
      // Re-synthesize only when the phrase changed (or audio is missing) so unrelated
      // text edits don't churn every WAV checksum. Pass --force-audio to rebuild all.
      const sha256 = reusableAudioSha(outJson, absAudio, lang.phrase) ?? synthesizeWav(lang.phrase, track, absAudio);
      const bytes = readFileSync(absAudio).length;
      manifest[lessonKey] = { file: relAudio, sha256, bytes };

      const record = {
        lessonKey,
        revisionNumber: existingRevisionNumber(outJson),
        trackSlug: track,
        moduleNumber: row.moduleNumber,
        position: row.position,
        accessTier,
        publishState: "published",
        title: row.title,
        objective: row.objective,
        examplePhrase: lang.phrase,
        englishMeaning: lang.englishMeaning ?? row.englishMeaning,
        pronunciationCue: lang.cue,
        referenceAudio: {
          file: relAudio,
          sha256,
          mimeType: "audio/wav",
        },
        tutorConfig: {
          opener: lang.opener,
          acceptableVariants: lang.variants,
          retryHint: lang.retryHint,
          completionRubric: lang.rubric,
          ...(lang.feedback ? { feedbackGuidance: lang.feedback } : {}),
        },
      };

      mkdirSync(dirname(outJson), { recursive: true });
      writeFileSync(outJson, JSON.stringify(record, null, 2) + "\n");
      total++;
    }
  }

  writeFileSync(
    join(MEDIA_DIR, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n"
  );
  console.log(`Generated ${total} lessons and ${total} spoken reference WAV files.`);
}

main();
