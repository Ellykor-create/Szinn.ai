/* SZINN app-schil (/app): routing, inlogroute en het gratis deel (Blueprint, Ontdek, Meer).
   Ontwerp, teksten (T-tabel) en CSS komen uit het klikbare prototype.
   challenge.js (na dit bestand geladen) registreert today, rhythm, start30, goal, morning en
   evening in SZ.screens; zonder challenge.js tonen today/rhythm hieronder een nette lege staat.
   Backend: bestaande endpoints in netlify/functions/api.js; er zijn hier geen nieuwe bijgekomen. */
(function () {
'use strict';

// Teksten uit het prototype: [Engels, Nederlands]. Iconen: [[naam]] → inline SVG.
const TX={
 "welcome_t":["Welcome to SZINN","Welkom bij SZINN"],
 "gift_rec":["You have received a special gift…","Je hebt een bijzonder cadeau ontvangen…"],
 "land_tx":["This is the online space that belongs to your SZINN Alignment Blueprint.","Dit is de online omgeving die hoort bij jouw SZINN Alignment Blueprint."],
 "act_bp":["Activate your Blueprint","Activeer jouw Blueprint"],
 "have_acc":["Already have an account?","Heb je al een account?"],
 "login":["Log in","Log in"],
 "code_t":["Activate your gift","Activeer je cadeau"],
 "code_tx":["Enter the code from your gift voucher or from the letter in your book.","Vul de code in van je cadeaubon of uit de brief in je boek."],
 "code_ph":["My unique code","Mijn unieke code"],
 "code_btn":["Confirm code","Code bevestigen"],
 "code_err":["This code is not recognised or has already been used.","Deze code wordt niet herkend of is al gebruikt."],
 "then_acc":["Then you simply create your account.","Daarna maak je eenvoudig jouw account aan."],
 "f_env":["My personal space","Mijn persoonlijke omgeving"],
 "f_rhythm":["Guidance in your rhythm","Begeleiding in jouw ritme"],
 "f_ins":["Insights from your Blueprint","Inzichten uit jouw Blueprint"],
 "bought_at":["Bought at","Gekocht bij"],
 "acc_t":["Create your account","Maak je account aan"],
 "acc_tx":["So your Blueprint, your progress and your notes stay yours.","Zodat je Blueprint, je voortgang en je notities van jou blijven."],
 "f_name":["First name","Voornaam"],
 "f_mail":["E-mail","E-mail"],
 "f_pw":["Password","Wachtwoord"],
 "f_lang":["My language","Mijn taal"],
 "next":["Next","Volgende"],
 "acc_err":["Fill in your first name, e-mail and a password of at least 6 characters.","Vul je voornaam, e-mail en een wachtwoord van minstens 6 tekens in."],
 "privacy":["Your details stay private. We only use them for your Blueprint.","Je gegevens blijven privé. We gebruiken ze alleen voor je Blueprint."],
 "birth_t":["My birth details","Mijn geboortegegevens"],
 "birth_tx":["SZINN calculates your chart and numbers from these. Use the name on your birth certificate.","Hieruit berekent SZINN je kaart en je getallen. Gebruik de naam op je geboorteakte."],
 "f_full":["Full name on your birth certificate","Volledige naam op je geboorteakte"],
 "f_date":["Date of birth","Geboortedatum"],
 "f_time":["Time of birth","Geboortetijd"],
 "f_place":["Place of birth","Geboorteplaats"],
 "f_notime":["I do not know my time of birth","Ik weet mijn geboortetijd niet"],
 "tq_exact":["I know my exact time","Ik weet mijn exacte tijd"],
 "tq_exact_s":["For example from my birth certificate","Bijvoorbeeld van mijn geboorteakte"],
 "tq_approx":["I know roughly when","Ik weet ongeveer wanneer"],
 "tq_approx_s":["Fill in your best estimate, for example 15:00","Vul je beste schatting in, bijvoorbeeld 15:00"],
 "tq_unknown":["I do not know it at all","Ik weet het helemaal niet"],
 "tq_unknown_s":["We use 12:00 noon","We gebruiken 12:00 uur"],
 "tq_noon":["No problem. Your Blueprint uses 12:00 noon (Universal Time) and shows clearly which parts may not be exact.","Geen probleem. Je Blueprint gebruikt 12:00 uur (Universele Tijd) en laat duidelijk zien welke onderdelen niet helemaal kunnen kloppen."],
 "tq_err":["Fill in your time of birth, or choose \"I do not know it at all\".","Vul je geboortetijd in, of kies \"Ik weet het helemaal niet\"."],
 "tq_approx_ph":["Your best estimate","Je beste schatting"],
 "tq_card_l":["About your time of birth","Over je geboortetijd"],
 "tq_card_u":["Your time of birth is unknown, so your Blueprint uses 12:00 noon (Universal Time). These parts may not be exact: your Ascendant (rising sign) and Midheaven, the twelve houses and which life area each planet falls in, and the exact position of the Moon (it can even be in the next or previous sign). Your Sun sign, the signs of the other planets, your numerology and your Tikkun stay reliable.","Je geboortetijd is onbekend, dus je Blueprint gebruikt 12:00 uur (Universele Tijd). Deze onderdelen kunnen niet helemaal kloppen: je Ascendant (rijzend teken) en Medium Coeli, de twaalf huizen en in welk levensgebied elke planeet valt, en de precieze stand van de Maan (die kan zelfs in het teken ervoor of erna staan). Je zonneteken, de tekens van de andere planeten, je numerologie en je Tikkun blijven betrouwbaar."],
 "tq_card_a":["Your time of birth is an estimate. These parts may shift a little: your Ascendant (it changes sign about every two hours), your Midheaven and the house cusps, so a planet close to the edge of a house may belong to the house next to it. Everything else stays reliable.","Je geboortetijd is een schatting. Deze onderdelen kunnen iets verschuiven: je Ascendant (die wisselt ongeveer elke twee uur van teken), je Medium Coeli en de huisgrenzen, dus een planeet vlak bij de rand van een huis kan bij het huis ernaast horen. Al het andere blijft betrouwbaar."],
 "make_bp":["Make my Blueprint","Maak mijn Blueprint"],
 "birth_err":["Fill in your name, date and place of birth.","Vul je naam, geboortedatum en geboorteplaats in."],
 "making_t":["Your Blueprint is<br>being made","Je Blueprint<br>wordt gemaakt"],
 "making_tx":["SZINN calculates your chart, your numbers and your Tikkun, and writes your Blueprint. This usually takes about 15 minutes. You may close this screen: you will receive an e-mail when it is ready.","SZINN berekent je kaart, je getallen en je Tikkun, en schrijft je Blueprint. Dit duurt meestal ongeveer 15 minuten. Je mag dit scherm sluiten: je krijgt een e-mail zodra hij klaar is."],
 "mk1":["Calculating your birth chart","Je geboortekaart berekenen"],
 "mk2":["Calculating your numbers","Je getallen berekenen"],
 "mk3":["Reading your Tikkun","Je Tikkun lezen"],
 "mk4":["Writing your Blueprint","Je Blueprint schrijven"],
 "ready_t":["{n}, your digital Blueprint is ready!","{n}, je digitale Blueprint is klaar!"],
 "ready_tx":["Welcome to your personal SZINN space. You can start right away.","Welkom in jouw persoonlijke SZINN-omgeving. Je kunt direct starten."],
 "open_bp":["Open my Blueprint","Open mijn Blueprint"],
 "pref_book":["Prefer a physical book?","Liever een fysiek boek?"],
 "order_bp":["Order your Blueprint as a book.","Bestel nu jouw Blueprint."],
 "book_t":["Order your physical Blueprint","Bestel jouw fysieke Blueprint"],
 "book_tx":["Would you like your Blueprint as a book as well? Choose the format that suits you.","Wil je jouw Blueprint ook in boekvorm? Kies het formaat dat bij je past."],
 "a4":["A4 Luxury Edition","A4 Luxe Editie"],
 "a5":["A5 Travel Edition","A5 Travel Editie"],
 "size_t":["1 · Choose your size","1 · Kies je formaat"],
 "cover_t":["2 · Choose your cover","2 · Kies je kaft"],
 "soft":["Softcover","Softcover"],
 "hard":["Hardcover","Hardcover"],
 "soft_s":["Light and flexible.","Licht en soepel."],
 "hard_s":["Sturdy, a book to keep.","Stevig, een boek om te bewaren."],
 "my_choice":["My choice","Mijn keuze"],
 "pf_t":["My profile","Mijn profiel"],
 "pf_edit":["View and edit my profile","Mijn profiel bekijken en aanpassen"],
 "pf_photo":["Photo","Foto"],
 "pf_add":["Add a photo","Foto toevoegen"],
 "pf_change":["Change photo","Foto wijzigen"],
 "pf_delph":["Remove photo","Foto verwijderen"],
 "pf_me":["About me","Over mij"],
 "pf_name":["Name","Naam"],
 "pf_call":["What shall we call you?","Hoe mogen we je noemen?"],
 "pf_call_ph":["For example your first name","Bijvoorbeeld je voornaam"],
 "pf_mail":["E-mail","E-mail"],
 "pf_phone":["Phone (optional, for WhatsApp)","Telefoon (optioneel, voor WhatsApp)"],
 "pf_phone_ph":["+31 6 …","+31 6 …"],
 "pf_city":["Where do you live?","Waar woon je?"],
 "pf_city_ph":["City or region","Stad of regio"],
 "pf_about":["A little about me","Iets over mezelf"],
 "pf_bio_ph":["Who are you, what do you love, what keeps you busy?","Wie ben je, waar hou je van, waar ben je mee bezig?"],
 "pf_now":["What matters most to me right now","Wat nu het belangrijkst voor me is"],
 "pf_now_ph":["A theme, a wish, a question","Een thema, een wens, een vraag"],
 "pf_work":["My work or role","Mijn werk of rol"],
 "pf_work_ph":["Optional","Optioneel"],
 "pf_birth":["My birth details","Mijn geboortegegevens"],
 "pf_birth_s":["These are the basis of your Blueprint. Want to change them? Please contact us.","Dit is de basis van je Blueprint. Wil je ze wijzigen? Neem dan contact met ons op."],
 "pf_priv":["What you fill in here is only for you and helps the Companion understand you better.","Wat je hier invult is alleen voor jou en helpt de Companion je beter te begrijpen."],
 "bk_qty":["Number","Aantal"],
 "bk_del":["Remove","Verwijderen"],
 "bk_opts":["Softcover or hardcover · A4, A5 or both","Softcover of hardcover · A4, A5 of allebei"],
 "bk_tile":["A4 · A5 · soft or hard","A4 · A5 · soft of hard"],
 "bk_conf_l":["Thank you","Dank je wel"],
 "bk_conf_t":["Your book is on its way","Je boek komt eraan"],
 "bk_conf_t2":["Your books are on their way","Je boeken komen eraan"],
 "bk_conf_s":["My order","Mijn bestelling"],
 "bk_conf_m":["You will receive a confirmation by e-mail.","Je ontvangt een bevestiging per e-mail."],
 "bk_conf_go":["To my Blueprint","Naar mijn Blueprint"],
 "bk_pick":["Choose your book or books","Kies je boek of boeken"],
 "bk_pick_s":["A4, A5 or both. Each in softcover or hardcover.","A4, A5 of allebei. Elk in softcover of hardcover."],
 "bk_add":["Add to my order","Toevoegen aan mijn bestelling"],
 "bk_in":["In my order","In mijn bestelling"],
 "bk_total":["Total","Totaal"],
 "bk_none":["Choose at least one book.","Kies minstens één boek."],
 "v_ch":["Watch: your 30-day challenge","Bekijk: je 30 dagen challenge"],
 "v_ch_b":["Watch how it works","Bekijk hoe het werkt"],
 "v_ch_s":["How it works, in under a minute","Zo werkt het, in minder dan een minuut"],
 "v_d1":["Watch: welcome to day 1","Bekijk: welkom bij dag 1"],
 "v_d1_s":["What you do today and the coming 30 days","Wat je vandaag en de komende 30 dagen doet"],
 "v_ev":["Watch: the evening ritual","Bekijk: het avondritueel"],
 "v_ev_s":["A guided moment of gratitude","Een begeleid moment van dankbaarheid"],
 "vb_q":["Received a gift voucher?","Een cadeaubon ontvangen?"],
 "vb_give":["Want to give it as a gift?","Wil je het cadeau geven?"],
 "vb_go":["Activate it here","Activeer hem hier"],
 "vb_more":["Received a gift voucher? Activate a code","Een cadeaubon ontvangen? Activeer een code"],
 "vb_land":["Received a SZINN gift voucher?","Een SZINN cadeaubon ontvangen?"],
 "ms_row":["My milestones","Mijn mijlpalen"],
 "ms_togo":["{n} more days to your next gift","Nog {n} dagen tot je volgende cadeau"],
 "ms_togo1":["1 more day to your next gift","Nog 1 dag tot je volgende cadeau"],
 "ms_all":["All six gifts opened","Alle zes cadeaus geopend"],
 "ms_open":["Open my gift","Open mijn cadeau"],
 "ms_reached":["You reached {n} days!","Je hebt {n} dagen gehaald!"],
 "ms_prog":["{d} of 30 days done · {s} steps taken","{d} van 30 dagen gedaan · {s} stappen gezet"],
 "ms_close":["{p}% of the way to your goal","{p}% van de weg naar je doel"],
 "ms_gift":["Your gift","Jouw cadeau"],
 "ms_sign":["I sign this","Ik onderteken dit"],
 "ms_signed":["Signed","Ondertekend"],
 "ms_score":["How close do you feel to your goal now?","Hoe dichtbij voel je je doel nu?"],
 "ms_moved":["What has moved since day 1?","Wat is er in beweging gekomen sinds dag 1?"],
 "ms_ans":["My answer","Mijn antwoord"],
 "ms_half_was":["Halfway you gave yourself a {n}.","Halverwege gaf je jezelf een {n}."],
 "ms_ext":["Extend my goal","Mijn doel verlengen"],
 "ms_new":["Choose a new goal","Een nieuw doel kiezen"],
 "ms_ext_s":["Another 30 days with the same goal.","Nog 30 dagen met hetzelfde doel."],
 "ms_new_s":["Start again with a new goal.","Opnieuw beginnen met een nieuw doel."],
 "q_lbl":["My quote of the day","Mijn quote van de dag"],
 "q_save":["Save","Opslaan"],
 "q_share":["Share","Delen"],
 "q_to_day":["Into my day","Mijn dag in"],
 "q_saved":["Image saved","Afbeelding opgeslagen"],
 "sleep_end":["Go to sleep with the feeling<br>that everything is already there.","Ga slapen met het gevoel<br>dat alles er al is."],
 "deliv":["Delivery time: 5 days","Levertijd: 5 dagen"],
 "same_p":["Same price for softcover and hardcover.","Zelfde prijs voor softcover en hardcover."],
 "p_follow":["price to follow","prijs volgt"],
 "a4_s":["Large, to lie open on your table.","Groot, om open op tafel te leggen."],
 "a5_s":["Handy, to carry with you.","Handig, om mee te nemen."],
 "b1":["The same complete content, in softcover or hardcover","Zelfde complete inhoud, in softcover of hardcover"],
 "b2":["Beautiful layout and quality","Prachtige lay-out en kwaliteit"],
 "b3":["Delivery in 5 days","Levertijd 5 dagen"],
 "b4":["Shipping costs come on top of the price","Verzendkosten komen bovenop de prijs"],
 "book_btn":["Confirm order","Bestelling bevestigen"],
 "book_skip":["Not now","Nu niet"],
 "book_ok":["Thank you. Your book is on its way.","Dank je wel. Je boek is onderweg."],
 "world_t":["Welcome to the world of SZINN","Welkom in de wereld van SZINN"],
 "world_sub":["Discover · Align · Integrate","Discover · Align · Integrate"],
 "glad":["So glad you are here","Fijn dat je er bent"],
 "activated":["Your SZINN Alignment Blueprint has been activated.","Je SZINN Alignment Blueprint is geactiveerd."],
 "start_here":["Start here","Start hier"],
 "first_step":["My first step","Mijn eerste stap"],
 "first_tx":["Get to know your Blueprint and discover how to use it.","Leer jouw Blueprint kennen en ontdek hoe je het gaat gebruiken."],
 "start_intro":["Start the introduction","Start de introductie"],
 "journey3":["My journey in 3 steps","Mijn reis in 3 stappen"],
 "s1":["Discover your Blueprint","Ontdek jouw Blueprint"],
 "s2":["Integrate in your Rhythm","Integreer in jouw Ritme"],
 "s3":["Grow from your Alignment","Groei vanuit jouw Alignment"],
 "my_bp":["My Blueprint","Mijn Blueprint"],
 "my_rhythm":["My Rhythm","Mijn Ritme"],
 "days30":["30 days","30 dagen"],
 "disc_learn":["Discover & Learn","Ontdek & Leer"],
 "community":["Community","Community"],
 "optional":["optional","optioneel"],
 "n_today":["Today","Vandaag"],
 "n_bp":["Blueprint","Blueprint"],
 "n_rhythm":["Rhythm","Ritme"],
 "n_disc":["Discover","Ontdek"],
 "n_more":["More","Meer"],
 "ch_t":["Integrate your Blueprint in 30 days","Integreer je Blueprint in 30 dagen"],
 "ch_tx":["One goal of your own, five minutes a day: a short Morning and Evening, built from your Blueprint.","Eén eigen doel, vijf minuten per dag: een korte Ochtend en Avond, opgebouwd uit je Blueprint."],
 "ch_tip":["Read your Blueprint first, in your own time. Most people start after about a week.","Lees eerst rustig je Blueprint. De meeste mensen starten na ongeveer een week."],
 "ch_btn":["Start my 30-day challenge","Start mijn 30 dagen challenge"],
 "per30":["€3.69 per 30 days","€3,69 per 30 dagen"],
 "gm":["Good morning","Goedemorgen"],
 "ge":["Good evening","Goedenavond"],
 "ryw":["Remember who you are.","Remember who you are."],
 "journey30":["My 30-day journey","Mijn 30 dagen reis"],
 "dayof":["Day {d} of 30","Dag {d} van 30"],
 "start_morning":["Start today’s Morning","Start de Ochtend van vandaag"],
 "evening_ref":["Evening reflection","Avondreflectie"],
 "my_prog":["My Progress","Mijn voortgang"],
 "companion":["SZINN Companion","SZINN Companion"],
 "moon_tx":["Trust the process","Vertrouw het proces"],
 "moon_now":["The moon now","De maan nu"],
 "you_here":["you are here","hier ben je nu"],
 "ends_on":["Day 30: {d}","Dag 30: {d}"],
 "cal_moon":["Moon phase","Maanstand"],
 "cal_tap":["Tap a day you have done to see what you did.","Tik op een dag die je gedaan hebt om te zien wat je deed."],
 "day_sum":["What I did this day","Wat ik deze dag deed"],
 "what_did":["What I have done","Wat ik gedaan heb"],
 "nothing_yet":["Nothing yet. Your first morning will appear here.","Nog niets. Je eerste ochtend verschijnt hier."],
 "align_n":["alignment {n}/5","alignment {n}/5"],
 "no_note":["no note","geen notitie"],
 "my_day":["My day","Mijn dag"],
 "steps_today":["My steps today","Mijn stappen vandaag"],
 "setup_s":["From your morning setup · tick them off during the day","Uit je ochtendopzet · vink ze af in de loop van de dag"],
 "go_setup":["Go to your morning setup","Naar je ochtendopzet"],
 "open_setup":["Open my morning setup","Open mijn ochtendopzet"],
 "done_step":["Done","Gedaan"],
 "ground":["Grounding practice","Grounding practice"],
 "ground_ds":["A short practice for today","Een korte oefening voor vandaag"],
 "ground_s":["Seven practices rotate through the week: gratitude, a walk, breathing, acknowledging someone, a kind act, meditation and feet on the earth.","Zeven oefeningen wisselen elkaar af door de week: dankbaarheid, wandelen, ademen, iemand erkennen, iets geven, meditatie en voeten op de aarde."],
 "prac_done":["I did it today","Ik heb het vandaag gedaan"],
 "done_short":["done","gedaan"],
 "save_m":["Save my morning","Bewaar mijn ochtend"],
 "tmrw_t":["How do you see tomorrow, {n}?","Hoe zie jij morgen, {n}?"],
 "tmrw_s":["A first look at tomorrow:","Een eerste blik op morgen:"],
 "tmrw_last":["Tomorrow your 30 days are complete. Take a moment to look back on all of it.","Morgen zijn je 30 dagen rond. Neem even de tijd om op alles terug te kijken."],
 "sleep_t":["{n}, complete your day<br>with gratitude and joy","{n}, sluit je dag af<br>met dankbaarheid en vreugde"],
 "sleep_s":["A short exercise before you fall asleep","Een korte oefening voor je in slaap valt"],
 "sl_min":["Tonight: hold the feeling for {m}","Vanavond: houd het gevoel {m} vast"],
 "sl_m1":["1 minute","1 minuut"],
 "sl_mn":["{m} minutes","{m} minuten"],
 "sleep_tx0":["Go to sleep with the feeling that everything is already there. What are you grateful for today? Let that be your last thought, and then fall asleep.","Ga slapen met het gevoel dat alles er al is. Waar ben je vandaag dankbaar voor? Laat dat je laatste gedachte zijn, en val dan in slaap."],
 "tmrw_feel":["How do I want to feel tomorrow?","Hoe wil ik me morgen voelen?"],
 "tmrw_ph":["For example: calm and clear","Bijvoorbeeld: rustig en helder"],
 "save":["Save","Bewaar"],
 "y_wish":["Yesterday I wanted to feel","Gisteren wilde ik me zo voelen"],
 "go_deeper":["Go deeper, {n}","Ga dieper, {n}"],
 "gd_tap":["Tap to open","Tik om te openen"],
 "gd_close":["Tap to close","Tik om te sluiten"],
 "bd_lbl":["Happy birthday","Gefeliciteerd"],
 "bd_t":["Happy birthday, {n}!","Gefeliciteerd, {n}!"],
 "bd_tx":["Today the Sun returns to the exact place where it stood when you were born. A new year of your life begins.","Vandaag keert de Zon terug naar precies de plek waar hij stond toen je werd geboren. Er begint een nieuw jaar in je leven."],
 "bd_q":["What do you want to begin in this new year?","Wat wil jij beginnen in dit nieuwe jaar?"],
 "bd_card":["Draw your birthday card","Trek je verjaardagskaart"],
 "bd_gift":["My birthday gift: my year message","Mijn verjaardagscadeau: mijn jaarboodschap"],
 "bd_py":["Personal Year {y}","Persoonlijk Jaar {y}"],
 "bd_how":["Calculated from your Life Path {lp} and the year {y}.","Berekend uit je Levenspad {lp} en het jaar {y}."],
 "bp_lbl":["My Blueprint","Mijn Blueprint"],
 "bp_t":["My Alignment Blueprint","Mijn Alignment Blueprint"],
 "watch":["Watch introduction","Bekijk de introductie"],
 "key_ins":["My key insights","Mijn belangrijkste inzichten"],
 "read_more":["Read more","Lees meer"],
 "astro":["Astrology","Astrologie"],
 "numer":["Numerology","Numerologie"],
 "geom":["Geometry","Geometrie"],
 "tikkun":["Tikkun","Tikkun"],
 "patterns":["Patterns","Patronen"],
 "insights":["Insights","Inzichten"],
 "astro_s":["your cosmic blueprint","jouw kosmische blauwdruk"],
 "numer_s":["your soul numbers","jouw zielsnummers"],
 "tikkun_s":["your themes and lessons","jouw thema’s en lessen"],
 "patterns_s":["light and shadow","licht en schaduw"],
 "insights_s":["talents, challenges and potential","talenten, uitdagingen en potentieel"],
 "explore":["Explore your personal Blueprint","Verken jouw persoonlijke Blueprint"],
 "open_pdf":["Open my Blueprint","Open mijn Blueprint"],
 "rh_t":["My Rhythm","Mijn Ritme"],
 "rh_sub":["My 30-day plan for more alignment","Mijn 30-dagenplan voor meer alignment"],
 "overview":["Overview","Overzicht"],
 "calendar":["Calendar","Kalender"],
 "ofdays":["{d} of 30 days","{d} van 30 dagen"],
 "onway":["You are on your way!","Je bent onderweg!"],
 "wdays":["{a} of {b} days","{a} van {b} dagen"],
 "small":["Small steps. Big changes.","Kleine stappen. Grote veranderingen."],
 "not_started":["Your 30 days have not started yet.","Je 30 dagen zijn nog niet begonnen."],
 "avg_al":["Average alignment","Gemiddelde afstemming"],
 "mornings":["Mornings done","Ochtenden gedaan"],
 "evenings":["Evenings done","Avonden gedaan"],
 "steps_t":["Steps taken","Stappen gezet"],
 "disc_t":["Deepen & Connect","Verdiep & Verbind"],
 "freq":["Frequency Blueprint","Frequency Blueprint"],
 "partner":["Partner Blueprint","Partner Blueprint"],
 "family":["Family Blueprint","Family Blueprint"],
 "pbook":["Physical book","Fysiek boek"],
 "centers":["SZINN Centres","SZINN Centres"],
 "guide":["Find a Guide","Find a Guide"],
 "library":["Library","Bibliotheek"],
 "events":["Events & Workshops","Events & Workshops"],
 "inner":["Inner circle","Inner circle"],
 "know":["Knowledge & inspiration","Kennis & inspiratie"],
 "online_live":["Online & live","Online & live"],
 "soon":["Coming soon","Binnenkort"],
 "more_info":["More information","Meer informatie"],
 "more_t":["More","Meer"],
 "account":["My account","Mijn account"],
 "reminders":["Reminders","Herinneringen"],
 "rem_m":["Morning reminder","Ochtendherinnering"],
 "rem_e":["Evening reminder","Avondherinnering"],
 "rem_wa":["Via WhatsApp","Via WhatsApp"],
 "faq":["Questions & answers","Vragen & antwoorden"],
 "give":["Give a Blueprint as a gift","Geef een Blueprint cadeau"],
 "logout":["Log out","Uitloggen"],
 "to_site":["Back to website","Terug naar de website"],
 "s30_t":["My 30-day challenge","Mijn 30 dagen challenge"],
 "s30_1":["You choose one goal of your own, together with the SZINN Companion.","Je kiest één eigen doel, samen met de SZINN Companion."],
 "s30_2":["Every morning: how to think, act and feel today, from your Blueprint.","Elke ochtend: hoe je vandaag denkt, handelt en voelt, vanuit je Blueprint."],
 "s30_3":["Every evening: one minute to look back.","Elke avond: één minuut om terug te kijken."],
 "s30_4":["You see your progress in your Rhythm.","Je ziet je voortgang in je Ritme."],
 "pay":["€3.69 per 30 days, cancel monthly","€3,69 per 30 dagen, maandelijks opzegbaar"],
 "goal_t":["My goal","Mijn doel"],
 "goal_tx":["The Companion asks you three questions.","De Companion stelt je drie vragen."],
 "q1":["What measurable result do you want to create in the next 30 days?","Welk meetbaar resultaat wil je de komende 30 dagen neerzetten?"],
 "q2":["Why is that important to you?","Waarom is dat belangrijk voor jou?"],
 "q3":["When you have reached it, what does that make possible in your life?","Als je het bereikt hebt, wat maakt dat dan mogelijk in je leven?"],
 "start_d1":["Start Day 1","Start dag 1"],
 "goal_err":["Fill in at least your goal.","Vul in elk geval je doel in."],
 "my_goal":["My goal","Mijn doel"],
 "m_t":["My Morning","Mijn Ochtend"],
 "think":["How to think","Hoe te denken"],
 "act":["How to act","Hoe te handelen"],
 "feel":["How to feel","Hoe te voelen"],
 "intention":["My intention for today","Mijn intentie voor vandaag"],
 "start_day":["Take this into my day","Neem dit mee in mijn dag"],
 "e_t":["My Evening","Mijn Avond"],
 "e_q1":["Did you take your step today?","Heb je vandaag je stap gezet?"],
 "yes":["Yes","Ja"],
 "partly":["Partly","Deels"],
 "notyet":["Not yet","Nog niet"],
 "e_q2":["How aligned did you feel today?","Hoe afgestemd voelde je je vandaag?"],
 "e_q3":["One line about today","Eén zin over vandaag"],
 "close_day":["Close my day","Sluit mijn dag af"],
 "saved":["Saved","Bewaard"],
 "done_m":["Morning done [[check]]","Ochtend gedaan [[check]]"],
 "done_e":["Evening done [[check]]","Avond gedaan [[check]]"],
 "video_t":["Introduction video","Introductievideo"],
 "video_tx":["Here comes the introduction video (about 3 minutes): what your Blueprint is, how to read it, and what the 30 days are.","Hier komt de introductievideo (ongeveer 3 minuten): wat je Blueprint is, hoe je hem leest, en wat de 30 dagen zijn."],
 "comp_tx":["Ask anything about your Blueprint and your day.","Vraag alles over je Blueprint en je dag."],
 "close":["Close","Sluiten"],
 "my_mandala":["My Mandala","Mijn Mandala"],
 "cards":["My SZINN cards","Mijn SZINN-kaarten"],
 "mandala":["My Mandala","Mijn Mandala"],
 "cards_s":["30 days · one card a day","30 dagen · elke dag een kaart"],
 "mandala_s":["My chart in 3D","Mijn kaart in 3D"],
 "card_day":["Card of the day","Kaart van de dag"],
 "coach_guide":["My Coaching Guide","Mijn Coaching Guide"],
 "explore_parts":["Explore the separate parts","Ontdek de losse onderdelen"],
 "video_tx2":["Welcome to SZINN: what your Blueprint is, how to read it, and how the 30-day challenge works.","Welkom bij SZINN: wat je Blueprint is, hoe je hem leest, en hoe de 30 dagen challenge werkt."],
 "excl_ship":["excl. shipping costs","excl. verzendkosten"],
 "bk_eyebrow":["My Blueprint as a book","Mijn Blueprint als boek"],
 "bk_inv":["Hold your Blueprint in your hands. Read it slowly, write in it, keep it close: on your bedside table or in your travel bag.","Houd je Blueprint in je handen. Lees hem rustig, schrijf erin, houd hem dichtbij: op je nachtkastje of in je reistas."],
 "bk_go":["Choose my book","Kies mijn boek"],
 "dz_s":["What this document is and is not","Wat dit document wel en niet is"],
 "dz1":["<strong>This document is intended for self-insight and personal reflection.</strong> It is compiled based on astrological and numerological interpretations, supplemented by the insights you share through this form.","<strong>Dit document is bedoeld voor zelfinzicht en persoonlijke reflectie.</strong> Het is samengesteld op basis van astrologische en numerologische interpretaties, aangevuld met de inzichten die jij zelf deelt via dit formulier."],
 "dz2":["The SZINN Alignment Blueprint is <strong>not medical advice</strong>, not psychological or therapeutic advice, not legal advice, and not financial advice. This document never replaces a conversation with a doctor, psychologist, therapist, or other healthcare professional.","De SZINN Alignment Blueprint is <strong>geen medisch advies</strong>, geen psychologisch of therapeutisch advies, geen juridisch advies en geen financieel advies. Het document vervangt nooit een gesprek met een arts, psycholoog, therapeut of andere zorgprofessional."],
 "dz3":["The insights in this document are invitations to reflect, not absolute truths. You are and always remain the only expert on yourself.","De inzichten in dit document zijn uitnodigingen tot reflectie, geen absolute waarheden. Jij bent en blijft altijd de enige expert op jezelf."],
 "dz4":["<strong>Alterego BV (KvK 27252605)</strong> is responsible for processing your personal data. Your data is used exclusively for generating your personal Blueprint and is not shared with third parties for commercial purposes. See our <a href=\"https://szinn.ai/privacy\" target=\"_blank\" rel=\"noopener\">privacy statement</a> for full information.","<strong>Alterego BV (KvK 27252605)</strong> is verantwoordelijk voor de verwerking van jouw persoonsgegevens. Je gegevens worden uitsluitend gebruikt voor het genereren van jouw persoonlijke Blueprint en worden niet gedeeld met derden voor commerciële doeleinden. Zie onze <a href=\"https://szinn.ai/privacy\" target=\"_blank\" rel=\"noopener\">privacyverklaring</a> voor de volledige informatie."],
 "c1":["<strong>I give consent for the processing of my personal data</strong> (name, email address, date of birth, place of birth and my answers) for generating my personal SZINN Alignment Blueprint by Alterego BV. <a href=\"https://szinn.ai/privacy\" target=\"_blank\" rel=\"noopener\">Read privacy statement</a>","<strong>Ik geef toestemming voor de verwerking van mijn persoonsgegevens</strong> (naam, e-mailadres, geboortedatum, geboorteplaats en mijn antwoorden) voor het genereren van mijn persoonlijke SZINN Alignment Blueprint door Alterego BV. <a href=\"https://szinn.ai/privacy\" target=\"_blank\" rel=\"noopener\">Privacyverklaring lezen</a>"],
 "c2":["<strong>I understand that this document is for self-insight and reflection</strong> and is not a substitute for medical, psychological, legal or financial advice.","<strong>Ik begrijp dat dit document dient voor zelfinzicht en reflectie</strong> en geen vervanging is voor medisch, psychologisch, juridisch of financieel advies."],
 "c3":["I am <strong>18 years of age or older</strong>.","Ik ben <strong>18 jaar of ouder</strong>."],
 "c4":["I have read and agree to the <a href=\"https://szinn.ai/terms\" target=\"_blank\" rel=\"noopener\">Terms and Conditions</a>. I understand that my Blueprint is a <strong>personal, custom-made product</strong> that <strong>goes into production immediately after I submit this form</strong>. I therefore expressly waive my right of withdrawal: once production has started, the Blueprint <strong>cannot be cancelled, exchanged, or refunded</strong>.","Ik heb de <a href=\"https://szinn.ai/voorwaarden\" target=\"_blank\" rel=\"noopener\">algemene voorwaarden</a> gelezen en ga akkoord. Ik begrijp dat mijn Blueprint een <strong>persoonlijk, op maat gemaakt product</strong> is dat <strong>direct na het versturen van dit formulier in productie gaat</strong>. Daarmee doe ik uitdrukkelijk afstand van mijn herroepingsrecht: zodra de productie is gestart kan de Blueprint <strong>niet meer worden geannuleerd, geruild of terugbetaald</strong>."],
 "c_err":["Please check all boxes above to continue.","Vink alle bovenstaande vakjes aan om verder te gaan."],
 "snd_on":["Sound on","Geluid aan"],
 "skip_vid":["Skip the video","Video overslaan"],
 "show_vid":["Watch the video","Video bekijken"],
 "cc":["CC Subtitles","CC Ondertiteling"],
 "voucher_t":["The SZINN gift voucher","De SZINN Cadeaubon"],
 "voucher_tx":["You receive the voucher as a gift, from a shop such as Primera or online. On it, or in the letter with your book, you find your unique code and a QR code. Together they open your own SZINN space.","Je krijgt de cadeaubon cadeau, via een winkel zoals Primera of online. Erop, of in de brief bij je boek, staan je unieke code en een QR-code. Samen openen ze jouw eigen SZINN-omgeving."],
 "give_btn":["Give one yourself","Geef er zelf een cadeau"],
 "to_code":["Activate my code","Activeer mijn code"],
 "i1":["Together with the SZINN Companion you choose one goal of your own: something you want to achieve in 30 days, why it matters, and what it makes possible.","Samen met de SZINN Companion kies je één eigen doel: iets wat je in 30 dagen wilt bereiken, waarom het belangrijk is, en wat het mogelijk maakt."],
 "i2":["From your goal and your Blueprint a plan of 30 days is made: four weeks, each with its own theme, step by step.","Uit je doel en je Blueprint wordt een plan van 30 dagen gemaakt: vier weken, elk met een eigen thema, stap voor stap."],
 "i3":["Every morning: how to think, act and feel today. Every evening: one minute to look back. The Companion is there whenever you have a question.","Elke ochtend: hoe je vandaag denkt, handelt en voelt. Elke avond: één minuut om terug te kijken. De Companion is er als je een vraag hebt."],
 "i4":["Each day shows what the moon, your day number and your Blueprint say about today, in plain words and without jargon.","Elke dag laat zien wat de maan, je dagnummer en je Blueprint over vandaag zeggen, in gewone woorden en zonder vaktaal."],
 "i5":["A short guided practice that suits you: breath, meditation or movement.","Een korte begeleide oefening die bij je past: adem, meditatie of beweging."],
 "back":["Back","Terug"],
 "p1":["Receive SZINN","Ontvang SZINN"],
 "p2":["Activate your Blueprint","Activeer jouw Blueprint"],
 "p3":["Make it personal","Maak het persoonlijk"],
 "p4":["The 30-day journey","De 30-daagse reis"],
 "p5":["Deepen, connect and grow","Verdiep, verbind en groei"],
 "voucher":["Gift voucher","Cadeaubon"],
 "l1":["Receive the SZINN gift voucher","Ontvang de SZINN Cadeaubon"],
 "l2":["Scan the QR code","Scan de QR-code"],
 "l3":["Go to szinn.ai and activate your code","Ga naar szinn.ai en activeer je code"],
 "act_dig":["Activate your digital Alignment Blueprint.","Activeer jouw digitale Alignment Blueprint."],
 "act_btn":["Activate","Activeren"],
 "ck2":["Fill in your birth details","Vul je geboortegegevens in"],
 "ck3":["Receive your digital Blueprint","Ontvang je digitale Blueprint"],
 "s30h":["Start your 30-day Journey","Start jouw 30-daagse Reis"],
 "s30sub":["Live your Blueprint, create your goal and stay in alignment.","Leef jouw Blueprint, creëer je doel en blijf in alignment."],
 "r1":["Choose your goal","Kies je doel"],
 "r1s":["Together with the SZINN Companion","Samen met de SZINN Companion"],
 "r2":["My personal plan (30 days)","Mijn persoonlijke plan (30 dagen)"],
 "r3":["Daily guidance from the SZINN Companion","Dagelijkse begeleiding door de SZINN Companion"],
 "r4":["Insights from astrology, numerology and rhythm","Inzichten via astrologie, numerologie en ritme"],
 "r5":["A practice that suits you","Praktijkkeuze op maat"],
 "r5s":["For example breath, meditation, movement","Bijvoorbeeld adem, meditatie, beweging"],
 "start_j":["Start my Journey","Start mijn Reis"],
 "t_m":["Morning","Ochtend"],
 "t_t":["My day","Mijn dag"],
 "t_e":["Evening","Avond"],
 "m_rit":["Morning ritual","Ochtendritueel"],
 "m_rit_s":["Think, act and feel · 3 min","Denken, handelen en voelen · 3 min"],
 "step_t":["My step today","Mijn stap vandaag"],
 "prac":["My practice","Mijn practice"],
 "prac_s":["Today: breathing · 5 min","Vandaag: ademhaling · 5 min"],
 "ins_t":["Insight of the day","Inzicht van vandaag"],
 "ins_s":["Astrology · Numerology · Your Blueprint","Astrologie · Numerologie · Jouw Blueprint"],
 "e_rit_s":["Look back on your day · 2 min","Kijk terug op je dag · 2 min"],
 "prac_tx":["A short guided practice (audio or video), chosen to suit you.","Een korte begeleide oefening (audio of video), passend bij jou gekozen."]
};
const ICP={"cam":"<path d=\"M4 8h3l1.5-2h7L17 8h3v11H4z\"/><circle cx=\"12\" cy=\"13\" r=\"3.5\"/>","trash":"<path d=\"M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6\"/>","gift":"<rect x=\"3.5\" y=\"9\" width=\"17\" height=\"11\" rx=\"1.5\"/><path d=\"M2.5 9h19M12 9v11M12 9C10 5 6.5 5 6.5 7.2S10 9 12 9zM12 9c2-4 5.5-4 5.5-1.8S14 9 12 9z\"/>","download":"<path d=\"M12 4v11M7 10.5l5 5 5-5M5 20h14\"/>","share":"<circle cx=\"6\" cy=\"12\" r=\"2.4\"/><circle cx=\"18\" cy=\"6\" r=\"2.4\"/><circle cx=\"18\" cy=\"18\" r=\"2.4\"/><path d=\"M8.1 10.9l7.8-3.8M8.1 13.1l7.8 3.8\"/>","sun":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8\"/>","moon":"<path d=\"M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z\"/>","spark":"<path d=\"M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z\"/>","target":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><circle cx=\"12\" cy=\"12\" r=\"4.5\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>","rings":"<circle cx=\"9\" cy=\"12\" r=\"6\"/><circle cx=\"15\" cy=\"12\" r=\"6\"/>","arrow":"<path d=\"M4 12h15M14 6.5l5.5 5.5-5.5 5.5\"/>","heart":"<path d=\"M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z\"/>","book":"<path d=\"M2.5 5.5c3-1.2 6.5-1.2 9.5.8 3-2 6.5-2 9.5-.8v13c-3-1.2-6.5-1.2-9.5.8-3-2-6.5-2-9.5-.8z\"/><path d=\"M12 6.3v13.4\"/>","chart":"<path d=\"M4 20V10M10 20V4M16 20v-7M21 20H3\"/>","growth":"<path d=\"M3 17l6-6 4 4 7-8\"/><path d=\"M15 7h5v5\"/>","flower":"<circle cx=\"12\" cy=\"12\" r=\"2.2\"/><path d=\"M12 9.8C10 6 10.5 3.5 12 3c1.5.5 2 3 0 6.8zM12 14.2c2 3.8 1.5 6.3 0 6.8-1.5-.5-2-3 0-6.8zM9.8 12C6 14 3.5 13.5 3 12c.5-1.5 3-2 6.8 0zM14.2 12c3.8-2 6.3-1.5 6.8 0-.5 1.5-3 2-6.8 0z\"/>","user":"<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c1-4.5 4.3-6.5 8-6.5s7 2 8 6.5\"/>","compass":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M15.5 8.5l-2 5-5 2 2-5z\"/>","truck":"<path d=\"M2.5 6.5h11v10h-11zM13.5 10h4l3.5 3.5v3h-7.5\"/><circle cx=\"6.5\" cy=\"17.5\" r=\"1.8\"/><circle cx=\"17\" cy=\"17.5\" r=\"1.8\"/>","play":"<path d=\"M8 5.5v13l10.5-6.5z\" fill=\"currentColor\"/>","check":"<path d=\"M4.5 12.5l4.5 4.5 10.5-10.5\"/>","menu":"<path d=\"M4 7h16M4 12h16M4 17h16\"/>","scan":"<path d=\"M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16\"/>","mandala":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"7.5\" r=\"4.5\"/><circle cx=\"12\" cy=\"16.5\" r=\"4.5\"/><circle cx=\"8.1\" cy=\"9.75\" r=\"4.5\"/><circle cx=\"15.9\" cy=\"9.75\" r=\"4.5\"/><circle cx=\"8.1\" cy=\"14.25\" r=\"4.5\"/><circle cx=\"15.9\" cy=\"14.25\" r=\"4.5\"/>","wave":"<path d=\"M2 12c2.5-5 5-5 7.5 0s5 5 7.5 0 3.5-3 5-2\"/>","tree":"<path d=\"M12 21v-7\"/><path d=\"M12 3c-3.6 0-6 2.6-6 5.6 0 3 2.6 5.4 6 5.4s6-2.4 6-5.4C18 5.6 15.6 3 12 3z\"/><path d=\"M8 21h8\"/>","pin":"<path d=\"M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z\"/><circle cx=\"12\" cy=\"10\" r=\"2.3\"/>","people":"<circle cx=\"9\" cy=\"8\" r=\"3.3\"/><circle cx=\"17\" cy=\"9\" r=\"2.6\"/><path d=\"M2.5 20c.8-3.8 3.4-5.5 6.5-5.5s5.7 1.7 6.5 5.5M15.5 14.6c2.8-.3 5 1.1 6 4.4\"/>","library":"<path d=\"M4 4h3.5v16H4zM9.5 4H13v16H9.5zM15 5.2l3.3-.9 3.2 15.5-3.3.9z\"/>","cal":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 10h18M8 3v4M16 3v4\"/>","out":"<path d=\"M9 4H5v16h4M15.5 8l4 4-4 4M19.5 12H9\"/>","sunsign":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><circle cx=\"12\" cy=\"12\" r=\"1.6\" fill=\"currentColor\"/>","tri":"<path d=\"M12 4l9 16H3z\"/>","half":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 3.5a8.5 8.5 0 0 1 0 17z\" fill=\"currentColor\"/>","radon":"<circle cx=\"12\" cy=\"12\" r=\"8\"/><circle cx=\"12\" cy=\"12\" r=\"4\" fill=\"currentColor\"/>","radoff":"<circle cx=\"12\" cy=\"12\" r=\"8\"/>","sound":"<path d=\"M4 9.5h3.5L12 5.5v13L7.5 14.5H4z\"/><path d=\"M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11\"/>","cardsic":"<rect x=\"6.5\" y=\"3.5\" width=\"11\" height=\"16\" rx=\"1.6\" transform=\"rotate(10 12 11.5)\"/><rect x=\"4.5\" y=\"4.5\" width=\"11\" height=\"16\" rx=\"1.6\"/><path d=\"M10 10.5l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z\"/>","pen":"<path d=\"M15 5l4 4L8.5 19.5 4 20l.5-4.5z\"/>","leaf":"<path d=\"M5 19C5 10 10 5 20 4c-1 10-6 15-15 15z\"/><path d=\"M5 19l8-8\"/>","chat":"<path d=\"M4 5h16v11H9l-5 4z\"/><path d=\"M8 9.5h8M8 12.5h5\"/>","lotus":"<path d=\"M12 18c-3-2-4-6-0-11 4 5 3 9 0 11z\"/><path d=\"M12 18c-4 0-7.5-2-8.5-6 3.5-.5 6.5.8 8.5 6zM12 18c4 0 7.5-2 8.5-6-3.5-.5-6.5.8-8.5 6z\"/>"};

// ── Aanvullende teksten van de schil (zelfde vorm: [en, nl]) ─────────────────
Object.assign(TX, {
  acc_login_t: ['Welcome back', 'Welkom terug'],
  acc_login_tx: ['Log in with the e-mail address and password from your SZINN e-mail.', 'Log in met het e-mailadres en wachtwoord uit je SZINN-mail.'],
  forgot: ['Forgot your password?', 'Wachtwoord vergeten?'],
  forgot_tx: ['Fill in your e-mail address and we will send you a new password.', 'Vul je e-mailadres in, dan sturen we je een nieuw wachtwoord.'],
  forgot_btn: ['Send a new password', 'Stuur nieuw wachtwoord'],
  forgot_ok: ['If this address has an account, a new password is on its way.', 'Als dit adres een account heeft, is er een nieuw wachtwoord onderweg.'],
  login_err: ['Fill in your e-mail address and password.', 'Vul je e-mailadres en wachtwoord in.'],
  net_err: ['No connection. Check your internet and try again.', 'Geen verbinding. Controleer je internet en probeer het opnieuw.'],
  no_acc: ['No account yet?', 'Nog geen account?'],
  code_need: ['Fill in your code first.', 'Vul eerst je code in.'],
  checking: ['Checking…', 'Controleren…'],
  birth_hand: ['You fill in your birth details on our secure intake page. Your account is created automatically; you receive your login details by e-mail as soon as your Blueprint is ready.', 'Je geboortegegevens vul je in op onze beveiligde intakepagina. Je account wordt daarbij automatisch aangemaakt; je inloggegevens ontvang je per e-mail zodra je Blueprint klaar is.'],
  birth_go: ['Fill in my birth details', 'Vul mijn geboortegegevens in'],
  mk_none_t: ['You do not have a Blueprint yet', 'Je hebt nog geen Blueprint'],
  mk_none_tx: ['Activate a gift code or order your Blueprint, and this space comes to life.', 'Activeer een cadeaucode of bestel je Blueprint, dan komt deze omgeving tot leven.'],
  mk_order: ['Order my Blueprint', 'Bestel mijn Blueprint'],
  mk_fail: ['It is taking longer than expected. We are on it and will e-mail you as soon as your Blueprint is ready.', 'Het duurt langer dan verwacht. We zijn ermee bezig en mailen je zodra je Blueprint klaar is.'],
  bk_real_tx: ['Your Blueprint as a printed book, delivered to your door.', 'Je Blueprint als gedrukt boek, thuisbezorgd.'],
  bk_pay: ['Order my book', 'Bestel mijn boek'],
  bk_pay_s: ['You pay securely via Stripe and enter your delivery address there.', 'Je betaalt veilig via Stripe en vult daar je bezorgadres in.'],
  bk_own: ['We print the Blueprint you already have.', 'We drukken de Blueprint die je al hebt.'],
  bk_ship: ['excl. shipping', 'excl. verzendkosten'],
  bk_from: ['from {p}', 'vanaf {p}'],
  bk_a4_s: ['Large, to lay open on the table.', 'Groot, om open op tafel te leggen.'],
  bk_a5_s: ['Handy, to take with you.', 'Handig, om mee te nemen.'],
  bk_soft_s: ['Light and supple.', 'Licht en soepel.'],
  bk_hard_s: ['Sturdy and lasting.', 'Stevig en duurzaam.'],
  bk_cover: ['Cover', 'Omslag'],
  bk_less: ['One less', 'Eén minder'],
  bk_more: ['One more', 'Eén meer'],
  bk_same: ['Same price for softcover and hardcover.', 'Zelfde prijs voor softcover en hardcover.'],
  bk_conf_err: ['Your payment has been received, but we could not process your order automatically. Are you logged in with the account you paid with? Otherwise we will contact you.', 'Je betaling is binnen, maar we konden je bestelling niet automatisch verwerken. Ben je ingelogd met het account waarmee je betaalde? Anders nemen we contact met je op.'],
  bk_conf_retry: ['Your payment has been received, but we could not confirm your order yet. Please reload this page.', 'Je betaling is binnen, maar we konden je bestelling nog niet bevestigen. Laad deze pagina opnieuw.'],
  bk_err: ['The payment page could not be opened. Please try again.', 'De betaalpagina kon niet worden geopend. Probeer het opnieuw.'],
  pdf_dl: ['Read or download', 'Lezen of downloaden'],
  pdf_dl_s: ['To read, print or keep', 'Om te lezen, printen of bewaren'],
  ed_digitaal: ['A4 · Digital', 'A4 · Digitaal'],
  ed_digitaal_s: ['To read on screen', 'Om op scherm te lezen'],
  ed_a5digitaal: ['A5 · Travel Edition', 'A5 · Travel Edition'],
  ed_a5digitaal_s: ['For phone or tablet', 'Voor telefoon of tablet'],
  ed_a4boek: ['A4 · Book', 'A4 · Boek'],
  ed_a4boek_s: ['To print and write in', 'Om te printen en in te schrijven'],
  ed_a5boek: ['A5 · Book · Travel Edition', 'A5 · Boek · Travel Edition'],
  ed_a5boek_s: ['To print, travel size', 'Om te printen, op reisformaat'],
  bp_load: ['Loading your Blueprint…', 'Je Blueprint wordt geladen…'],
  bp_err: ['Your Blueprint could not be loaded. Try again later.', 'Je Blueprint kon niet geladen worden. Probeer het later opnieuw.'],
  pw_change: ['Change password', 'Wachtwoord wijzigen'],
  pw_cur: ['Current password', 'Huidig wachtwoord'],
  pw_new: ['New password (at least 8 characters)', 'Nieuw wachtwoord (minstens 8 tekens)'],
  pw_short: ['The new password must be at least 8 characters.', 'Het nieuwe wachtwoord moet minstens 8 tekens zijn.'],
  pw_ok: ['Password changed', 'Wachtwoord gewijzigd'],
  rem_daily: ['A short message with your day reading, every day around 12:00.', 'Elke dag rond 12:00 een korte boodschap met je dagduiding.'],
  rem_mail: ['Via e-mail', 'Via e-mail'],
  rem_off: ['Off', 'Uit'],
  rem_phone: ['Mobile number with country code, e.g. 316…', 'Mobiel nummer met landcode, bijv. 316…'],
  save_err: ['Could not save. Try again.', 'Opslaan mislukt. Probeer het opnieuw.'],
  loading: ['Loading…', 'Laden…'],
  sub_ok: ['Your subscription is active', 'Je abonnement is actief'],
});

// ── Kleine hulpjes ───────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = s => String(s).replace(/\[\[(\w+)\]\]/g, (m, k) => ICP[k] ? `<svg class="sv" viewBox="0 0 24 24" aria-hidden="true">${ICP[k]}</svg>` : '');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
// AI-teksten van de server: tags eruit (inert geparsed), alinea's behouden, daarna escapen.
function paras(h) {
  if (!h) return [];
  const doc = new DOMParser().parseFromString('<div>' + h + '</div>', 'text/html');
  const ps = [...doc.querySelectorAll('p')].map(p => p.textContent.trim()).filter(Boolean);
  return ps.length ? ps : [doc.body.textContent.trim()].filter(Boolean);
}
const plain = h => paras(h).join(' ');

const TABS = ['today', 'bp', 'rhythm', 'disc', 'more'];
const PUBLIC = ['code', 'birth']; // cadeaubon activeren; al het andere vraagt een login
const NI = {
  today: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  bp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5c3-1 7-1 10 1 3-2 7-2 10-1v14c-3-1-7-1-10 1-3-2-7-2-10-1z"/><path d="M12 6v14"/></svg>',
  rhythm: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  disc: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>',
  more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>',
};
const bkEur = n => (SZ.lang === 'en' ? '€' + n.toFixed(2) : '€ ' + n.toFixed(2).replace('.', ','));
// Boekprijzen (centen) komen van de server (/api/auth/me → book); de app rekent niets zelf af.
const BK_ED = { a4: ['mockA4', ['A4 Luxury Edition', 'A4 Luxe Editie'], 'bk_a4_s'], a5: ['mockA5', ['A5 Travel Edition', 'A5 Travel Editie'], 'bk_a5_s'] };
const bkPrices = () => (SZ.me && SZ.me.book && SZ.me.book.prices) || null;
const bkName = ed => BK_ED[ed][1][SZ.lang === 'en' ? 0 : 1];
// "vanaf € 15,00 excl. verzendkosten" (leeg als de server geen prijzen gaf).
function bkFrom(html) {
  const P = bkPrices(); if (!P) return '';
  const p = t('bk_from', { p: bkEur(Math.min(P.a4, P.a5) / 100) });
  return html ? `${p} <em>${t('bk_ship')}</em>` : `${p} ${t('bk_ship')}`;
}

// ── Het SZ-object (contract met challenge.js) ────────────────────────────────
const SZ = window.SZ = {
  lang: 'nl',
  me: null,          // GET /api/auth/me, null = niet ingelogd
  orders: [],        // GET /api/orders
  order: null,       // laatste voltooide order, anders de nieuwste
  bp: null,          // GET /api/companion/blueprint (status completed)
  screens: {},
  actions: {},       // data-act="naam" → SZ.actions.naam(el, event)
  params: {},
  route: null,
  t(k, v) {
    const a = TX[k];
    let s = a ? (SZ.lang === 'nl' ? a[1] : a[0]) : k;
    if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]);
    return s;
  },
  addT(o) { Object.assign(TX, o); },
  img(n) { return '/szinn-portal/app/img/' + n + (n === 'logo' ? '.webp' : '.jpg'); },
  // Video's in /szinn-portal/app/media: welkom (intro-sheet), blueprint (tijdens het maken),
  // challenge (start 30 dagen), day1 (ochtend dag 1), evening (avondritueel).
  vid(k) { return { src: '/szinn-portal/app/media/' + k + '-video.mp4', poster: ['welcome', 'blueprint'].includes(k) ? '/szinn-portal/app/media/' + k + '.jpg' : SZ.img(k) }; },
  // Video's met losse NL-ondertitels (media/<k>-video.nl.vtt); zonder `default` staan ze uit, aan via CC.
  subs: ['blueprint', 'welcome', 'challenge', 'day1', 'evening'],
  vidTag(k, attrs) {
    const v = SZ.vid(k);
    const tr = SZ.subs.includes(k) ? `<track kind="subtitles" src="/szinn-portal/app/media/${k}-video.nl.vtt" srclang="nl" label="Nederlands">` : '';
    return `<video src="${v.src}" poster="${v.poster}" controls playsinline preload="metadata" controlslist="nodownload noplaybackrate" disablepictureinpicture ${attrs || ''}>${tr}</video>`;
  },
  vidTile(k, ti, su) { return `<button class="vtile" data-act="vid" data-v="${k}"><span class="vth" style="background-image:url(${SZ.vid(k).poster})"><span class="vpl">[[play]]</span></span><span class="vtx"><b>${t(ti)}</b><small>${t(su)}</small></span></button>`; },
  ico, esc, paras,
  firstName() {
    const n = (SZ.bp && SZ.bp.firstName) || (SZ.me && SZ.me.name) || '';
    return n.trim().split(/\s+/)[0] || '';
  },
  hasBlueprint() { return !!(SZ.order && SZ.order.status === 'completed'); },
  async api(path, o = {}) {
    const method = o.method || (o.body ? 'POST' : 'GET');
    let r;
    try {
      r = await fetch(path, {
        method, credentials: 'same-origin',
        headers: o.body ? { 'Content-Type': 'application/json' } : {},
        body: o.body ? JSON.stringify(o.body) : undefined,
      });
    } catch (e) {
      const err = new Error(SZ.t('net_err')); err.status = 0; throw err;
    }
    let d = null;
    try { d = await r.json(); } catch (e) {}
    if (!r.ok) {
      const err = new Error((d && d.error) || ('HTTP ' + r.status));
      err.status = r.status; err.data = d; throw err;
    }
    return d;
  },
  async refreshMe() {
    try { SZ.me = await SZ.api('/api/auth/me'); } catch (e) { SZ.me = null; }
    SZ.orders = []; SZ.order = null;
    if (SZ.me) {
      try { SZ.orders = await SZ.api('/api/orders') || []; } catch (e) { SZ.orders = []; }
      SZ.order = SZ.orders.find(o => o.status === 'completed') || SZ.orders[0] || null;
    }
    return SZ.me;
  },
  // Blueprint-data (eenmalig per taal); challenge.js mag dit ook gebruiken.
  loadBlueprint(force) {
    if (!force && SZ._bpP && SZ._bpLang === SZ.lang) return SZ._bpP;
    SZ._bpLang = SZ.lang;
    SZ._bpP = SZ.api('/api/companion/blueprint?lang=' + SZ.lang)
      .then(d => { SZ.bp = d && d.status === 'completed' ? d : null; SZ.bpStatus = d && d.status; return SZ.bp; })
      .catch(e => { SZ._bpP = null; throw e; });
    return SZ._bpP;
  },
  go(name, params) {
    SZ._pending = params || {};
    if (location.hash.slice(1) === name) show(name); else location.hash = name;
  },
  render() { render(); },
  sheet, closeSheet, toast, topbar, setLang,
  intakeUrl(code) {
    return (SZ.lang === 'en' ? '/intake-en' : '/intake') + (code ? '?code=' + encodeURIComponent(code) : '');
  },
  // Timers die bij een schermwissel vanzelf stoppen (bv. polling op het making-scherm).
  every(fn, ms) { const id = setInterval(fn, ms); SZ._timers.push(id); return id; },
  _timers: [],
};

