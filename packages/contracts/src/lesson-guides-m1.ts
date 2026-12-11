import type { LessonSkillBlueprint } from "./lesson-guide-types.js";

export const MODULE_1_GUIDES: readonly LessonSkillBlueprint[] = [
  {
    skillKey: "m01.hello",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "You just walked into a neighborhood spot and meet your tutor for the first time. Exchange natural greetings for the time of day, react warmly, and kick off a short chat.",
    practiceSteps: [
      "Greet your tutor naturally in the target language",
      "Match casual or polite register to the setting",
      "Respond when your tutor greets you back and asks a simple opener",
      "Keep the opening exchange flowing with a follow-up greeting or question",
    ],
    twistPrompt:
      "After their first greeting, switch the time of day to early evening or ask how their day is going so they adapt their greeting naturally.",
    locales: {
      fr: {
        setting: "A sunny café terrace in Lyon, mid-morning",
        keyPhrases: [
          {
            phrase: "Bonjour !",
            meaning: "Hello! / Good morning!",
            pronunciation: "bohn-ZHOOR",
            register: "core",
            note: "Your universal daytime greeting — polite with strangers, shopkeepers, and friends alike.",
          },
          {
            phrase: "Salut !",
            meaning: "Hi! / Hey!",
            pronunciation: "sah-LÜ",
            register: "casual",
            note: "Warm and relaxed — use with friends, classmates, or peers your age.",
          },
          {
            phrase: "Bonsoir !",
            meaning: "Good evening!",
            pronunciation: "bohn-SWAHR",
            register: "polite",
            note: "Switch from Bonjour to Bonsoir around 5–6 PM.",
          },
          {
            phrase: "Enchanté ! / Enchantée !",
            meaning: "Nice to meet you!",
            pronunciation: "ahn-shahn-TAY",
            register: "follow-up",
            note: "Add a silent extra -e in writing if you identify as female; pronunciation stays identical.",
          },
          {
            phrase: "Comment ça va ?",
            meaning: "How's it going?",
            pronunciation: "koh-mahn sah VAH",
            register: "follow-up",
            note: "The easiest way to turn a greeting into a real conversation.",
          },
        ],
        languageNote: {
          title: "Always open with Bonjour in France",
          explanation:
            "In France, skipping a greeting before asking a question feels abrupt. Starting every interaction with Bonjour (daytime) or Bonsoir (after ~6 PM) immediately signals politeness and warmth.",
          tip: "Soften the 'n' in Bonjour — let the sound resonate gently through your nose rather than tapping your tongue hard on the roof of your mouth.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour ! Bienvenue au café.", translation: "Hello! Welcome to the café." },
          { speaker: "learner", text: "Bonjour Sally ! Comment ça va ?", translation: "Hello Sally! How's it going?" },
          { speaker: "tutor", text: "Très bien, merci ! Et toi, tu passes une bonne journée ?", translation: "Very well, thanks! And you, are you having a good day?" },
          { speaker: "learner", text: "Oui, très bien ! Enchanté !", translation: "Yes, very well! Nice to meet you!" },
        ],
      },
      de: {
        setting: "A cozy corner bakery in Berlin, late morning",
        keyPhrases: [
          {
            phrase: "Hallo!",
            meaning: "Hello!",
            pronunciation: "HAH-loh",
            register: "core",
            note: "Friendly, modern, and works almost everywhere in Germany.",
          },
          {
            phrase: "Guten Tag!",
            meaning: "Good day! / Hello!",
            pronunciation: "GOO-ten tahk",
            register: "polite",
            note: "Polite daytime greeting for shops, offices, or older strangers.",
          },
          {
            phrase: "Guten Morgen!",
            meaning: "Good morning!",
            pronunciation: "GOO-ten MOR-gen",
            register: "polite",
            note: "Used until roughly 11 AM across German-speaking countries.",
          },
          {
            phrase: "Guten Abend!",
            meaning: "Good evening!",
            pronunciation: "GOO-ten AH-bent",
            register: "polite",
            note: "Standard polite greeting from around 6 PM onward.",
          },
          {
            phrase: "Freut mich!",
            meaning: "Nice to meet you!",
            pronunciation: "FROYT mikh",
            register: "follow-up",
            note: "Short, natural follow-up right after saying hello to someone new.",
          },
        ],
        languageNote: {
          title: "Final 'g' sounds like 'k' & regional greetings",
          explanation:
            "In standard German, a 'g' at the end of a word like Tag sounds crisp, closer to 'k' (tahk). You'll also hear Moin in northern Germany and Servus or Grüß Gott in the south and Austria.",
          tip: "Start with Hallo! for peers and Guten Tag! when you want to sound extra polite.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Schön, dass du da bist.", translation: "Hello! Nice that you're here." },
          { speaker: "learner", text: "Hallo Lukas! Guten Morgen!", translation: "Hello Lukas! Good morning!" },
          { speaker: "tutor", text: "Guten Morgen! Alles gut bei dir heute?", translation: "Good morning! Everything good with you today?" },
          { speaker: "learner", text: "Ja, danke! Freut mich!", translation: "Yes, thanks! Nice to meet you!" },
        ],
      },
      es: {
        setting: "A lively neighborhood plaza in Madrid",
        keyPhrases: [
          {
            phrase: "¡Hola!",
            meaning: "Hello!",
            pronunciation: "OH-lah",
            register: "core",
            note: "Universal greeting at any hour — remember the 'h' is completely silent.",
          },
          {
            phrase: "¡Buenos días!",
            meaning: "Good morning!",
            pronunciation: "BWEH-nohs DEE-ahs",
            register: "polite",
            note: "Used all morning until lunchtime (around 2 PM in Spain).",
          },
          {
            phrase: "¡Buenas tardes!",
            meaning: "Good afternoon!",
            pronunciation: "BWEH-nahs TAR-dehs",
            register: "polite",
            note: "Used from lunchtime until sunset.",
          },
          {
            phrase: "¡Buenas noches!",
            meaning: "Good evening! / Good night!",
            pronunciation: "BWEH-nahs NOH-chehs",
            register: "polite",
            note: "Works both as an evening greeting and as a late-night goodbye.",
          },
          {
            phrase: "¡Mucho gusto!",
            meaning: "Nice to meet you!",
            pronunciation: "MOO-choh GOOS-toh",
            register: "follow-up",
            note: "Warm, natural response right after meeting someone new.",
          },
        ],
        languageNote: {
          title: "The silent 'h' and plural greetings",
          explanation:
            "In Spanish, the letter 'h' is always silent, so Hola sounds like 'OH-lah'. Notice also that time-of-day greetings are plural (Buenos días, Buenas tardes), and días is masculine while tardes/noches are feminine.",
          tip: "Pair ¡Hola! with a time-of-day greeting — ¡Hola, buenos días! sounds effortlessly native.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! ¡Buenos días! ¿Qué tal?", translation: "Hello! Good morning! How's it going?" },
          { speaker: "learner", text: "¡Hola Lucía! Buenos días.", translation: "Hello Lucía! Good morning." },
          { speaker: "tutor", text: "¡Encantada de conocerte! ¿Es tu primer día aquí?", translation: "Pleased to meet you! Is it your first day here?" },
          { speaker: "learner", text: "Sí, ¡mucho gusto!", translation: "Yes, nice to meet you!" },
        ],
      },
    },
  },
  {
    skillKey: "m01.say_name",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "You're at a local language meetup introducing yourself to new people. State your name clearly, react to your tutor's name, and keep the introduction moving.",
    practiceSteps: [
      "Introduce yourself with your real name",
      "Try a second casual or polite way to state your name",
      "Respond politely with 'Nice to meet you'",
      "Return the question or add one quick detail",
    ],
    twistPrompt:
      "Ask the learner to spell or repeat their name as if the café is noisy, then invite them to ask yours in return.",
    locales: {
      fr: {
        setting: "An evening language-exchange meetup in Paris",
        keyPhrases: [
          { phrase: "Je m’appelle Alex.", meaning: "My name is Alex.", pronunciation: "zhuh mah-PEL Alex", register: "core", note: "Literally 'I call myself Alex' — swap in your own name. Standard in both casual and formal settings." },
          { phrase: "Moi, c’est…", meaning: "I'm… (casual)", pronunciation: "mwah seh", register: "casual", note: "Very common among friends and at social events." },
          { phrase: "Je suis…", meaning: "I am…", pronunciation: "zhuh swee", register: "polite", note: "Crisp and natural, especially when introducing yourself professionally." },
          { phrase: "Enchanté ! Et toi ?", meaning: "Nice to meet you! And you?", pronunciation: "ahn-shahn-TAY ay twah", register: "follow-up", note: "Hands the conversation right back to your partner." },
        ],
        languageNote: {
          title: "Reflexive 'Je m’appelle' vs. 'Moi, c’est'",
          explanation:
            "French doesn't usually translate 'My name is' word-for-word. Je m’appelle is the gold standard everywhere, while Moi, c’est feels breezy and friendly at meetups.",
          tip: "Blend m' and appelle smoothly into one beat: mah-PEL.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonsoir ! Bienvenue au meetup. Comment tu t’appelles ?", translation: "Good evening! Welcome to the meetup. What's your name?" },
          { speaker: "learner", text: "Bonsoir ! Je m’appelle Alex. Et toi ?", translation: "Good evening! My name is Alex. And you?" },
          { speaker: "tutor", text: "Moi, c’est Sally ! Enchantée, Alex.", translation: "I'm Sally! Nice to meet you, Alex." },
          { speaker: "learner", text: "Enchanté, Sally !", translation: "Nice to meet you, Sally!" },
        ],
      },
      de: {
        setting: "A friendly language café in Munich",
        keyPhrases: [
          { phrase: "Ich heiße Alex.", meaning: "My name is Alex.", pronunciation: "ikh HIGH-seh Alex", register: "core", note: "Most common way to introduce yourself in German — swap in your own name." },
          { phrase: "Ich bin…", meaning: "I am…", pronunciation: "ikh bin", register: "casual", note: "Relaxed and very natural when shaking hands or meeting peers." },
          { phrase: "Mein Name ist…", meaning: "My name is… (formal)", pronunciation: "mine NAH-meh ist", register: "polite", note: "Polite option for hotels, appointments, or business settings." },
          { phrase: "Freut mich! Und du?", meaning: "Nice to meet you! And you?", pronunciation: "FROYT mikh oont doo", register: "follow-up", note: "Keeps the introduction balanced and warm." },
        ],
        languageNote: {
          title: "What is the 'ß' (Eszett) in heiße?",
          explanation:
            "The letter ß is pronounced like a sharp 'ss' after a long vowel or diphthong. In Switzerland it's written 'ss' (heisse), so both spellings are understood everywhere.",
          tip: "Keep the 'ch' in Ich soft — like the 'h' in 'huge' rather than a harsh throat sound.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Schön, dich kennenzulernen. Wie heißt du?", translation: "Hello! Nice to meet you. What's your name?" },
          { speaker: "learner", text: "Hallo! Ich heiße Alex. Und du?", translation: "Hello! My name is Alex. And you?" },
          { speaker: "tutor", text: "Ich bin Lukas! Freut mich sehr, Alex.", translation: "I'm Lukas! Very nice to meet you, Alex." },
          { speaker: "learner", text: "Freut mich auch, Lukas!", translation: "Nice to meet you too, Lukas!" },
        ],
      },
      es: {
        setting: "A tapas-bar meetup in Barcelona",
        keyPhrases: [
          { phrase: "Me llamo Alex.", meaning: "My name is Alex.", pronunciation: "meh YAH-moh Alex", register: "core", note: "Literally 'I call myself Alex' — swap in your own name. Works in every situation." },
          { phrase: "Soy…", meaning: "I am…", pronunciation: "soy", register: "casual", note: "Short, warm, and super common in everyday conversation." },
          { phrase: "Mi nombre es…", meaning: "My name is… (formal)", pronunciation: "mee NOHM-breh ehs", register: "polite", note: "Clear and slightly more formal — great for check-ins or work." },
          { phrase: "¡Mucho gusto! ¿Y tú?", meaning: "Nice to meet you! And you?", pronunciation: "MOO-choh GOOS-toh ee too", register: "follow-up", note: "Invites the other person to share their name." },
        ],
        languageNote: {
          title: "Double 'll' in Me llamo",
          explanation:
            "In most of Spain and Latin America, 'll' sounds like the 'y' in 'yes' (YAH-moh). In Argentina and Uruguay you'll hear a soft 'sh' sound — both are completely standard.",
          tip: "You don't need to say 'Yo me llamo' unless you're emphasizing contrast — Me llamo sounds more natural.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! ¡Bienvenido! ¿Cómo te llamas?", translation: "Hello! Welcome! What's your name?" },
          { speaker: "learner", text: "¡Hola! Me llamo Alex. ¿Y tú?", translation: "Hello! My name is Alex. And you?" },
          { speaker: "tutor", text: "Soy Lucía. ¡Encantada, Alex!", translation: "I'm Lucía. Pleased to meet you, Alex!" },
          { speaker: "learner", text: "¡Mucho gusto, Lucía!", translation: "Nice to meet you, Lucía!" },
        ],
      },
    },
  },
  {
    skillKey: "m01.ask_name",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "Your tutor plays a friendly stranger you strike up a conversation with. Ask your tutor's name naturally (both casually and politely), react to the answer, and share yours.",
    practiceSteps: [
      "Ask your tutor's name casually",
      "Practice the polite version for a stranger or formal setting",
      "React warmly to your tutor's name",
      "Share your own name when asked in return",
    ],
    twistPrompt:
      "Switch roles briefly to a hotel receptionist or older neighbor so the learner tries the polite form too.",
    locales: {
      fr: {
        setting: "Sitting next to someone new at a French bookshop event",
        keyPhrases: [
          { phrase: "Comment tu t’appelles ?", meaning: "What's your name? (casual)", pronunciation: "koh-MAHN tü tah-PEL", register: "core", note: "Everyday spoken French with peers and new friends." },
          { phrase: "Comment vous appelez-vous ?", meaning: "What is your name? (polite)", pronunciation: "koh-MAHN voo zah-play VOO", register: "polite", note: "Polite form using vous — notice the smooth 'z' liaison in vous_appelez." },
          { phrase: "Tu t’appelles comment ?", meaning: "What are you called? (relaxed)", pronunciation: "tü tah-PEL koh-MAHN", register: "casual", note: "Very natural spoken word order in casual conversation." },
          { phrase: "Et toi ? / Et vous ?", meaning: "And you?", pronunciation: "ay twah / ay voo", register: "follow-up", note: "Quick way to bounce the question back." },
        ],
        languageNote: {
          title: "Tu vs. Vous when asking a name",
          explanation:
            "Use tu with peers, kids, and casual social meetups; use vous with older adults, staff, or anyone you want to show respect to. In French, raising your intonation at the end turns a statement into a question.",
          tip: "In spoken French, Comment tu t'appelles ? and Tu t'appelles comment ? are both heard constantly. Sound guide: ü in a cue is the French u — say ee with rounded lips, so tu is tü, never too (that's tout).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour ! On ne s’est pas encore présentés.", translation: "Hello! We haven't introduced ourselves yet." },
          { speaker: "learner", text: "Bonjour ! Comment tu t’appelles ?", translation: "Hello! What's your name?" },
          { speaker: "tutor", text: "Je m’appelle Sally ! Et toi ?", translation: "My name is Sally! And you?" },
          { speaker: "learner", text: "Enchanté Sally ! Moi, c’est Alex.", translation: "Nice to meet you Sally! I'm Alex." },
        ],
      },
      de: {
        setting: "Waiting for a gallery tour to begin in Hamburg",
        keyPhrases: [
          { phrase: "Wie heißt du?", meaning: "What's your name? (casual)", pronunciation: "vee HIGHST doo", register: "core", note: "Standard friendly question for peers." },
          { phrase: "Wie heißen Sie?", meaning: "What is your name? (polite)", pronunciation: "vee HIGH-sen zee", register: "polite", note: "Formal Sie form for strangers, professionals, or older adults." },
          { phrase: "Wie ist dein Name?", meaning: "What is your name?", pronunciation: "vee ist dine NAH-meh", register: "casual", note: "Clear alternative using Name." },
          { phrase: "Schön, dich kennenzulernen!", meaning: "Nice to meet you!", pronunciation: "shurn dikh KEN-en-tsoo-lair-nen", register: "follow-up", note: "Warm reaction right after hearing someone's name." },
        ],
        languageNote: {
          title: "Du vs. Sie changes the verb ending",
          explanation:
            "With du (informal), the verb ends in -t (heißt du). With Sie (formal, always capitalized), the verb uses the infinitive ending -en (heißen Sie).",
          tip: "When in doubt with an adult stranger in Germany, start with Sie — they'll warmly invite you to use du if they prefer.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Wir kennen uns noch gar nicht.", translation: "Hello! We don't know each other yet." },
          { speaker: "learner", text: "Hallo! Wie heißt du?", translation: "Hello! What's your name?" },
          { speaker: "tutor", text: "Ich heiße Lukas. Und wie heißt du?", translation: "My name is Lukas. And what's your name?" },
          { speaker: "learner", text: "Ich bin Alex. Schön, dich kennenzulernen!", translation: "I'm Alex. Nice to meet you!" },
        ],
      },
      es: {
        setting: "Chatting before a cooking class in Seville",
        keyPhrases: [
          { phrase: "¿Cómo te llamas?", meaning: "What's your name? (casual)", pronunciation: "KOH-moh teh YAH-mahs", register: "core", note: "Natural everyday question with peers." },
          { phrase: "¿Cómo se llama usted?", meaning: "What is your name? (polite)", pronunciation: "KOH-moh seh YAH-mah oos-TEHD", register: "polite", note: "Respectful form for elders or formal situations." },
          { phrase: "¿Cuál es tu nombre?", meaning: "What is your name?", pronunciation: "kwahl ehs too NOHM-breh", register: "casual", note: "Helpful alternative — note ¿Cuál? (not ¿Qué?) is used for names." },
          { phrase: "¡Qué bonito nombre!", meaning: "What a nice name!", pronunciation: "keh boh-NEE-toh NOHM-breh", register: "follow-up", note: "Friendly compliment that makes conversations feel genuine." },
        ],
        languageNote: {
          title: "Why ¿Cuál es tu nombre? instead of ¿Qué?",
          explanation:
            "In Spanish, asking for a name, address, or phone number uses ¿Cuál? (which) rather than ¿Qué? (what). Even simpler, ¿Cómo te llamas? is what native speakers reach for 90% of the time.",
          tip: "Remember the opening inverted question mark ¿ in writing so readers know a question is coming.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! Creo que estamos en el mismo grupo.", translation: "Hello! I think we're in the same group." },
          { speaker: "learner", text: "¡Hola! ¿Cómo te llamas?", translation: "Hello! What's your name?" },
          { speaker: "tutor", text: "Me llamo Lucía. ¿Y tú?", translation: "My name is Lucía. And you?" },
          { speaker: "learner", text: "Me llamo Alex. ¡Mucho gusto!", translation: "My name is Alex. Nice to meet you!" },
        ],
      },
    },
  },
  {
    skillKey: "m01.ask_how_they_are",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "You bump into a friend you haven't seen since last week, played by your tutor. Ask how your tutor is doing, react to the real answer, and share how you're doing too.",
    practiceSteps: [
      "Greet your tutor and ask how it's going",
      "Use a polite or fuller variation of the question",
      "React naturally to your tutor's mood",
      "Answer when your tutor asks how you're doing back",
    ],
    twistPrompt:
      "Answer that you're a bit tired or busy today rather than just 'fine', so the learner reacts naturally and replies about their own day.",
    locales: {
      fr: {
        setting: "Running into a friend outside a bakery in Bordeaux",
        keyPhrases: [
          { phrase: "Ça va ?", meaning: "How are you? / All good?", pronunciation: "sah VAH", register: "core", note: "The heartbeat of spoken French — works as both question and answer." },
          { phrase: "Comment ça va ?", meaning: "How's it going?", pronunciation: "koh-mahn sah VAH", register: "casual", note: "Slightly warmer and fuller than Ça va ?" },
          { phrase: "Comment vas-tu ?", meaning: "How are you? (friendly)", pronunciation: "koh-mahn vah TÜ", register: "casual", note: "Clear, textbook-friendly way to check on a friend." },
          { phrase: "Comment allez-vous ?", meaning: "How are you? (polite)", pronunciation: "koh-mahn tah-lay VOO", register: "polite", note: "Polite version for colleagues, elders, or shopkeepers." },
        ],
        languageNote: {
          title: "Rising tone turns 'Ça va' into a question",
          explanation:
            "Literally 'It goes?', Ça va ? rises at the end when you ask it and falls when you answer (Ça va.). Adding bien or très bien makes your answer warmer.",
          tip: "In casual speech, French speakers often pair a greeting + check-in in one breath: Salut, ça va ?",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Salut ! Quelle surprise de te voir ici !", translation: "Hi! What a surprise to see you here!" },
          { speaker: "learner", text: "Salut Sally ! Comment ça va ?", translation: "Hi Sally! How's it going?" },
          { speaker: "tutor", text: "Ça va très bien, merci ! Un peu occupée, mais contente. Et toi ?", translation: "I'm doing great, thanks! A little busy, but happy. And you?" },
          { speaker: "learner", text: "Ça va bien aussi, merci !", translation: "I'm doing well too, thanks!" },
        ],
      },
      de: {
        setting: "Bumping into a friend at a park in Cologne",
        keyPhrases: [
          { phrase: "Wie geht’s dir?", meaning: "How are you?", pronunciation: "vee GAYTS deer", register: "core", note: "Everyday contraction of Wie geht es dir? — Wie geht’s? on its own works too." },
          { phrase: "Wie geht es dir?", meaning: "How are you? (friendly)", pronunciation: "vee gayt ehs deer", register: "casual", note: "Warm and genuine check-in with a friend." },
          { phrase: "Wie geht es Ihnen?", meaning: "How are you? (polite)", pronunciation: "vee gayt ehs EE-nen", register: "polite", note: "Formal version using Ihnen." },
          { phrase: "Alles klar?", meaning: "Everything good?", pronunciation: "AH-les klahr", register: "casual", note: "Super common informal greeting among younger Germans." },
        ],
        languageNote: {
          title: "Germans often answer honestly!",
          explanation:
            "Unlike English 'How are you?' as pure small talk, Wie geht es dir? invites a real answer — so don't be surprised if someone shares how their week is actually going.",
          tip: "Use Wie geht's? for quick casual hellos and Wie geht es Ihnen? in polite settings.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hey! Schön, dich wiederzusehen!", translation: "Hey! Great to see you again!" },
          { speaker: "learner", text: "Hallo Lukas! Wie geht es dir?", translation: "Hello Lukas! How are you?" },
          { speaker: "tutor", text: "Ganz gut, danke! Ich war heute schon joggen. Und dir?", translation: "Pretty good, thanks! I already went jogging today. And you?" },
          { speaker: "learner", text: "Mir geht’s super, danke!", translation: "I'm doing great, thanks!" },
        ],
      },
      es: {
        setting: "Meeting a friend near a metro stop in Valencia",
        keyPhrases: [
          { phrase: "¿Cómo estás?", meaning: "How are you?", pronunciation: "KOH-moh ehs-TAHS", register: "core", note: "Warm, standard way to ask a friend how they feel." },
          { phrase: "¿Qué tal?", meaning: "How's it going? / What's up?", pronunciation: "keh tahl", register: "casual", note: "Effortless everyday check-in across Spain and Latin America." },
          { phrase: "¿Cómo está usted?", meaning: "How are you? (polite)", pronunciation: "KOH-moh ehs-TAH oos-TEHD", register: "polite", note: "Respectful check-in with elders or formal contacts." },
          { phrase: "¿Todo bien?", meaning: "All good?", pronunciation: "TOH-doh byehn", register: "follow-up", note: "Friendly way to check in quickly." },
        ],
        languageNote: {
          title: "Why estar (not ser) for how you are",
          explanation:
            "Spanish has two verbs for 'to be': ser for identity/origin, and estar for states, feelings, and locations. Because your mood can change, you always ask ¿Cómo estás?",
          tip: "In Spain, ¡Hola! ¿Qué tal? is often said as a single friendly greeting.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! ¡Cuánto tiempo sin verte!", translation: "Hello! Long time no see!" },
          { speaker: "learner", text: "¡Hola Lucía! ¿Cómo estás?", translation: "Hello Lucía! How are you?" },
          { speaker: "tutor", text: "Muy bien, gracias, un poco cansada hoy. ¿Y tú, qué tal?", translation: "Very well, thanks, a bit tired today. And how about you?" },
          { speaker: "learner", text: "Estoy muy bien, gracias.", translation: "I'm very well, thanks." },
        ],
      },
    },
  },
  {
    skillKey: "m01.reply_how_you_are",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "Your tutor checks in on how your day is going. Answer honestly (great, okay, or tired), say thanks, and ask how your tutor is in return.",
    practiceSteps: [
      "Say how you're doing and add 'thank you'",
      "Ask how your tutor is doing in return",
      "Add one short extra detail (e.g., busy, tired, or excited)",
      "React naturally to your tutor's response",
    ],
    twistPrompt:
      "Ask a quick follow-up about why their day is going well or busy so they express a second simple feeling.",
    locales: {
      fr: {
        setting: "Catching up over morning coffee in Lyon",
        keyPhrases: [
          { phrase: "Ça va bien, merci.", meaning: "I'm doing well, thank you.", pronunciation: "sah vah byan mehr-SEE", register: "core", note: "Polite, natural default reply." },
          { phrase: "Très bien, merci ! Et toi ?", meaning: "Very well, thanks! And you?", pronunciation: "tray byan mehr-SEE ay twah", register: "follow-up", note: "Shows enthusiasm and passes the turn back." },
          { phrase: "Comme ci, comme ça.", meaning: "So-so / Okay.", pronunciation: "kohm see kohm sah", register: "casual", note: "Classic honest answer when your day is just average." },
          { phrase: "Je suis un peu fatigué(e).", meaning: "I'm a little tired.", pronunciation: "zhuh swee uhn puh fah-tee-GAY", register: "casual", note: "Great for giving a real conversational answer." },
        ],
        languageNote: {
          title: "Adding 'merci' and 'et toi ?'",
          explanation:
            "In French, answering simply 'Bien' can sound abrupt. Pairing your answer with merci and bouncing back Et toi ? (casual) or Et vous ? (polite) keeps the exchange warm.",
          tip: "Use Pas mal (not bad) when you want to sound casually idiomatic. Sound guide: an in a cue (bien = byan) is the nasal in bien, vin and demain; ahn (comment = koh-MAHN) is the deeper nasal in an, en and blanc. Don't say the n in either.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Salut ! Comment tu vas aujourd’hui ?", translation: "Hi! How are you doing today?" },
          { speaker: "learner", text: "Ça va bien, merci ! Et toi ?", translation: "I'm doing well, thanks! And you?" },
          { speaker: "tutor", text: "Très bien ! Tu as passé une bonne matinée ?", translation: "Very well! Have you had a good morning?" },
          { speaker: "learner", text: "Oui, un peu fatigué, mais ça va super !", translation: "Yes, a little tired, but doing great!" },
        ],
      },
      de: {
        setting: "Catching up before a walk in Berlin",
        keyPhrases: [
          { phrase: "Mir geht’s gut, danke.", meaning: "I'm doing well, thank you.", pronunciation: "meer gayts goot DAHN-keh", register: "core", note: "Natural full reply — literally 'to me it goes well'." },
          { phrase: "Sehr gut, danke! Und dir?", meaning: "Very well, thanks! And you?", pronunciation: "zair goot DAHN-keh oont deer", register: "follow-up", note: "Friendly return question for someone you address with du." },
          { phrase: "Ganz gut.", meaning: "Pretty good.", pronunciation: "gahnts goot", register: "casual", note: "A classic understated German reply." },
          { phrase: "Ich bin ein bisschen müde.", meaning: "I'm a little tired.", pronunciation: "ikh bin ine BISS-khen MÜ-deh", register: "casual", note: "Useful for honest everyday check-ins." },
        ],
        languageNote: {
          title: "Why 'Mir geht’s gut' instead of 'Ich bin gut'?",
          explanation:
            "Saying Ich bin gut actually means 'I am good at something' (skilled). For how you're feeling, German always uses Mir geht's gut (or short: Gut, danke!).",
          tip: "Return the question with Und dir? (casual) or Und Ihnen? (polite).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Wie geht es dir heute?", translation: "Hello! How are you today?" },
          { speaker: "learner", text: "Mir geht’s gut, danke! Und dir?", translation: "I'm doing well, thanks! And you?" },
          { speaker: "tutor", text: "Auch gut! Bist du bereit für ein bisschen Deutsch?", translation: "Good too! Are you ready for a little German?" },
          { speaker: "learner", text: "Ja, total!", translation: "Yes, totally!" },
        ],
      },
      es: {
        setting: "Checking in at a café in Madrid",
        keyPhrases: [
          { phrase: "Estoy bien, gracias.", meaning: "I'm doing well, thank you.", pronunciation: "ehs-TOY byehn GRAH-syahs", register: "core", note: "Clear, polite everyday response." },
          { phrase: "Muy bien, gracias. ¿Y tú?", meaning: "Very well, thanks. And you?", pronunciation: "mwee byehn GRAH-syahs ee too", register: "follow-up", note: "Warm and invites the other person to answer." },
          { phrase: "Todo bien.", meaning: "All good.", pronunciation: "TOH-doh byehn", register: "casual", note: "Relaxed, natural answer with friends." },
          { phrase: "Un poco cansado / cansada.", meaning: "A little tired.", pronunciation: "oon POH-koh kahn-SAH-doh", register: "casual", note: "Use -o (masculine) or -a (feminine) to match yourself." },
        ],
        languageNote: {
          title: "Dropping 'Yo' sounds more natural",
          explanation:
            "Because Estoy already tells the listener you mean 'I am', native speakers usually drop Yo and say Estoy bien, gracias or simply Muy bien, gracias.",
          tip: "Match adjective endings like cansado/cansada or contento/contenta to yourself.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! ¿Cómo estás hoy?", translation: "Hello! How are you today?" },
          { speaker: "learner", text: "Estoy bien, gracias. ¿Y tú?", translation: "I'm doing well, thanks. And you?" },
          { speaker: "tutor", text: "Fenomenal, gracias. ¿Qué tal tu semana?", translation: "Fantastic, thanks. How's your week going?" },
          { speaker: "learner", text: "Todo bien, un poco ocupado.", translation: "All good, a little busy." },
        ],
      },
    },
  },
  {
    skillKey: "m01.say_origin",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "You're chatting with a fellow traveler on a train. Say what city or country you're from, mention where you live now if different, and ask the same question back.",
    practiceSteps: [
      "Say what city or country you are from",
      "Respond to a follow-up question about your hometown",
      "Ask where your tutor is from",
      "React to the place your tutor names",
    ],
    twistPrompt:
      "Ask whether they still live there or just grew up there, so they can add one short detail.",
    locales: {
      fr: {
        setting: "Sharing a table on a TGV train to Marseille",
        keyPhrases: [
          { phrase: "Je viens de Londres.", meaning: "I'm from London.", pronunciation: "zhuh vyan duh LOHN-druh", register: "core", note: "Use de before any city name (or d' before a vowel)." },
          { phrase: "Je suis de…", meaning: "I'm from…", pronunciation: "zhuh swee duh", register: "casual", note: "Quick, conversational alternative to Je viens de." },
          { phrase: "J’habite à…", meaning: "I live in…", pronunciation: "zhah-BEET ah", register: "follow-up", note: "Great if you're from one city but live in another." },
          { phrase: "Et toi, tu viens d’où ?", meaning: "And you, where are you from?", pronunciation: "ay twah tü vyan doo", register: "follow-up", note: "Keeps the travel chat two-way." },
        ],
        languageNote: {
          title: "de, du, or des with countries vs. cities",
          explanation:
            "Cities always take de (Je viens de Londres / d'Édimbourg). Countries take de/d' for feminine (de France, d'Angleterre), du for masculine (du Canada), and des for plural (des États-Unis).",
          tip: "When unsure of a country's gender, naming your city with Je viens de <city> is always right!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Tu voyages souvent en train ? Tu viens d’où ?", translation: "Do you travel by train often? Where are you from?" },
          { speaker: "learner", text: "Je viens de Londres. Et toi ?", translation: "I'm from London. And you?" },
          { speaker: "tutor", text: "Oh, j’adore Londres ! Moi, je viens de Lyon. Tu habites toujours à Londres ?", translation: "Oh, I love London! I'm from Lyon. Do you still live in London?" },
          { speaker: "learner", text: "Oui, j’habite à Londres.", translation: "Yes, I live in London." },
        ],
      },
      de: {
        setting: "Chatting on an ICE train toward Frankfurt",
        keyPhrases: [
          { phrase: "Ich komme aus London.", meaning: "I'm from London.", pronunciation: "ikh KOM-meh ows LON-don", register: "core", note: "Standard way to say where you're from (cities and most countries)." },
          { phrase: "Ich bin aus…", meaning: "I'm from… (casual)", pronunciation: "ikh bin ows", register: "casual", note: "Very common in relaxed everyday speech." },
          { phrase: "Ich wohne in…", meaning: "I live in…", pronunciation: "ikh VOH-neh in", register: "follow-up", note: "Lets you share where you currently live." },
          { phrase: "Und woher kommst du?", meaning: "And where are you from?", pronunciation: "oont voh-HAIR komst doo", register: "follow-up", note: "Natural return question." },
        ],
        languageNote: {
          title: "'aus' for origin, 'in' for where you live",
          explanation:
            "Use aus with cities and most countries (aus London, aus England, aus Deutschland). A few countries keep an article: aus den USA, aus der Schweiz.",
          tip: "Pair Ich komme aus <city> with Ich wohne in <city> to sound fluent right away.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Schöne Zugfahrt, oder? Woher kommst du?", translation: "Nice train ride, right? Where are you from?" },
          { speaker: "learner", text: "Ich komme aus London. Und du?", translation: "I'm from London. And you?" },
          { speaker: "tutor", text: "Toll! Ich komme aus Hamburg. Wohnst du noch in London?", translation: "Awesome! I'm from Hamburg. Do you still live in London?" },
          { speaker: "learner", text: "Ja, ich wohne in London.", translation: "Yes, I live in London." },
        ],
      },
      es: {
        setting: "Chatting on a high-speed train to Málaga",
        keyPhrases: [
          { phrase: "Soy de Londres.", meaning: "I'm from London.", pronunciation: "soy deh LOHN-drehs", register: "core", note: "Uses ser because origin is part of your identity." },
          { phrase: "Vengo de…", meaning: "I come from…", pronunciation: "BEHN-goh deh", register: "casual", note: "Great for origin or where you just traveled from." },
          { phrase: "Vivo en…", meaning: "I live in…", pronunciation: "BEE-boh ehn", register: "follow-up", note: "Use this when you live somewhere different from your hometown." },
          { phrase: "¿Y tú, de dónde eres?", meaning: "And you, where are you from?", pronunciation: "ee too deh DOHN-deh EH-rehs", register: "follow-up", note: "Natural way to return the question." },
        ],
        languageNote: {
          title: "Always use 'Soy de' for origin",
          explanation:
            "Origin uses ser (Soy de…), never estar. Both cities and countries follow de directly (Soy de Londres, Soy de Inglaterra, Soy de Estados Unidos).",
          tip: "In Spanish, 'v' and 'b' sound almost identical — Vivo sounds like a soft 'BEE-boh'.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Qué buen viaje! ¿De dónde eres?", translation: "What a nice trip! Where are you from?" },
          { speaker: "learner", text: "Soy de Londres. ¿Y tú?", translation: "I'm from London. And you?" },
          { speaker: "tutor", text: "¡Qué bien! Yo soy de Sevilla. ¿Vives en Londres ahora?", translation: "How nice! I'm from Seville. Do you live in London now?" },
          { speaker: "learner", text: "Sí, vivo en Londres.", translation: "Yes, I live in London." },
        ],
      },
    },
  },
  {
    skillKey: "m01.ask_origin",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "You're meeting travelers at a hostel lounge. Ask where your tutor is from, react to the city, and share where you're from when asked back.",
    practiceSteps: [
      "Ask where your tutor is from",
      "React to the city or region your tutor mentions",
      "Answer naturally when your tutor asks where you are from",
      "Ask one short follow-up about your tutor's hometown",
    ],
    twistPrompt:
      "Mention a specific city and ask if the learner has ever been there so the conversation goes beyond a single exchange.",
    locales: {
      fr: {
        setting: "A boutique hotel lounge in Nice",
        keyPhrases: [
          { phrase: "Tu viens d’où ?", meaning: "Where are you from? (casual)", pronunciation: "tü vyan doo", register: "core", note: "Most natural spoken phrasing with peers." },
          { phrase: "D’où viens-tu ?", meaning: "Where do you come from?", pronunciation: "doo vyan tü", register: "casual", note: "Classic inverted question form." },
          { phrase: "Vous venez d’où ?", meaning: "Where are you from? (polite)", pronunciation: "voo vuh-nay doo", register: "polite", note: "Polite version using vous." },
          { phrase: "C’est une belle ville !", meaning: "That's a beautiful city!", pronunciation: "seh tün bel veel", register: "follow-up", note: "Warm reaction to any city your partner names." },
        ],
        languageNote: {
          title: "Putting 'où' at the end in spoken French",
          explanation:
            "In everyday conversation, French speakers love placing question words at the end: Tu viens d'où ? sounds much more relaxed than D'où viens-tu ? — though both are great to recognize.",
          tip: "Notice d'où (from where) contracts de + où smoothly into one syllable: doo.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Il y a plein de voyageurs ici aujourd’hui !", translation: "There are lots of travelers here today!" },
          { speaker: "learner", text: "Oui ! Tu viens d’où, Sally ?", translation: "Yes! Where are you from, Sally?" },
          { speaker: "tutor", text: "Je viens de Lyon. Tu connais ? Et toi, tu viens d’où ?", translation: "I'm from Lyon. Do you know it? And where are you from?" },
          { speaker: "learner", text: "C’est une belle ville ! Moi, je viens de Londres.", translation: "It's a beautiful city! I'm from London." },
        ],
      },
      de: {
        setting: "A lively hostel terrace in Vienna",
        keyPhrases: [
          { phrase: "Woher kommst du?", meaning: "Where are you from? (casual)", pronunciation: "voh-HAIR komst doo", register: "core", note: "Standard friendly question." },
          { phrase: "Woher kommen Sie?", meaning: "Where are you from? (polite)", pronunciation: "voh-HAIR KOM-men zee", register: "polite", note: "Polite formal version." },
          { phrase: "Aus welcher Stadt?", meaning: "From which city?", pronunciation: "ows VEL-kher shtaht", register: "follow-up", note: "Great follow-up if someone only names their country." },
          { phrase: "Das ist eine schöne Stadt!", meaning: "That's a lovely city!", pronunciation: "dahs ist EYE-neh SHUR-neh shtaht", register: "follow-up", note: "Warm reaction that invites more stories." },
        ],
        languageNote: {
          title: "'Wo' vs. 'Woher' vs. 'Wohin'",
          explanation:
            "German distinguishes direction right inside the question word: Wo (where at?), Woher (where from?), and Wohin (where to?). That's why origin is always Woher kommst du?",
          tip: "Stress the second syllable of wo-HER slightly for natural rhythm.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hier treffen sich echt Leute aus der ganzen Welt!", translation: "People from all over the world really meet here!" },
          { speaker: "learner", text: "Ja! Woher kommst du, Lukas?", translation: "Yes! Where are you from, Lukas?" },
          { speaker: "tutor", text: "Ich komme aus Berlin. Warst du schon mal dort? Und woher kommst du?", translation: "I'm from Berlin. Have you ever been there? And where are you from?" },
          { speaker: "learner", text: "Noch nicht! Ich komme aus London.", translation: "Not yet! I'm from London." },
        ],
      },
      es: {
        setting: "A rooftop café in Granada",
        keyPhrases: [
          { phrase: "¿De dónde eres?", meaning: "Where are you from? (casual)", pronunciation: "deh DOHN-deh EH-rehs", register: "core", note: "The go-to everyday question." },
          { phrase: "¿De dónde es usted?", meaning: "Where are you from? (polite)", pronunciation: "deh DOHN-deh ehs oos-TEHD", register: "polite", note: "Respectful version for formal settings." },
          { phrase: "¿De qué parte?", meaning: "From which part?", pronunciation: "deh keh PAR-teh", register: "follow-up", note: "Handy follow-up when someone names a country." },
          { phrase: "¡Qué ciudad tan bonita!", meaning: "What a beautiful city!", pronunciation: "keh syoo-DAHD tahn boh-NEE-tah", register: "follow-up", note: "Friendly way to react to their hometown." },
        ],
        languageNote: {
          title: "Never leave 'de' at the end in Spanish",
          explanation:
            "English puts 'from' at the end ('Where are you from?'), but Spanish puts de right at the beginning: ¿De dónde eres? (literally 'From where are you?').",
          tip: "Always accent dónde in questions — it guides where your voice rises.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Qué vistas tan bonitas desde aquí!", translation: "What lovely views from here!" },
          { speaker: "learner", text: "¡Sí! ¿De dónde eres, Lucía?", translation: "Yes! Where are you from, Lucía?" },
          { speaker: "tutor", text: "Soy de Valencia. ¿La conoces? ¿Y tú, de dónde eres?", translation: "I'm from Valencia. Do you know it? And where are you from?" },
          { speaker: "learner", text: "¡Qué ciudad tan bonita! Soy de Londres.", translation: "What a beautiful city! I'm from London." },
        ],
      },
    },
  },
  {
    skillKey: "m01.say_language",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "You're at a language exchange talking about the languages you speak and the one you're learning. Share what you speak, mention you're practicing a little, and ask your tutor too.",
    practiceSteps: [
      "Say which language(s) you speak",
      "Say that you speak your target language a little",
      "Ask which languages your tutor speaks",
      "React and share why you're learning",
    ],
    twistPrompt:
      "Compliment their accent and ask if they speak any other languages or how long they've been learning.",
    locales: {
      fr: {
        setting: "An international café meetup in Strasbourg",
        keyPhrases: [
          { phrase: "Je parle anglais.", meaning: "I speak English.", pronunciation: "zhuh parl ahn-GLAY", register: "core", note: "No article needed after parler for languages." },
          { phrase: "Je parle un peu français.", meaning: "I speak a little French.", pronunciation: "zhuh parl uhn puh frahn-SAY", register: "core", note: "Modest, practical phrase you'll use constantly." },
          { phrase: "J’apprends le français.", meaning: "I'm learning French.", pronunciation: "zhah-PRAHN luh frahn-SAY", register: "follow-up", note: "Notice apprendre takes the article le." },
          { phrase: "Quelles langues tu parles ?", meaning: "Which languages do you speak?", pronunciation: "kel lahng tü parl", register: "follow-up", note: "Great follow-up at any international meetup." },
        ],
        languageNote: {
          title: "Language names are lowercase in French",
          explanation:
            "Unlike English, French doesn't capitalize languages: anglais, français, allemand, espagnol. Also notice you say Je parle français (no 'le') but J'apprends le français (with 'le').",
          tip: "Adding un peu (a little) immediately lowers pressure and makes locals cheer you on.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "On parle plein de langues ici ! Quelles langues tu parles ?", translation: "We speak lots of languages here! Which languages do you speak?" },
          { speaker: "learner", text: "Je parle anglais et un peu français.", translation: "I speak English and a little French." },
          { speaker: "tutor", text: "Super ! Ton français est déjà très clair. Tu apprends depuis longtemps ?", translation: "Awesome! Your French is already very clear. Have you been learning long?" },
          { speaker: "learner", text: "Non, je débute ! Et toi, quelles langues tu parles ?", translation: "No, I'm just starting! And you, which languages do you speak?" },
        ],
      },
      de: {
        setting: "A Tandem language meetup in Leipzig",
        keyPhrases: [
          { phrase: "Ich spreche Englisch.", meaning: "I speak English.", pronunciation: "ikh SHPREH-kheh ENG-lish", register: "core", note: "Language names are nouns in German, so they're capitalized." },
          { phrase: "Ich spreche ein bisschen Deutsch.", meaning: "I speak a little German.", pronunciation: "ikh SHPREH-kheh ine BISS-khen doych", register: "core", note: "Friendly, accurate phrase for travelers and learners." },
          { phrase: "Ich lerne gerade Deutsch.", meaning: "I'm learning German right now.", pronunciation: "ikh LAIR-neh geh-RAH-deh doych", register: "follow-up", note: "Adding gerade means 'currently / right now'." },
          { phrase: "Welche Sprachen sprichst du?", meaning: "Which languages do you speak?", pronunciation: "VEL-kheh SHPRAH-khen shprikhst doo", register: "follow-up", note: "Notice spreche changes to sprichst with du!" },
        ],
        languageNote: {
          title: "Vowel shift: ich spreche → du sprichst",
          explanation:
            "Sprechen is a stem-changing verb: it uses 'e' for ich (ich spreche) and wir, but shifts to 'i' for du (du sprichst) and er/sie (er spricht).",
          tip: "In German, 'sp' at the start of a word sounds like 'shp' (SHPREH-kheh).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Willkommen beim Sprachtandem! Welche Sprachen sprichst du?", translation: "Welcome to the language tandem! Which languages do you speak?" },
          { speaker: "learner", text: "Ich spreche Englisch und ein bisschen Deutsch.", translation: "I speak English and a little German." },
          { speaker: "tutor", text: "Klasse! Du sprichst schon richtig gut. Lernst du für die Arbeit oder zum Reisen?", translation: "Great! You already speak really well. Are you learning for work or travel?" },
          { speaker: "learner", text: "Ich lerne Deutsch zum Reisen!", translation: "I'm learning German for travel!" },
        ],
      },
      es: {
        setting: "An intercambio night at a bookstore in Madrid",
        keyPhrases: [
          { phrase: "Hablo inglés.", meaning: "I speak English.", pronunciation: "AH-bloh een-GLEHS", register: "core", note: "Remember the 'h' in Hablo is silent!" },
          { phrase: "Hablo un poco de español.", meaning: "I speak a little Spanish.", pronunciation: "AH-bloh oon POH-koh deh ehs-pah-NYOHL", register: "core", note: "Include 'de' between un poco and the language." },
          { phrase: "Estoy aprendiendo español.", meaning: "I'm learning Spanish.", pronunciation: "ehs-TOY ah-prehn-DYEHN-doh ehs-pah-NYOHL", register: "follow-up", note: "Great way to invite patience and practice." },
          { phrase: "¿Qué idiomas hablas?", meaning: "Which languages do you speak?", pronunciation: "keh ee-DYOH-mahs AH-blahs", register: "follow-up", note: "Natural question at any language exchange." },
        ],
        languageNote: {
          title: "'Un poco de español' — don't forget 'de'",
          explanation:
            "In Spanish, un poco needs de before a noun: un poco de español (a little bit of Spanish). Just like French, language names are not capitalized.",
          tip: "Use Hablo un poco de español when you want locals to keep speaking Spanish with you instead of switching to English.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! ¿Qué idiomas hablas?", translation: "Hello! Which languages do you speak?" },
          { speaker: "learner", text: "Hablo inglés y un poco de español.", translation: "I speak English and a little Spanish." },
          { speaker: "tutor", text: "¡Genial! Lo hablas muy bien. ¿Estás aprendiendo para viajar?", translation: "Awesome! You speak it very well. Are you learning for travel?" },
          { speaker: "learner", text: "Sí, estoy aprendiendo español para viajar.", translation: "Yes, I'm learning Spanish for travel." },
        ],
      },
    },
  },
  {
    skillKey: "m01.say_goodbye",
    moduleNumber: 1,
    estimatedMinutes: 6,
    levelLabel: "Beginner · A1",
    roleplayBrief:
      "You're wrapping up a great coffee chat with your tutor and heading out. Say a natural goodbye, add a thank-you, wish a good day or evening, and return the wish when you get one back.",
    practiceSteps: [
      "Say goodbye, matching a casual or polite tone",
      "Thank your tutor for the chat",
      "Wish your tutor a good day or evening",
      "Return your tutor's parting wish",
    ],
    twistPrompt:
      "Ask if you'll see them again tomorrow or next week so they can use a 'See you soon' phrase naturally.",
    locales: {
      fr: {
        setting: "Standing up from a café table in Lyon",
        keyPhrases: [
          { phrase: "Au revoir !", meaning: "Goodbye!", pronunciation: "oh ruh-VWAHR", register: "core", note: "Polite, classic farewell that works everywhere." },
          { phrase: "À bientôt !", meaning: "See you soon!", pronunciation: "ah byan-TOH", register: "follow-up", note: "Warm farewell when you expect to meet again." },
          { phrase: "Bonne journée !", meaning: "Have a good day!", pronunciation: "bohn zhoor-NAY", register: "polite", note: "Almost always paired with Au revoir during the day (Bonne soirée in the evening)." },
          { phrase: "Salut ! À demain !", meaning: "Bye! See you tomorrow!", pronunciation: "sah-LÜ ah duh-MAN", register: "casual", note: "Salut works for both 'hi' and 'bye' with friends." },
        ],
        languageNote: {
          title: "Bonjour vs. Bonne journée",
          explanation:
            "Use Bonjour when arriving and Bonne journée when leaving! The '-ée' ending emphasizes the duration of the whole day ahead. After ~6 PM, switch to Bonne soirée !",
          tip: "Merci, au revoir, bonne journée ! is the golden French sign-off in every café and shop.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Merci pour ce café, c’était super sympa !", translation: "Thanks for the coffee, that was really nice!" },
          { speaker: "learner", text: "Merci à toi Sally ! Bonne journée !", translation: "Thank you Sally! Have a good day!" },
          { speaker: "tutor", text: "Bonne journée à toi aussi ! On se voit la semaine prochaine ?", translation: "Have a good day too! See you next week?" },
          { speaker: "learner", text: "Oui, à bientôt ! Au revoir !", translation: "Yes, see you soon! Goodbye!" },
        ],
      },
      de: {
        setting: "Stepping out of a café in Munich",
        keyPhrases: [
          { phrase: "Tschüss!", meaning: "Bye!", pronunciation: "chüss", register: "core", note: "Warm, standard everyday goodbye across Germany." },
          { phrase: "Auf Wiedersehen!", meaning: "Goodbye! (formal)", pronunciation: "owf VEE-der-zay-en", register: "polite", note: "Polite farewell for shops, hotels, or formal contacts." },
          { phrase: "Bis bald!", meaning: "See you soon!", pronunciation: "biss bahlt", register: "follow-up", note: "Friendly way to say you'll catch up again (or Bis morgen! for tomorrow)." },
          { phrase: "Schönen Tag noch!", meaning: "Have a nice rest of your day!", pronunciation: "SHUR-nen tahk nokh", register: "polite", note: "Super natural German sign-off — locals say this constantly." },
        ],
        languageNote: {
          title: "The magic word 'noch' in 'Schönen Tag noch!'",
          explanation:
            "Adding noch ('still / remaining') makes 'Have a nice rest of your day!' sound genuinely idiomatic. In the evening, swap Tag for Abend: Schönen Abend noch!",
          tip: "Tschüss is widely used even in casual shops; save Auf Wiedersehen for clearly formal settings. Sound guide: ü in a cue is German ü — say ee with rounded lips, so Tschüss is chüss, not chooss.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Das war echt nett! Ich muss jetzt leider los.", translation: "That was really nice! Sadly I have to head off now." },
          { speaker: "learner", text: "Kein Problem! Schönen Tag noch, Lukas!", translation: "No problem! Have a nice rest of your day, Lukas!" },
          { speaker: "tutor", text: "Danke, dir auch! Sehen wir uns bald wieder?", translation: "Thanks, you too! Will we see each other again soon?" },
          { speaker: "learner", text: "Ja, bis bald! Tschüss!", translation: "Yes, see you soon! Bye!" },
        ],
      },
      es: {
        setting: "Saying goodbye outside a tapas bar in Madrid",
        keyPhrases: [
          { phrase: "¡Hasta luego!", meaning: "See you later!", pronunciation: "AHS-tah LWEH-goh", register: "core", note: "The most common everyday goodbye in Spain, even with strangers." },
          { phrase: "¡Adiós!", meaning: "Goodbye!", pronunciation: "ah-DYOHS", register: "polite", note: "Classic farewell across the Spanish-speaking world." },
          { phrase: "¡Nos vemos pronto!", meaning: "See you soon!", pronunciation: "nohs BEH-mohs PROHN-toh", register: "follow-up", note: "Warm parting line with friends." },
          { phrase: "¡Que tengas un buen día!", meaning: "Have a great day!", pronunciation: "keh TEHN-gahs oon bwehn DEE-ah", register: "polite", note: "Thoughtful parting wish." },
        ],
        languageNote: {
          title: "Why '¡Hasta luego!' beats '¡Adiós!' in daily life",
          explanation:
            "Adiós can occasionally feel a bit final on its own, so speakers often soften it with Hasta luego (see you later), Hasta pronto (see you soon), or Nos vemos (see you).",
          tip: "Remember the silent 'h' in Hasta — it sounds like 'AHS-tah'.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Qué buena charla! Me tengo que ir ya.", translation: "What a great chat! I have to head off now." },
          { speaker: "learner", text: "¡Gracias Lucía! ¡Que tengas un buen día!", translation: "Thanks Lucía! Have a great day!" },
          { speaker: "tutor", text: "¡Igualmente! ¿Hablamos mañana?", translation: "Likewise! Shall we talk tomorrow?" },
          { speaker: "learner", text: "¡Sí, hasta mañana! ¡Hasta luego!", translation: "Yes, see you tomorrow! See you later!" },
        ],
      },
    },
  },
  {
    skillKey: "m01.meet_someone",
    moduleNumber: 1,
    estimatedMinutes: 8,
    levelLabel: "Beginner · A1 Capstone",
    roleplayBrief:
      "Module 1 Capstone! Your tutor plays a friendly stranger you've never met. Carry a full introductory conversation from greeting to goodbye: names, how you're doing, where you're from, languages you speak, and a warm farewell.",
    practiceSteps: [
      "Open with a natural greeting and introduce yourself",
      "Ask your tutor's name and how it's going",
      "Share where you're from and what languages you speak",
      "Wrap up the chat warmly and say goodbye",
    ],
    twistPrompt:
      "Keep the meetup feeling authentic — react genuinely to every detail they share and ask one unexpected light question (like how they're liking the city) before parting.",
    locales: {
      fr: {
        setting: "First afternoon at a French conversation club in Paris",
        keyPhrases: [
          { phrase: "Bonjour ! Je m’appelle Alex. Et toi ?", meaning: "Hello! My name is Alex. And you?", pronunciation: "bohn-ZHOOR, zhuh mah-PEL Alex, ay twah", register: "core", note: "Complete opening that invites a reply right away — swap in your own name." },
          { phrase: "Ça va bien, merci. Tu viens d’où ?", meaning: "I'm well, thanks. Where are you from?", pronunciation: "sah vah byan mehr-SEE tü vyan doo", register: "follow-up", note: "Links your check-in smoothly into a new topic." },
          { phrase: "Je viens de… et je parle un peu français.", meaning: "I'm from… and I speak a little French.", pronunciation: "zhuh vyan duh ay zhuh parl uhn puh frahn-SAY", register: "core", note: "Combines two Module 1 skills into one natural sentence." },
          { phrase: "Ravi de te rencontrer ! À bientôt !", meaning: "Delighted to meet you! See you soon!", pronunciation: "rah-VEE duh tuh rahn-kohn-TRAY ah byan-TOH", register: "polite", note: "Polished closing line for a first conversation." },
        ],
        languageNote: {
          title: "Connecting short sentences with 'et' and 'mais'",
          explanation:
            "You already know every piece of a full introduction! Linking two short facts with et (and) or mais (but) — like Je parle anglais, mais j'apprends le français — makes you sound twice as fluent.",
          tip: "Always bounce one question back (Et toi ?) so the conversation feels like a real back-and-forth.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour ! Bienvenue au club. Comment tu t’appelles ?", translation: "Hello! Welcome to the club. What's your name?" },
          { speaker: "learner", text: "Bonjour ! Je m’appelle Alex, et toi ?", translation: "Hello! My name is Alex, and you?" },
          { speaker: "tutor", text: "Moi, c’est Sally ! Enchantée. Tu viens d’où ?", translation: "I'm Sally! Nice to meet you. Where are you from?" },
          { speaker: "learner", text: "Je viens de Londres et je parle un peu français. À bientôt !", translation: "I'm from London and I speak a little French. See you soon!" },
        ],
      },
      de: {
        setting: "First evening at a social meetup in Berlin",
        keyPhrases: [
          { phrase: "Hallo! Ich heiße Alex. Und du?", meaning: "Hello! My name is Alex. And you?", pronunciation: "HAH-loh, ikh HIGH-seh Alex, oont doo", register: "core", note: "Confident full opener — swap in your own name." },
          { phrase: "Mir geht’s gut, danke! Woher kommst du?", meaning: "I'm well, thanks! Where are you from?", pronunciation: "meer gayts goot DAHN-keh voh-HAIR komst doo", register: "follow-up", note: "Moves smoothly from greeting to getting-to-know-you." },
          { phrase: "Ich komme aus… und spreche ein bisschen Deutsch.", meaning: "I'm from… and speak a little German.", pronunciation: "ikh KOM-meh ows oont SHPREH-kheh ine BISS-khen doych", register: "core", note: "Combines origin and language naturally." },
          { phrase: "Es war schön, dich kennenzulernen! Tschüss!", meaning: "It was great meeting you! Bye!", pronunciation: "ehs vahr shurn dikh KEN-en-tsoo-lair-nen chüss", register: "polite", note: "Warm closing for your first full chat." },
        ],
        languageNote: {
          title: "Keeping the verb in position 2",
          explanation:
            "In German statements, the conjugated verb always sits in slot 2: Ich komme aus London und ich spreche Deutsch. After und (and), the count resets cleanly!",
          tip: "Smile and pair your farewell with Bis bald! or Schönen Abend noch!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Schön, dass du da bist. Wie heißt du?", translation: "Hello! Glad you're here. What's your name?" },
          { speaker: "learner", text: "Hallo! Ich heiße Alex. Und du?", translation: "Hello! My name is Alex. And you?" },
          { speaker: "tutor", text: "Ich bin Lukas! Woher kommst du und welche Sprachen sprichst du?", translation: "I'm Lukas! Where are you from and what languages do you speak?" },
          { speaker: "learner", text: "Ich komme aus London und spreche ein bisschen Deutsch. Tschüss!", translation: "I'm from London and speak a little German. Bye!" },
        ],
      },
      es: {
        setting: "First night at a welcome social in Barcelona",
        keyPhrases: [
          { phrase: "¡Hola! Me llamo Alex. ¿Y tú?", meaning: "Hello! My name is Alex. And you?", pronunciation: "OH-lah, meh YAH-moh Alex, ee too", register: "core", note: "Friendly complete opener — swap in your own name." },
          { phrase: "Muy bien, gracias. ¿De dónde eres?", meaning: "Very well, thanks. Where are you from?", pronunciation: "mwee byehn GRAH-syahs deh DOHN-deh EH-rehs", register: "follow-up", note: "Keeps the meetup flowing naturally." },
          { phrase: "Soy de… y hablo un poco de español.", meaning: "I'm from… and I speak a little Spanish.", pronunciation: "soy deh ee AH-bloh oon POH-koh deh ehs-pah-NYOHL", register: "core", note: "Combines origin and language smoothly." },
          { phrase: "¡Un placer conocerte! ¡Hasta luego!", meaning: "A pleasure meeting you! See you later!", pronunciation: "oon plah-SEHR koh-noh-SEHR-teh AHS-tah LWEH-goh", register: "polite", note: "Polished, warm sign-off." },
        ],
        languageNote: {
          title: "Flowing naturally with 'y' and 'pero'",
          explanation:
            "Joining your Module 1 phrases with y (and) or pero (but) turns single lines into real Spanish conversation: Soy de Londres y estoy aprendiendo español.",
          tip: "Use ¡Qué bien! (How nice!) to react warmly whenever your partner shares something about themselves.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! ¡Bienvenido! ¿Cómo te llamas?", translation: "Hello! Welcome! What's your name?" },
          { speaker: "learner", text: "¡Hola! Me llamo Alex. ¿Y tú?", translation: "Hello! My name is Alex. And you?" },
          { speaker: "tutor", text: "Soy Lucía, ¡encantada! ¿De dónde eres?", translation: "I'm Lucía, pleased to meet you! Where are you from?" },
          { speaker: "learner", text: "Soy de Londres y hablo un poco de español. ¡Hasta luego!", translation: "I'm from London and speak a little Spanish. See you later!" },
        ],
      },
    },
  },
];
