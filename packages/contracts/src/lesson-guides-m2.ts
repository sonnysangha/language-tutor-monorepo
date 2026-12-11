import type { LessonSkillBlueprint } from "./lesson-guide-types.js";

export const MODULE_2_GUIDES: readonly LessonSkillBlueprint[] = [
  {
    skillKey: "m02.order_drink",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "You walk up to the counter of a neighborhood café during the morning rush. Greet the barista, order a drink politely, and answer a quick follow-up question about size or milk.",
    practiceSteps: [
      "Greet the barista and order a drink politely",
      "Try a second way to order, like 'I would like…'",
      "Answer a natural barista follow-up (for here/to go or milk)",
      "Thank the barista to wrap up the order",
    ],
    twistPrompt:
      "Ask whether they'd like their drink for here or to go, or offer a pastry alongside it, so they handle a real counter exchange.",
    locales: {
      fr: {
        setting: "A bustling espresso bar near Place Bellecour in Lyon",
        keyPhrases: [
          { phrase: "Un café, s’il vous plaît.", meaning: "A coffee, please.", pronunciation: "uhn kah-FAY seel voo PLAY", register: "core", note: "Short, polite, and heard in every French café." },
          { phrase: "Je voudrais un thé, s’il vous plaît.", meaning: "I would like a tea, please.", pronunciation: "zhuh voo-DRAY uhn tay seel voo PLAY", register: "polite", note: "Je voudrais ('I would like') is softer and more polite than Je veux." },
          { phrase: "Je vais prendre un café crème.", meaning: "I'll have a coffee with milk.", pronunciation: "zhuh vay PRAHN-druh uhn kah-FAY krem", register: "casual", note: "Super idiomatic phrasing at French cafés." },
          { phrase: "C’est tout, merci !", meaning: "That's all, thank you!", pronunciation: "seh too mehr-SEE", register: "follow-up", note: "Handy when the barista asks 'Et avec ceci ?' (Anything else?)." },
        ],
        languageNote: {
          title: "Never use 'Je veux' when ordering",
          explanation:
            "In French, Je veux ('I want') sounds blunt at a counter. Always use Je voudrais ('I would like'), Je vais prendre ('I'll take'), or simply Un café, s'il vous plaît — preceded by Bonjour !",
          tip: "In France, ordering un café gets you a single espresso; ask for un café allongé if you want a longer black coffee.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour ! Qu’est-ce que je vous sers ?", translation: "Hello! What can I get you?" },
          { speaker: "learner", text: "Bonjour ! Je voudrais un café, s’il vous plaît.", translation: "Hello! I'd like a coffee, please." },
          { speaker: "tutor", text: "Très bien. Sur place ou à emporter ?", translation: "Very good. For here or to go?" },
          { speaker: "learner", text: "Sur place, s’il vous plaît. C’est tout, merci !", translation: "For here, please. That's all, thank you!" },
        ],
      },
      de: {
        setting: "A specialty coffee bar in Berlin-Mitte",
        keyPhrases: [
          { phrase: "Einen Kaffee, bitte.", meaning: "A coffee, please.", pronunciation: "EYE-nen KAH-feh BIT-teh", register: "core", note: "Notice einen (accusative masculine) because Kaffee is the object." },
          { phrase: "Ich hätte gern einen Cappuccino.", meaning: "I'd like a cappuccino.", pronunciation: "ikh HET-teh gairn EYE-nen kah-poo-CHEE-noh", register: "polite", note: "The most natural, polite way to order in Germany." },
          { phrase: "Ich nehme einen Tee, bitte.", meaning: "I'll take a tea, please.", pronunciation: "ikh NAY-meh EYE-nen tay BIT-teh", register: "casual", note: "Crisp and very common at cafés and bakeries." },
          { phrase: "Das war’s, danke!", meaning: "That's all, thanks!", pronunciation: "dahs vahrs DAHN-keh", register: "follow-up", note: "Use when asked 'Sonst noch etwas?' (Anything else?)." },
        ],
        languageNote: {
          title: "Why 'einen Kaffee' instead of 'ein Kaffee'?",
          explanation:
            "Kaffee is masculine (der Kaffee). When you order it, it's the direct object of an implied verb ('I'd like…'), so masculine ein changes to einen in the accusative case!",
          tip: "Ich hätte gern… works effortlessly for every drink, snack, and meal.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Was darf es sein?", translation: "Hello! What can I get you?" },
          { speaker: "learner", text: "Hallo! Ich hätte gern einen Kaffee, bitte.", translation: "Hello! I'd like a coffee, please." },
          { speaker: "tutor", text: "Gern! Zum Hiertrinken oder zum Mitnehmen?", translation: "Gladly! To drink here or to go?" },
          { speaker: "learner", text: "Zum Hiertrinken, bitte. Das war’s, danke!", translation: "To drink here, please. That's all, thanks!" },
        ],
      },
      es: {
        setting: "A morning coffee bar in Madrid",
        keyPhrases: [
          { phrase: "Un café, por favor.", meaning: "A coffee, please.", pronunciation: "oon kah-FEH por fah-BOR", register: "core", note: "Simple, natural, and polite everywhere." },
          { phrase: "¿Me pone un café con leche, por favor?", meaning: "Could you get me a coffee with milk, please?", pronunciation: "meh POH-neh oon kah-FEH kohn LEH-cheh por fah-BOR", register: "polite", note: "Authentic Spain phrasing — literally 'Will you put me…?'." },
          { phrase: "Quisiera un té, por favor.", meaning: "I would like a tea, please.", pronunciation: "kee-SYEH-rah oon teh por fah-BOR", register: "polite", note: "Extra polite phrasing widely used across Latin America and Spain." },
          { phrase: "Nada más, gracias.", meaning: "Nothing else, thank you.", pronunciation: "NAH-dah mahs GRAH-syahs", register: "follow-up", note: "Natural reply to '¿Algo más?' (Anything else?)." },
        ],
        languageNote: {
          title: "Ordering like a local in Spain vs. Latin America",
          explanation:
            "In Spain, ¿Me pones / Me pone un café? sounds effortlessly natural at a bar. Across Latin America, ¿Me da un café? or Quisiera un café are the everyday favorites.",
          tip: "In Spain, café solo is espresso, cortado has a dash of milk, and café con leche is half coffee, half hot milk.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Buenos días! ¿Qué le pongo?", translation: "Good morning! What can I get you?" },
          { speaker: "learner", text: "¡Buenos días! Un café con leche, por favor.", translation: "Good morning! A coffee with milk, please." },
          { speaker: "tutor", text: "Perfecto. ¿Para tomar aquí o para llevar?", translation: "Perfect. For here or to go?" },
          { speaker: "learner", text: "Para tomar aquí, por favor. Nada más, gracias.", translation: "For here, please. Nothing else, thank you." },
        ],
      },
    },
  },
  {
    skillKey: "m02.ask_price",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "You're eyeing a specialty drink and pastry at the counter without visible price tags. Ask how much an item costs, react to the price, and decide whether to order it.",
    practiceSteps: [
      "Ask the price of a specific drink or pastry",
      "Use a polite or full-sentence variation",
      "React to the price your barista quotes",
      "Decide whether to order it or ask about another item",
    ],
    twistPrompt:
      "Give the price for one item and mention a combo deal with a pastry so the learner reacts and decides.",
    locales: {
      fr: {
        setting: "A patisserie counter in Bordeaux",
        keyPhrases: [
          { phrase: "Ça coûte combien ?", meaning: "How much does that cost?", pronunciation: "sah koot kohm-BYAN", register: "core", note: "Everyday spoken phrasing when pointing at an item." },
          { phrase: "C’est combien, le croissant ?", meaning: "How much is the croissant?", pronunciation: "seh kohm-BYAN luh krwah-SAHN", register: "casual", note: "Super natural way to name the exact item." },
          { phrase: "Combien coûte ce gâteau ?", meaning: "How much does this cake cost?", pronunciation: "kohm-BYAN koot suh gah-TOH", register: "polite", note: "Clean, polite full question." },
          { phrase: "D’accord, j’en prends un !", meaning: "Okay, I'll take one!", pronunciation: "dah-KOR zhahn prahn uhn", register: "follow-up", note: "Natural reaction after hearing a good price." },
        ],
        languageNote: {
          title: "'C’est combien ?' vs. 'Ça coûte combien ?'",
          explanation:
            "Both mean 'How much is it?'. C'est combien ? is slightly faster and also works for asking your total at the register.",
          tip: "In France, €3.50 is spoken 'trois euros cinquante' — euros goes right in the middle!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour ! Nos tartes aux pommes sortent du four.", translation: "Hello! Our apple tarts just came out of the oven." },
          { speaker: "learner", text: "Ça a l’air bon ! Ça coûte combien ?", translation: "That looks good! How much does it cost?" },
          { speaker: "tutor", text: "C’est quatre euros cinquante, ou six euros avec un café.", translation: "It's four fifty, or six euros with a coffee." },
          { speaker: "learner", text: "Super, je prends la formule avec un café, s’il vous plaît.", translation: "Great, I'll take the combo with a coffee, please." },
        ],
      },
      de: {
        setting: "A bakery café in Stuttgart",
        keyPhrases: [
          { phrase: "Wie viel kostet das?", meaning: "How much does that cost?", pronunciation: "vee feel KOS-tet dahs", register: "core", note: "Clear standard question for any single item." },
          { phrase: "Was kostet der Kuchen?", meaning: "How much is the cake?", pronunciation: "vahs KOS-tet dair KOO-khen", register: "casual", note: "Quick everyday variation using Was." },
          { phrase: "Wie viel macht das zusammen?", meaning: "How much is that altogether?", pronunciation: "vee feel mahkht dahs tsoo-ZAH-men", register: "follow-up", note: "Essential when paying for multiple items." },
          { phrase: "Super, das nehme ich!", meaning: "Great, I'll take that!", pronunciation: "ZOO-per dahs NAY-meh ikh", register: "follow-up", note: "Confirms your choice cleanly." },
        ],
        languageNote: {
          title: "Singular 'kostet' vs. plural 'kosten'",
          explanation:
            "Use kostet for one item (Was kostet der Kaffee?) and kosten for multiple items (Was kosten zwei Brötchen?).",
          tip: "Prices like €3,50 use a comma in German and are spoken 'drei Euro fünfzig'.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Heute haben wir frischen Apfelstrudel.", translation: "Hello! Today we have fresh apple strudel." },
          { speaker: "learner", text: "Oh lecker! Wie viel kostet ein Stück?", translation: "Oh delicious! How much does a slice cost?" },
          { speaker: "tutor", text: "Vier Euro zwanzig. Möchtest du eins probieren?", translation: "Four euros twenty. Would you like to try one?" },
          { speaker: "learner", text: "Ja, super, das nehme ich bitte!", translation: "Yes, great, I'll take that please!" },
        ],
      },
      es: {
        setting: "A churrería and café in Valencia",
        keyPhrases: [
          { phrase: "¿Cuánto cuesta?", meaning: "How much does it cost?", pronunciation: "KWAHN-toh KWEHS-tah", register: "core", note: "Universal phrasing across the Spanish-speaking world." },
          { phrase: "¿Cuánto es?", meaning: "How much is it?", pronunciation: "KWAHN-toh ehs", register: "casual", note: "Short, natural question for an item or your total." },
          { phrase: "¿Cuánto vale el té helado?", meaning: "How much is the iced tea?", pronunciation: "KWAHN-toh BAH-leh ehl teh eh-LAH-doh", register: "casual", note: "Very common in Spain using valer." },
          { phrase: "Genial, me lo llevo.", meaning: "Great, I'll take it.", pronunciation: "heh-NYAHL meh loh YEH-boh", register: "follow-up", note: "Confirms you want to buy it." },
        ],
        languageNote: {
          title: "Singular 'cuesta' vs. plural 'cuestan'",
          explanation:
            "Ask ¿Cuánto cuesta esto? for one item, and ¿Cuánto cuestan estos? for more than one.",
          tip: "In Spain, you'll hear ¿Cuánto vale? just as often as ¿Cuánto cuesta? — both mean the same thing.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! Tenemos bizcocho casero hoy.", translation: "Hello! We have homemade cake today." },
          { speaker: "learner", text: "¡Qué buena pinta! ¿Cuánto cuesta?", translation: "Looks great! How much does it cost?" },
          { speaker: "tutor", text: "Tres euros cincuenta. ¿Te pongo un trozo?", translation: "Three euros fifty. Shall I get you a slice?" },
          { speaker: "learner", text: "Sí, por favor, y un café.", translation: "Yes, please, and a coffee." },
        ],
      },
    },
  },
  {
    skillKey: "m02.ask_menu",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "You just sat down at a charming café table and there's no menu on it. Politely ask the server for the menu, listen to the server's highlights, and ask about or choose an option.",
    practiceSteps: [
      "Get the server's attention politely and ask for the menu",
      "Listen as your server mentions two specialties",
      "Ask one short follow-up question or pick an option",
      "Thank the server",
    ],
    twistPrompt:
      "Offer two café options (e.g., espresso drinks vs. seasonal cold brew or pastries) and invite them to ask or pick.",
    locales: {
      fr: {
        setting: "A sidewalk table in Le Marais, Paris",
        keyPhrases: [
          { phrase: "Vous avez un menu ?", meaning: "Do you have a menu?", pronunciation: "voo zah-VAY uhn muh-NÜ", register: "core", note: "Clear and polite at a café, where it gets you the drinks list. In a restaurant, ask for la carte instead: le menu can mean the set meal." },
          { phrase: "Je peux voir la carte, s’il vous plaît ?", meaning: "May I see the menu, please?", pronunciation: "zhuh puh vwahr lah kart seel voo PLAY", register: "polite", note: "In France, la carte is the full menu, whereas le menu often means a set meal!" },
          { phrase: "Excusez-moi !", meaning: "Excuse me!", pronunciation: "ehk-skü-zay MWAH", register: "polite", note: "Polite way to catch a server's eye." },
          { phrase: "Je vais regarder un moment, merci.", meaning: "I'll take a moment to look, thanks.", pronunciation: "zhuh vay ruh-gar-DAY uhn moh-MAHN mehr-SEE", register: "follow-up", note: "Buys you time to browse without feeling rushed." },
        ],
        languageNote: {
          title: "'La carte' vs. 'Le menu' in France",
          explanation:
            "At a café, Vous avez un menu ? simply gets you the list. In a restaurant, though, la carte is the full list of dishes and drinks, while le menu (or la formule) usually refers to a fixed-price multi-course meal.",
          tip: "Asking Est-ce que je peux voir la carte ? immediately sounds like you know French dining culture.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour ! Installez-vous où vous voulez.", translation: "Hello! Sit wherever you'd like." },
          { speaker: "learner", text: "Merci ! Est-ce que vous avez la carte, s’il vous plaît ?", translation: "Thanks! Do you have the menu, please?" },
          { speaker: "tutor", text: "Bien sûr ! Aujourd’hui on a un matcha glacé et un chocolat chaud maison.", translation: "Of course! Today we have an iced matcha and homemade hot chocolate." },
          { speaker: "learner", text: "Oh, le chocolat chaud a l’air super ! Je vais prendre ça.", translation: "Oh, the hot chocolate sounds great! I'll have that." },
        ],
      },
      de: {
        setting: "A garden café in Freiburg",
        keyPhrases: [
          { phrase: "Haben Sie eine Speisekarte?", meaning: "Do you have a menu?", pronunciation: "HAH-ben zee EYE-neh SHPY-zeh-kar-teh", register: "core", note: "Standard polite phrase in German cafés and restaurants." },
          { phrase: "Kann ich bitte die Karte sehen?", meaning: "May I please see the menu?", pronunciation: "kahn ikh BIT-teh dee KAR-teh ZAY-en", register: "polite", note: "Shorter, very natural phrasing using die Karte." },
          { phrase: "Entschuldigung!", meaning: "Excuse me!", pronunciation: "ent-SHOOL-dee-goong", register: "polite", note: "Polite way to get a server's attention." },
          { phrase: "Ich schaue kurz, danke!", meaning: "I'll take a quick look, thanks!", pronunciation: "ikh SHOW-eh koorts DAHN-keh", register: "follow-up", note: "Useful if you need a minute before ordering." },
        ],
        languageNote: {
          title: "Die Speisekarte vs. die Getränkekarte",
          explanation:
            "Speisekarte is the food menu and Getränkekarte is the drinks menu — simply saying die Karte covers both cleanly.",
          tip: "In Germany, it's completely normal to seat yourself unless a sign asks you to wait.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Schön, dass Sie da sind.", translation: "Hello! Nice to have you here." },
          { speaker: "learner", text: "Hallo! Kann ich bitte die Karte sehen?", translation: "Hello! May I please see the menu?" },
          { speaker: "tutor", text: "Natürlich! Wir haben heute Eiskaffee und frischen Minztee.", translation: "Of course! Today we have iced coffee and fresh mint tea." },
          { speaker: "learner", text: "Super, ich nehme den frischen Minztee, bitte.", translation: "Great, I'll take the fresh mint tea, please." },
        ],
      },
      es: {
        setting: "A shaded terrace café in Seville",
        keyPhrases: [
          { phrase: "¿Tiene un menú?", meaning: "Do you have a menu?", pronunciation: "TYEH-neh oon meh-NOO", register: "core", note: "Fine at a café terrace. At lunchtime in a restaurant it can bring the set menú del día, so ask for la carta there." },
          { phrase: "¿Me puede traer la carta, por favor?", meaning: "Could you bring me the menu, please?", pronunciation: "meh PWEH-deh trah-EHR lah KAR-tah por fah-BOR", register: "polite", note: "Just like French, la carta is the full menu while menú del día is the lunch set!" },
          { phrase: "¡Disculpe! / ¡Perdone!", meaning: "Excuse me!", pronunciation: "dees-KOOL-peh / pehr-DOH-neh", register: "polite", note: "Polite way to call a waiter over." },
          { phrase: "Voy a mirar un momento, gracias.", meaning: "I'll look for a moment, thanks.", pronunciation: "boy ah mee-RAHR oon moh-MEHN-toh GRAH-syahs", register: "follow-up", note: "Politely asks for a minute to browse." },
        ],
        languageNote: {
          title: "'La carta' vs. 'El menú del día'",
          explanation:
            "At a café, ¿Tiene un menú? simply gets you the list. In a restaurant, la carta is the full menu, and asking for el menú at lunchtime often brings the fixed-price menú del día (starter, main, drink, and dessert).",
          tip: "Both ¿Tiene la carta? and ¿Puedo ver la carta? are wonderfully polite and clear.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Buenas tardes! ¿Qué les pongo?", translation: "Good afternoon! What can I get you?" },
          { speaker: "learner", text: "¡Buenas tardes! ¿Me puede traer la carta, por favor?", translation: "Good afternoon! Could you bring me the menu, please?" },
          { speaker: "tutor", text: "Claro que sí. Hoy tenemos horchata fría y té de menta.", translation: "Of course. Today we have cold horchata and mint tea." },
          { speaker: "learner", text: "¡Qué rico! Voy a pedir la horchata, por favor.", translation: "How delicious! I'll order the horchata, please." },
        ],
      },
    },
  },
  {
    skillKey: "m02.ask_recommendation",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "You're at an artisan coffee roaster and aren't sure what to pick. Ask the barista for a recommendation, react to the suggestion, and state a preference (like hot vs. iced or sweet vs. strong).",
    practiceSteps: [
      "Ask the barista for a recommendation",
      "Share a preference (e.g., iced, not too sweet, or tea vs. coffee)",
      "React to the barista's suggestion",
      "Order the recommended item or ask for one more idea",
    ],
    twistPrompt:
      "Recommend a signature drink and ask whether they prefer something sweet or strong before confirming the order.",
    locales: {
      fr: {
        setting: "An indie coffee roaster in Paris",
        keyPhrases: [
          { phrase: "Qu’est-ce que vous recommandez ?", meaning: "What do you recommend?", pronunciation: "kehs kuh voo ruh-koh-mahn-DAY", register: "core", note: "Polite, natural question in any café or restaurant." },
          { phrase: "Que me conseillez-vous ?", meaning: "What do you advise/suggest for me?", pronunciation: "kuh muh kohn-say-yay VOO", register: "polite", note: "Elegant alternative using conseiller." },
          { phrase: "J’aime bien quelque chose de léger.", meaning: "I like something light.", pronunciation: "zhem byan kel-kuh shohz duh lay-ZHAY", register: "follow-up", note: "Helps narrow down the recommendation." },
          { phrase: "Parfait, je vais essayer ça !", meaning: "Perfect, I'll try that!", pronunciation: "par-FAY zhuh vay eh-say-YAY sah", register: "follow-up", note: "Warm way to accept a recommendation." },
        ],
        languageNote: {
          title: "'Recommander' vs. 'Conseiller'",
          explanation:
            "Both work great! Recommander is slightly more direct ('recommend'), while conseiller feels personal ('advise me'). Notice quelque chose ALWAYS takes de before an adjective (quelque chose de frais = something refreshing).",
          tip: "In casual conversation, Vous recommandez quoi ? is also heard everywhere.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour ! Vous hésitez ?", translation: "Hello! Having trouble deciding?" },
          { speaker: "learner", text: "Oui ! Qu’est-ce que vous recommandez ?", translation: "Yes! What do you recommend?" },
          { speaker: "tutor", text: "Notre café noisette est très populaire. Vous préférez chaud ou glacé ?", translation: "Our espresso with a splash of milk is very popular. Do you prefer hot or iced?" },
          { speaker: "learner", text: "Chaud, s’il vous plaît. Je vais essayer ça !", translation: "Hot, please. I'll try that!" },
        ],
      },
      de: {
        setting: "A third-wave coffee shop in Munich",
        keyPhrases: [
          { phrase: "Was empfehlen Sie?", meaning: "What do you recommend?", pronunciation: "vahs emp-FAY-len zee", register: "core", note: "Polite standard question with Sie." },
          { phrase: "Was kannst du empfehlen?", meaning: "What can you recommend? (casual)", pronunciation: "vahs kahnst doo emp-FAY-len", register: "casual", note: "Great for relaxed young cafés that use du." },
          { phrase: "Ich mag es nicht zu süß.", meaning: "I don't like it too sweet.", pronunciation: "ikh mahk ehs nikht tsoo züs", register: "follow-up", note: "Useful preference phrase." },
          { phrase: "Klingt gut, das probiere ich!", meaning: "Sounds good, I'll try that!", pronunciation: "klingt goot dahs pro-BEE-reh ikh", register: "follow-up", note: "Enthusiastic acceptance." },
        ],
        languageNote: {
          title: "The silent 'h' in 'empfehlen'",
          explanation:
            "In German, an 'h' after a vowel lengthens that vowel rather than making a breathy sound — so empfehlen stretches the 'e': emp-FAY-len.",
          tip: "Klingt gut! ('Sounds good!') is a super versatile reaction you can use in any conversation.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Kann ich dir helfen?", translation: "Hello! Can I help you?" },
          { speaker: "learner", text: "Ja, gern! Was kannst du empfehlen?", translation: "Yes, please! What can you recommend?" },
          { speaker: "tutor", text: "Unser Hafer-Flat-White ist toll. Magst du es lieber stark oder mild?", translation: "Our oat flat white is great. Do you prefer it strong or mild?" },
          { speaker: "learner", text: "Lieber mild. Klingt gut, das probiere ich!", translation: "Mild, please. Sounds good, I'll try that!" },
        ],
      },
      es: {
        setting: "A specialty café in Barcelona",
        keyPhrases: [
          { phrase: "¿Qué recomienda?", meaning: "What do you recommend? (polite)", pronunciation: "keh reh-koh-MYEHN-dah", register: "core", note: "Polite standard form using usted." },
          { phrase: "¿Qué me recomiendas?", meaning: "What do you recommend for me? (casual)", pronunciation: "keh meh reh-koh-MYEHN-dahs", register: "casual", note: "Warm everyday form in modern cafés." },
          { phrase: "Prefiero algo no muy dulce.", meaning: "I prefer something not too sweet.", pronunciation: "preh-FYEH-roh AHL-goh noh mwee DOOL-seh", register: "follow-up", note: "Helps the barista pick the right drink." },
          { phrase: "¡Suena bien! Voy a probar eso.", meaning: "Sounds good! I'll try that.", pronunciation: "SWEH-nah byehn boy ah proh-BAHR EH-soh", register: "follow-up", note: "Natural reaction to a great suggestion." },
        ],
        languageNote: {
          title: "Stem change: recomendar → recomienda",
          explanation:
            "Recomendar is a 'boot verb' whose 'e' splits into 'ie' in the present tense: yo recomiendo, tú recomiendas, usted recomienda.",
          tip: "Adding me (¿Qué me recomiendas?) makes the question warmer and more personal.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! ¿Buscas algo especial hoy?", translation: "Hello! Looking for something special today?" },
          { speaker: "learner", text: "¡Sí! ¿Qué me recomiendas?", translation: "Yes! What do you recommend for me?" },
          { speaker: "tutor", text: "Nuestro café con hielo y canela está buenísimo. ¿Te gusta dulce?", translation: "Our iced cinnamon coffee is amazing. Do you like it sweet?" },
          { speaker: "learner", text: "Prefiero algo no muy dulce, pero ¡voy a probarlo!", translation: "I prefer something not too sweet, but I'll try it!" },
        ],
      },
    },
  },
  {
    skillKey: "m02.ask_different_size",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "The barista reaches for a giant cup for your drink. Politely ask for a smaller (or medium) size, check which sizes are available, and confirm your choice.",
    practiceSteps: [
      "Politely ask for a smaller or different size",
      "Understand the available size options",
      "Confirm the exact size you want",
      "Thank the barista",
    ],
    twistPrompt:
      "Offer two sizes (small and medium) and mention the slight price difference so the learner confirms clearly.",
    locales: {
      fr: {
        setting: "The counter of a modern café in Lyon",
        keyPhrases: [
          { phrase: "Vous avez une taille plus petite ?", meaning: "Do you have a smaller size?", pronunciation: "voo zah-VAY ün tye plü puh-TEET", register: "core", note: "Clear and polite — works for drinks and clothes too." },
          { phrase: "En plus petit, s’il vous plaît.", meaning: "In a smaller size, please.", pronunciation: "ahn plü puh-TEE seel voo PLAY", register: "casual", note: "Short, idiomatic café phrasing." },
          { phrase: "Quelles tailles avez-vous ?", meaning: "Which sizes do you have?", pronunciation: "kel tye ah-vay VOO", register: "follow-up", note: "Lets you compare small, medium, and large." },
          { phrase: "La taille moyenne, c’est parfait.", meaning: "The medium size is perfect.", pronunciation: "lah tye mwah-YEN seh par-FAY", register: "follow-up", note: "Confirms your final pick." },
        ],
        languageNote: {
          title: "'Plus petit(e)' and adjective agreement",
          explanation:
            "French doesn't have an '-er' suffix like 'smaller' — just put plus before the adjective! Because la taille is feminine, petit becomes petite (une taille plus petite).",
          tip: "In French cafés, petit (small), moyen (medium), and grand (large) cover every cup size.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Un grand latte, c’est ça ?", translation: "A large latte, right?" },
          { speaker: "learner", text: "Pardon, vous avez une taille plus petite ?", translation: "Sorry, do you have a smaller size?" },
          { speaker: "tutor", text: "Oui, bien sûr ! On a petit ou moyen.", translation: "Yes, of course! We have small or medium." },
          { speaker: "learner", text: "Moyen, c’est parfait, merci !", translation: "Medium is perfect, thank you!" },
        ],
      },
      de: {
        setting: "A busy coffee stand in Frankfurt",
        keyPhrases: [
          { phrase: "Haben Sie eine kleinere Größe?", meaning: "Do you have a smaller size?", pronunciation: "HAH-ben zee EYE-neh KLY-neh-reh GRUR-seh", register: "core", note: "Polite, clear, and works for drinks or shopping." },
          { phrase: "Lieber eine Nummer kleiner, bitte.", meaning: "Rather one size smaller, please.", pronunciation: "LEE-ber EYE-neh NOO-mer KLY-ner BIT-teh", register: "casual", note: "Very natural everyday German." },
          { phrase: "Welche Größen gibt es?", meaning: "Which sizes are there?", pronunciation: "VEL-kheh GRUR-sen gipt ehs", register: "follow-up", note: "Helpful follow-up to hear the options." },
          { phrase: "Mittel passt perfekt, danke!", meaning: "Medium works great, thanks!", pronunciation: "MIT-tel pahst pair-FEKT DAHN-keh", register: "follow-up", note: "Clean confirmation." },
        ],
        languageNote: {
          title: "Forming comparatives: klein → kleiner",
          explanation:
            "Just like English '-er', German adds -er to make comparatives: klein → kleiner (smaller), groß → größer (larger). Before feminine die Größe, add -e: eine kleinere Größe.",
          tip: "Drink sizes in Germany are usually klein (small), mittel (medium), and groß (large).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Also einen großen Cappuccino, richtig?", translation: "So a large cappuccino, right?" },
          { speaker: "learner", text: "Entschuldigung, haben Sie eine kleinere Größe?", translation: "Excuse me, do you have a smaller size?" },
          { speaker: "tutor", text: "Klar, wir haben klein und mittel.", translation: "Sure, we have small and medium." },
          { speaker: "learner", text: "Mittel passt perfekt, danke!", translation: "Medium works great, thanks!" },
        ],
      },
      es: {
        setting: "An iced-coffee shop in Madrid",
        keyPhrases: [
          { phrase: "¿Tiene un tamaño más pequeño?", meaning: "Do you have a smaller size?", pronunciation: "TYEH-neh oon tah-MAH-nyoh mahs peh-KEH-nyoh", register: "core", note: "Tamaño is the natural word for drink/portion sizes." },
          { phrase: "Más pequeño, por favor.", meaning: "Smaller, please.", pronunciation: "mahs peh-KEH-nyoh por fah-BOR", register: "casual", note: "Quick, polite request at the counter." },
          { phrase: "¿Qué tamaños tienen?", meaning: "What sizes do you have?", pronunciation: "keh tah-MAH-nyohs TYEH-nehn", register: "follow-up", note: "Asks for the available cup sizes." },
          { phrase: "El mediano está perfecto, gracias.", meaning: "The medium is perfect, thanks.", pronunciation: "ehl meh-DYAH-noh ehs-TAH pehr-FEHK-toh GRAH-syahs", register: "follow-up", note: "Confirms your chosen size." },
        ],
        languageNote: {
          title: "'Tamaño' for drinks & food vs. 'talla' for clothes",
          explanation:
            "Both translate as 'size', and people will understand either — but tamaño is standard for cups, pizzas, and objects, while talla is used for clothing and shoes.",
          tip: "Remember pequeño (small), mediano (medium), and grande (large).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Aquí tiene su café grande.", translation: "Here's your large coffee." },
          { speaker: "learner", text: "Perdone, ¿tiene un tamaño más pequeño?", translation: "Excuse me, do you have a smaller size?" },
          { speaker: "tutor", text: "Sí, claro, tenemos pequeño y mediano.", translation: "Yes, of course, we have small and medium." },
          { speaker: "learner", text: "El mediano está perfecto, gracias.", translation: "The medium is perfect, thanks." },
        ],
      },
    },
  },
  {
    skillKey: "m02.check_ingredient",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "You're about to order a drink or pastry, but want to check an ingredient (like milk, nuts, or sugar). Ask clearly, understand the barista's answer, and ask for an alternative if needed.",
    practiceSteps: [
      "Ask whether the item contains milk, nuts, or another ingredient",
      "Listen to the barista's answer",
      "Ask for an alternative (like oat milk or a different option)",
      "Confirm your final choice politely",
    ],
    twistPrompt:
      "Say the default drink does contain regular milk, then offer oat milk or soy milk as an alternative.",
    locales: {
      fr: {
        setting: "A neighborhood bakery-café in Paris",
        keyPhrases: [
          { phrase: "Il y a du lait dedans ?", meaning: "Is there milk in it?", pronunciation: "eel yah dü lay duh-DAHN", register: "core", note: "Natural spoken French for checking ingredients." },
          { phrase: "Est-ce que ça contient des noix ?", meaning: "Does this contain nuts?", pronunciation: "ehs kuh sah kohn-TYAN day nwah", register: "polite", note: "Clear phrasing for allergies." },
          { phrase: "Vous avez du lait d’avoine ?", meaning: "Do you have oat milk?", pronunciation: "voo zah-VAY dü lay dah-VWAHN", register: "follow-up", note: "Practical café follow-up." },
          { phrase: "Sans lait, s’il vous plaît.", meaning: "Without milk, please.", pronunciation: "sahn lay seel voo PLAY", register: "follow-up", note: "Works with any ingredient after sans." },
        ],
        languageNote: {
          title: "'Il y a' + partitive 'du / de la / des'",
          explanation:
            "When asking if something contains an uncountable ingredient, French uses du (masculine: du lait, du sucre), de la (feminine: de la crème), or des (plural: des noix).",
          tip: "After sans ('without'), drop the article completely: sans lait, sans sucre, sans gluten.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Notre chocolat chaud maison est prêt !", translation: "Our homemade hot chocolate is ready!" },
          { speaker: "learner", text: "Excusez-moi, il y a du lait dedans ?", translation: "Excuse me, is there milk in it?" },
          { speaker: "tutor", text: "Oui, du lait entier, mais on peut le faire au lait d’avoine.", translation: "Yes, whole milk, but we can make it with oat milk." },
          { speaker: "learner", text: "Super ! Au lait d’avoine, s’il vous plaît.", translation: "Great! With oat milk, please." },
        ],
      },
      de: {
        setting: "An organic café in Berlin",
        keyPhrases: [
          { phrase: "Ist da Milch drin?", meaning: "Is there milk in it?", pronunciation: "ist dah milkh drin", register: "core", note: "Everyday spoken German — crisp and clear." },
          { phrase: "Enthält das Nüsse?", meaning: "Does that contain nuts?", pronunciation: "ent-HELT dahs NÜ-seh", register: "polite", note: "Useful phrasing for allergies." },
          { phrase: "Haben Sie Hafermilch?", meaning: "Do you have oat milk?", pronunciation: "HAH-ben zee HAH-fer-milkh", register: "follow-up", note: "Very common in German cafés." },
          { phrase: "Ohne Milch, bitte.", meaning: "Without milk, please.", pronunciation: "OH-neh milkh BIT-teh", register: "follow-up", note: "Simple and direct." },
        ],
        languageNote: {
          title: "Spoken 'drin' vs. written 'darin'",
          explanation:
            "In real conversation, Germans almost always shorten darin ('in there') to drin: Ist da Milch drin? Ist da Zucker drin?",
          tip: "Know ohne (without) and mit (with) — mit Hafermilch, bitte gets you what you want in seconds.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Möchtest du unseren Chai Latte probieren?", translation: "Would you like to try our chai latte?" },
          { speaker: "learner", text: "Gerne, aber ist da Milch drin?", translation: "Gladly, but is there milk in it?" },
          { speaker: "tutor", text: "Normalerweise ja, aber wir haben auch Hafermilch.", translation: "Normally yes, but we also have oat milk." },
          { speaker: "learner", text: "Perfekt! Dann mit Hafermilch, bitte.", translation: "Perfect! Then with oat milk, please." },
        ],
      },
      es: {
        setting: "A pastry café in Madrid",
        keyPhrases: [
          { phrase: "¿Lleva leche?", meaning: "Does it have milk in it?", pronunciation: "YEH-bah LEH-cheh", register: "core", note: "Literally 'Does it carry milk?' — the most native way to ask about ingredients!" },
          { phrase: "¿Tiene frutos secos?", meaning: "Does it have nuts?", pronunciation: "TYEH-neh FROO-tohs SEH-kohs", register: "polite", note: "Essential allergy question." },
          { phrase: "¿Tienen leche de avena?", meaning: "Do you have oat milk?", pronunciation: "TYEH-nehn LEH-cheh deh ah-BEH-nah", register: "follow-up", note: "Handy café substitution." },
          { phrase: "Sin leche, por favor.", meaning: "Without milk, please.", pronunciation: "seen LEH-cheh por fah-BOR", register: "follow-up", note: "Clean and unmistakable." },
        ],
        languageNote: {
          title: "Why native speakers use 'llevar' for ingredients",
          explanation:
            "While ¿Tiene leche? is completely correct, Spanish speakers love using llevar for dish ingredients: ¿Qué lleva esto? ('What's in this?') and ¿Lleva leche? ('Does it have milk?').",
          tip: "Pair sin (without) or con (with) to customize any drink: con leche de avena, por favor.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¿Te apetece un café bombón?", translation: "Do you feel like a café bombón?" },
          { speaker: "learner", text: "Perdone, ¿lleva leche?", translation: "Excuse me, does it have milk in it?" },
          { speaker: "tutor", text: "Sí, lleva leche condensada. ¿Prefieres leche de avena?", translation: "Yes, it has condensed milk. Do you prefer oat milk?" },
          { speaker: "learner", text: "Sí, con leche de avena, por favor.", translation: "Yes, with oat milk, please." },
        ],
      },
    },
  },
  {
    skillKey: "m02.choose_drink",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "Your barista offers you a choice between two drinks (like coffee vs. tea, or hot vs. iced). Express your preference clearly, explain briefly why if asked, and confirm your drink.",
    practiceSteps: [
      "Listen to the two drink options offered",
      "State which drink you prefer",
      "Answer a follow-up about why or how you take it",
      "Confirm the order politely",
    ],
    twistPrompt:
      "Ask a follow-up preference (e.g., green tea vs. black tea, or sugar/lemon) so they choose a second time naturally.",
    locales: {
      fr: {
        setting: "An afternoon tea salon in Lyon",
        keyPhrases: [
          { phrase: "Je préfère le thé.", meaning: "I prefer tea.", pronunciation: "zhuh pray-FAIR luh tay", register: "core", note: "Use le/la/les after préférer and aimer." },
          { phrase: "Je prends le café, s’il vous plaît.", meaning: "I'll take the coffee, please.", pronunciation: "zhuh prahn luh kah-FAY seel voo PLAY", register: "casual", note: "Direct way to pick one option." },
          { phrase: "Plutôt du thé vert.", meaning: "Green tea, rather.", pronunciation: "plü-TOH dü tay vair", register: "follow-up", note: "Plutôt ('rather') sounds wonderfully natural when choosing." },
          { phrase: "Sans sucre, merci.", meaning: "Without sugar, thanks.", pronunciation: "sahn SÜ-kruh mehr-SEE", register: "follow-up", note: "Handy finishing detail." },
        ],
        languageNote: {
          title: "Always use 'le / la / les' with 'préférer'",
          explanation:
            "In English we say 'I prefer tea' with no 'the', but French always keeps the definite article when talking about likes and preferences: Je préfère le thé, J'aime le café.",
          tip: "Use plutôt ('rather') to refine a choice politely: Plutôt chaud, merci.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Vous voulez du café ou du thé ?", translation: "Would you like coffee or tea?" },
          { speaker: "learner", text: "Je préfère le thé, s’il vous plaît.", translation: "I prefer tea, please." },
          { speaker: "tutor", text: "Très bien ! Thé vert ou thé noir ?", translation: "Very good! Green tea or black tea?" },
          { speaker: "learner", text: "Plutôt du thé vert, sans sucre, merci.", translation: "Green tea rather, without sugar, thanks." },
        ],
      },
      de: {
        setting: "A quiet afternoon café in Hamburg",
        keyPhrases: [
          { phrase: "Ich nehme lieber Tee.", meaning: "I'd rather have tea.", pronunciation: "ikh NAY-meh LEE-ber tay", register: "core", note: "Adding lieber ('rather') is the most natural way to express preference in German!" },
          { phrase: "Ich trinke lieber Kaffee.", meaning: "I prefer drinking coffee.", pronunciation: "ikh TRING-keh LEE-ber KAH-feh", register: "casual", note: "Natural everyday phrasing." },
          { phrase: "Grüner Tee, bitte.", meaning: "Green tea, please.", pronunciation: "GRÜ-ner tay BIT-teh", register: "follow-up", note: "Narrows down your choice." },
          { phrase: "Mit Zitrone, aber ohne Zucker.", meaning: "With lemon, but without sugar.", pronunciation: "mit tsee-TROH-neh AH-ber OH-neh TSOO-ker", register: "follow-up", note: "Connects two details naturally." },
        ],
        languageNote: {
          title: "The secret power of 'lieber'",
          explanation:
            "Instead of a heavy verb like bevorzugen ('to prefer'), German speakers simply drop lieber right after any verb: Ich nehme lieber Tee ('I'd rather take tea'), Ich mag lieber Kaffee.",
          tip: "Remember the triad: gern (gladly) → lieber (rather/prefer) → am liebsten (favorite)!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Möchtest du Kaffee oder Tee?", translation: "Would you like coffee or tea?" },
          { speaker: "learner", text: "Ich nehme lieber Tee, bitte.", translation: "I'd rather have tea, please." },
          { speaker: "tutor", text: "Gern! Grüner Tee oder schwarzer Tee?", translation: "Gladly! Green tea or black tea?" },
          { speaker: "learner", text: "Grüner Tee, bitte, ohne Zucker.", translation: "Green tea, please, without sugar." },
        ],
      },
      es: {
        setting: "A sunny corner café in Málaga",
        keyPhrases: [
          { phrase: "Prefiero el té.", meaning: "I prefer tea.", pronunciation: "preh-FYEH-roh ehl teh", register: "core", note: "Clear preference using preferir." },
          { phrase: "Me quedo con el té.", meaning: "I'll go with the tea.", pronunciation: "meh KEH-doh kohn ehl teh", register: "casual", note: "Super idiomatic way to decide between options!" },
          { phrase: "Mejor té verde, por favor.", meaning: "Green tea is better, please.", pronunciation: "meh-HOR teh BEHR-deh por fah-BOR", register: "follow-up", note: "Mejor works just like 'rather' when choosing." },
          { phrase: "Con limón, sin azúcar.", meaning: "With lemon, without sugar.", pronunciation: "kohn lee-MOHN seen ah-SOO-kar", register: "follow-up", note: "Polishes your order." },
        ],
        languageNote: {
          title: "'Me quedo con…' for choosing between options",
          explanation:
            "When deciding between two items, Me quedo con… (literally 'I stay with…') sounds effortlessly native — works at cafés, markets, and clothing shops alike.",
          tip: "Remember preferir has a stem change: prefiero (I prefer), prefieres (you prefer).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¿Prefieres café o té esta tarde?", translation: "Do you prefer coffee or tea this afternoon?" },
          { speaker: "learner", text: "Prefiero el té, por favor.", translation: "I prefer tea, please." },
          { speaker: "tutor", text: "Estupendo. ¿Té verde o té negro?", translation: "Wonderful. Green tea or black tea?" },
          { speaker: "learner", text: "Me quedo con el té verde, sin azúcar.", translation: "I'll go with the green tea, without sugar." },
        ],
      },
    },
  },
  {
    skillKey: "m02.where_to_have_order",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "You've just ordered your drink and the barista asks whether it's for here or to go. Answer clearly (and try both options), then ask where to sit or pick up your cup.",
    practiceSteps: [
      "Say clearly whether it is for here or to go",
      "Try the other option too, so you can handle both",
      "Ask a quick follow-up (e.g., if a terrace table is free or where to pick up)",
      "Thank the barista",
    ],
    twistPrompt:
      "Mention that sitting on the terrace costs slightly more or ask if they'd like a cup sleeve/bag, so the learner responds naturally.",
    locales: {
      fr: {
        setting: "A busy Parisian espresso counter",
        keyPhrases: [
          { phrase: "Sur place, s’il vous plaît.", meaning: "For here, please.", pronunciation: "sür plahs seel voo PLAY", register: "core", note: "Literally 'on site' — standard everywhere in France." },
          { phrase: "À emporter, s’il vous plaît.", meaning: "To go, please.", pronunciation: "ah ahm-por-TAY seel voo PLAY", register: "core", note: "Literally 'to carry away'." },
          { phrase: "On peut s’asseoir en terrasse ?", meaning: "Can we sit on the terrace?", pronunciation: "ohn puh sah-SWAHR ahn teh-RAHS", register: "follow-up", note: "Classic French café question." },
          { phrase: "Je vais m’installer là-bas.", meaning: "I'll sit over there.", pronunciation: "zhuh vay man-stah-LAY lah-BAH", register: "follow-up", note: "Natural confirmation when staying." },
        ],
        languageNote: {
          title: "Counter vs. Terrace prices in France",
          explanation:
            "In traditional French cafés, drinking au comptoir (at the bar) is often cheaper than sitting en terrasse (on the terrace), because table service is included!",
          tip: "Listen for the fast pair 'Sur place ou à emporter ?' — you'll hear it at every café and bakery.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Un café crème et un croissant. Sur place ou à emporter ?", translation: "A coffee with milk and a croissant. For here or to go?" },
          { speaker: "learner", text: "Sur place, s’il vous plaît.", translation: "For here, please." },
          { speaker: "tutor", text: "Parfait ! Vous préférez à l’intérieur ou en terrasse ?", translation: "Perfect! Do you prefer inside or on the terrace?" },
          { speaker: "learner", text: "En terrasse, merci beaucoup !", translation: "On the terrace, thank you very much!" },
        ],
      },
      de: {
        setting: "A modern bakery café in Munich",
        keyPhrases: [
          { phrase: "Zum Hiertrinken, bitte.", meaning: "To drink here, please.", pronunciation: "tsoom HEER-tring-ken BIT-teh", register: "core", note: "Standard German café phrase (or Zum Hieressen for food)." },
          { phrase: "Zum Mitnehmen, bitte.", meaning: "To go / takeaway, please.", pronunciation: "tsoom MIT-nay-men BIT-teh", register: "core", note: "Works for both drinks and food." },
          { phrase: "Ist der Tisch draußen frei?", meaning: "Is the table outside free?", pronunciation: "ist dair tish DROW-sen fry", register: "follow-up", note: "Handy when staying for a coffee." },
          { phrase: "Ich habe meinen eigenen Becher.", meaning: "I have my own cup.", pronunciation: "ikh HAH-beh MY-nen EYE-geh-nen BEH-kher", register: "follow-up", note: "Very popular in eco-conscious German cafés!" },
        ],
        languageNote: {
          title: "Reusable cups (Pfandbecher) in Germany",
          explanation:
            "Many German cafés offer a reusable cup deposit (Pfandbecher) when you order zum Mitnehmen — you pay €1–2 deposit and get it back when you return the cup.",
          tip: "Zum Hiertrinken (for drinks) and Zum Hieressen (for food) both start with zum + capitalized verb.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Einen Latte Macchiato. Zum Hiertrinken oder zum Mitnehmen?", translation: "One latte macchiato. For here or to go?" },
          { speaker: "learner", text: "Zum Mitnehmen, bitte.", translation: "To go, please." },
          { speaker: "tutor", text: "Gern! Möchtest du einen Deckel dazu?", translation: "Gladly! Would you like a lid with that?" },
          { speaker: "learner", text: "Ja, bitte, danke schön!", translation: "Yes, please, thank you very much!" },
        ],
      },
      es: {
        setting: "A corner coffee bar in Barcelona",
        keyPhrases: [
          { phrase: "Para tomar aquí, por favor.", meaning: "For here, please.", pronunciation: "PAH-rah toh-MAHR ah-KEE por fah-BOR", register: "core", note: "Clear and polite anywhere in the Spanish-speaking world." },
          { phrase: "Para llevar, por favor.", meaning: "To go, please.", pronunciation: "PAH-rah yeh-BAHR por fah-BOR", register: "core", note: "Standard phrasing for takeaway drinks and food." },
          { phrase: "¿Puedo sentarme en la terraza?", meaning: "Can I sit on the terrace?", pronunciation: "PWEH-doh sehn-TAR-meh ehn lah teh-RAH-sah", register: "follow-up", note: "Handy for outdoor tables." },
          { phrase: "Con tapa, por favor.", meaning: "With a lid, please.", pronunciation: "kohn TAH-pah por fah-BOR", register: "follow-up", note: "Useful for takeaway coffee." },
        ],
        languageNote: {
          title: "Short and sweet: 'Aquí' vs. 'Para llevar'",
          explanation:
            "You'll hear baristas ask '¿Para tomar aquí o para llevar?' — answering 'Para tomar aquí, por favor' or simply 'Para llevar, gracias' is completely natural.",
          tip: "Remember llevar means 'to carry/take' (and also 'to contain' for ingredients!).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Un cortado. ¿Para tomar aquí o para llevar?", translation: "One cortado. For here or to go?" },
          { speaker: "learner", text: "Para tomar aquí, por favor.", translation: "For here, please." },
          { speaker: "tutor", text: "Estupendo. ¿En la barra o en la terraza?", translation: "Great. At the bar or on the terrace?" },
          { speaker: "learner", text: "En la terraza, por favor. ¡Gracias!", translation: "On the terrace, please. Thanks!" },
        ],
      },
    },
  },
  {
    skillKey: "m02.pay_by_card",
    moduleNumber: 2,
    estimatedMinutes: 7,
    levelLabel: "Elementary · A2",
    roleplayBrief:
      "You're ready to pay at the café register. Ask if you can pay by card (or contactless), respond when the cashier asks if you'd like a receipt, and say goodbye politely.",
    practiceSteps: [
      "Ask whether you can pay by card",
      "Confirm contactless / tap to pay if offered",
      "Answer whether you want a receipt",
      "Thank the cashier and say goodbye",
    ],
    twistPrompt:
      "Quote the total, confirm contactless works, and ask whether they need a receipt so they handle the whole checkout.",
    locales: {
      fr: {
        setting: "The checkout counter of a boulangerie in Lyon",
        keyPhrases: [
          { phrase: "Je peux payer par carte ?", meaning: "Can I pay by card?", pronunciation: "zhuh puh pay-YAY par kart", register: "core", note: "Polite everyday phrasing." },
          { phrase: "Vous acceptez le sans contact ?", meaning: "Do you accept contactless?", pronunciation: "voo zahk-sep-TAY luh sahn kohn-TAHKT", register: "polite", note: "Super common in France for Apple Pay / tap." },
          { phrase: "Non merci, pas besoin de ticket.", meaning: "No thanks, no need for a receipt.", pronunciation: "nohn mehr-SEE pah buh-ZWAN duh tee-KAY", register: "follow-up", note: "Natural reply to 'Vous voulez le ticket ?'" },
          { phrase: "Oui, je veux bien le reçu, merci.", meaning: "Yes, I'd like the receipt, thanks.", pronunciation: "wee zhuh vuh byan luh ruh-SÜ mehr-SEE", register: "follow-up", note: "Notice je veux bien is actually polite ('I'd be glad to')!" },
        ],
        languageNote: {
          title: "'Carte bancaire' & 'Sans contact'",
          explanation:
            "In France you'll hear par carte or par CB (carte bancaire), and contactless tap is sans contact. For receipts, cafés usually say le ticket rather than le reçu.",
          tip: "While Je veux sounds blunt, Je veux bien means 'I'd love to / Yes please' and sounds super polite!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Ça vous fait sept euros vingt, s’il vous plaît.", translation: "That comes to seven euros twenty, please." },
          { speaker: "learner", text: "Je peux payer par carte, sans contact ?", translation: "Can I pay by card, contactless?" },
          { speaker: "tutor", text: "Bien sûr, posez votre carte ici. Vous voulez le ticket ?", translation: "Of course, tap your card here. Would you like the receipt?" },
          { speaker: "learner", text: "Non merci, bonne journée !", translation: "No thanks, have a good day!" },
        ],
      },
      de: {
        setting: "The counter of a café in Berlin",
        keyPhrases: [
          { phrase: "Kann ich mit Karte zahlen?", meaning: "Can I pay by card?", pronunciation: "kahn ikh mit KAR-teh TSAH-len", register: "core", note: "Essential question in Germany, since some spots are cash-only!" },
          { phrase: "Geht kontaktlos?", meaning: "Does contactless work?", pronunciation: "gayt kon-TAHKT-lohs", register: "casual", note: "Quick, idiomatic check for tap/phone pay." },
          { phrase: "Nein danke, ich brauche keinen Beleg.", meaning: "No thanks, I don't need a receipt.", pronunciation: "nine DAHN-keh ikh BROW-kheh KY-nen beh-LAYK", register: "follow-up", note: "Also called der Bon or die Quittung." },
          { phrase: "Stimmt so, danke!", meaning: "Keep the change, thanks!", pronunciation: "shtimt zoh DAHN-keh", register: "follow-up", note: "Classic German tipping phrase." },
        ],
        languageNote: {
          title: "Always ask 'Kann ich mit Karte zahlen?' in Germany",
          explanation:
            "Germany is increasingly card-friendly, but smaller bakeries and cafés still sometimes say Nur Barzahlung (cash only) or have a minimum. Asking up front avoids surprises.",
          tip: "Zahlen and bezahlen both mean 'to pay' — zahlen is shorter and preferred in speech.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Das macht zusammen sechs Euro fünfzig.", translation: "That comes to six euros fifty altogether." },
          { speaker: "learner", text: "Kann ich mit Karte zahlen?", translation: "Can I pay by card?" },
          { speaker: "tutor", text: "Ja, klar, einfach dranhalten. Brauchst du den Beleg?", translation: "Yes, sure, just tap it. Do you need the receipt?" },
          { speaker: "learner", text: "Nein danke! Schönen Tag noch!", translation: "No thanks! Have a nice day!" },
        ],
      },
      es: {
        setting: "The bar counter of a café in Madrid",
        keyPhrases: [
          { phrase: "¿Puedo pagar con tarjeta?", meaning: "Can I pay by card?", pronunciation: "PWEH-doh pah-GAR kohn tar-HEH-tah", register: "core", note: "Universal across Spain and Latin America." },
          { phrase: "¿Aceptan pago con móvil?", meaning: "Do you accept phone payment?", pronunciation: "ah-SEHP-tahn PAH-goh kohn MOH-beel", register: "polite", note: "Great for Apple Pay / Google Pay." },
          { phrase: "No hace falta copia, gracias.", meaning: "No need for a copy/receipt, thanks.", pronunciation: "noh AH-seh FAHL-tah KOH-pyah GRAH-syahs", register: "follow-up", note: "In Spain, cashiers ask '¿Quieres copia?' for the card receipt." },
          { phrase: "Sí, la copia por favor.", meaning: "Yes, the receipt please.", pronunciation: "see lah KOH-pyah por fah-BOR", register: "follow-up", note: "Polite way to ask for the receipt." },
        ],
        languageNote: {
          title: "'Con tarjeta' vs. 'En efectivo'",
          explanation:
            "Card is con tarjeta and cash is en efectivo. In Spain, cards are accepted almost everywhere even for a single €1.80 coffee!",
          tip: "Pronounce the 'j' in tarjeta like a breathy English 'h': tar-HEH-tah.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Son cinco euros cuarenta en total.", translation: "That's five euros forty in total." },
          { speaker: "learner", text: "¿Puedo pagar con tarjeta?", translation: "Can I pay by card?" },
          { speaker: "tutor", text: "¡Claro! Acerca la tarjeta aquí. ¿Quieres copia?", translation: "Of course! Tap the card here. Would you like a receipt?" },
          { speaker: "learner", text: "No hace falta, gracias. ¡Hasta luego!", translation: "No need, thanks. See you later!" },
        ],
      },
    },
  },
  {
    skillKey: "m02.cafe_roleplay",
    moduleNumber: 2,
    estimatedMinutes: 9,
    levelLabel: "Elementary · A2 Capstone",
    roleplayBrief:
      "Module 2 Capstone! Run a complete café visit from start to finish: greet your server, ask a question about the menu or an ingredient, order your drink with size and for-here/to-go, ask for the bill, and pay by card.",
    practiceSteps: [
      "Greet the barista and ask about the menu or a recommendation",
      "Order your drink politely with size or ingredient preference",
      "Confirm whether it is for here or to go",
      "Ask for the bill, pay by card, and say goodbye",
    ],
    twistPrompt:
      "Weave in one realistic detail (like offering oat milk or asking if they want a receipt) so the full café visit feels authentic.",
    locales: {
      fr: {
        setting: "A sunlit Parisian café, from first order to the bill",
        keyPhrases: [
          { phrase: "Bonjour ! Qu’est-ce que vous recommandez ?", meaning: "Hello! What do you recommend?", pronunciation: "bohn-ZHOOR kehs kuh voo ruh-koh-mahn-DAY", register: "polite", note: "Warm, confident opening." },
          { phrase: "Je voudrais un café crème, sur place.", meaning: "I'd like a coffee with milk, for here.", pronunciation: "zhuh voo-DRAY uhn kah-FAY krem sür plahs", register: "core", note: "Combines order + location in one smooth line." },
          { phrase: "L’addition, s’il vous plaît.", meaning: "The bill, please.", pronunciation: "lah-dee-SYOHN seel voo PLAY", register: "core", note: "Essential phrase for wrapping up any café or restaurant visit." },
          { phrase: "Je peux payer par carte ? Merci, bonne journée !", meaning: "Can I pay by card? Thanks, have a good day!", pronunciation: "zhuh puh pay-YAY par kart mehr-SEE bohn zhoor-NAY", register: "follow-up", note: "Complete polished checkout." },
        ],
        languageNote: {
          title: "Asking for 'L’addition' in France",
          explanation:
            "Servers in France never drop the check on your table unasked — that would feel like rushing you! When you're ready, catch their eye and say L'addition, s'il vous plaît.",
          tip: "Combine multiple café skills in one turn to sound effortless and relaxed.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour ! Bienvenue. Qu’est-ce qui vous ferait plaisir ?", translation: "Hello! Welcome. What can I get you?" },
          { speaker: "learner", text: "Bonjour ! Je voudrais un café allongé au lait d’avoine, sur place.", translation: "Hello! I'd like a long black coffee with oat milk, for here." },
          { speaker: "tutor", text: "Tout de suite ! … Voilà, tout s’est bien passé ?", translation: "Right away! … There you go, was everything good?" },
          { speaker: "learner", text: "Délicieux ! L’addition, s’il vous plaît. Je peux payer par carte ?", translation: "Delicious! The bill, please. Can I pay by card?" },
        ],
      },
      de: {
        setting: "A neighborhood coffee house in Vienna or Berlin, from first order to the bill",
        keyPhrases: [
          { phrase: "Hallo! Ich hätte gern einen Cappuccino.", meaning: "Hello! I'd like a cappuccino.", pronunciation: "HAH-loh ikh HET-teh gairn EYE-nen kah-poo-CHEE-noh", register: "core", note: "Confident café opener." },
          { phrase: "Zum Hiertrinken, und bitte mit Hafermilch.", meaning: "For here, and with oat milk please.", pronunciation: "tsoom HEER-tring-ken oont BIT-teh mit HAH-fer-milkh", register: "follow-up", note: "Packs both preferences cleanly." },
          { phrase: "Die Rechnung, bitte.", meaning: "The bill, please.", pronunciation: "dee REKH-noong, BIT-teh", register: "core", note: "Standard when calling the server to pay; Zahlen, bitte! ('Ready to pay, please!') works too." },
          { phrase: "Kann ich mit Karte zahlen? Danke, tschüss!", meaning: "Can I pay by card? Thanks, bye!", pronunciation: "kahn ikh mit KAR-teh TSAH-len DAHN-keh chüss", register: "follow-up", note: "Smooth closing." },
        ],
        languageNote: {
          title: "Paying at the table in Germany",
          explanation:
            "Just like in France, German servers wait for you to say Zahlen, bitte! or Die Rechnung, bitte. If you're with a friend, they'll ask Zusammen oder getrennt? ('Together or separate?').",
          tip: "Rounding up slightly (e.g., €6.40 → 'Sieben Euro, stimmt so') is the classic friendly German tip.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo! Was darf es heute sein?", translation: "Hello! What can I get you today?" },
          { speaker: "learner", text: "Hallo! Ich hätte gern einen mittleren Cappuccino mit Hafermilch, zum Hiertrinken.", translation: "Hello! I'd like a medium cappuccino with oat milk, for here." },
          { speaker: "tutor", text: "Kommt sofort! … Hat es geschmeckt?", translation: "Coming right up! … Did you enjoy it?" },
          { speaker: "learner", text: "Sehr gut! Die Rechnung, bitte — kann ich mit Karte zahlen?", translation: "Very good! The bill, please — can I pay by card?" },
        ],
      },
      es: {
        setting: "A plaza café in Seville, from first order to the bill",
        keyPhrases: [
          { phrase: "¡Hola! ¿Qué me recomiendas hoy?", meaning: "Hello! What do you recommend today?", pronunciation: "OH-lah keh meh reh-koh-MYEHN-dahs oy", register: "casual", note: "Friendly way to kick off a café visit." },
          { phrase: "Un café con leche de avena, para tomar aquí.", meaning: "A coffee with oat milk, for here.", pronunciation: "oon kah-FEH kohn LEH-cheh deh ah-BEH-nah PAH-rah toh-MAHR ah-KEE", register: "core", note: "Combines drink, ingredient, and seating." },
          { phrase: "La cuenta, por favor.", meaning: "The bill, please.", pronunciation: "lah KWEHN-tah por fah-BOR", register: "core", note: "Universal phrase to ask for the check." },
          { phrase: "¿Puedo pagar con tarjeta? ¡Muchas gracias!", meaning: "Can I pay by card? Thank you very much!", pronunciation: "PWEH-doh pah-GAR kohn tar-HEH-tah MOO-chahs GRAH-syahs", register: "follow-up", note: "Natural wrap-up." },
        ],
        languageNote: {
          title: "Asking for 'La cuenta' politely",
          explanation:
            "Catch your server's eye and say ¡Perdone, la cuenta por favor! or ¿Me trae la cuenta, por favor?. Enjoying a slow coffee without being rushed is part of Spanish café culture.",
          tip: "¡Todo buenísimo! ('Everything was delicious!') is a warm compliment before asking for the bill.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Buenas tardes! ¿Qué te pongo hoy?", translation: "Good afternoon! What can I get you today?" },
          { speaker: "learner", text: "¡Hola! Un café con leche de avena, tamaño mediano, para tomar aquí.", translation: "Hello! A medium coffee with oat milk, for here." },
          { speaker: "tutor", text: "Marchando! … ¿Todo bien por aquí?", translation: "Coming right up! … Everything good over here?" },
          { speaker: "learner", text: "¡Todo buenísimo! La cuenta, por favor. ¿Puedo pagar con tarjeta?", translation: "Everything was delicious! The bill, please. Can I pay by card?" },
        ],
      },
    },
  },
];