(function initLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'nl') store.set('szinn_lang', q);
  SZ.lang = store.get('szinn_lang') === 'en' ? 'en' : 'nl';
})();
const t = SZ.t;

function setLang(l) {
  if (l !== 'en' && l !== 'nl') return;
  SZ.lang = l;
  store.set('szinn_lang', l);
  if (SZ.me) SZ.api('/api/settings/lang', { body: { lang: l } }).catch(() => {});
  SZ.bp = null; SZ._bpP = null;
  render();
}

// ── Gedeelde bouwstenen ──────────────────────────────────────────────────────
const logo = () => `<div class="brand"><img src="${SZ.img('logo')}" alt=""><span>SZINN</span></div>`;
function vbar() {
  if (SZ.me || ['code', 'acc', 'birth', 'making'].includes(SZ.route)) return '';
  return `<button class="vbar" data-go="code">[[gift]]<span>${t('vb_q')}</span><b>${t('vb_go')} →</b></button>`;
}
// Profielfoto als die er is, anders de eerste letter van de naam.
const avIn = me => me.photo ? `<img src="${esc(me.photo)}" alt="">` : esc((me.name || '?')[0].toUpperCase());
function topbar(back) {
  const left = back
    ? `<button class="ib" data-go="${back}" aria-label="${t('back')}">‹</button>`
    : `<button class="lgchip" data-lang="${SZ.lang === 'en' ? 'nl' : 'en'}" aria-label="${SZ.lang === 'en' ? 'Nederlands' : 'English'}"><b class="${SZ.lang === 'en' ? 'on' : ''}">EN</b><b class="${SZ.lang === 'nl' ? 'on' : ''}">NL</b></button>`;
  const right = SZ.me
    ? `<button class="av" data-go="more" aria-label="${t('account')}">${avIn(SZ.me)}</button>`
    : '<span style="width:36px"></span>';
  return vbar() + `<div class="top">${left}${logo()}${right}</div>`;
}
const loading = msg => `<div class="light"><div class="top">${logo()}</div><div class="ld" role="status">${esc(msg || t('loading'))}</div></div>`;

