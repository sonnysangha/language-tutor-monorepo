import type { LessonSkillBlueprint } from "./lesson-guide-types.js";

export const MODULE_3_GUIDES: readonly LessonSkillBlueprint[] = [
  {
    skillKey: "m03.describe_problem",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    roleplayBrief:
      "You realize you left your bag on the platform or train and walk up to the station information desk. Explain calmly what happened, ask for help, and answer where you last saw it.",
    practiceSteps: [
      "Get the clerk's attention politely and explain what you lost",
      "Ask clearly for help",
      "Answer where and when you last had the item",
      "Respond to the clerk's suggested next step",
    ],
    twistPrompt:
      "Ask what color the bag is and where they last saw it, then direct them to the lost-and-found desk.",
    locales: {
      fr: {
        setting: "The SNCF information desk at Gare de Lyon, Paris",
        keyPhrases: [
          { phrase: "J’ai perdu mon sac. Vous pouvez m’aider ?", meaning: "I lost my bag. Can you help me?", pronunciation: "zhay pair-DÜ mohn sahk voo poo-VAY may-DAY", register: "core", note: "Clear past-tense report plus polite request." },
          { phrase: "Je crois que je l’ai laissé dans le train.", meaning: "I think I left it on the train.", pronunciation: "zhuh krwah kuh zhuh lay leh-SAY dahn luh tran", register: "follow-up", note: "Adds crucial location context." },
          { phrase: "C’est un sac à dos noir.", meaning: "It's a black backpack.", pronunciation: "seh tuhn sahk ah doh nwahr", register: "follow-up", note: "Helps staff identify your item." },
          { phrase: "Où est le bureau des objets trouvés ?", meaning: "Where is the lost-and-found office?", pronunciation: "oo ay luh bü-ROH day zohb-ZHAY troo-VAY", register: "polite", note: "Essential travel survival phrase." },
        ],
        languageNote: {
          title: "Passé composé for completed events: 'J’ai perdu'",
          explanation:
            "To report something that just happened, French pairs avoir (j'ai) with the past participle: J'ai perdu (I lost), J'ai oublié (I forgot), J'ai laissé (I left).",
          tip: "Start stressful requests with Excusez-moi, j'ai un petit problème… — staying polite gets faster help.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour, bienvenue à l’accueil. Comment puis-je vous aider ?", translation: "Hello, welcome to the info desk. How can I help you?" },
          { speaker: "learner", text: "Bonjour, j’ai perdu mon sac. Vous pouvez m’aider ?", translation: "Hello, I lost my bag. Can you help me?" },
          { speaker: "tutor", text: "Bien sûr. Où l’avez-vous vu pour la dernière fois ?", translation: "Of course. Where did you last see it?" },
          { speaker: "learner", text: "Je crois que je l’ai laissé sur le quai 4. C’est un sac noir.", translation: "I think I left it on platform 4. It's a black bag." },
        ],
      },
      de: {
        setting: "The DB Info desk at Berlin Hauptbahnhof",
        keyPhrases: [
          { phrase: "Ich habe meine Tasche verloren. Können Sie mir helfen?", meaning: "I lost my bag. Can you help me?", pronunciation: "ikh HAH-beh MY-neh TAH-sheh fair-LOH-ren KUR-nen zee meer HEL-fen", register: "core", note: "Notice verloren sits at the very end of the clause!" },
          { phrase: "Ich glaube, ich habe sie im Zug vergessen.", meaning: "I think I left it on the train.", pronunciation: "ikh GLOW-beh ikh HAH-beh zee im tsook fair-GES-sen", register: "follow-up", note: "Explains where it happened." },
          { phrase: "Es ist ein schwarzer Rucksack.", meaning: "It's a black backpack.", pronunciation: "ehs ist ine SHVAR-tser ROOK-zahk", register: "follow-up", note: "Clear physical description." },
          { phrase: "Wo ist das Fundbüro?", meaning: "Where is the lost-and-found?", pronunciation: "voh ist dahs FOONT-bü-roh", register: "polite", note: "Great compound word: Fund (find) + Büro (office)." },
        ],
        languageNote: {
          title: "German sentence bracket: 'habe … verloren'",
          explanation:
            "In spoken German past tense (Perfekt), the helper verb (habe) stays in position 2 and the past participle (verloren / vergessen) goes all the way to the end of the sentence.",
          tip: "Helfen always takes the dative: Können Sie mir helfen? ('Can you help me?').",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Guten Tag! Wie kann ich Ihnen helfen?", translation: "Good day! How can I help you?" },
          { speaker: "learner", text: "Entschuldigung, ich habe meine Tasche verloren. Können Sie mir helfen?", translation: "Excuse me, I lost my bag. Can you help me?" },
          { speaker: "tutor", text: "Natürlich. Wo haben Sie sie zuletzt gesehen?", translation: "Of course. Where did you last see it?" },
          { speaker: "learner", text: "Ich glaube, ich habe sie im Zug vergessen. Wo ist das Fundbüro?", translation: "I think I left it on the train. Where is the lost-and-found?" },
        ],
      },
      es: {
        setting: "The Renfe help desk at Atocha Station, Madrid",
        keyPhrases: [
          { phrase: "He perdido mi bolso. ¿Puede ayudarme?", meaning: "I lost my bag. Can you help me?", pronunciation: "eh pehr-DEE-doh mee BOHL-soh PWEH-deh ah-yoo-DAR-meh", register: "core", note: "He perdido is the go-to in Spain for something that just happened." },
          { phrase: "Creo que lo dejé en el tren.", meaning: "I think I left it on the train.", pronunciation: "KREH-oh keh loh deh-HEH ehn ehl trehn", register: "follow-up", note: "Gives the clerk actionable info." },
          { phrase: "Es un bolso negro.", meaning: "It's a black bag.", pronunciation: "ehs oon BOHL-soh NEH-groh", register: "follow-up", note: "Describes the item." },
          { phrase: "¿Dónde está la oficina de objetos perdidos?", meaning: "Where is the lost-and-found office?", pronunciation: "DOHN-deh ehs-TAH lah oh-fee-SEE-nah deh ohb-HEH-tohs pehr-DEE-dohs", register: "polite", note: "Essential station vocabulary." },
        ],
        languageNote: {
          title: "'He perdido' (Spain) vs. 'Perdí' (Latin America)",
          explanation:
            "For events that happened today, Spain favors the present perfect (He perdido mi bolso), while Latin America usually uses the simple past (Perdí mi bolso). Both are understood everywhere!",
          tip: "Remember the 'h' in He perdido is silent: eh pehr-DEE-doh.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Buenos días, ¿en qué puedo ayudarle?", translation: "Good morning, how can I help you?" },
          { speaker: "learner", text: "Buenos días, he perdido mi bolso. ¿Puede ayudarme?", translation: "Good morning, I lost my bag. Can you help me?" },
          { speaker: "tutor", text: "Por supuesto. ¿Dónde lo vio por última vez?", translation: "Of course. Where did you last see it?" },
          { speaker: "learner", text: "Creo que lo dejé en el andén 3. Es un bolso negro.", translation: "I think I left it on platform 3. It's a black bag." },
        ],
      },
    },
  },
  {
    skillKey: "m03.repeat_slowly",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    roleplayBrief:
      "A station agent gives you quick directions with a platform number and transfer time. Politely ask the agent to repeat more slowly, then repeat back the key detail to confirm you understood.",
    practiceSteps: [
      "Politely ask the agent to repeat more slowly",
      "Listen carefully to the slower explanation",
      "Check one specific detail (like the platform number or time)",
      "Confirm you understood and say thanks",
    ],
    twistPrompt:
      "Start with a brisk two-part instruction (platform + departure time), slow down clearly when asked, and check if they caught the platform number.",
    locales: {
      fr: {
        setting: "A crowded ticket window in Marseille",
        keyPhrases: [
          { phrase: "Vous pouvez répéter plus lentement ?", meaning: "Could you repeat that more slowly?", pronunciation: "voo poo-VAY ray-pay-TAY plü lahnt-MAHN", register: "core", note: "Polite, practical lifesaver for real conversations." },
          { phrase: "Pardon, je n’ai pas bien compris.", meaning: "Sorry, I didn't quite catch that.", pronunciation: "par-DOHN zhuh nay pah byan kohm-PREE", register: "polite", note: "Softens the request smoothly." },
          { phrase: "C’est bien le quai 7 ?", meaning: "Is it definitely platform 7?", pronunciation: "seh byan luh kay set", register: "follow-up", note: "Double-checks a key detail." },
          { phrase: "Ah oui, c’est clair maintenant, merci !", meaning: "Oh yes, it's clear now, thanks!", pronunciation: "ah wee seh klair mant-NAHN mehr-SEE", register: "follow-up", note: "Confirms comprehension." },
        ],
        languageNote: {
          title: "Turning adjectives into adverbs: 'lent' → 'lentement'",
          explanation:
            "French adverbs are usually formed from the feminine adjective + -ment: lent → lente → lentement (slowly). Put plus in front for 'more slowly': plus lentement.",
          tip: "Never feel shy asking people to slow down — adding Pardon, j'apprends le français almost always brings a warm smile.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Votre train part à quatorze heures douze du quai sept avec changement à Valence.", translation: "Your train leaves at 2:12 PM from platform 7 with a transfer in Valence." },
          { speaker: "learner", text: "Pardon, vous pouvez répéter plus lentement, s’il vous plaît ?", translation: "Sorry, could you repeat that more slowly, please?" },
          { speaker: "tutor", text: "Bien sûr : 14h12, quai 7, et vous changez à Valence. C’est bon ?", translation: "Of course: 2:12 PM, platform 7, and you change in Valence. Got it?" },
          { speaker: "learner", text: "Oui, quai 7 à 14h12 ! C’est clair maintenant, merci.", translation: "Yes, platform 7 at 2:12 PM! It's clear now, thanks." },
        ],
      },
      de: {
        setting: "An info counter at Frankfurt Hauptbahnhof",
        keyPhrases: [
          { phrase: "Können Sie das langsamer wiederholen?", meaning: "Could you repeat that more slowly?", pronunciation: "KUR-nen zee dahs LAHNG-zah-mer vee-der-HOH-len", register: "core", note: "Polite and clear; Könnten Sie…? ('Could you…?') is even softer." },
          { phrase: "Entschuldigung, ich habe das nicht ganz verstanden.", meaning: "Sorry, I didn't quite understand that.", pronunciation: "ent-SHOOL-dee-goong ikh HAH-beh dahs nikht gahnts fair-SHTAHN-den", register: "polite", note: "Honest, natural opener." },
          { phrase: "Also Gleis 9, richtig?", meaning: "So platform 9, right?", pronunciation: "AHL-zoh glice noyn RIKH-tikh", register: "follow-up", note: "Verifies the exact detail." },
          { phrase: "Alles klar, jetzt habe ich es verstanden!", meaning: "All clear, now I got it!", pronunciation: "AH-les klahr yetst HAH-beh ikh ehs fair-SHTAHN-den", register: "follow-up", note: "Closes cleanly." },
        ],
        languageNote: {
          title: "Polite subjunctive 'Könnten Sie…?'",
          explanation:
            "Swapping Können Sie ('Can you') for Könnten Sie ('Could you') instantly elevates politeness in German — especially when asking busy station staff for a favor.",
          tip: "In German stations, train platforms are called Gleis (Gleis 9).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Der Regionalzug fährt um dreizehn Uhr zwanzig von Gleis neun ab.", translation: "The regional train departs at 1:20 PM from platform 9." },
          { speaker: "learner", text: "Entschuldigung, könnten Sie das bitte langsamer wiederholen?", translation: "Excuse me, could you please repeat that more slowly?" },
          { speaker: "tutor", text: "Sehr gern: 13 Uhr 20, Gleis 9. Haben Sie das?", translation: "Very gladly: 1:20 PM, platform 9. Did you get that?" },
          { speaker: "learner", text: "Ja, Gleis 9 um 13 Uhr 20. Alles klar, danke!", translation: "Yes, platform 9 at 1:20 PM. All clear, thanks!" },
        ],
      },
      es: {
        setting: "A busy ticket desk at Sants Station, Barcelona",
        keyPhrases: [
          { phrase: "¿Puede repetirlo más despacio?", meaning: "Could you repeat it more slowly?", pronunciation: "PWEH-deh reh-peh-TEER-loh mahs dehs-PAH-syoh", register: "core", note: "Clear, polite, and effective." },
          { phrase: "Perdone, no lo he entendido bien.", meaning: "Sorry, I didn't catch that well.", pronunciation: "pehr-DOH-neh noh loh eh ehn-tehn-DEE-doh byehn", register: "polite", note: "Sets up the request politely." },
          { phrase: "¿Es la vía 5, verdad?", meaning: "It's track 5, right?", pronunciation: "ehs lah BEE-ah SEEN-koh behr-DAHD", register: "follow-up", note: "Confirms the track or platform." },
          { phrase: "¡Perfecto, ahora sí lo entiendo!", meaning: "Perfect, now I understand!", pronunciation: "pehr-FEHK-toh ah-OH-rah see loh ehn-TYEHN-doh", register: "follow-up", note: "Confirms you're ready to go." },
        ],
        languageNote: {
          title: "'Más despacio' vs. 'Más lento'",
          explanation:
            "Both mean 'more slowly', and both are understood — más despacio is especially natural for asking someone to speak slowly.",
          tip: "In Spanish stations, track/platform is vía or andén (vía 5 / andén 5).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Su tren sale a las cuatro y cuarto desde la vía cinco.", translation: "Your train leaves at 4:15 from track 5." },
          { speaker: "learner", text: "Perdone, ¿puede repetirlo más despacio, por favor?", translation: "Excuse me, could you repeat that more slowly, please?" },
          { speaker: "tutor", text: "Por supuesto: cuatro y cuarto, vía cinco. ¿Todo claro?", translation: "Of course: 4:15, track 5. All clear?" },
          { speaker: "learner", text: "Sí, vía cinco a las cuatro y cuarto. ¡Muchas gracias!", translation: "Yes, track 5 at 4:15. Thank you very much!" },
        ],
      },
    },
  },
  {
    skillKey: "m03.clarify_misunderstanding",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    roleplayBrief:
      "The ticket clerk accidentally looks up a train for tonight instead of tomorrow morning. Politely clear up the misunderstanding, confirm the new option the clerk finds, and check the time.",
    practiceSteps: [
      "Politely signal the misunderstanding",
      "State clearly what you actually meant (e.g., tomorrow morning)",
      "Respond to the matching option the clerk offers",
      "Confirm the right day and time",
    ],
    twistPrompt:
      "Apologize for mixing up the day, offer an early-morning departure (e.g., 8:30 AM), and check if that fits their schedule.",
    locales: {
      fr: {
        setting: "A train booking counter in Lyon",
        keyPhrases: [
          { phrase: "Je voulais dire demain matin.", meaning: "I meant tomorrow morning.", pronunciation: "zhuh voo-LAY deer duh-MAN mah-TAN", register: "core", note: "Literally 'I wanted to say…' — the exact French idiom for 'I meant'." },
          { phrase: "Pardon, je me suis mal exprimé.", meaning: "Sorry, I expressed myself poorly.", pronunciation: "par-DOHN zhuh muh swee mahl ehk-spree-MAY", register: "polite", note: "Super polite way to correct someone without blaming them." },
          { phrase: "Pas ce soir, demain matin.", meaning: "Not tonight, tomorrow morning.", pronunciation: "pah suh swahr duh-MAN mah-TAN", register: "casual", note: "Contrasts the two options cleanly." },
          { phrase: "Oui, 8h30 me convient très bien.", meaning: "Yes, 8:30 suits me very well.", pronunciation: "wee weet ur trahnt muh kohn-VYAN tray byan", register: "follow-up", note: "Polished way to accept a time." },
        ],
        languageNote: {
          title: "The idiom 'Je voulais dire' = 'I meant'",
          explanation:
            "French uses the imperfect of vouloir (vouloir dire = 'to mean'): Je voulais dire… ('I meant…'). It's one of the most useful B1 conversation repair phrases you can master.",
          tip: "Contrast with Non, plutôt… ('No, rather…') to sound calm and clear.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Alors, j’ai un train ce soir à 20h15.", translation: "So, I have a train tonight at 8:15 PM." },
          { speaker: "learner", text: "Pardon, je voulais dire demain matin, pas ce soir.", translation: "Sorry, I meant tomorrow morning, not tonight." },
          { speaker: "tutor", text: "Ah, excusez-moi ! Demain matin il y a un départ à 8h30. Ça vous va ?", translation: "Oh, excuse me! Tomorrow morning there's a departure at 8:30 AM. Does that work?" },
          { speaker: "learner", text: "Oui, 8h30 demain matin, ça me convient très bien !", translation: "Yes, 8:30 tomorrow morning suits me very well!" },
        ],
      },
      de: {
        setting: "A travel counter in Cologne",
        keyPhrases: [
          { phrase: "Ich meinte morgen früh.", meaning: "I meant tomorrow morning.", pronunciation: "ikh MINE-teh MOR-gen frü", register: "core", note: "Simple past of meinen — crisp and exact." },
          { phrase: "Entschuldigung, das war ein Missverständnis.", meaning: "Sorry, that was a misunderstanding.", pronunciation: "ent-SHOOL-dee-goong dahs vahr ine MISS-fair-shtehnt-nis", register: "polite", note: "Polite B1 phrasing." },
          { phrase: "Nicht heute Abend, sondern morgen früh.", meaning: "Not tonight, but rather tomorrow morning.", pronunciation: "nikht HOY-teh AH-bent ZON-dern MOR-gen frü", register: "follow-up", note: "Uses sondern after nicht for clean contrast!" },
          { phrase: "Ja, 8 Uhr 30 passt super!", meaning: "Yes, 8:30 works great!", pronunciation: "yah ahkht oor DRY-sikh pahst ZOO-per", register: "follow-up", note: "Confirms the new plan." },
        ],
        languageNote: {
          title: "'Nicht X, sondern Y' for corrections",
          explanation:
            "When correcting a misconception after nicht ('not'), German uses sondern instead of aber: Nicht heute, sondern morgen früh ('Not today, rather tomorrow morning').",
          tip: "Morgen früh ('tomorrow early/morning') sounds even more natural than morgen Vormittag.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Ich sehe hier eine Verbindung heute Abend um 20 Uhr.", translation: "I see a connection here tonight at 8 PM." },
          { speaker: "learner", text: "Entschuldigung, ich meinte morgen früh, nicht heute Abend.", translation: "Excuse me, I meant tomorrow morning, not tonight." },
          { speaker: "tutor", text: "Ach so, tut mir leid! Morgen früh um 8 Uhr 30 gibt es einen Direktzug. Passt das?", translation: "Oh I see, sorry! Tomorrow morning at 8:30 there's a direct train. Does that fit?" },
          { speaker: "learner", text: "Ja, 8 Uhr 30 passt super, danke!", translation: "Yes, 8:30 works great, thanks!" },
        ],
      },
      es: {
        setting: "A booking desk in Madrid",
        keyPhrases: [
          { phrase: "Quería decir mañana por la mañana.", meaning: "I meant tomorrow morning.", pronunciation: "keh-REE-ah deh-SEER mah-NYAH-nah por lah mah-NYAH-nah", register: "core", note: "Literally 'I wanted to say…' — the exact Spanish equivalent of 'I meant'." },
          { phrase: "Perdone, ha habido un malentendido.", meaning: "Sorry, there's been a misunderstanding.", pronunciation: "pehr-DOH-neh ah ah-BEE-doh oon mahl-ehn-tehn-DEE-doh", register: "polite", note: "Calm, diplomatic B1 phrase." },
          { phrase: "No esta noche, sino mañana temprano.", meaning: "Not tonight, but rather early tomorrow.", pronunciation: "noh EHS-tah NOH-cheh SEE-noh mah-NYAH-nah tehm-PRAH-noh", register: "follow-up", note: "Sino contrasts cleanly after 'no'." },
          { phrase: "Sí, las ocho y media me viene genial.", meaning: "Yes, 8:30 works great for me.", pronunciation: "see lahs OH-choh ee MEH-dyah meh BYEH-neh heh-NYAHL", register: "follow-up", note: "Idiomatic confirmation." },
        ],
        languageNote: {
          title: "'Mañana' means both 'tomorrow' and 'morning'!",
          explanation:
            "That's why 'tomorrow morning' is literally mañana por la mañana! And just like German sondern, Spanish uses sino after a negative: No hoy, sino mañana.",
          tip: "Me viene genial ('It suits me great') is a favorite Spanish expression for agreeing on times.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Tengo un tren disponible esta noche a las nueve.", translation: "I have a train available tonight at nine." },
          { speaker: "learner", text: "Perdone, quería decir mañana por la mañana, no esta noche.", translation: "Excuse me, I meant tomorrow morning, not tonight." },
          { speaker: "tutor", text: "¡Ah, disculpe! Mañana a las ocho y media hay uno directo. ¿Le viene bien?", translation: "Oh, sorry! Tomorrow at 8:30 there's a direct one. Does that suit you?" },
          { speaker: "learner", text: "Sí, las ocho y media me viene genial, gracias.", translation: "Yes, 8:30 works great for me, thanks." },
        ],
      },
    },
  },
  {
    skillKey: "m03.missed_connection",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    roleplayBrief:
      "Your incoming train was delayed and you missed your connecting train. Explain clearly what happened and why, then discuss a new route with the station agent.",
    practiceSteps: [
      "Explain that you missed your connection",
      "Give the reason clearly (using 'because')",
      "Answer a question about your destination or timing constraint",
      "Ask about or confirm the next available route",
    ],
    twistPrompt:
      "Offer a replacement route and ask whether they need to arrive before a certain time so they explain a real constraint.",
    locales: {
      fr: {
        setting: "The transfer desk at Lyon Part-Dieu station",
        keyPhrases: [
          { phrase: "J’ai raté ma correspondance parce que mon train était en retard.", meaning: "I missed my connection because my train was delayed.", pronunciation: "zhay rah-TAY mah koh-rehs-pohn-DAHNS pars kuh mohn tran ay-TAY ahn ruh-TAR", register: "core", note: "Combines passé composé (action) + imparfait (background cause)." },
          { phrase: "Je dois arriver avant 18 heures.", meaning: "I need to arrive before 6 PM.", pronunciation: "zhuh dwah zah-ree-VAY ah-VAHN deez-weet ur", register: "follow-up", note: "States a practical timing constraint." },
          { phrase: "Il y a un autre train bientôt ?", meaning: "Is there another train soon?", pronunciation: "eel yah uhn OH-truh tran byan-TOH", register: "follow-up", note: "Moves the conversation toward a solution." },
          { phrase: "Merci pour votre aide !", meaning: "Thank you for your help!", pronunciation: "mehr-SEE poor voh-truh ed", register: "polite", note: "Warm appreciation." },
        ],
        languageNote: {
          title: "Action ('j’ai raté') vs. Background ('était en retard')",
          explanation:
            "Notice the two past tenses working together: j'ai raté (passé composé) is the single event that happened, while était en retard (imparfait) describes the ongoing condition that caused it.",
          tip: "Être en retard ('to be late/delayed') works for trains, flights, and people alike.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour, vous avez un souci avec votre trajet ?", translation: "Hello, having trouble with your journey?" },
          { speaker: "learner", text: "Oui, j’ai raté ma correspondance parce que mon train était en retard.", translation: "Yes, I missed my connection because my train was delayed." },
          { speaker: "tutor", text: "Je comprends. Je peux vous mettre sur le train de 16h10. Vous avez une contrainte d’horaire ?", translation: "I understand. I can put you on the 4:10 PM train. Do you have a time constraint?" },
          { speaker: "learner", text: "Je dois arriver avant 19 heures, donc 16h10 c’est parfait !", translation: "I need to arrive before 7 PM, so 4:10 PM is perfect!" },
        ],
      },
      de: {
        setting: "The Reisezentrum at Cologne Hauptbahnhof",
        keyPhrases: [
          { phrase: "Ich habe meinen Anschluss verpasst, weil mein Zug Verspätung hatte.", meaning: "I missed my connection because my train was delayed.", pronunciation: "ikh HAH-beh MY-nen AHN-shloos fair-PAHST vile mine tsook fair-SHPAY-toong HAH-teh", register: "core", note: "Notice weil sends the verb 'hatte' to the end!" },
          { phrase: "Ich muss vor 18 Uhr ankommen.", meaning: "I have to arrive before 6 PM.", pronunciation: "ikh moos for ahkht-tsayn oor AHN-kom-men", register: "follow-up", note: "States your schedule constraint clearly." },
          { phrase: "Welche Alternative gibt es?", meaning: "What alternative is there?", pronunciation: "VEL-kheh ahl-ter-nah-TEE-veh gipt ehs", register: "follow-up", note: "Asks for the next option." },
          { phrase: "Vielen Dank für Ihre Hilfe!", meaning: "Many thanks for your help!", pronunciation: "FEE-len dahnk für EE-reh HIL-feh", register: "polite", note: "Polite closing." },
        ],
        languageNote: {
          title: "'Weil' kicks the verb to the end!",
          explanation:
            "In German subordinate clauses after weil ('because'), the conjugated verb moves to the very end: …, weil mein Zug Verspätung hatte. Mastering this is a hallmark of B1 German!",
          tip: "Verspätung haben ('to have delay') is the word you'll hear on German station announcements.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Guten Tag! Was ist passiert?", translation: "Good day! What happened?" },
          { speaker: "learner", text: "Ich habe meinen Anschluss verpasst, weil mein Zug Verspätung hatte.", translation: "I missed my connection because my train was delayed." },
          { speaker: "tutor", text: "Oh je. Der nächste ICE fährt in 40 Minuten. Müssen Sie zu einer bestimmten Zeit dort sein?", translation: "Oh dear. The next ICE leaves in 40 minutes. Do you need to be there by a specific time?" },
          { speaker: "learner", text: "Ja, ich muss vor 19 Uhr ankommen, das passt also noch!", translation: "Yes, I have to arrive before 7 PM, so that still works!" },
        ],
      },
      es: {
        setting: "The customer service desk at Zaragoza-Delicias station",
        keyPhrases: [
          { phrase: "Perdí mi conexión porque mi tren se retrasó.", meaning: "I missed my connection because my train was delayed.", pronunciation: "pehr-DEE mee koh-nehk-SYOHN POR-keh mee trehn seh reh-trah-SOH", register: "core", note: "Clear cause-and-effect in the past tense." },
          { phrase: "Necesito llegar antes de las seis.", meaning: "I need to arrive before six.", pronunciation: "neh-seh-SEE-toh yeh-GAR AHN-tehs deh lahs says", register: "follow-up", note: "Communicates your deadline." },
          { phrase: "¿Qué otra opción tengo?", meaning: "What other option do I have?", pronunciation: "keh OH-trah ohp-SYOHN TEHN-goh", register: "follow-up", note: "Asks for solutions." },
          { phrase: "Muchas gracias por su ayuda.", meaning: "Thank you very much for your help.", pronunciation: "MOO-chahs GRAH-syahs por soo ah-YOO-dah", register: "polite", note: "Polite appreciation." },
        ],
        languageNote: {
          title: "'Porque' (because) vs. '¿Por qué?' (why?)",
          explanation:
            "One word without accent = because (porque). Two words with accent = why? (¿por qué?). And notice retrasarse is reflexive: mi tren se retrasó.",
          tip: "Using perder works for both losing an item (perdí mi bolso) and missing transport (perdí mi tren)!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Buenas tardes, ¿qué ha ocurrido?", translation: "Good afternoon, what happened?" },
          { speaker: "learner", text: "Perdí mi conexión porque mi tren se retrasó.", translation: "I missed my connection because my train was delayed." },
          { speaker: "tutor", text: "Lo siento mucho. Hay un tren en media hora. ¿Tiene prisa por llegar?", translation: "I'm very sorry. There's a train in half an hour. Are you in a hurry to arrive?" },
          { speaker: "learner", text: "Necesito llegar antes de las siete, así que ese tren me sirve perfecto.", translation: "I need to arrive before seven, so that train works great for me." },
        ],
      },
    },
  },
  {
    skillKey: "m03.next_departure",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    tutorRole: "the station agent",
    roleplayBrief:
      "You're standing in the main concourse looking for the next train to your destination. Ask what time the next departure leaves, ask which platform it uses, and check how long the ride takes.",
    practiceSteps: [
      "Ask what time the next train departs",
      "Ask which platform or track it leaves from",
      "Ask if it is direct or how long it takes",
      "Confirm whether that departure works for you",
    ],
    twistPrompt:
      "Give the next departure time and mention it's in 15 minutes from a specific platform, then check whether they can make it in time.",
    locales: {
      fr: {
        setting: "The departures hall at Gare Montparnasse",
        keyPhrases: [
          { phrase: "À quelle heure part le prochain train ?", meaning: "What time does the next train leave?", pronunciation: "ah kel ur par luh proh-SHAN tran", register: "core", note: "Crystal-clear question for any train or bus." },
          { phrase: "De quel quai part-il ?", meaning: "Which platform does it leave from?", pronunciation: "duh kel kay par-TEEL", register: "follow-up", note: "Essential practical follow-up." },
          { phrase: "C’est un train direct ?", meaning: "Is it a direct train?", pronunciation: "seh tuhn tran dee-REKT", register: "follow-up", note: "Checks if you'll need to transfer." },
          { phrase: "Le trajet dure combien de temps ?", meaning: "How long does the trip take?", pronunciation: "luh trah-ZHAY dür kohm-BYAN duh tahn", register: "follow-up", note: "Helps you plan your arrival." },
        ],
        languageNote: {
          title: "24-hour clock on French timetables",
          explanation:
            "French stations always use the 24-hour clock: 15h45 is spoken 'quinze heures quarante-cinq'.",
          tip: "Put le prochain BEFORE the noun for 'the next' (le prochain train, le prochain bus).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour, vous allez dans quelle direction ?", translation: "Hello, which direction are you heading?" },
          { speaker: "learner", text: "À Lyon. À quelle heure part le prochain train ?", translation: "To Lyon. What time does the next train leave?" },
          { speaker: "tutor", text: "À 14h25, du quai 9. Vous avez le temps de l’attraper ?", translation: "At 2:25 PM, from platform 9. Do you have time to catch it?" },
          { speaker: "learner", text: "Oui ! C’est un train direct ? Merci beaucoup !", translation: "Yes! Is it a direct train? Thank you very much!" },
        ],
      },
      de: {
        setting: "The main concourse at Munich Hauptbahnhof",
        keyPhrases: [
          { phrase: "Wann fährt der nächste Zug?", meaning: "What time does the next train leave?", pronunciation: "vahn fairt dair NEKH-steh tsook", register: "core", note: "Fahren alone works; add ab at the end (Wann fährt der nächste Zug ab?) for 'depart' — abfahren splits: fährt … ab!" },
          { phrase: "Von welchem Gleis fährt er ab?", meaning: "From which platform does it depart?", pronunciation: "fon VEL-khem glice fairt air ahp", register: "follow-up", note: "Asks for the platform." },
          { phrase: "Ist das eine Direktverbindung?", meaning: "Is that a direct connection?", pronunciation: "ist dahs EYE-neh dee-REKT-fair-bin-doong", register: "follow-up", note: "Classic German compound noun!" },
          { phrase: "Wie lange dauert die Fahrt?", meaning: "How long does the journey take?", pronunciation: "vee LAHNG-eh DOW-ert dee fahrt", register: "follow-up", note: "Checks total travel time." },
        ],
        languageNote: {
          title: "Separable verb 'abfahren' + stem change",
          explanation:
            "Abfahren ('to depart') splits in the present tense, sending ab to the end, and changes a → ä for er/sie/es: Wann fährt der nächste Zug ab?",
          tip: "In stations, Abfahrt = Departure and Ankunft = Arrival.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Guten Tag! Wohin möchten Sie fahren?", translation: "Good day! Where would you like to go?" },
          { speaker: "learner", text: "Nach Nürnberg. Wann fährt der nächste Zug ab?", translation: "To Nuremberg. When does the next train depart?" },
          { speaker: "tutor", text: "Um 15 Uhr 10 von Gleis 14. Schaffen Sie das noch?", translation: "At 3:10 PM from platform 14. Can you still make that?" },
          { speaker: "learner", text: "Ja, super! Ist das eine Direktverbindung?", translation: "Yes, great! Is that a direct connection?" },
        ],
      },
      es: {
        setting: "The departures board at Chamartín Station, Madrid",
        keyPhrases: [
          { phrase: "¿A qué hora sale el próximo tren?", meaning: "What time does the next train leave?", pronunciation: "ah keh OH-rah SAH-leh ehl PROHK-see-moh trehn", register: "core", note: "Clear, standard travel question." },
          { phrase: "¿De qué vía sale?", meaning: "Which track does it leave from?", pronunciation: "deh keh BEE-ah SAH-leh", register: "follow-up", note: "Finds your boarding track." },
          { phrase: "¿Es un tren directo?", meaning: "Is it a direct train?", pronunciation: "ehs oon trehn dee-REHK-toh", register: "follow-up", note: "Checks for transfers." },
          { phrase: "¿Cuánto tarda el viaje?", meaning: "How long does the trip take?", pronunciation: "KWAHN-toh TAR-dah ehl BYAH-heh", register: "follow-up", note: "Tardar = to take time." },
        ],
        languageNote: {
          title: "'¿A qué hora…?' for scheduled times",
          explanation:
            "To ask what time an event happens, always include 'A': ¿A qué hora sale? (At what time does it leave?). Without 'A', ¿Qué hora es? asks what time it is right now.",
          tip: "Salir = to leave/depart; llegar = to arrive; tardar = to take (duration).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "¡Hola! ¿A dónde viaja hoy?", translation: "Hello! Where are you traveling today?" },
          { speaker: "learner", text: "A Valencia. ¿A qué hora sale el próximo tren?", translation: "To Valencia. What time does the next train leave?" },
          { speaker: "tutor", text: "Sale a las cinco menos diez desde la vía 8. ¿Le da tiempo?", translation: "It leaves at 4:50 from track 8. Do you have time?" },
          { speaker: "learner", text: "¡Sí, llego perfecto! ¿Cuánto tarda el viaje?", translation: "Yes, I'll make it easily! How long does the trip take?" },
        ],
      },
    },
  },
  {
    skillKey: "m03.compare_alternatives",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    roleplayBrief:
      "The station agent offers two ways to reach your destination — a cheaper bus or a faster train. Compare the pros and cons out loud, weigh what matters most to you today, and choose one.",
    practiceSteps: [
      "Listen to the two travel options (price vs. speed)",
      "Compare them in one connected sentence (cheaper vs. faster)",
      "State which option you choose and why",
      "Confirm the booking or ask one final detail",
    ],
    twistPrompt:
      "Give concrete prices and travel times for both the bus and the train, then ask which trade-off matters more to them today.",
    locales: {
      fr: {
        setting: "A regional transport counter in Bordeaux",
        keyPhrases: [
          { phrase: "Le bus coûte moins cher, mais le train est plus rapide.", meaning: "The bus is cheaper, but the train is faster.", pronunciation: "luh büs koot mwan shair may luh tran ay plü rah-PEED", register: "core", note: "Classic B1 comparison using moins… / plus… and mais." },
          { phrase: "Le train est plus confortable aussi.", meaning: "The train is more comfortable too.", pronunciation: "luh tran ay plü kohn-for-TAH-bluh oh-SEE", register: "follow-up", note: "Adds a second reason for your choice." },
          { phrase: "Comme je suis pressé(e), je choisis le train.", meaning: "Since I'm in a hurry, I'll choose the train.", pronunciation: "kohm zhuh swee preh-SAY zhuh shwah-ZEE luh tran", register: "follow-up", note: "Uses comme at the start of a sentence to mean 'since'." },
          { phrase: "Ça vaut le coup.", meaning: "It's worth it.", pronunciation: "sah voh luh koo", register: "casual", note: "Super natural French idiom for weighing value!" },
        ],
        languageNote: {
          title: "'Plus … que' and 'Moins … que' for comparisons",
          explanation:
            "Compare anything cleanly with plus + adjective + que (more… than) or moins + adjective + que (less… than): Le train est plus rapide que le bus.",
          tip: "Use Ça vaut le coup ('It's worth it') whenever deciding between price and convenience.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Vous avez le bus à 15 euros en trois heures, ou le train à 35 euros en une heure et demie.", translation: "You have the bus for 15 euros in 3 hours, or the train for 35 euros in an hour and a half." },
          { speaker: "learner", text: "Le bus coûte moins cher, mais le train est beaucoup plus rapide.", translation: "The bus costs less, but the train is much faster." },
          { speaker: "tutor", text: "Exactement. Lequel préférez-vous aujourd’hui ?", translation: "Exactly. Which one do you prefer today?" },
          { speaker: "learner", text: "Comme je suis pressé, je choisis le train — ça vaut le coup !", translation: "Since I'm in a hurry, I'll choose the train — it's worth it!" },
        ],
      },
      de: {
        setting: "A travel agency counter in Hamburg",
        keyPhrases: [
          { phrase: "Der Bus ist günstiger, aber der Zug ist schneller.", meaning: "The bus is cheaper, but the train is faster.", pronunciation: "dair boos ist GÜN-stee-ger AH-ber dair tsook ist SHNEL-ler", register: "core", note: "Natural B1 comparison using -er + aber." },
          { phrase: "Der Zug ist auch bequemer.", meaning: "The train is more comfortable too.", pronunciation: "dair tsook ist owkh beh-KVAY-mer", register: "follow-up", note: "Adds a practical reason." },
          { phrase: "Weil ich es eilig habe, nehme ich den Zug.", meaning: "Because I'm in a hurry, I'll take the train.", pronunciation: "vile ikh ehs EYE-likh HAH-beh NAY-meh ikh dayn tsook", register: "follow-up", note: "Notice verb-verb right across the comma!" },
          { phrase: "Das lohnt sich für mich.", meaning: "That's worth it for me.", pronunciation: "dahs lohnt zikh für mikh", register: "casual", note: "Idiomatic way to justify a choice." },
        ],
        languageNote: {
          title: "'Günstiger' vs. 'Billiger'",
          explanation:
            "Günstig means 'affordable / good value', whereas billig can sometimes imply 'cheaply made'. Using günstiger sounds natural and polished!",
          tip: "When comparing directly, use als ('than'): Der Zug ist schneller als der Bus.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Der Bus kostet 18 Euro und dauert vier Stunden. Der Zug kostet 40 Euro und dauert zwei Stunden.", translation: "The bus costs 18 euros and takes 4 hours. The train costs 40 euros and takes 2 hours." },
          { speaker: "learner", text: "Der Bus ist günstiger, aber der Zug ist viel schneller.", translation: "The bus is cheaper, but the train is much faster." },
          { speaker: "tutor", text: "Stimmt. Wofür entscheiden Sie sich?", translation: "True. Which one do you decide on?" },
          { speaker: "learner", text: "Ich nehme den Zug — er ist bequemer und das lohnt sich!", translation: "I'll take the train — it's more comfortable and worth it!" },
        ],
      },
      es: {
        setting: "A travel counter at Méndez Álvaro station, Madrid",
        keyPhrases: [
          { phrase: "El autobús es más barato, pero el tren es más rápido.", meaning: "The bus is cheaper, but the train is faster.", pronunciation: "ehl ow-toh-BOOS ehs mahs bah-RAH-toh PEH-roh ehl trehn ehs mahs RAH-pee-doh", register: "core", note: "Clean B1 contrast with más… pero más…" },
          { phrase: "Además, el tren es más cómodo.", meaning: "Besides, the train is more comfortable.", pronunciation: "ah-deh-MAHS ehl trehn ehs mahs KOH-moh-doh", register: "follow-up", note: "Además ('moreover/besides') upgrades your flow." },
          { phrase: "Como tengo prisa, prefiero el tren.", meaning: "Since I'm in a hurry, I prefer the train.", pronunciation: "KOH-moh TEHN-goh PREE-sah preh-FYEH-roh ehl trehn", register: "follow-up", note: "Como at the start of a sentence means 'since'." },
          { phrase: "Merece la pena.", meaning: "It's worth it.", pronunciation: "meh-REH-seh lah PEH-nah", register: "casual", note: "Classic Spanish idiom (or Vale la pena)." },
        ],
        languageNote: {
          title: "'Más … que' & 'Merece la pena'",
          explanation:
            "Spanish compares with más/menos + adjective + que: El tren es más rápido que el autobús. Adding Además ('besides') and Merece la pena ('it's worth it') makes your reasoning sound natural and fluent.",
          tip: "In Latin America, you'll also hear el camión or el colectivo for bus, while autobús works everywhere.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "El autobús cuesta 16 euros y tarda cuatro horas; el tren cuesta 38 euros y tarda dos.", translation: "The bus costs 16 euros and takes 4 hours; the train costs 38 euros and takes 2." },
          { speaker: "learner", text: "El autobús es más barato, pero el tren es mucho más rápido.", translation: "The bus is cheaper, but the train is much faster." },
          { speaker: "tutor", text: "Totalmente. ¿Con cuál te quedas?", translation: "Totally. Which one are you going with?" },
          { speaker: "learner", text: "Como tengo prisa, me quedo con el tren. ¡Merece la pena!", translation: "Since I'm in a hurry, I'll go with the train. It's worth it!" },
        ],
      },
    },
  },
  {
    skillKey: "m03.check_ticket_validity",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    tutorRole: "the station agent",
    roleplayBrief:
      "You already have a ticket for an earlier train and want to know if it still works for the next departure — or whether you need a seat reservation or supplement.",
    practiceSteps: [
      "Ask whether your existing ticket is valid for the next train",
      "Clarify whether your ticket is flexible or fixed-train",
      "Ask if there is an extra fee or seat reservation required",
      "Confirm what you need to do next",
    ],
    twistPrompt:
      "Ask whether they have a flexible ticket or a discount fare, then explain if a quick stamp/exchange is needed.",
    locales: {
      fr: {
        setting: "The platform check-in at Gare de l'Est, Paris",
        keyPhrases: [
          { phrase: "Est-ce que mon billet est valable pour le prochain train ?", meaning: "Is my ticket valid for the next train?", pronunciation: "ehs kuh mohn bee-YAY ay vah-LAH-bluh poor luh proh-SHAN tran", register: "core", note: "Valable is the exact word for ticket validity." },
          { phrase: "Faut-il payer un supplément ?", meaning: "Do I need to pay a supplement?", pronunciation: "foh-teel pay-YAY uhn sü-play-MAHN", register: "follow-up", note: "Checks for hidden fees." },
          { phrase: "Est-ce que je dois réserver une place ?", meaning: "Do I have to reserve a seat?", pronunciation: "ehs kuh zhuh dwah ray-zair-VAY ün plahs", register: "follow-up", note: "Important on French TGVs!" },
          { phrase: "Merci, je vais l’échanger au guichet.", meaning: "Thanks, I'll exchange it at the counter.", pronunciation: "mehr-SEE zhuh vay lay-shahn-ZHAY oh gee-SHAY", register: "follow-up", note: "Confirms your next step." },
        ],
        languageNote: {
          title: "Regional TER vs. High-speed TGV tickets",
          explanation:
            "French TER regional tickets are usually valid all day on the same route, whereas TGV tickets require a specific seat reservation (une réservation de place).",
          tip: "Remember billet for train/plane tickets, and ticket for metro/bus tickets!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour, vous avez besoin d’un renseignement ?", translation: "Hello, do you need some information?" },
          { speaker: "learner", text: "Bonjour ! Est-ce que mon billet est valable pour le prochain train ?", translation: "Hello! Is my ticket valid for the next train?" },
          { speaker: "tutor", text: "C’est un billet TER ou TGV ? Pour un TER, oui, toute la journée !", translation: "Is it a TER or TGV ticket? For a TER, yes, all day!" },
          { speaker: "learner", text: "C’est un TER. Faut-il réserver une place ? Non ? Super, merci !", translation: "It's a TER. Do I need to reserve a seat? No? Great, thanks!" },
        ],
      },
      de: {
        setting: "The platform entrance at Düsseldorf Hauptbahnhof",
        keyPhrases: [
          { phrase: "Gilt meine Fahrkarte auch für den nächsten Zug?", meaning: "Is my ticket valid for the next train?", pronunciation: "gilt MY-neh FAR-kar-teh owkh für dayn NEKH-sten tsook", register: "core", note: "Gelten ('to be valid') → gilt is super concise and native. Ticket works too: Gilt mein Ticket…?" },
          { phrase: "Ist mein Ticket zuggebunden?", meaning: "Is my ticket tied to a specific train?", pronunciation: "ist mine TIK-et TSOOK-geh-boon-den", register: "follow-up", note: "Key Deutsche Bahn vocabulary!" },
          { phrase: "Muss ich einen Aufpreis zahlen?", meaning: "Do I have to pay a surcharge?", pronunciation: "moos ikh EYE-nen OWF-price TSAH-len", register: "follow-up", note: "Checks for extra cost." },
          { phrase: "Super, dann nehme ich den nächsten!", meaning: "Great, then I'll take the next one!", pronunciation: "ZOO-per dahn NAY-meh ikh dayn NEKH-sten", register: "follow-up", note: "Confirms your plan." },
        ],
        languageNote: {
          title: "Flexpreis vs. Sparpreis in Germany",
          explanation:
            "On Deutsche Bahn, Flexpreis tickets let you hop on any train that day, while Sparpreis tickets are tied to one train — UNLESS a delay of 20+ minutes lifts Zugbindung!",
          tip: "Gilt mein Ticket…? ('Does my ticket apply…?') works for trains, museums, and metro passes.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hallo, kann ich Ihnen helfen?", translation: "Hello, can I help you?" },
          { speaker: "learner", text: "Hallo! Gilt mein Ticket auch für den nächsten Zug?", translation: "Hello! Is my ticket also valid for the next train?" },
          { speaker: "tutor", text: "Haben Sie einen Flexpreis oder Sparpreis?", translation: "Do you have a Flexpreis or Sparpreis?" },
          { speaker: "learner", text: "Einen Flexpreis. Muss ich einen Aufpreis zahlen? Nein? Perfekt!", translation: "A Flexpreis. Do I need to pay a surcharge? No? Perfect!" },
        ],
      },
      es: {
        setting: "The boarding gate at Seville Santa Justa station",
        keyPhrases: [
          { phrase: "¿Mi billete sirve para el próximo tren?", meaning: "Is my ticket valid for the next train?", pronunciation: "mee bee-YEH-teh SEER-beh PAH-rah ehl PROHK-see-moh trehn", register: "core", note: "Servir para is the most natural way to ask if something works/is valid." },
          { phrase: "¿Tengo que pagar alguna diferencia?", meaning: "Do I have to pay any price difference?", pronunciation: "TEHN-goh keh pah-GAR ahl-GOO-nah dee-feh-REHN-syah", register: "follow-up", note: "Asks about extra fees." },
          { phrase: "¿Necesito cambiar el asiento?", meaning: "Do I need to change the seat?", pronunciation: "neh-seh-SEE-toh kahm-BYAR ehl ah-SYEHN-toh", register: "follow-up", note: "Important on Spanish AVE trains." },
          { phrase: "Genial, paso por taquilla ahora mismo.", meaning: "Great, I'll stop by the ticket window right now.", pronunciation: "heh-NYAHL PAH-soh por tah-KEE-yah ah-OH-rah MEES-moh", register: "follow-up", note: "Confirms your next move." },
        ],
        languageNote: {
          title: "Using 'servir' for validity",
          explanation:
            "Instead of always saying ¿Es válido?, Spanish speakers naturally use servir: ¿Este billete me sirve para el siguiente? (In Latin America, boleto is used instead of billete.)",
          tip: "Taquilla is the ticket window at Spanish stations.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Hola, ¿le ayudo con su billete?", translation: "Hello, can I help you with your ticket?" },
          { speaker: "learner", text: "Sí, por favor. ¿Mi billete sirve para el próximo tren?", translation: "Yes, please. Is my ticket valid for the next train?" },
          { speaker: "tutor", text: "¿Es tarifa flexible? Si es flexible, solo hay que cambiar la hora en taquilla.", translation: "Is it a flexible fare? If it's flexible, you just need to change the time at the window." },
          { speaker: "learner", text: "Sí, es flexible. ¿Tengo que pagar alguna diferencia?", translation: "Yes, it's flexible. Do I have to pay any difference?" },
        ],
      },
    },
  },
  {
    skillKey: "m03.request_change",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    tutorRole: "the reservations agent",
    roleplayBrief:
      "Your plans shifted and you need to move a train or hotel reservation to a different day or time. Make the request politely using conditional phrasing, provide the new date/time, and confirm the updated booking.",
    practiceSteps: [
      "Politely ask to change your reservation using conditional phrasing",
      "State the new day or time you would like",
      "Check whether there is any change fee",
      "Confirm the updated booking details",
    ],
    twistPrompt:
      "Ask which date and time they'd prefer, check availability, and confirm the updated reservation with a small detail.",
    locales: {
      fr: {
        setting: "A hotel & travel reservations desk in Nice",
        keyPhrases: [
          { phrase: "Est-ce que je pourrais changer ma réservation ?", meaning: "Could I change my reservation?", pronunciation: "ehs kuh zhuh poo-RAY shahn-ZHAY mah ray-zair-vah-SYOHN", register: "core", note: "Je pourrais (conditional) is the gold standard of French politeness." },
          { phrase: "Je voudrais la décaler à vendredi matin.", meaning: "I'd like to move it to Friday morning.", pronunciation: "zhuh voo-DRAY lah day-kah-LAY ah vahn-druh-DEE mah-TAN", register: "follow-up", note: "Décaler ('to shift/reschedule') sounds very native!" },
          { phrase: "Est-ce qu’il y a des frais de modification ?", meaning: "Is there a change fee?", pronunciation: "ehs keel yah day fray duh moh-dee-fee-kah-SYOHN", register: "follow-up", note: "Practical B1 question." },
          { phrase: "Parfait, merci de confirmer le nouvel horaire.", meaning: "Perfect, thanks for confirming the new time.", pronunciation: "par-FAY mehr-SEE duh kohn-feer-MAY luh noo-vel oh-RAIR", register: "polite", note: "Wraps up smoothly." },
        ],
        languageNote: {
          title: "Conditional politeness: 'Je pourrais / Je voudrais'",
          explanation:
            "Whenever you're asking a favor or changing plans, switching from present (je peux / je veux) to conditional (je pourrais / je voudrais) immediately sounds respectful and fluent.",
          tip: "Décaler works for trains, dinners, meetings, and hotel check-ins!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour, service des réservations. Comment puis-je vous aider ?", translation: "Hello, reservations desk. How can I help you?" },
          { speaker: "learner", text: "Bonjour ! Est-ce que je pourrais changer ma réservation ?", translation: "Hello! Could I change my reservation?" },
          { speaker: "tutor", text: "Bien sûr. Pour quelle date souhaitez-vous la déplacer ?", translation: "Of course. To which date would you like to move it?" },
          { speaker: "learner", text: "Pour vendredi matin vers 10 heures, s’il y a de la place.", translation: "For Friday morning around 10 AM, if there's availability." },
        ],
      },
      de: {
        setting: "A booking desk in Munich",
        keyPhrases: [
          { phrase: "Könnte ich meine Reservierung ändern?", meaning: "Could I change my reservation?", pronunciation: "KURN-teh ikh MY-neh reh-zair-VEE-roong EN-dern", register: "core", note: "Polite Konjunktiv II request." },
          { phrase: "Ich möchte sie gern auf Freitag verschieben.", meaning: "I'd like to move it to Friday.", pronunciation: "ikh MURKH-teh zee gairn owf FRY-tahk fair-SHEE-ben", register: "follow-up", note: "Verschieben = reschedule/postpone." },
          { phrase: "Kostet die Umbuchung etwas?", meaning: "Does rebooking cost anything?", pronunciation: "KOS-tet dee OOM-boo-khoong ET-vahs", register: "follow-up", note: "Umbuchung is the exact word for a booking change." },
          { phrase: "Vielen Dank, das ist perfekt!", meaning: "Many thanks, that's perfect!", pronunciation: "FEE-len dahnk dahs ist pair-FEKT", register: "polite", note: "Warm confirmation." },
        ],
        languageNote: {
          title: "'Ändern' vs. 'Verschieben' vs. 'Umbuchen'",
          explanation:
            "Ändern means change in general, verschieben means move to a later date/time, and umbuchen specifically means rebooking a ticket or hotel.",
          tip: "Use auf + day when rescheduling: auf Freitag verschieben ('move to Friday').",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Guten Tag! Wie kann ich Ihnen helfen?", translation: "Good day! How can I help you?" },
          { speaker: "learner", text: "Hallo! Könnte ich meine Reservierung ändern?", translation: "Hello! Could I change my reservation?" },
          { speaker: "tutor", text: "Gern. Auf welchen Tag und welche Uhrzeit möchten Sie umbuchen?", translation: "Gladly. To which day and time would you like to rebook?" },
          { speaker: "learner", text: "Auf Freitag um 10 Uhr, bitte. Kostet die Umbuchung etwas?", translation: "To Friday at 10 AM, please. Does the rebooking cost anything?" },
        ],
      },
      es: {
        setting: "A travel reservations desk in Bilbao",
        keyPhrases: [
          { phrase: "¿Podría cambiar mi reserva?", meaning: "Could I change my reservation?", pronunciation: "poh-DREE-ah kahm-BYAR mee reh-SEHR-bah", register: "core", note: "Conditional podría sounds effortlessly courteous." },
          { phrase: "Quisiera moverla para el viernes por la mañana.", meaning: "I'd like to move it to Friday morning.", pronunciation: "kee-SYEH-rah moh-BEHR-lah PAH-rah ehl BYEHR-nehs por lah mah-NYAH-nah", register: "follow-up", note: "States the new day clearly." },
          { phrase: "¿Tiene algún coste adicional?", meaning: "Is there any additional fee?", pronunciation: "TYEH-neh ahl-GOON KOHS-teh ah-dee-syoh-NAHL", register: "follow-up", note: "Checks for change fees." },
          { phrase: "Perfecto, gracias por confirmarlo.", meaning: "Perfect, thanks for confirming it.", pronunciation: "pehr-FEHK-toh GRAH-syahs por kohn-feer-MAR-loh", register: "polite", note: "Closes cleanly." },
        ],
        languageNote: {
          title: "Softening requests with '¿Podría…?' and 'Quisiera…'",
          explanation:
            "Just like French and German, Spanish uses the conditional (¿Podría…? / Me gustaría…) or imperfect subjunctive (Quisiera…) to make requests sound warm and polite.",
          tip: "Days of the week aren't capitalized in Spanish and take 'el': el viernes ('on Friday').",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Buenos días, ¿en qué puedo ayudarle?", translation: "Good morning, how can I help you?" },
          { speaker: "learner", text: "Buenos días, ¿podría cambiar mi reserva?", translation: "Good morning, could I change my reservation?" },
          { speaker: "tutor", text: "Claro. ¿Para qué día y hora le gustaría cambiarla?", translation: "Of course. To which day and time would you like to change it?" },
          { speaker: "learner", text: "Para el viernes a las diez, por favor. ¿Tiene algún coste?", translation: "For Friday at ten, please. Is there any fee?" },
        ],
      },
    },
  },
  {
    skillKey: "m03.confirm_new_plan",
    moduleNumber: 3,
    estimatedMinutes: 8,
    levelLabel: "Intermediate · B1",
    roleplayBrief:
      "The station agent gives you a multi-step reroute with a transfer city, departure time, and platform. Repeat the full plan back in your own words to confirm every detail is right.",
    practiceSteps: [
      "Listen carefully to the new route, transfer city, and time",
      "Repeat the plan back starting with 'If I understood correctly…'",
      "Double-check one specific detail (platform or transfer window)",
      "Thank the agent once every detail is confirmed",
    ],
    twistPrompt:
      "Give a route with a transfer city, time, and platform — and if they miss one detail, gently verify it so they confirm the complete plan.",
    locales: {
      fr: {
        setting: "The rebooking desk at Gare de Lyon",
        keyPhrases: [
          { phrase: "Si j’ai bien compris, je dois changer à Lyon.", meaning: "If I understood correctly, I need to transfer in Lyon.", pronunciation: "see zhay byan kohm-PREE zhuh dwah shahn-ZHAY ah lyohn", register: "core", note: "Classic B1 paraphrasing opener." },
          { phrase: "Donc je pars à 15h et j’ai 12 minutes pour la correspondance ?", meaning: "So I leave at 3 PM and have 12 minutes for the transfer?", pronunciation: "dohnk zhuh par ah kanz ur ay zhay dooz mee-NÜT poor lah koh-rehs-pohn-DAHNS", register: "follow-up", note: "Verifies timing cleanly." },
          { phrase: "Et mon nouveau siège est en voiture 4 ?", meaning: "And my new seat is in coach 4?", pronunciation: "ay mohn noo-VOH syehzh ay ahn vwah-TÜR kah-truh", register: "follow-up", note: "Checks a practical detail." },
          { phrase: "Tout est noté, merci infiniment !", meaning: "Everything is noted, thank you so much!", pronunciation: "too tay noh-TAY mehr-SEE an-fee-nee-MAHN", register: "polite", note: "Polished closing." },
        ],
        languageNote: {
          title: "Paraphrasing with 'Si j’ai bien compris…'",
          explanation:
            "Repeating complex plans back using Si j'ai bien compris… ('If I understood right…') or Donc… ('So…') prevents costly travel mistakes and proves high listening fluency.",
          tip: "On French trains, voiture means 'train car/coach' (voiture 4, place 32).",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Vous prenez le TGV de 15h05 voie B, puis vous changez à Lyon pour le train de 17h20.", translation: "You take the 3:05 PM TGV from track B, then transfer in Lyon for the 5:20 PM train." },
          { speaker: "learner", text: "Si j’ai bien compris, je pars à 15h05 voie B et je dois changer à Lyon.", translation: "If I understood correctly, I leave at 3:05 track B and transfer in Lyon." },
          { speaker: "tutor", text: "C’est exactement ça ! Et la correspondance est à 17h20.", translation: "That's exactly right! And the connection is at 5:20 PM." },
          { speaker: "learner", text: "Parfait, 17h20 à Lyon. Tout est clair, merci !", translation: "Perfect, 5:20 PM in Lyon. Everything is clear, thanks!" },
        ],
      },
      de: {
        setting: "The DB service point in Frankfurt",
        keyPhrases: [
          { phrase: "Wenn ich Sie richtig verstanden habe, muss ich in Köln umsteigen.", meaning: "If I understood you correctly, I need to transfer in Cologne.", pronunciation: "ven ikh zee RIKH-tikh fair-SHTAHN-den HAH-beh moos ikh in kurln OOM-shty-gen", register: "core", note: "Umsteigen = to transfer/change trains." },
          { phrase: "Also Abfahrt um 15 Uhr von Gleis 6?", meaning: "So departure at 3 PM from platform 6?", pronunciation: "AHL-zoh AHP-fahrt oom fünf-tsayn oor fon glice zeks", register: "follow-up", note: "Quick confirmation with Also." },
          { phrase: "Wie viel Zeit habe ich zum Umsteigen?", meaning: "How much time do I have to transfer?", pronunciation: "vee feel tsite HAH-beh ikh tsoom OOM-shty-gen", register: "follow-up", note: "Smart follow-up question." },
          { phrase: "Alles notiert, vielen Dank!", meaning: "All noted, many thanks!", pronunciation: "AH-les noh-TEERT FEE-len dahnk", register: "polite", note: "Clean wrap-up." },
        ],
        languageNote: {
          title: "Verb-comma-verb with 'Wenn…'",
          explanation:
            "When a sentence starts with Wenn (if), the subordinate verb goes to the comma, and the main clause's verb comes immediately after: Wenn ich Sie richtig verstanden habe, muss ich in Köln umsteigen.",
          tip: "Umsteigen (transfer), einsteigen (board), and aussteigen (get off) are the three golden German transit verbs!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Sie nehmen den ICE um 14 Uhr 30 von Gleis 6 und steigen in Köln um.", translation: "You take the ICE at 2:30 PM from platform 6 and transfer in Cologne." },
          { speaker: "learner", text: "Wenn ich Sie richtig verstanden habe, fahre ich um 14 Uhr 30 und muss in Köln umsteigen.", translation: "If I understood you correctly, I leave at 2:30 and need to transfer in Cologne." },
          { speaker: "tutor", text: "Genau! Sie haben dort 15 Minuten Zeit. Gleis 6 ist hier rechts.", translation: "Exactly! You have 15 minutes there. Platform 6 is right here on the right." },
          { speaker: "learner", text: "Super, Gleis 6 und 15 Minuten in Köln. Vielen Dank!", translation: "Great, platform 6 and 15 minutes in Cologne. Many thanks!" },
        ],
      },
      es: {
        setting: "The customer care desk at Valencia Joaquín Sorolla station",
        keyPhrases: [
          { phrase: "Si he entendido bien, tengo que hacer transbordo en Madrid.", meaning: "If I understood correctly, I need to transfer in Madrid.", pronunciation: "see eh ehn-tehn-DEE-doh byehn TEHN-goh keh ah-SEHR trahns-BOR-doh ehn mah-DREED", register: "core", note: "Hacer transbordo = to transfer trains." },
          { phrase: "Entonces salgo a las tres desde la vía 4, ¿verdad?", meaning: "So I leave at three from track 4, right?", pronunciation: "ehn-TOHN-sehs SAHL-goh ah lahs trehs DEHS-deh lah BEE-ah KWAH-troh behr-DAHD", register: "follow-up", note: "Checks time and track." },
          { phrase: "¿Cuánto tiempo tengo para el cambio?", meaning: "How much time do I have for the transfer?", pronunciation: "KWAHN-toh TYEHM-poh TEHN-goh PAH-rah ehl KAHM-byoh", register: "follow-up", note: "Practical follow-up." },
          { phrase: "Todo claro, ¡muchísimas gracias!", meaning: "All clear, thank you so much!", pronunciation: "TOH-doh KLAH-roh moo-CHEE-see-mahs GRAH-syahs", register: "polite", note: "Warm sign-off." },
        ],
        languageNote: {
          title: "'Entonces… ¿verdad?' to confirm details",
          explanation:
            "Summarizing with Si he entendido bien… or Entonces… and ending with ¿verdad? ('right?') or ¿cierto? makes checking travel logistics effortless.",
          tip: "Hacer transbordo is the standard term for switching trains or metro lines.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Tome el tren de las 15:10 en la vía 4 y haga transbordo en Madrid para el de las 17:30.", translation: "Take the 3:10 PM train on track 4 and transfer in Madrid for the 5:30 PM one." },
          { speaker: "learner", text: "Si he entendido bien, salgo a las 15:10 de la vía 4 y hago transbordo en Madrid.", translation: "If I understood correctly, I leave at 3:10 from track 4 and transfer in Madrid." },
          { speaker: "tutor", text: "¡Exacto! Y el segundo tren sale a las 17:30.", translation: "Exact! And the second train leaves at 5:30 PM." },
          { speaker: "learner", text: "Perfecto, 17:30 en Madrid. ¡Muchísimas gracias!", translation: "Perfect, 5:30 PM in Madrid. Thank you so much!" },
        ],
      },
    },
  },
  {
    skillKey: "m03.travel_roleplay",
    moduleNumber: 3,
    estimatedMinutes: 10,
    levelLabel: "Intermediate · B1 Capstone",
    tutorRole: "the station agent",
    roleplayBrief:
      "Course Capstone! You missed your train due to a delay and need to get to your destination tonight. Explain the problem, ask about the next departure and ticket validity, compare options if offered, and repeat the final plan back to confirm.",
    practiceSteps: [
      "Explain that you missed your train and why",
      "Ask about the next departure and whether your ticket is still valid",
      "Clarify or compare options with the agent",
      "Repeat the full new itinerary back to confirm and say thanks",
    ],
    twistPrompt:
      "Offer two alternatives (a faster train with a transfer vs. a later direct bus/train) and give a clear departure time & platform so they weigh, choose, and confirm back.",
    locales: {
      fr: {
        setting: "Sorting out a missed train at the Gare de Lyon station desk, Paris",
        keyPhrases: [
          { phrase: "J’ai raté mon train. Je peux prendre le suivant ?", meaning: "I missed my train. Can I take the next one?", pronunciation: "zhay rah-TAY mohn tran zhuh puh PRAHN-druh luh swee-VAHN", register: "core", note: "Opens the recovery smoothly." },
          { phrase: "Est-ce que mon billet est encore valable ?", meaning: "Is my ticket still valid?", pronunciation: "ehs kuh mohn bee-YAY ay ahn-KOR vah-LAH-bluh", register: "follow-up", note: "Checks validity right away." },
          { phrase: "Je préfère le train plus rapide, même avec un changement.", meaning: "I prefer the faster train, even with a transfer.", pronunciation: "zhuh pray-FAIR luh tran plü rah-PEED mem ah-VEK uhn shahnzh-MAHN", register: "follow-up", note: "Weighs options like a B1 speaker." },
          { phrase: "Si j’ai bien compris, départ à 16h20 voie 5. Merci beaucoup !", meaning: "If I understood right, departure at 4:20 PM track 5. Thank you!", pronunciation: "see zhay byan kohm-PREE day-PAR ah sayz ur van vwah sank mehr-SEE boh-KOO", register: "polite", note: "Confirms the full plan." },
        ],
        languageNote: {
          title: "Putting your whole B1 toolkit together",
          explanation:
            "In real travel hiccups, you chain four skills naturally: past tense (J'ai raté…), polite requests (Est-ce que je pourrais…), comparisons (plus rapide / moins cher), and confirmation (Si j'ai bien compris…).",
          tip: "Take a breath — using Donc ('So') and Alors ('Well then') buys you thinking time in authentic French!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Bonjour, comment puis-je vous aider aujourd’hui ?", translation: "Hello, how can I help you today?" },
          { speaker: "learner", text: "Bonjour, j’ai raté mon train parce que mon métro était en retard. Je peux prendre le suivant ?", translation: "Hello, I missed my train because my metro was delayed. Can I take the next one?" },
          { speaker: "tutor", text: "Votre billet reste valable ! Vous avez un train à 16h20 avec changement à Lyon, ou un direct à 18h.", translation: "Your ticket is still valid! You have a 4:20 PM train with a transfer in Lyon, or a direct one at 6 PM." },
          { speaker: "learner", text: "Je prends celui de 16h20. Si j’ai bien compris, changement à Lyon — quel quai ici ?", translation: "I'll take the 4:20 PM one. If I understood right, transfer in Lyon — which platform here?" },
        ],
      },
      de: {
        setting: "Sorting out a missed train at the Berlin Hauptbahnhof station desk",
        keyPhrases: [
          { phrase: "Ich habe meinen Zug verpasst. Kann ich den nächsten nehmen?", meaning: "I missed my train. Can I take the next one?", pronunciation: "ikh HAH-beh MY-nen tsook fair-PAHST kahn ikh dayn NEKH-sten NAY-men", register: "core", note: "Clear B1 opener." },
          { phrase: "Gilt mein Ticket dafür noch?", meaning: "Is my ticket still valid for that?", pronunciation: "gilt mine TIK-et dah-FÜR nokh", register: "follow-up", note: "Dafür ('for that') avoids repeating the noun!" },
          { phrase: "Der direkte Zug ist bequemer, also nehme ich den.", meaning: "The direct train is more comfortable, so I'll take that one.", pronunciation: "dair dee-REK-teh tsook ist beh-KVAY-mer AHL-zoh NAY-meh ikh dayn", register: "follow-up", note: "Clean reasoning and choice." },
          { phrase: "Wenn ich es richtig verstanden habe, Gleis 7 um 16 Uhr 15.", meaning: "If I understood correctly, platform 7 at 4:15 PM.", pronunciation: "ven ikh ehs RIKH-tikh fair-SHTAHN-den HAH-beh glice ZEE-ben oom zekhs-tsayn oor fünf-tsayn", register: "polite", note: "Confirms every detail." },
        ],
        languageNote: {
          title: "Sounding fluent with 'also' and 'dafür'",
          explanation:
            "Using connectors like also ('so/therefore'), weil ('because'), and dafür ('for that') links your sentences smoothly so you sound calm and capable even under travel pressure.",
          tip: "Always confirm Gleis (platform) and Uhrzeit (time) before walking away from the desk.",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Guten Tag! Wie kann ich Ihnen helfen?", translation: "Good day! How can I help you?" },
          { speaker: "learner", text: "Ich habe meinen Zug verpasst, weil die S-Bahn Verspätung hatte. Kann ich den nächsten nehmen?", translation: "I missed my train because the S-Bahn was delayed. Can I take the next one?" },
          { speaker: "tutor", text: "Ja, Ihr Ticket gilt noch. Es gibt einen ICE um 16 Uhr 15 mit Umstieg in Köln, oder direkt um 17 Uhr 30.", translation: "Yes, your ticket is still valid. There's an ICE at 4:15 with a transfer in Cologne, or direct at 5:30." },
          { speaker: "learner", text: "Der direkte Zug ist bequemer. Wenn ich es richtig verstanden habe, 17 Uhr 30 — von welchem Gleis?", translation: "The direct train is more comfortable. If I understood right, 5:30 — from which platform?" },
        ],
      },
      es: {
        setting: "Sorting out a missed train at the Atocha Station desk, Madrid",
        keyPhrases: [
          { phrase: "He perdido mi tren. ¿Puedo tomar el siguiente?", meaning: "I missed my train. Can I take the next one?", pronunciation: "eh pehr-DEE-doh mee trehn PWEH-doh toh-MAR ehl see-GYEHN-teh", register: "core", note: "Direct, calm opener." },
          { phrase: "¿Mi billete sigue siendo válido?", meaning: "Is my ticket still valid?", pronunciation: "mee bee-YEH-teh SEE-geh SYEHN-doh BAH-lee-doh", register: "follow-up", note: "Sigue siendo = continues to be / is still." },
          { phrase: "Prefiero el directo porque es más cómodo.", meaning: "I prefer the direct one because it's more comfortable.", pronunciation: "preh-FYEH-roh ehl dee-REHK-toh POR-keh ehs mahs KOH-moh-doh", register: "follow-up", note: "Explains your preference." },
          { phrase: "Si he entendido bien, salgo a las cinco desde la vía 6. ¡Gracias!", meaning: "If I understood right, I leave at five from track 6. Thanks!", pronunciation: "see eh ehn-tehn-DEE-doh byehn SAHL-goh ah lahs SEEN-koh DEHS-deh lah BEE-ah says GRAH-syahs", register: "polite", note: "Complete confirmation." },
        ],
        languageNote: {
          title: "Connecting your whole B1 story smoothly",
          explanation:
            "Combining porque ('because'), así que ('so'), y entonces ('and then'), and Si he entendido bien ('If I understood right') lets you navigate any real-life Spanish travel problem from start to finish.",
          tip: "In Latin America, tomar el siguiente is just as natural as coger el siguiente in Spain — sticking with tomar works politely everywhere!",
        },
        sampleDialogue: [
          { speaker: "tutor", text: "Buenas tardes, ¿en qué puedo ayudarle?", translation: "Good afternoon, how can I help you?" },
          { speaker: "learner", text: "He perdido mi tren porque el metro se retrasó. ¿Puedo tomar el siguiente?", translation: "I missed my train because the metro was delayed. Can I take the next one?" },
          { speaker: "tutor", text: "Claro, su billete sirve. Hay uno a las 16:20 con transbordo en Zaragoza, o uno directo a las 17:15.", translation: "Of course, your ticket works. There's one at 4:20 with a transfer in Zaragoza, or a direct one at 5:15." },
          { speaker: "learner", text: "Prefiero el directo de las 17:15. Si he entendido bien, ¿de qué vía sale?", translation: "I prefer the 5:15 direct one. If I understood right, which track does it leave from?" },
        ],
      },
    },
  },
];