// ── Sheets en toasts ─────────────────────────────────────────────────────────
let lastFocus = null;
function sheet(h) {
  lastFocus = document.activeElement;
  document.body.classList.add('sheeton');
  $('sheetin').innerHTML = ico(h);
  $('sheet').classList.add('on');
  $('scr').inert = $('nav').inert = true; // focus blijft in de dialoog
  const f = $('sheetin').querySelector('button,a,input,textarea,select');
  if (f) f.focus({ preventScroll: true });
}
function closeSheet() {
  if (!$('sheet').classList.contains('on')) return;
  document.querySelectorAll('#sheet video').forEach(v => v.pause());
  $('sheet').classList.remove('on');
  $('scr').inert = $('nav').inert = false;
  document.body.classList.remove('sheeton');
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
let toastT = null;
function toast(m) {
  const e = $('toast');
  e.textContent = m;
  e.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => e.classList.remove('on'), 2200);
}

// ── Router ───────────────────────────────────────────────────────────────────
function resolve(r) {
  if (!SZ.screens[r]) r = '';
  if (!SZ.me) {
    if (PUBLIC.includes(r)) return r;
    // Niet ingelogd: naar het inlogscherm. Een deeplink (bv. /app#start30 uit de opvolgmail) gaat mee als ?next.
    // ?book_session gaat mee: na het inloggen wordt de betaalde boekbestelling alsnog verwerkt.
    const bks = new URLSearchParams(location.search).get('book_session');
    location.replace('/portaal/inloggen?next=' + encodeURIComponent('/app' + (bks ? '?book_session=' + encodeURIComponent(bks) : '') + (r ? '#' + r : '')));
    return null;
  }
  // Gereset account (intake-toekenning, nog geen blueprint): direct naar de intake, zoals auth.js.
  if (SZ.me.mustIntake) { location.href = SZ.intakeUrl(); return null; }
  if (!SZ.hasBlueprint()) return ['making', 'code', 'birth'].includes(r) ? r : 'making';
  if (!r || r === 'land' || r === 'acc' || r === 'making') return store.get('szinn_app_welcome_' + SZ.me.id) ? 'today' : 'welcome';
  return r;
}
function show(name) {
  SZ._timers.forEach(clearInterval); SZ._timers = [];
  closeSheet();
  const r = resolve(name);
  if (!r) return;
  SZ.params = SZ._pending || {};
  SZ._pending = null;
  // Ook als de route zonder hash is gekozen (bv. /app?code=… → code-scherm): anders valt een refresh terug op het portaal.
  if (r !== location.hash.slice(1)) history.replaceState(null, '', location.pathname + location.search + '#' + r);
  SZ.route = r;
  render();
  const sp = $('splash'); // laadscherm uit index.html: weg zodra het eerste scherm staat
  if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 400); }
  $('scr').scrollTop = 0;
  $('scr').focus({ preventScroll: true });
}
function tabOf(r) {
  const s = SZ.screens[r];
  if (s && s.tab) return s.tab;
  if (['start30', 'goal', 'morning', 'evening'].includes(r)) return 'today';
  return TABS.includes(r) ? r : null;
}
function render() {
  const r = SZ.route;
  const s = SZ.screens[r];
  if (!s) return;
  document.documentElement.lang = SZ.lang;
  let html;
  try { html = s.render(SZ.params || {}); }
  catch (e) { console.error('scherm ' + r + ' faalde:', e); html = `<div class="light"><div class="top">${logo()}</div><div class="pad"><p class="err">${esc(t('bp_err'))}</p></div></div>`; }
  $('scr').innerHTML = ico(html);
  const tab = tabOf(r);
  const inApp = !!tab && !!SZ.me;
  $('nav').classList.toggle('on', inApp);
  $('scr').classList.toggle('hasnav', inApp);
  document.body.classList.toggle('inapp', inApp);
  $('nav').innerHTML = `<div class="navlogo"><img src="${SZ.img('logo')}" alt=""><span>SZINN</span></div>` +
    TABS.map(x => `<button data-go="${x}" class="${tab === x ? 'on' : ''}"${tab === x ? ' aria-current="page"' : ''}>${NI[x]}${t('n_' + x)}</button>`).join('') +
    `<a class="navw" href="${SZ.site()}"><span aria-hidden="true">←</span> ${t('to_site')}</a>`;
  $('compfab').innerHTML = ico('[[spark]]') + '<span>Companion</span>'; // zichtbaar via body.inapp (app.css)
  view();
  if (s.mount) { try { s.mount($('scr'), SZ.params || {}); } catch (e) { console.error('mount ' + r + ' faalde:', e); } }
}
function view() { document.body.classList.toggle('desk', innerWidth >= 1000); }
addEventListener('resize', view);
addEventListener('hashchange', () => show(location.hash.slice(1)));

// ── Schermen ─────────────────────────────────────────────────────────────────
const S = SZ.screens;

S.code = {
  render: p => `<div class="light full scr-code" style="--bg:url(${SZ.img('pyramid')});--h:640px;--pos:center 20%">${topbar(SZ.me ? 'more' : '')}<div class="pad" style="text-align:center">
   <div class="lbl" style="color:#D9BE86;letter-spacing:.3em">2 · ACTIVATE</div>
   <h1 class="t" style="font-size:38px;margin-top:8px">${t('world_t')}</h1>
   <div class="spc" style="height:250px"></div>
   <p class="lead">${t('act_dig')}</p>
   <form id="codef" novalidate><div class="field" style="text-align:left"><span style="color:var(--gold2)">[[gift]]</span><input id="code" placeholder="${t('code_ph')}" aria-label="${t('code_ph')}" value="${esc(p.code || sessionStorage.getItem('szinn_code') || '')}" autocapitalize="characters" autocomplete="off" spellcheck="false"></div>
   <div class="err" id="err" role="alert"></div>
   <button class="btn" type="submit" id="codebtn">${t('act_btn')} →</button></form>
   <div style="text-align:left;margin:16px auto 0;max-width:290px;line-height:2">${['ck2', 'ck3'].map(k => `<div style="color:#EFE3CC"><span style="color:var(--gold)">[[check]]</span> ${t(k)}</div>`).join('')}</div>
   ${SZ.me ? '' : `<p class="note" style="color:#EBD9AE;margin-top:14px">${t('have_acc')} <button class="link" type="button" data-go="acc">${t('login')}</button></p>`}</div></div>`,
  mount(root) {
    root.querySelector('#codef').addEventListener('submit', async e => {
      e.preventDefault();
      const code = $('code').value.trim().toUpperCase(), err = $('err'), btn = $('codebtn');
      if (!code) { err.textContent = t('code_need'); $('code').focus(); return; }
      err.textContent = ''; btn.disabled = true; btn.textContent = t('checking');
      try {
        // Bestaande poort van de intake: controleert de cadeaucode en zet 24 uur intake-toegang.
        await SZ.api('/api/intake/access', { body: { code } });
        sessionStorage.setItem('szinn_code', code);
        SZ.go('birth', { code });
      } catch (x) {
        err.textContent = x.status === 402 ? t('code_err') : x.message;
        btn.disabled = false; btn.textContent = t('act_btn') + ' →';
      }
    });
  },
};

// Geboortegegevens = stap 1 van de bestaande intake (geocoding, tijdvensters, toestemmingen,
// account aanmaken en de pipeline starten zitten daar). Dit scherm leidt ernaartoe.
S.birth = { render: p => {
  const code = p.code || sessionStorage.getItem('szinn_code') || '';
  const row = (ic, k) => `<div class="feat"><i>[[${ic}]]</i><span>${t(k)}</span></div>`;
  return `<div class="light scr-birth"><div class="hero" style="height:240px;background-image:url(${SZ.img('starpyr')})"><div class="topabs">${topbar('code')}</div><h2 class="t">${t('birth_t')}</h2></div><div class="pad"><p class="lead">${t('birth_tx')}</p>
   <div class="card">${row('user', 'f_full')}${row('cal', 'f_date')}${row('moon', 'f_time')}${row('pin', 'f_place')}</div>
   <p class="note">${t('birth_hand')}</p>
   <details class="disc"><summary>${t('dz_s')}</summary><p>${t('dz1')}</p><p>${t('dz2')}</p><p>${t('dz3')}</p><p>${t('dz4')}</p></details>
   <a class="btn" href="${SZ.intakeUrl(code)}">${t('birth_go')} →</a>
   <p class="note c" style="margin-top:12px">${t('privacy')}</p></div></div>`;
} };

// Wordt gemaakt: status uit GET /api/orders (polling), voortgang geschat op ~15 minuten.
const MK_MS = 15 * 60 * 1000;
S.making = {
  render: () => {
    const o = SZ.order;
    const head = (h, tx) => `<div class="mkhead"><div class="lbl" style="color:#D9BE86;letter-spacing:.3em">3 · DEEPEN</div><h2 class="t c">${h}</h2><span class="mkline"></span></div>${tx}`;
    let body;
    if (!o) {
      body = head(t('mk_none_t'), `<p class="lead c">${t('mk_none_tx')}</p><button class="btn" data-go="code" style="margin-top:16px">${t('act_bp')} →</button><a class="btn ghost" style="margin-top:10px;color:#FFF8EC" href="${SZ.intakeUrl()}">${t('mk_order')} →</a>`);
    } else if (o.status === 'failed') {
      body = head(t('making_t'), `<div class="vid still" style="background-image:url(${SZ.img('welcome')})"></div><p class="lead c" style="margin-top:14px">${t('mk_fail')}</p>`);
    } else {
      // Overgeslagen blijft overgeslagen, ook als het scherm opnieuw tekent (bv. taalwissel).
      const sk = SZ._vidSkip;
      body = head(t('making_t'), `<div class="vid${sk ? ' gone' : ''}" id="vidbox"${sk ? ' inert' : ''}>${SZ.vidTag('blueprint', 'id="bpv" muted' + (sk ? '' : ' autoplay'))}<button class="snd" id="snd" data-act="sound">[[sound]] ${t('snd_on')}</button><button class="snd cc" data-act="cc" data-for="bpv" aria-pressed="false">${t('cc')}</button></div><div class="c"><button class="link" id="vidtg" data-act="skipvid" style="color:#EBD9AE">${t(sk ? 'show_vid' : 'skip_vid')}</button></div>
       <div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" id="pgw"><i id="pg"></i></div><div id="mk" class="note" style="color:#EBD9AE;text-align:center;min-height:22px" aria-live="polite"></div>
       <p class="note c" style="color:#CDBB98;margin:6px 0 0">${t('making_tx')}</p>`);
    }
    return `<div class="bgimg mk scr-making" style="background-image:url(${SZ.img('ready')})">${topbar()}<div class="pad mkp">${body}
      <div class="c" style="margin-top:18px"><a class="link" href="${SZ.site()}">${t('to_site')}</a> <button class="link" data-act="logout">${t('logout')}</button></div></div></div>`;
  },
  mount() {
    const o = SZ.order;
    if (!o || o.status === 'failed') return;
    const start = Date.parse(o.createdAt) || Date.now();
    const tick = () => {
      const x = Math.min(1, (Date.now() - start) / MK_MS);
      const p = Math.min(95, 100 * (1 - Math.pow(1 - x, 2)));
      const pg = $('pg'); if (!pg) return;
      pg.style.width = p + '%';
      $('pgw').setAttribute('aria-valuenow', Math.round(p));
      $('mk').textContent = t(['mk1', 'mk2', 'mk3', 'mk4'][Math.min(3, Math.floor(p / 25))]) + '…';
    };
    tick();
    SZ.every(tick, 1000);
    SZ.every(async () => {
      await SZ.refreshMe();
      if (SZ.route !== 'making') return;
      if (SZ.hasBlueprint()) {
        const pg = $('pg'); if (pg) pg.style.width = '100%';
        const b = $('vidbox'); if (b) b.classList.add('gone');
        setTimeout(() => { if (SZ.route === 'making') { SZ.route = 'ready'; history.replaceState(null, '', '#ready'); render(); } }, 900);
      } else if (!SZ.order || SZ.order.status === 'failed') render();
    }, 20000);
  },
};

S.ready = {
  render: () => {
    const n = esc(SZ.firstName()), x = t('ready_t');
    const title = n ? x.replace('{n}', n) : x.replace(/\{n\}, ?/, '').replace(/^./, c => c.toUpperCase());
    return `<div class="light full scr-ready" style="--bg:url(${SZ.img('bookcover')});--h:470px;--pos:center 30%">${topbar()}<div class="pad" style="text-align:center">
   <div class="lbl rdlbl" style="color:#D9BE86;letter-spacing:.3em">3 · DEEPEN</div>
   <p class="it" style="margin:8px 0 0">${title}</p>
   <div class="spc" style="height:120px"></div>
   <h1 class="t" style="font-size:36px;margin:0 0 6px">${t('bp_t')}</h1>
   <button class="btn bigbtn" data-go="bp">${t('open_bp')} →</button>
   <button class="bookcta" data-go="book"><span class="bkimgs"><span style="background-image:url(${SZ.img('mockA4')})"></span><span style="background-image:url(${SZ.img('mockA5')})"></span></span><span class="bktx"><span class="lbl" style="color:#A8884A;text-align:center">${t('bk_eyebrow')}</span><b>${t('pref_book')}</b><small>${t('bk_inv')}</small><span class="bkprice">${bkFrom(true)}</span><span class="bkgo">${t('bk_go')} →</span></span></button></div></div>`;
  },
};

// Keuze per editie (A4/A5): in de bestelling, omslag, aantal. Bewaard zolang de pagina open is.
const bkSel = { a4: { on: false, cover: 'soft', qty: 1 }, a5: { on: true, cover: 'soft', qty: 1 } };
function bkBody() {
  const P = bkPrices();
  if (!P) return `<p class="err" role="alert">${t('bk_err')}</p>`;
  const max = SZ.me.book.maxQty || 10, eds = Object.keys(BK_ED), lines = eds.filter(e => bkSel[e].on);
  const tot = lines.reduce((n, e) => n + P[e] * bkSel[e].qty, 0);
  const card = ed => {
    const c = bkSel[ed], [im, , sub] = BK_ED[ed];
    const extra = c.on ? `<div class="cvsw" role="radiogroup" aria-label="${t('bk_cover')}">${['soft', 'hard'].map(v => `<button type="button" role="radio" data-ed="${ed}" data-bk="cover" data-v="${v}" aria-checked="${c.cover === v}" class="${c.cover === v ? 'on' : ''}">${v === 'soft' ? 'Softcover' : 'Hardcover'}</button>`).join('')}</div>
      <p class="note bkcv">${t(c.cover === 'soft' ? 'bk_soft_s' : 'bk_hard_s')}</p>
      <div class="bkqty"><span class="lbl">${t('bk_qty')}</span><div class="qst"><button type="button" data-ed="${ed}" data-bk="dec" aria-label="${t('bk_less')}"${c.qty <= 1 ? ' disabled' : ''}>−</button><b aria-live="polite">${c.qty}</b><button type="button" data-ed="${ed}" data-bk="inc" aria-label="${t('bk_more')}"${c.qty >= max ? ' disabled' : ''}>+</button></div><button type="button" class="bkdel" data-ed="${ed}" data-bk="del">[[trash]] ${t('bk_del')}</button></div>` : '';
    return `<div class="bkopt${c.on ? ' on' : ''}"><div class="bkhead"><span class="mock" role="img" aria-label="${bkName(ed)}" style="background-image:url(${SZ.img(im)})"></span><span class="bkinfo"><b>${bkName(ed)}</b><small>${t(sub)}</small><span class="bkpr">${bkEur(P[ed] / 100)} <small>${t('bk_ship')}</small></span><button type="button" class="bkadd" data-ed="${ed}" data-bk="${c.on ? 'del' : 'add'}" aria-pressed="${c.on}">${c.on ? '[[check]] ' + t('bk_in') : t('bk_add')}</button></span></div>${extra}</div>`;
  };
  return ico(`<div class="lbl" style="margin:16px 0 0">${t('bk_pick')}</div><p class="note" style="margin:2px 0 0">${t('bk_pick_s')}</p>
   <div class="bkgrid">${eds.map(card).join('')}</div><p class="note c" style="margin:8px 0 0">${t('bk_same')}</p>
   <div class="bksum" aria-live="polite">${lines.map(e => `<div class="bkline"><span>${bkSel[e].qty}× ${bkName(e)} · ${bkSel[e].cover === 'soft' ? 'Softcover' : 'Hardcover'}</span><span>${bkEur(P[e] * bkSel[e].qty / 100)}</span></div>`).join('')}
    <div class="bkline tot"><span>${t('bk_total')}</span><span id="bktot">${bkEur(tot / 100)}</span></div><span class="note">${lines.length ? t('bk_ship') + ' · ' + t('bk_pay_s') + (SZ.me.book.own ? ' ' + t('bk_own') : '') : t('bk_none')}</span></div>
   <div class="err" id="bkerr" role="alert"></div>
   <button type="button" class="btn" id="bookpay" style="margin-top:6px"${lines.length ? '' : ' disabled'}>${t('bk_pay')} →</button>`);
}
S.book = {
  render: () => {
    const back = SZ.hasBlueprint() ? 'bp' : 'land';
    return `<div class="light scr-book"><div class="hero" style="height:220px;background-image:url(${SZ.img('stairs')})"><div class="topabs">${topbar(back)}</div><h2 class="t">${t('book_t')}</h2></div><div class="pad"><p class="lead">${t('bk_real_tx')}</p>
   <div id="bkwrap">${bkBody()}</div>
   <div class="feat"><span class="thumb" style="background-image:url(${SZ.img('flower')})"></span>${t('b2')}</div><div class="feat"><span class="thumb" style="background-image:url(${SZ.img('desert')})"></span>${t('b3')}</div>
   <div class="c"><button class="link" data-go="${back}">${t('book_skip')}</button></div></div></div>`;
  },
  // A4, A5 of allebei, elk met omslag en aantal; de server bepaalt prijs en recht (Elly 09).
  mount() {
    const wrap = $('bkwrap');
    wrap.addEventListener('click', async e => {
      const b = e.target.closest('[data-bk]');
      if (b) {
        const c = bkSel[b.dataset.ed], max = SZ.me.book.maxQty || 10, k = b.dataset.bk;
        if (k === 'add') c.on = true;
        if (k === 'del') c.on = false;
        if (k === 'cover') c.cover = b.dataset.v;
        if (k === 'inc') c.qty = Math.min(max, c.qty + 1);
        if (k === 'dec') c.qty = Math.max(1, c.qty - 1);
        const sel = `[data-ed="${b.dataset.ed}"][data-bk="${k === 'add' ? 'del' : k}"]${k === 'cover' ? `[data-v="${b.dataset.v}"]` : ''}`;
        wrap.innerHTML = bkBody();
        // Focus blijft op dezelfde knop (toetsenbord: meerdere keren + drukken).
        const f = wrap.querySelector(sel + ':not([disabled])') || wrap.querySelector(`[data-ed="${b.dataset.ed}"][data-bk]`);
        if (f) f.focus({ preventScroll: true });
        return;
      }
      if (!e.target.closest('#bookpay')) return;
      const pay = $('bookpay'), books = Object.keys(BK_ED).filter(x => bkSel[x].on).map(x => `${x}-${bkSel[x].cover}:${bkSel[x].qty}`).join(',');
      pay.disabled = true; $('bkerr').textContent = '';
      // Geen terugval op een vaste betaallink: bij een fout een melding, nooit een verkeerd bedrag.
      try { const r = await SZ.api('/api/gift/checkout', { body: { route: 3, self: true, lang: SZ.lang, books } }); if (!r || !r.url) throw new Error(t('bk_err')); location.href = r.url; }
      catch (x) { pay.disabled = false; $('bkerr').textContent = x.message || t('bk_err'); }
    });
  },
};
// Terug van Stripe met een boek van de bestaande Blueprint: drukopdracht laten maken en bevestigen.
async function bookConfirm(sid) {
  try {
    const r = await SZ.api('/api/book/confirm', { body: { session_id: sid } });
    history.replaceState(null, '', location.pathname + location.hash);
    const lines = (r.books || []).map(k => { const [b, q] = k.split(':'), ed = b.slice(0, 2); return BK_ED[ed] ? `<div class="bkline"><span>${+q || 1}× ${bkName(ed)} · ${b.endsWith('hard') ? 'Hardcover' : 'Softcover'}</span></div>` : ''; }).join('');
    const n = (r.books || []).reduce((t2, k) => t2 + (+k.split(':')[1] || 1), 0);
    sheet(`<div class="lbl">${t('bk_conf_l')}</div><h2 class="t">${t(n > 1 ? 'bk_conf_t2' : 'bk_conf_t')}</h2><div class="lbl" style="margin-top:10px">${t('bk_conf_s')}</div>${lines}${r.total != null ? `<div class="bkline tot"><span>${t('bk_total')}</span><span>${bkEur(r.total / 100)}</span></div>` : ''}<p class="note">${t('bk_ship')}. ${t('bk_conf_m')}</p><button class="btn" data-go="bp">${t('bk_conf_go')} →</button>`);
  } catch (e) {
    // 4xx: niet automatisch te verwerken (admin is gewaarschuwd waar nodig). Anders: opnieuw laden probeert het nog eens.
    const final = e.status >= 400 && e.status < 500;
    if (final) history.replaceState(null, '', location.pathname + location.hash);
    sheet(`<h2 class="t">${t('bk_conf_l')}</h2><p class="err" role="alert">${t(final ? 'bk_conf_err' : 'bk_conf_retry')}</p><button class="btn dk" data-act="closesheet">${t('close')}</button>`);
  }
}

S.welcome = {
  render: () => `<div class="light scr-welcome"><div class="hero" style="height:300px;background-image:url(${SZ.img('pyramid')});background-position:center 30%"><div class="topabs" style="color:#FFF8EC">${topbar()}</div>
   <h2 class="t" style="font-size:36px">${t('glad')},<br>${esc(SZ.firstName())}</h2><p class="it" style="margin:0">${t('activated')}</p></div><div class="pad">
   <div class="card" style="margin-top:-30px;position:relative"><div class="row" style="align-items:flex-start"><a href="#" data-act="vid" data-v="welcome" aria-label="${t('start_intro')}" style="width:96px;height:96px;border-radius:12px;background:url(${SZ.img('welcome')}) center/cover;flex:none;display:flex;align-items:center;justify-content:center"><span style="width:40px;height:40px;border-radius:50%;background:rgba(13,10,7,.6);color:#fff;display:flex;align-items:center;justify-content:center">[[play]]</span></a>
    <div><div class="lbl">${t('start_here')}</div><div style="font-family:var(--serif);font-size:23px">${t('first_step')}</div><div class="note">${t('first_tx')}</div></div></div>
    <button class="btn" style="margin-top:12px" data-act="vid" data-v="welcome">${t('start_intro')} →</button></div>
   <div class="lbl" style="margin:18px 0 12px">${t('journey3')}</div>
   <div class="steps3"><div data-go="bp" role="button" tabindex="0" style="cursor:pointer"><span class="thumb" style="background-image:url(${SZ.img('pyramid')})"></span>1<br>${t('s1')}</div><div data-go="rhythm" role="button" tabindex="0" style="cursor:pointer"><span class="thumb" style="background-image:url(${SZ.img('sundial')})"></span>2<br>${t('s2')}</div><div data-go="today" role="button" tabindex="0" style="cursor:pointer"><span class="thumb" style="background-image:url(${SZ.img('olivetree')})"></span>3<br>${t('s3')}</div></div>
   <button class="btn dk" style="margin-top:20px" data-go="today">${t('n_today')} →</button></div></div>`,
  mount() { if (SZ.me) store.set('szinn_app_welcome_' + SZ.me.id, '1'); },
};

// Blueprint in onderdelen, uit /api/companion/blueprint (kaart, getallen en de AI-teksten).
function bpSections(d) {
  const en = SZ.lang === 'en', c = d.chart || {}, n = d.numerology || {}, tx = d.texts || {};
  const sg = p => p ? (en ? (p.signEn || p.sign) : p.sign) : '';
  const q = (tx.astrology && tx.astrology.qualities) || {};
  const P = (b, s) => `<p><b>${esc(b)}</b>${s ? ' · ' + esc(s) : ''}</p>`;
  const out = {};
  out.astro = { key: sg(c.sun), html:
    (c.sun ? P((en ? 'Sun in ' : 'Zon in ') + sg(c.sun), q.sun || (en ? 'who you are' : 'wie je bent')) : '') +
    (c.moon ? P((en ? 'Moon in ' : 'Maan in ') + sg(c.moon), q.moon || (en ? 'what you need' : 'wat je nodig hebt')) : '') +
    (c.ascendant ? P('Ascendant ' + (en ? 'in ' : 'in ') + sg(c.ascendant), q.ascendant || (en ? 'how you come in' : 'hoe je binnenkomt')) : '') };
  const lpBody = tx.numerology && paras(tx.numerology.lifePathBody)[0];
  out.numer = { key: n.lifePath ? (en ? 'Life Path ' : 'Levenspad ') + n.lifePath : '', html:
    (n.lifePath ? P((en ? 'Life Path ' : 'Levenspad ') + n.lifePath + (n.lifePathName ? ' · ' + n.lifePathName : ''), lpBody || '') : '') +
    (n.personalYear ? P((en ? 'Personal Year ' : 'Persoonlijk Jaar ') + n.personalYear, [n.personalYearTheme, n.personalYearEnergy].filter(Boolean).join(': ')) : '') };
  const cards = (tx.tikkun && Array.isArray(tx.tikkun.cards)) ? tx.tikkun.cards : [];
  out.tikkun = { key: en ? 'Soul task' : 'Zielstaak', html: cards.length
    ? cards.map(k => k.title ? P(k.title, plain(k.body)) : `<p>${esc(plain(k.body))}</p>`).join('')
    : (tx.summary && tx.summary.tikkunSub ? `<p>${esc(tx.summary.tikkunSub)}</p>` : '') };
  const nodes = tx.nodes || {};
  out.patterns = { key: '', html:
    (c.southNode ? P((en ? 'South Node in ' : 'Zuidknoop in ') + sg(c.southNode), plain(nodes.south) || (en ? 'what is familiar' : 'wat vertrouwd is')) : '') +
    (c.northNode ? P((en ? 'North Node in ' : 'Noordknoop in ') + sg(c.northNode), plain(nodes.north) || (en ? 'where your soul is heading' : 'waar je ziel naartoe beweegt')) : '') };
  const sum = tx.summary || {};
  out.insights = { key: '', html: (sum.oneLiner ? `<p>${esc(plain(sum.oneLiner))}</p>` : '') +
    (Array.isArray(sum.rows) ? sum.rows.map(r => `<p>${esc(plain(r))}</p>`).join('') : '') };
  return out;
}
const IMGSEC = { astro: 'ready', numer: 'sun', tikkun: 'geo', patterns: 'forest', insights: 'steps' };
S.bp = {
  render: () => {
    const d = SZ.bp;
    const tok = SZ.order && SZ.order.viewToken;
    const lq = SZ.lang === 'en' ? '&lang=en' : '';
    let inner;
    if (!d) inner = SZ._bpErr ? `<p class="err">${t('bp_err')}</p>` : `<div class="ld" role="status" style="min-height:120px">${t('bp_load')}</div>`;
    else {
      const sec = bpSections(d);
      const keys = ['astro', 'numer', 'tikkun', 'patterns', 'insights'].filter(k => sec[k].html);
      inner = !keys.length ? '' : `<h3 class="parts">${t('explore_parts')}</h3><div class="lbl bplbl">${t('key_ins')}</div>
       <div class="bptg n${keys.length}">${keys.map(k => `<details class="bpt" name="bpx"><summary><span class="bi" style="background-image:url(${SZ.img(IMGSEC[k])})"></span><span class="bt"><b>${t(k)}</b><small>${sec[k].key ? esc(sec[k].key) + ' · ' : ''}${t(k + '_s')}</small><em class="rm"><span class="o">${t('read_more')}</span><span class="c">${t('close')}</span> ⌄</em></span></summary><div class="bx">${sec[k].html}</div></details>`).join('')}</div>`;
    }
    const tq = d && !d.birthTime ? `<div class="card tqcard"><div class="lbl">${t('tq_card_l')}</div><p>${t('tq_card_u')}</p></div>` : '';
    // v7: één kaart per editie die de order heeft; oudere orders houden de ene PDF-kaart.
    const pdfCard = (q, b, sm) => `<a class="mcard" href="/portaal/blueprint?t=${encodeURIComponent(tok)}${lq}${q}"><span class="mi" style="background-image:url(${SZ.img('bookcover')})"><span>[[download]]</span></span><span><b>${b}</b><small>${sm}</small></span></a>`;
    const eds = (d && d.editions) || [];
    const pdf = !(d && d.pdfAvailable && tok) ? ''
      : eds.length > 1 ? eds.map(e => pdfCard('&soort=' + e, t('ed_' + e), t('ed_' + e + '_s'))).join('')
      : pdfCard('', t('pdf_dl'), t('pdf_dl_s'));
    return `<div class="light scr-bp"><div class="hero" style="height:400px;background-image:url(${SZ.img('pyramid')});background-position:center 25%"><div class="topabs">${topbar()}</div><div class="lbl">${t('bp_lbl')}</div><h2 class="t" style="font-size:38px">${t('bp_t')}</h2><p class="it" style="margin:0 0 12px">Discover. Align. Integrate.</p><a class="btn ghost" style="width:auto;padding:10px 18px;color:#FFF8EC" href="#" data-act="vid" data-v="blueprint">[[play]] ${t('watch')} →</a></div>
  <div class="pad" style="position:relative">${tok ? `<a class="btn bigbtn" href="/portaal/blueprint?t=${encodeURIComponent(tok)}${lq}">${t('open_pdf')}&nbsp;→</a>` : ''}${tq}${inner}
   <div class="mlist">
   <a class="mcard" href="/portaal/mandala?from=app"><span class="mi" style="background-image:url(${SZ.img('flower')})"><span>[[mandala]]</span></span><span><b>${t('my_mandala')} ↗</b><small>${SZ.lang === 'nl' ? 'Je geboortekaart als levende 3D-mandala' : 'Your birth chart as a living 3D mandala'}</small></span></a>
   <a class="mcard" href="/szinn-portal/app/cards.html?lang=${SZ.lang}"><span class="mi" style="background-image:url(${SZ.img('milky')})"><span>[[cardsic]]</span></span><span><b>${t('cards')} ↗</b><small>${t('cards_s')}</small></span></a>
   ${pdf}</div>
   <div class="c bpbook"><button class="link" data-go="book">${t('pref_book')}</button><div class="bkprice">${bkFrom(true)}</div></div></div></div>`;
  },
  mount() {
    if (SZ.bp) return;
    SZ._bpErr = false;
    SZ.loadBlueprint().then(() => { if (SZ.route === 'bp') render(); })
      .catch(() => { SZ._bpErr = true; if (SZ.route === 'bp') render(); });
  },
};

const DISC_TX = {
  freq: ['A personal frequency profile with sound, based on your chart. Coming soon.', 'Een persoonlijk frequentieprofiel met geluid, gebaseerd op je kaart. Binnenkort.'],
  partner: ['Your relationship seen from several perspectives: what you bring each other and what you learn from each other.', 'Je relatie bekeken vanuit meerdere perspectieven: wat jullie elkaar brengen en van elkaar leren.'],
  family: ['The patterns in your family, read through SZINN. Coming soon.', 'De patronen in je gezin of familie, gelezen door SZINN. Binnenkort.'],
};
S.disc = { render: () => {
  const nl = SZ.lang === 'nl';
  const LK = {
    library: '/szinn-portal/app/' + (nl ? 'verdieping' : 'deepening') + '.html',
    mandala: '/portaal/mandala?from=app',
    cards: '/szinn-portal/app/cards.html?lang=' + SZ.lang,
    centers: nl ? '/guides/' : '/guides-en/',
    events: nl ? '/nl/events/' : '/events/',
  };
  const it = [['library', '[[library]]', t('know'), 'arch'], ['mandala', '[[mandala]]', t('mandala_s'), 'flower'], ['cards', '[[cardsic]]', t('cards_s'), 'milky'],
    ['freq', '[[wave]]', t('soon'), 'g03'], ['partner', '[[rings]]', t('more_info'), 'nile'], ['family', '[[tree]]', t('soon'), 'olivetree'],
    ['pbook', '[[book]]', bkFrom(), 'pyramid'], ['centers', '[[pin]]', t('inner'), 'terrace'], ['events', '[[cal]]', t('online_live'), 'coast']];
  if (SZ.actions.prac) it.splice(3, 0, ['ground', '[[leaf]]', t('ground_ds'), 'stairs']);
  return `<div class="dark full scr-disc" style="--bg:url(${SZ.img('starpyr')});--h:520px">${topbar()}<div class="pad dpad"><div class="lbl dstep">5 · EXPAND</div><div class="dsp"></div><h1 class="t">${t('disc_t')}</h1><div class="grid2 g5">${it.map(x => {
    const st = `style="background-image:url(${SZ.img(x[3])});box-shadow:0 0 0 1px rgba(201,169,110,.45),0 8px 24px rgba(0,0,0,.4)"`;
    const inner = `${x[1]}<b>${t(x[0])}</b><small>${x[2]}${LK[x[0]] ? '\u00a0↗' : ''}</small>`;
    if (LK[x[0]]) return `<a class="ptile tall xt" href="${LK[x[0]]}" ${st}>${inner}</a>`;
    const act = x[0] === 'ground' ? 'data-act="prac"' : x[0] === 'pbook' ? 'data-go="book"' : `data-disc="${x[0]}"`;
    return `<button class="ptile tall xt" ${act} ${st}>${inner}</button>`;
  }).join('')}</div></div></div>`;
} };

S.more = {
  render: () => {
    const me = SZ.me || {}, r = SZ._notif;
    const ch = r ? r.channel : null;
    const remBody = !r ? `<p class="note">${SZ._notifErr ? t('net_err') : t('loading')}</p>`
      : `<p class="note remtx">${t('rem_daily')}</p><div class="opts" role="radiogroup" aria-label="${t('reminders')}">${[['whatsapp', 'rem_wa'], ['email', 'rem_mail'], ['off', 'rem_off']].map(x => `<button role="radio" aria-checked="${ch === x[0]}" data-rem="${x[0]}" class="${ch === x[0] ? 'on' : ''}">${t(x[1])}</button>`).join('')}</div>
        <div class="field" id="remph" style="${ch === 'whatsapp' ? '' : 'display:none'}"><input id="remphone" type="tel" inputmode="tel" placeholder="${t('rem_phone')}" aria-label="${t('rem_phone')}" value="${esc(r.phone || '')}" autocomplete="tel"></div>
        <div class="err" id="remerr" role="alert"></div><button class="btn dk remsave" data-act="remsave">${t('save')}</button>`;
    return `<div class="light scr-more"><div class="hero" style="height:200px;background-image:url(${SZ.img('coast')})"><div class="topabs">${topbar()}</div><h2 class="t">${t('more_t')}</h2></div><div class="pad">
   <div class="card row"><label class="thumb av avup" aria-hidden="true">${avIn(me)}<input type="file" accept="image/*" id="avfile" hidden></label><span style="flex:1"><span class="lbl">${t('account')}</span><b style="display:block;font-size:17px;margin-top:2px">${esc(me.name || '')}</b><span class="note">${esc(me.email || '')}</span><button class="link plink" data-act="pwsheet">${t('pw_change')} →</button><button class="link plink" data-act="pickphoto">${me.photo ? t('pf_change') : t('pf_add')} →</button>${me.photo ? `<button class="link plink" data-act="delphoto">${t('pf_delph')}</button>` : ''}</span></div>
   <div class="card"><div class="lbl">${t('f_lang')}</div><div class="opts"><button data-lang="en" class="${SZ.lang === 'en' ? 'on' : ''}" aria-pressed="${SZ.lang === 'en'}">English</button><button data-lang="nl" class="${SZ.lang === 'nl' ? 'on' : ''}" aria-pressed="${SZ.lang === 'nl'}">Nederlands</button></div></div>
   <div class="card"><div class="lbl">${t('reminders')}</div>${remBody}</div>
   <div class="card list"><div class="li" data-go="code" role="button" tabindex="0">[[gift]] ${t('vb_more')}<span class="chev">›</span></div></div>
   <div class="card list"><div class="li" data-act="comp" role="button" tabindex="0">[[spark]] ${t('companion')}<span class="chev">›</span></div><a class="li" href="${SZ.lang === 'en' ? '/en/faq' : '/faq'}" style="color:inherit;text-decoration:none"><span class="qi" aria-hidden="true">?</span> ${t('faq')}<span class="chev">›</span></a><a class="li" href="${SZ.lang === 'en' ? '/gift' : '/nl/cadeau'}" style="color:inherit;text-decoration:none">[[gift]] ${t('give')}<span class="chev">›</span></a><a class="li" href="${SZ.site()}" style="color:inherit;text-decoration:none">[[compass]] ${t('to_site')}<span class="chev">›</span></a><div class="li" data-act="logout" role="button" tabindex="0">[[out]] ${t('logout')}<span class="chev">›</span></div></div></div></div>`;
  },
  mount() {
    const f = $('avfile'); if (f) f.addEventListener('change', () => f.files[0] && SZ.actions.setphoto(f.files[0]));
    if (SZ._notif) return;
    SZ.api('/api/settings/notifications').then(d => { SZ._notif = d; if (SZ.route === 'more') { const sc = $('scr').scrollTop; render(); $('scr').scrollTop = sc; } }).catch(() => { SZ._notifErr = true; if (SZ.route === 'more') { const sc = $('scr').scrollTop; render(); $('scr').scrollTop = sc; } });
  },
};

// Lege staten voor de 30 dagen; challenge.js overschrijft deze registraties.
S.today = { render: () => {
  const h = new Date().getHours();
  const hasCh = SZ.screens.start30;
  return `<div class="light"><div class="hero" style="background-image:url(${SZ.img('welcome')})"><div class="topabs">${topbar()}</div><h2 class="t">${h < 17 ? t('gm') : t('ge')}, ${esc(SZ.firstName())}</h2><p class="it" style="margin:0">${t('ryw')}</p></div><div class="pad">
    <div class="card"><div class="row" style="align-items:flex-start"><a href="#" data-act="vid" data-v="welcome" aria-label="${t('start_intro')}" style="width:80px;height:80px;border-radius:12px;background:url(${SZ.img('ready')}) center/cover;flex:none;display:flex;align-items:center;justify-content:center"><span style="width:36px;height:36px;border-radius:50%;background:rgba(13,10,7,.6);color:#fff;display:flex;align-items:center;justify-content:center">[[play]]</span></a><div><div class="lbl">${t('start_here')}</div><div style="font-family:var(--serif);font-size:21px">${t('first_step')}</div><div class="note">${t('first_tx')}</div></div></div></div>
    <div class="card" style="background:#FBF1DC;border-color:var(--gold2)"><div class="lbl">${t('journey30')}</div><div style="font-family:var(--serif);font-size:25px;margin:4px 0">${t('ch_t')}</div><p style="margin:0 0 8px">${t('ch_tx')}</p><p class="note" style="margin:0 0 12px">${t('ch_tip')}</p>${hasCh ? `<button class="btn" data-go="start30">${t('ch_btn')} →</button><p class="note c" style="margin:8px 0 0">${t('per30')}</p>` : `<p class="note c" style="margin:0">${t('soon')}</p>`}</div>
    <div class="grid2"><button class="ptile" data-go="bp" style="background-image:url(${SZ.img('pyramid')})">[[book]]<b>${t('my_bp')}</b></button><button class="ptile" data-go="disc" style="background-image:url(${SZ.img('nile')})">[[compass]]<b>${t('n_disc')}</b></button><button class="ptile" data-act="comp" style="background-image:url(${SZ.img('milky')})">[[spark]]<b>${t('companion')}</b></button><button class="ptile" data-go="more" style="background-image:url(${SZ.img('coast')})">[[menu]]<b>${t('n_more')}</b></button></div></div></div>`;
} };
S.rhythm = { render: () => `<div class="light"><div class="hero" style="background-image:url(${SZ.img('hills')})"><div class="topabs">${topbar()}</div><h2 class="t">${t('rh_t')}</h2><p class="it" style="margin:0">${t('rh_sub')}</p></div><div class="pad"><div class="card"><p>${t('not_started')}</p>${SZ.screens.start30 ? `<button class="btn" data-go="start30">${t('ch_btn')} →</button>` : `<p class="note">${t('soon')}</p>`}</div></div></div>` };

// ── Acties ───────────────────────────────────────────────────────────────────
Object.assign(SZ.actions, {
  closesheet: () => closeSheet(),
  // Video in een sheet; welkom krijgt titel en uitleg erbij (video_t, video_tx2).
  vid(el) {
    const k = el.dataset.v;
    sheet(`<div class="vbox">${SZ.vidTag(k, 'id="vsv"')}</div>${SZ.subs.includes(k) ? `<button class="btn ghost cc" data-act="cc" data-for="vsv" aria-pressed="false">${t('cc')}</button>` : ''}${k === 'welcome' ? `<h2 class="t">${t('video_t')}</h2><p>${t('video_tx2')}</p>` : ''}<button class="btn dk" style="margin-top:12px" data-act="closesheet">${t('close')}</button>`);
    const v = $('vsv'); if (v) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  },
  // Ondertiteling aan/uit (#making en de video-sheet).
  cc(el) {
    const v = $(el.dataset.for), tr = v && v.textTracks[0];
    if (!tr) return;
    tr.mode = tr.mode === 'showing' ? 'hidden' : 'showing';
    el.setAttribute('aria-pressed', tr.mode === 'showing');
  },
  sound(el) { const v = $('bpv'); if (v) { v.muted = false; v.play().catch(() => {}); el.style.display = 'none'; } },
  // Overslaan en terughalen wisselen elkaar af; de knop eronder wisselt mee.
  skipvid() {
    const sk = SZ._vidSkip = !SZ._vidSkip, v = $('bpv'), b = $('vidbox'), l = $('vidtg');
    if (v) { if (sk) v.pause(); else { const p = v.play(); if (p && p.catch) p.catch(() => {}); } }
    if (b) { b.classList.toggle('gone', sk); b.inert = sk; }
    if (l) l.textContent = t(sk ? 'show_vid' : 'skip_vid');
  },
  voucher: () => sheet(`<div class="hero" style="height:180px;border-radius:16px;background-image:url(${SZ.img('gift')})"></div><h2 class="t">${t('voucher_t')}</h2><p>${t('voucher_tx')}</p><button class="btn" style="margin-bottom:10px" data-act="tocode">${t('to_code')} →</button><button class="btn dk" data-act="closesheet">${t('close')}</button>`),
  tocode: () => { closeSheet(); SZ.go('code'); },
  async logout() {
    try { await SZ.api('/api/auth/logout', { method: 'POST' }); } catch (e) {}
    // Uitloggen eindigt op de website; replace, zodat 'terug' niet in een leeg portaal uitkomt.
    location.replace(SZ.site());
  },
  // Bestaande Companion-zijmenu (companion-drawer.js), pas geladen bij het eerste gebruik.
  comp() {
    // Zijmenu zet zelf geen focus: wij zetten hem in het invoerveld.
    const fx = () => setTimeout(() => { const i = document.querySelector('.szc-drawer.open input'); if (i) i.focus(); }, 350);
    if (window.SzinnCompanion) { window.SzinnCompanion.open(); return fx(); }
    window.SZINN_LANG = SZ.lang;
    const s = document.createElement('script');
    s.src = '/szinn-portal/js/companion-drawer.js';
    s.onload = () => { if (window.SzinnCompanion) { window.SzinnCompanion.open(); fx(); } };
    s.onerror = () => toast(t('net_err'));
    document.body.appendChild(s);
  },
  // Foto verkleinen tot een vierkante JPEG van 240px (midden uitgesneden) en opslaan.
  async setphoto(file) {
    try {
      const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const c = document.createElement('canvas'); c.width = c.height = 240;
      const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 240, 240);
      await SZ.actions.savephoto(c.toDataURL('image/jpeg', 0.82));
    } catch (e) { toast(e.status !== undefined ? e.message : t('net_err')); }
  },
  async savephoto(photo) {
    const r = await SZ.api('/api/settings/photo', { body: { photo } });
    SZ.me.photo = r.photo; toast(t('saved'));
    const sc = $('scr').scrollTop; render(); $('scr').scrollTop = sc;
  },
  pickphoto: () => $('avfile').click(),
  delphoto: () => SZ.actions.savephoto(null).catch(e => toast(e.message)),
  pwsheet() {
    sheet(`<h2 class="t">${t('pw_change')}</h2><form id="pwf" novalidate><div class="field"><input id="pwc" type="password" placeholder="${t('pw_cur')}" aria-label="${t('pw_cur')}" autocomplete="current-password"></div><div class="field"><input id="pwn" type="password" placeholder="${t('pw_new')}" aria-label="${t('pw_new')}" autocomplete="new-password"></div><div class="err" id="pwerr" role="alert"></div><button class="btn" type="submit" style="margin-bottom:10px">${t('save')}</button></form><button class="btn dk" data-act="closesheet">${t('close')}</button>`);
    $('pwf').addEventListener('submit', async e => {
      e.preventDefault();
      const nw = $('pwn').value;
      if (nw.length < 8) { $('pwerr').textContent = t('pw_short'); return; }
      try { await SZ.api('/api/settings/password', { body: { currentPassword: $('pwc').value, newPassword: nw } }); closeSheet(); toast(t('pw_ok')); }
      catch (x) { $('pwerr').textContent = x.message; }
    });
  },
  async remsave() {
    const on = document.querySelector('[data-rem].on');
    const channel = on ? on.dataset.rem : 'off';
    const phone = ($('remphone') || {}).value || '';
    $('remerr').textContent = '';
    try { SZ._notif = await SZ.api('/api/settings/notifications', { body: { channel, phone } }); toast(t('saved')); }
    catch (x) { $('remerr').textContent = x.message || t('save_err'); }
  },
});

SZ.openCompanion = () => SZ.actions.comp();
SZ.site = () => (SZ.lang === 'en' ? '/' : '/nl/'); // de website in de taal van het portaal

// ── Klikken en toetsen ───────────────────────────────────────────────────────
document.addEventListener('click', e => {
  const el = e.target.closest('[data-go],[data-act],[data-lang],[data-rem],[data-disc],#sheet');
  if (!el) return;
  if (el.id === 'sheet') { if (e.target.id === 'sheet') closeSheet(); return; }
  if (el.dataset.lang) { setLang(el.dataset.lang); return; }
  if (el.dataset.rem) {
    el.parentNode.querySelectorAll('[data-rem]').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); });
    const ph = $('remph'); if (ph) ph.style.display = el.dataset.rem === 'whatsapp' ? '' : 'none';
    return;
  }
  if (el.dataset.disc) {
    const k = el.dataset.disc;
    sheet(`<h2 class="t">${t(k)}</h2><p>${SZ.lang === 'nl' ? DISC_TX[k][1] : DISC_TX[k][0]}</p><button class="btn dk" data-act="closesheet">${t('close')}</button>`);
    return;
  }
  if (el.dataset.go !== undefined) { e.preventDefault(); SZ.go(el.dataset.go); return; }
  const fn = SZ.actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeSheet(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button]:not(button)')) { e.preventDefault(); e.target.click(); }
});

// Terug-knop na uitloggen: de pagina komt uit de browsercache; herladen zodat de login-check opnieuw loopt.
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

// ── Start ────────────────────────────────────────────────────────────────────
// Na challenge.js (DOMContentLoaded valt pas als alle gewone scripts gedraaid hebben).
document.addEventListener('DOMContentLoaded', async () => {
  const q = new URLSearchParams(location.search);
  const code = q.get('code'); // QR op de cadeaubon: /app?code=SZINN-XXXX-XX
  if (code) sessionStorage.setItem('szinn_code', code.trim().toUpperCase());
  $('scr').innerHTML = loading();
  await SZ.refreshMe();
  // Net terug van de intake (#making): het verse account is soms een paar tellen nog
  // niet leesbaar (Blobs is eventually consistent). Even opnieuw proberen i.p.v. het welkomscherm.
  for (let i = 0; !SZ.me && location.hash === '#making' && i < 6; i++) { await new Promise(r => setTimeout(r, 1500)); await SZ.refreshMe(); }
  // Terug van Stripe (abonnement): bestaande bevestiging.
  const sub = q.get('sub_session');
  if (sub && SZ.me) {
    SZ.api('/api/subscription/confirm', { body: { session_id: sub } }).then(() => toast(t('sub_ok'))).catch(e => toast(e.message));
  }
  // Terug van Stripe (5 extra Companion-vragen): bijschrijven en de Companion openen.
  const top = q.get('topup_session');
  if (top && SZ.me) SZ.api('/api/companion/topup/confirm', { body: { session_id: top } }).catch(() => {}).finally(() => SZ.openCompanion());
  // Oude links "Start je elf dagen" (/app/?start=trial): proef starten en de Companion openen.
  const st = q.get('start') === 'trial';
  if (st && SZ.me) SZ.api('/api/trial/start', { method: 'POST' }).catch(() => {}).finally(() => SZ.openCompanion());
  // Terug van Stripe (boek van de bestaande Blueprint): de parameter blijft staan tot de bevestiging lukt.
  const bks = q.get('book_session');
  if (code || sub || top || st || q.get('lang')) history.replaceState(null, '', location.pathname + (bks ? '?book_session=' + encodeURIComponent(bks) : '') + location.hash);
  show(location.hash.slice(1) || (code ? 'code' : ''));
  if (bks && SZ.me) bookConfirm(bks);
});
})();
