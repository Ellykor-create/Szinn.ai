/* SZINN app — betaalde 30-dagen-challenge.
   Schermen: today, rhythm, start30, goal, morning, evening + mijlpaal-sheets.
   Bron van waarheid = server (/api/challenge…); localStorage alleen als cache.
   Draait na app.js (window.SZ, zie CONTRACT.md). In Node alleen de pure logica (zelfcheck). */
(function () {
'use strict';

/* ================= Pure logica (ook in Node te testen) ================= */
const MSN = [5, 10, 15, 20, 25, 30];
const rec = (days, n) => (days && days[n]) || {};
const mDone = r => !!(r.morning && r.morning.done);
const eDone = r => !!r.evening;
// Eerste mijlpaal die gehaald maar nog niet gezien is (prototype msCheck), anders 0.
function pendingMilestone(st) {
  if (!st) return 0;
  const d = st.doneDays || 0, ms = st.milestones || {};
  for (const n of MSN) if (d >= n && !(ms[n] && ms[n].seen)) return n;
  return 0;
}
const nextMilestone = d => MSN.find(n => n > d) || 0;
const weekIdx = n => Math.min(3, Math.floor((n - 1) / 7));
const weekRange = wi => [wi * 7 + 1, wi === 3 ? 30 : wi * 7 + 7]; // 1-based, inclusief
function weekDone(days, wi, upto) {
  const [a, b] = weekRange(wi); let d = 0;
  for (let i = a; i <= b && i <= upto; i++) { const r = rec(days, i); if (mDone(r) && eDone(r)) d++; }
  return d;
}
function stats(days, upto) {
  let mo = 0, ev = 0, st = 0, al = 0, an = 0;
  for (let i = 1; i <= upto; i++) {
    const r = rec(days, i);
    if (mDone(r)) mo++;
    if (r.evening) { ev++; if (r.evening.did === 'yes') st++; if (r.evening.score) { al += +r.evening.score; an++; } }
  }
  return { mo, ev, st, avg: an ? al / an : null };
}
// Kalendercel: done = ochtend+avond, half = één van beide.
function cellState(days, i, today) {
  const r = rec(days, i);
  return [mDone(r) && eDone(r) ? 'done' : (mDone(r) || eDone(r)) ? 'half' : '', i === today ? 'now' : '', i > today ? 'fut' : ''].join(' ').trim();
}
function moonAge(d) { return (((d.getTime() + 43200000 - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588 + 29.530588) % 29.530588; }
function moonIdx(d) { const a = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 % 29.530588 + 29.530588) % 29.530588; return a < 1.85 ? 0 : a < 5.54 ? 1 : a < 9.23 ? 2 : a < 12.92 ? 3 : a < 16.61 ? 4 : a < 20.3 ? 5 : a < 23.99 ? 6 : a < 27.68 ? 7 : 0; }
const POOL = ['steps', 'arch', 'olive', 'desert', 'pend', 'forest', 'terrace', 'hills', 'olivetree', 'stairs', 'coast', 'sundial', 'nile', 'sun', 'g01', 'g02', 'g03', 'g04', 'g05', 'g06', 'g07', 'g08', 'g09', 'g10', 'g11', 'g12', 'g13', 'g14', 'g15', 'g16', 'g17', 'g18', 'g19', 'g20'];
// Vaste, per dag gehusselde beelden (prototype dayImgs, k = 0-based).
function dayImgs(k) {
  const a = POOL.slice(); let x = (k * 7919 + 104729) % 2147483647 || 1;
  for (let i = a.length - 1; i > 0; i--) { x = (x * 16807) % 2147483647; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, 3);
}

if (typeof module !== 'undefined' && module.exports) module.exports = { pendingMilestone, nextMilestone, weekIdx, weekRange, weekDone, stats, cellState, moonAge, moonIdx, dayImgs };
if (typeof window === 'undefined') return;

/* ================= Browser ================= */
const SZ = window.SZ;
if (!SZ || !SZ.screens) { console.warn('challenge.js: window.SZ ontbreekt'); return; }

const L = () => (SZ.lang === 'en' ? 'en' : 'nl');
const P2 = a => (L() === 'nl' ? a[1] : a[0]);
const t = (k, v) => SZ.t(k, v);
const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IMG = n => (SZ.img ? SZ.img(n) : '/szinn-portal/app/img/' + n + '.jpg');
const LOGO = '/szinn-portal/app/img/logo.webp';
const ICP = { gift: '<rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M2.5 9h19M12 9v11M12 9C10 5 6.5 5 6.5 7.2S10 9 12 9zM12 9c2-4 5.5-4 5.5-1.8S14 9 12 9z"/>', check: '<path d="M4.5 12.5l4.5 4.5 10.5-10.5"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>', moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>', target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>', book: '<path d="M2.5 5.5c3-1.2 6.5-1.2 9.5.8 3-2 6.5-2 9.5-.8v13c-3-1.2-6.5-1.2-9.5.8-3-2-6.5-2-9.5-.8z"/><path d="M12 6.3v13.4"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>', lotus: '<path d="M12 18c-3-2-4-6-0-11 4 5 3 9 0 11z"/><path d="M12 18c-4 0-7.5-2-8.5-6 3.5-.5 6.5.8 8.5 6zM12 18c4 0 7.5-2 8.5-6-3.5-.5-6.5.8-8.5 6z"/>', download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', share: '<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.1 10.9l7.8-3.8M8.1 13.1l7.8 3.8"/>', pen: '<path d="M15 5l4 4L8.5 19.5 4 20l.5-4.5z"/>', spark: '<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"/>', mandala: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="7.5" r="4.5"/><circle cx="12" cy="16.5" r="4.5"/><circle cx="8.1" cy="9.75" r="4.5"/><circle cx="15.9" cy="9.75" r="4.5"/><circle cx="8.1" cy="14.25" r="4.5"/><circle cx="15.9" cy="14.25" r="4.5"/>' };
const ic = s => String(s).replace(/\[\[(\w+)\]\]/g, (m, k) => (ICP[k] ? `<svg class="sv" viewBox="0 0 24 24" aria-hidden="true">${ICP[k]}</svg>` : ''));

/* ---------- i18n (EN, NL) — prototype-teksten; ch_* zijn eigen/aangepaste sleutels ---------- */
SZ.addT({
  s30h: ['Start your 30-day Journey', 'Start jouw 30-daagse Reis'], s30sub: ['Live your Blueprint, create your goal and stay in alignment.', 'Leef jouw Blueprint, creëer je doel en blijf in alignment.'],
  r1: ['Choose your goal', 'Kies je doel'], r1s: ['Together with the SZINN Companion', 'Samen met de SZINN Companion'], r2: ['My personal plan (30 days)', 'Mijn persoonlijke plan (30 dagen)'], r3: ['Daily guidance from the SZINN Companion', 'Dagelijkse begeleiding door de SZINN Companion'], r4: ['Insights from astrology, numerology and rhythm', 'Inzichten via astrologie, numerologie en ritme'], r5: ['A practice that suits you', 'Praktijkkeuze op maat'], r5s: ['For example breath, meditation, movement', 'Bijvoorbeeld adem, meditatie, beweging'],
  i1: ['Together with the SZINN Companion you choose one goal of your own: something you want to achieve in 30 days, why it matters, and what it makes possible.', 'Samen met de SZINN Companion kies je één eigen doel: iets wat je in 30 dagen wilt bereiken, waarom het belangrijk is, en wat het mogelijk maakt.'],
  i2: ['From your goal and your Blueprint a plan of 30 days is made: four weeks, each with its own theme, step by step.', 'Uit je doel en je Blueprint wordt een plan van 30 dagen gemaakt: vier weken, elk met een eigen thema, stap voor stap.'],
  i3: ['Every morning: how to think, act and feel today. Every evening: one minute to look back. The Companion is there whenever you have a question.', 'Elke ochtend: hoe je vandaag denkt, handelt en voelt. Elke avond: één minuut om terug te kijken. De Companion is er als je een vraag hebt.'],
  i4: ['Each day shows what the moon, your day number and your Blueprint say about today, in plain words and without jargon.', 'Elke dag laat zien wat de maan, je dagnummer en je Blueprint over vandaag zeggen, in gewone woorden en zonder vaktaal.'],
  ch_i5: ['A short guided practice that suits you: breath, meditation or movement.', 'Een korte begeleide oefening die bij je past: adem, meditatie of beweging.'],
  per30: ['€3.69 per 30 days', '€3,69 per 30 dagen'], start_j: ['Start my Journey', 'Start mijn Reis'], ch_pay: ['Pay €3.69 securely via Stripe', 'Betaal €3,69 veilig via Stripe'],
  goal_t: ['My goal', 'Mijn doel'], ch_goal_tx: ['Answer three questions. From your answers and your Blueprint your 30-day plan is made.', 'Beantwoord drie vragen. Uit je antwoorden en je Blueprint wordt je 30-dagenplan gemaakt.'],
  q1: ['What is a measurable outcome you want to create in the next 30 days?', 'Wat is een meetbare uitkomst die je wilt creëren in de komende 30 dagen?'], q2: ['Why is that important to you?', 'Waarom is dat belangrijk voor jou?'], q3: ['And once you have reached your outcome, what does that make possible in your life?', 'En als je je uitkomst hebt bereikt, wat maakt dat dan mogelijk in je leven?'],
  cx_int: ['Your intention, in one sentence you can carry through each day', 'Je intentie, in één zin die je elke dag kunt meedragen'],
  cx_talk_i: ['Talk it through with the Companion first', 'Praat het eerst door met de Companion'], cx_talk_is: ['One or two questions at a time. Then your answers fill in the form below.', 'Eén of twee vragen tegelijk. Daarna vullen je antwoorden het formulier hieronder.'],
  cx_fill: ['Use this for my goal', 'Gebruik dit voor mijn doel'], cx_filled: ['Your answers are in the form. Read them, change what you like, and start when you are ready.', 'Je antwoorden staan in het formulier. Lees ze, pas aan wat je wilt, en begin als je er klaar voor bent.'],
  cx_when: ['You choose when Day 1 starts: it starts when you press the button.', 'Jij kiest wanneer dag 1 begint: dat is als je op de knop drukt.'],
  cx_adj_t: ['Adjust my goal', 'Mijn doel aanpassen'], cx_adj_tx: ['Your goal may change as you go. Keep it about your own part, and small enough to live every day.', 'Je doel mag onderweg veranderen. Houd het bij je eigen aandeel, en klein genoeg om elke dag te leven.'],
  cx_adj_b: ['Talk it through with the Companion', 'Bespreek het met de Companion'], cx_adj_keep: ['Your steps stay as they are until you have talked it through. Your days so far stay too.', 'Je stappen blijven zoals ze zijn tot je het hebt besproken. Je dagen tot nu toe blijven ook.'],
  cx_pend: ['New goal, not yet confirmed', 'Nieuw doel, nog niet bevestigd'], cx_conf: ['Confirm my new goal', 'Bevestig mijn nieuwe doel'], cx_keep: ['Keep my current goal', 'Houd mijn huidige doel'], cx_talk: ['Talk it through', 'Bespreek het'],
  cx_send: ['Send', 'Verstuur'], cx_msg: ['Your answer', 'Jouw antwoord'], cx_thinking: ['The Companion is thinking…', 'De Companion denkt na…'], cx_full: ['This conversation is full.', 'Dit gesprek is vol.'],
  cx_stand_t: ['Talk about where I stand', 'Praat over waar ik sta'], cx_stand_s: ['Three questions, then talk it through', 'Drie vragen, daarna het gesprek'],
  cx_s1: ['Where are you now, compared to day 1?', 'Waar sta je nu, vergeleken met dag 1?'], cx_s2: ['What is working, and what gets in the way?', 'Wat werkt er, en wat zit in de weg?'], cx_s3: ['What do you need for the coming days?', 'Wat heb je nodig voor de komende dagen?'],
  cx_one: ['Answer at least one question.', 'Beantwoord minstens één vraag.'], cx_on: ['Talk with the Companion', 'Praat met de Companion'],
  cx_end_t: ['Look back on your 30 days', 'Kijk terug op je 30 dagen'], cx_end_s: ['Five questions to complete your journey', 'Vijf vragen om je reis af te ronden'],
  cx_e1: ['What did you create, including the result and who you became?', 'Wat heb je gecreëerd, het resultaat én wie je geworden bent?'], cx_e2: ['What did you learn about the place where your old pattern and your growth are tied together?', 'Wat heb je geleerd over de plek waar je oude patroon en je groei aan elkaar vastzitten?'],
  cx_e3: ["What's not finished, and is that okay?", 'Wat is nog niet af, en is dat oké?'], cx_e4: ['Who do you want to thank or acknowledge, including yourself?', 'Wie wil je bedanken of erkennen, jezelf ook?'], cx_e5: ['What will you keep doing from tomorrow?', 'Wat blijf je vanaf morgen doen?'],
  cx_shift_t: ['Feeling stuck? The Shift', 'Vast? De Shift'], cx_shift_s: ['Five small steps for a stuck moment', 'Vijf kleine stappen voor een vastgelopen moment'], cx_shift_x: ['Take them gently, and skip a step if you are already calm.', 'Neem ze rustig, en sla een stap over als je al rustig bent.'],
  cx_sun: ['Sunday: all five scores', 'Zondag: alle vijf cijfers'], cx_sun_err: ['On Sundays all five scores belong to your evening.', 'Op zondag horen alle vijf cijfers bij je avond.'],
  goal_err: ['Fill in at least your goal.', 'Vul in elk geval je doel in.'], start_d1: ['Start Day 1', 'Start dag 1'],
  gm: ['Good morning', 'Goedemorgen'], ge: ['Good evening', 'Goedenavond'], ryw: ['Remember who you are.', 'Remember who you are.'], start_here: ['Start here', 'Start hier'], first_step: ['My first step', 'Mijn eerste stap'], first_tx: ['Get to know your Blueprint and discover how to use it.', 'Leer jouw Blueprint kennen en ontdek hoe je het gaat gebruiken.'],
  journey30: ['My 30-day journey', 'Mijn 30 dagen reis'], ch_t: ['Integrate your Blueprint in 30 days', 'Integreer je Blueprint in 30 dagen'], ch_tx: ['One goal of your own, five minutes a day: a short Morning and Evening, built from your Blueprint.', 'Eén eigen doel, vijf minuten per dag: een korte Ochtend en Avond, opgebouwd uit je Blueprint.'], ch_tip: ['Read your Blueprint first, in your own time. Most people start after about a week.', 'Lees eerst rustig je Blueprint. De meeste mensen starten na ongeveer een week.'], ch_btn: ['Start my 30-day challenge', 'Start mijn 30 dagen challenge'],
  my_bp: ['My Blueprint', 'Mijn Blueprint'], n_disc: ['Discover', 'Ontdek'], companion: ['SZINN Companion', 'SZINN Companion'], n_more: ['More', 'Meer'],
  dayof: ['Day {d} of 30', 'Dag {d} van 30'], ends_on: ['Day 30: {d}', 'Dag 30: {d}'], t_m: ['Morning', 'Ochtend'], t_e: ['Evening', 'Avond'], my_goal: ['My goal', 'Mijn doel'],
  think: ['How to think', 'Hoe te denken'], act: ['How to act', 'Hoe te handelen'], feel: ['How to feel', 'Hoe te voelen'], done_step: ['Done', 'Gedaan'], gd_tap: ['Tap to open', 'Tik om te openen'], gd_close: ['Tap to close', 'Tik om te sluiten'],
  intention: ['My intention for today', 'Mijn intentie voor vandaag'], save_m: ['Save my morning', 'Bewaar mijn ochtend'], start_day: ['Take this into my day', 'Neem dit mee in mijn dag'],
  ground: ['Grounding practice', 'Aardingsoefening'], ins_t: ['Insight of the day', 'Inzicht van vandaag'], go_deeper: ['Go deeper, {n}', 'Ga dieper, {n}'], done_short: ['done', 'gedaan'], prac_done: ['I did it today', 'Ik heb het vandaag gedaan'],
  step_t: ['My step today', 'Mijn stap vandaag'], e_q1: ['Did you take your step today?', 'Heb je vandaag je stap gezet?'], e_q2: ['How aligned did you feel today?', 'Hoe afgestemd voelde je je vandaag?'], e_q3: ['One line about today', 'Eén zin over vandaag'],
  yes: ['Yes', 'Ja'], partly: ['Partly', 'Deels'], notyet: ['Not yet', 'Nog niet'], close_day: ['Close my day', 'Sluit mijn dag af'], moon_now: ['The moon now', 'De maan nu'],
  sleep_t: ['{n}, complete your day<br>with gratitude and joy', '{n}, sluit je dag af<br>met dankbaarheid en vreugde'], sleep_s: ['A short exercise before you fall asleep', 'Een korte oefening voor je in slaap valt'], sleep_end: ['Go to sleep with the feeling<br>that everything is already there.', 'Ga slapen met het gevoel<br>dat alles er al is.'],
  sl_min: ['Tonight: hold the feeling for {m}', 'Vanavond: houd het gevoel {m} vast'], sl_m1: ['1 minute', '1 minuut'], sl_mn: ['{m} minutes', '{m} minuten'],
  my_prog: ['My Progress', 'Mijn voortgang'], my_mandala: ['My Mandala', 'Mijn Mandala'],
  rh_t: ['My Rhythm', 'Mijn Ritme'], rh_sub: ['My 30-day plan for more alignment', 'Mijn 30-dagenplan voor meer alignment'], not_started: ['Your 30 days have not started yet.', 'Je 30 dagen zijn nog niet begonnen.'],
  overview: ['Overview', 'Overzicht'], calendar: ['Calendar', 'Kalender'], insights: ['Insights', 'Inzichten'], ofdays: ['{d} of 30 days', '{d} van 30 dagen'], wdays: ['{a} of {b} days', '{a} van {b} dagen'], you_here: ['you are here', 'hier ben je nu'],
  cal_moon: ['Moon phase', 'Maanstand'], j_morning: ['Morning', 'Ochtend'], j_evening: ['Evening', 'Avond'], cal_tap: ['Tap a day you have done to see what you did.', 'Tik op een dag die je gedaan hebt om te zien wat je deed.'],
  align_n: ['alignment {n}/10', 'alignment {n}/10'], no_note: ['no note', 'geen notitie'], mornings: ['Mornings done', 'Ochtenden gedaan'], evenings: ['Evenings done', 'Avonden gedaan'], steps_t: ['Steps taken', 'Stappen gezet'], avg_al: ['Average alignment', 'Gemiddelde afstemming'], what_did: ['What I have done', 'Wat ik gedaan heb'], nothing_yet: ['Nothing yet. Your first morning will appear here.', 'Nog niets. Je eerste ochtend verschijnt hier.'],
  ms_row: ['My milestones', 'Mijn mijlpalen'], ms_togo1: ['1 more day to your next gift', 'Nog 1 dag tot je volgende cadeau'], ms_togo: ['{n} more days to your next gift', 'Nog {n} dagen tot je volgende cadeau'], ms_all: ['All six gifts opened', 'Alle zes cadeaus geopend'], ch_ms_open: ['Tap a gift to open it', 'Tik op een cadeau om het te openen'],
  ms_reached: ['You reached {n} days!', 'Je hebt {n} dagen gehaald!'], ms_open: ['Open my gift', 'Open mijn cadeau'], ms_gift: ['Your gift', 'Jouw cadeau'], ms_prog: ['{d} of 30 days done · {s} steps taken', '{d} van 30 dagen gedaan · {s} stappen gezet'], ms_close: ['{p}% of the way to your goal', '{p}% van de weg naar je doel'],
  ms_sign: ['I sign this', 'Ik onderteken dit'], ms_signed: ['Signed', 'Ondertekend'], ms_score: ['How close do you feel to your goal now?', 'Hoe dichtbij voel je je doel nu?'], ms_moved: ['What has moved since day 1?', 'Wat is er in beweging gekomen sinds dag 1?'], ms_ans: ['My answer', 'Mijn antwoord'], ms_half_was: ['Halfway you gave yourself a {n}.', 'Halverwege gaf je jezelf een {n}.'],
  ms_ext: ['Extend my goal', 'Mijn doel verlengen'], ms_ext_s: ['Another 30 days with the same goal.', 'Nog 30 dagen met hetzelfde doel.'], ms_new: ['Choose a new goal', 'Een nieuw doel kiezen'], ms_new_s: ['Start again with a new goal.', 'Opnieuw beginnen met een nieuw doel.'],
  save: ['Save', 'Bewaar'], saved: ['Saved', 'Bewaard'], close: ['Close', 'Sluiten'],
  q_lbl: ['My quote of the day', 'Mijn quote van de dag'], q_save: ['Save', 'Opslaan'], q_share: ['Share', 'Delen'], q_saved: ['Image saved', 'Afbeelding opgeslagen'], q_to_day: ['Into my day', 'Mijn dag in'],
  day_sum: ['What I did this day', 'Wat ik deze dag deed'], evening_ref: ['Evening reflection', 'Avondreflectie'],
  ch_loading: ['Loading…', 'Laden…'], ch_day_loading: ['Your day is being written for you. This can take a few seconds.', 'Je dag wordt voor je geschreven. Dat kan een paar seconden duren.'],
  ch_err: ['Something went wrong. Please try again.', 'Er ging iets mis. Probeer het opnieuw.'], ch_retry: ['Try again', 'Opnieuw proberen'], ch_login: ['Please log in again to continue.', 'Log opnieuw in om verder te gaan.'],
  ch_paying: ['To payment…', 'Naar betalen…'], ch_confirming: ['Confirming your payment…', 'Je betaling wordt bevestigd…'], ch_making: ['Your plan is being made…', 'Je plan wordt gemaakt…'], ch_saving: ['Saving…', 'Bewaren…'],
  ch_done_t: ['Your 30 days are complete', 'Je 30 dagen zijn klaar'], ch_done_sub: ['Look back at where you started, and choose how you go on.', 'Kijk terug naar waar je begon, en kies hoe je verdergaat.'], ch_eq: ['Questions for tonight', 'Vragen voor vanavond'],
  tm_t: ["Today's timing", 'De timing van vandaag'], feel_pick: ['Choose your word for today', 'Kies je woord voor vandaag'], do_t: ['When and how long', 'Wanneer en hoe lang'],
  ms_lock: ['This gift opens once you have done {n} days', 'Dit cadeau gaat open als je {n} dagen gedaan hebt'],
  mk1: ['Reading your goal…', 'Je doel wordt gelezen…'], mk2: ['Bringing in your Blueprint…', 'Je Blueprint wordt erbij gepakt…'], mk3: ['Giving your four weeks a theme…', 'Je vier weken krijgen een thema…'], mk4: ['Writing your Day 1…', 'Je dag 1 wordt geschreven…'], mk5: ['Almost ready…', 'Bijna klaar…'],
  tmrw_t: ['Tomorrow', 'Morgen'], km_t: ['Key moments', 'Sleutelmomenten']
});

// Mijlpalen: titel/ondertitel/soort uit het prototype. De cadeautekst komt bij voorkeur van de server
// (milestones[n].text, uit de Coaching Guide van de klant); dit is de algemene terugval.
const MS = {
  5: { t: ['You have begun', 'Je bent begonnen'], g: ['What you already bring', 'Wat je al meebrengt'], x: ['Five days of showing up for yourself. Notice what made you come back each day: that is already yours.', 'Vijf dagen voor jezelf verschenen. Merk op wat je elke dag deed terugkomen: dat is al van jou.'], k: 'note' },
  10: { t: ['A permission for you', 'Een toestemming voor jou'], g: ['Read it aloud, and sign it', 'Lees hem hardop, en onderteken hem'], x: ['I give myself permission to keep going at my own pace.', 'Ik geef mezelf toestemming om in mijn eigen tempo door te gaan.'], k: 'sign' },
  15: { t: ['Halfway', 'Halverwege'], g: ['Your anchor sentence', 'Je ankerzin'], x: ['Look at how far you have come, not at how far there is to go.', 'Kijk naar hoe ver je gekomen bent, niet naar hoe ver het nog is.'], k: 'score' },
  20: { t: ['A question for you', 'Een vraag voor jou'], g: ['Take five minutes for this', 'Neem hier vijf minuten voor'], x: ['What has surprised you most about yourself these twenty days?', 'Wat heeft je deze twintig dagen het meest verrast aan jezelf?'], k: 'ask' },
  25: { t: ['Your soul task', 'Je zielstaak'], g: ['From your Tikkun', 'Uit je Tikkun'], x: ['I trust what I am building, one day at a time.', 'Ik vertrouw op wat ik bouw, dag voor dag.'], k: 'sign' },
  30: { t: ['You did it', 'Je hebt het gedaan'], g: ['Thirty days of you', 'Dertig dagen van jou'], x: ['Look back at where you started, and at who you have become on the way.', 'Kijk terug naar waar je begon, en naar wie je onderweg bent geworden.'], k: 'end' }
};
const WEEKS = [['See the pattern', 'Zie het patroon'], ['See what is possible', 'Zie wat mogelijk is'], ['Move in your direction', 'Beweeg in je richting'], ['Become it', 'Word het']];
const WKTX = [['Recognition. Notice where your old pattern shows up around your goal, without judging it.', 'Herkenning. Merk op waar je oude patroon opduikt rond je doel, zonder oordeel.'], ['Clarity. What does the old pattern give you, and what does it cost you?', 'Helderheid. Wat levert het oude patroon je op, en wat kost het je?'], ['Direction. Small, slightly uncomfortable steps toward your goal. Every attempt counts.', 'Richting. Kleine, net iets spannende stappen naar je doel. Elke poging telt.'], ['Integration. Notice what is becoming natural, and choose what you keep after day 30.', 'Integratie. Merk wat vanzelf begint te gaan, en kies wat je na dag 30 houdt.']];
const MOONN = [['New moon', 'Nieuwe maan'], ['Waxing crescent', 'Wassende sikkel'], ['First quarter', 'Eerste kwartier'], ['Waxing gibbous', 'Wassende maan'], ['Full moon', 'Volle maan'], ['Waning gibbous', 'Afnemende maan'], ['Last quarter', 'Laatste kwartier'], ['Waning crescent', 'Afnemende sikkel']];
const MOONTX = [['The moon is dark. A good moment to begin and set an intention.', 'De maan is donker. Een goed moment om te beginnen en een intentie te zetten.'], ['A thin, growing moon. Take small first steps.', 'Een dunne, groeiende maan. Zet kleine eerste stappen.'], ['Half of the moon is lit and growing. Keep going, also when it feels hard.', 'De helft van de maan is verlicht en groeit. Zet door, ook als het lastig voelt.'], ['The moon is almost full. Fine-tune what you started and trust the process.', 'De maan is bijna vol. Stel bij wat je begon en vertrouw het proces.'], ['The moon is full. See what has grown, and celebrate it.', 'De maan is vol. Zie wat er gegroeid is, en vier het.'], ['The moon is getting smaller again. Share what you have learned.', 'De maan wordt weer kleiner. Deel wat je hebt geleerd.'], ['Half of the moon is lit and shrinking. Let go of what no longer helps you.', 'De helft van de maan is verlicht en neemt af. Laat los wat je niet meer helpt.'], ['A thin, shrinking moon. Rest and look back before something new begins.', 'Een dunne, afnemende maan. Rust en kijk terug voordat er iets nieuws begint.']];
const PRACIMG = { breath: 'coast', meditation: 'g08', movement: 'hills' };
// §8 de Shift, vijf stappen in gewone taal (EN, NL).
const SHIFT = [
  [['Spot the moment', 'What just happened? Where do you feel stuck?'], ['Zie het moment', 'Wat gebeurde er net? Waar voel je je vastzitten?']],
  [['Name the pattern', "What's this about underneath? Fear of looking bad? Losing control? Not knowing? Needing someone's approval?"], ['Benoem het patroon', 'Waar gaat dit onder de oppervlakte over? Angst om af te gaan? Controle verliezen? Niet weten? Iemands goedkeuring nodig hebben?']],
  [['Calm the system', 'Put a hand on your chest and breathe slowly into the heart area, about 5 seconds in and 5 seconds out, for a minute. Recall a moment of real appreciation or care. Or: feet on the floor, shoulders down, one long breath out.'], ['Kalmeer je systeem', 'Leg een hand op je borst en adem rustig naar je hart, ongeveer 5 tellen in en 5 tellen uit, een minuut lang. Denk aan een moment van echte waardering of zorg. Of: voeten op de grond, schouders omlaag, één lange uitademing.']],
  [['Reframe it', 'What could this be teaching you? What would your future self make this mean?'], ['Kijk er anders naar', 'Wat kan dit je leren? Welke betekenis zou je toekomstige zelf hieraan geven?']],
  [['Choose the smallest next experiment', "What's one small, testable thing you could do in the next 24 hours?"], ['Kies het kleinste volgende experiment', 'Wat is één klein ding dat je in de komende 24 uur kunt uitproberen?']],
];
const moon = () => P2(MOONN[moonIdx(new Date())]);
const moonTx = () => P2(MOONTX[moonIdx(new Date())]);
function moonIco(d) {
  const a = moonAge(d) / 29.530588, r = 7, c = 8, k = Math.abs(Math.cos(2 * Math.PI * a)) * r, wax = a < .5;
  let path = '';
  if (!(a < .02 || a > .98)) {
    const outer = wax ? `M${c} ${c - r} A${r} ${r} 0 0 1 ${c} ${c + r}` : `M${c} ${c - r} A${r} ${r} 0 0 0 ${c} ${c + r}`;
    const sweep = (wax ? (a < .25) : (a > .75)) ? (wax ? 0 : 1) : (wax ? 1 : 0);
    path = `<path d="${outer} A${k} ${r} 0 0 ${sweep} ${c} ${c - r}Z" fill="#E8D2A0"/>`;
  }
  return `<svg class="mico" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#2A2118" stroke="#A8884A" stroke-width=".8"/>${path}</svg>`;
}

/* ---------- Staat ---------- */
const S = { st: null, err: null, loadedAt: 0, loading: null, day: {}, dayErr: {}, tab: 'm', rtab: 'ov', busy: '', confirming: false, payErr: '' };
const uid = () => (SZ.me && (SZ.me.id || SZ.me.email)) || '';
const cacheKey = () => 'szinn_ch_' + uid();
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
// Lokale extra's per dag (stap-vinkjes, intentie, oefening, concept-avond) en mijlpaal-antwoorden: alleen cache.
const LK = () => 'szinn_chl_' + uid();
let LOC = null;
const loc = () => (LOC || (LOC = lsGet(LK()) || { d: {}, ms: {} }));
const locDay = n => (loc().d[n] = loc().d[n] || {});
const locMs = n => (loc().ms[n] = loc().ms[n] || {});
const saveLoc = () => lsSet(LK(), loc());

function setState(st) { if (st && typeof st === 'object' && 'status' in st) { S.st = st; S.err = null; S.loadedAt = Date.now(); if (uid()) lsSet(cacheKey(), st); } }
if (uid()) S.st = lsGet(cacheKey());

async function call(path, opt) {
  try { return await SZ.api(path, opt); }
  catch (e) {
    if (e && e.status === 402) { if (S.st) S.st.paid = false; SZ.go('start30'); }
    throw e;
  }
}
const errMsg = e => (e && e.status === 401 ? t('ch_login') : t('ch_err'));

function load(force) {
  if (S.loading) return S.loading;
  if (!force && S.st && Date.now() - S.loadedAt < 30000) return Promise.resolve(S.st);
  S.loading = SZ.api('/api/challenge')
    .then(st => { setState(st); })
    .catch(e => { S.err = e; })
    .finally(() => { S.loading = null; paint(); });
  return S.loading;
}
const dkey = n => n + ':' + L();
function ensureDay(n) {
  if (!n || S.day[dkey(n)] || S.day[dkey(n) + '_p'] || S.dayErr[dkey(n)]) return; // fout: pas opnieuw via 'probeer opnieuw'
  S.day[dkey(n) + '_p'] = 1;
  // 409 direct na het starten: de verse start is nog niet leesbaar (Blobs is eventually
  // consistent). Twee keer opnieuw proberen i.p.v. meteen een foutmelding.
  const get = left => call('/api/challenge/day/' + n + '?lang=' + L())
    .catch(e => { if (e && e.status === 409 && left) return new Promise(r => setTimeout(r, 2000)).then(() => get(left - 1)); throw e; });
  get(2)
    .then(d => { S.day[dkey(n)] = d || {}; })
    .catch(e => { S.dayErr[dkey(n)] = e; })
    .finally(() => { delete S.day[dkey(n) + '_p']; paint(); });
}
const dayData = n => S.day[dkey(n)];

/* ---------- Datum-hulp ---------- */
function dateOf(n) { const s = S.st && S.st.startedAt ? new Date(S.st.startedAt) : new Date(); return new Date(s.getFullYear(), s.getMonth(), s.getDate() + n - 1); }
const loc8 = () => (L() === 'nl' ? 'nl-NL' : 'en-GB');
const dShort = n => dateOf(n).toLocaleDateString(loc8(), { day: 'numeric', month: 'short' }).replace('.', '');
const dLong = n => dateOf(n).toLocaleDateString(loc8(), { day: 'numeric', month: 'long' });
const firstName = () => { const m = SZ.me || {}; return String(m.name || m.firstName || m.first_name || '').trim().split(' ')[0]; };
function tn(k) { const n = esc(firstName()), x = t(k); return n ? x.replace('{n}', n) : x.replace(/\{n\}, ?/, '').replace(/, ?\{n\}/, '').replace(/^./, c => c.toUpperCase()); }
const weekTheme = wi => { const w = S.st && S.st.weeks && S.st.weeks[wi]; return w && w.theme ? esc(w.theme) : P2(WEEKS[wi]); };
const weekIntro = wi => { const w = S.st && S.st.weeks && S.st.weeks[wi]; return w && w.intro ? esc(w.intro) : P2(WKTX[wi]); };
const goalText = () => esc((S.st && S.st.goal && S.st.goal.q1) || '');
const topbar = back => (typeof SZ.topbar === 'function' ? SZ.topbar(back) : '');

/* ---------- Bouwstenen ---------- */
const loadingCard = msg => `<div class="card chload" role="status"><span class="chspin" aria-hidden="true"></span><span>${msg || t('ch_loading')}</span></div>`;
const errorCard = (e, act) => `<div class="card chfail" role="alert"><p>${errMsg(e)}</p><button class="btn dk" data-c="${act || 'retry'}">${t('ch_retry')}</button></div>`;
const page = (img, title, sub, body) => `<div class="light"><div class="hero" style="background-image:url(${IMG(img)})"><div class="topabs">${topbar()}</div><h2 class="t">${title}</h2>${sub ? `<p class="it" style="margin:0">${sub}</p>` : ''}</div><div class="pad">${body}</div></div>`;
const MC = (img, title, sub, attr) => `<button class="mcard" ${attr}><span class="mi" style="background-image:url(${IMG(img)})"><span>[[play]]</span></span><span><b>${title}</b><small>${sub}</small></span></button>`;
const tile = (go, img, icon, label) => `<button class="ptile" data-c="go" data-to="${go}" style="background-image:url(${IMG(img)})">[[${icon}]]<b>${label}</b></button>`;
const vTile = (k, ti, su) => (SZ.vidTile ? SZ.vidTile(k, ti, su) : '');
const compTile = () => `<button class="ptile" data-c="comp" style="background-image:url(${IMG('milky')})">[[spark]]<b>${t('companion')}</b></button>`;

function msRow() {
  const d = (S.st && S.st.doneDays) || 0, nx = nextMilestone(d), ms = (S.st && S.st.milestones) || {};
  const all = MSN.every(n => ms[n] && ms[n].seen);
  return `<div class="msrow"><div class="lbl" style="color:#D9BE86">${t('ms_row')}</div><div class="msd">${MSN.map(n => `<button class="ms ${d >= n ? 'on' : ''}" ${d >= n ? `data-c="ms" data-n="${n}"` : `data-c="mslock" data-n="${n}" aria-disabled="true" title="${t('ms_lock', { n })}"`} aria-label="${d >= n ? n : t('ms_lock', { n })}">${d >= n ? '[[gift]]' : ''}<b>${n}</b></button>`).join('')}</div><div class="note" style="color:#BFAF92" aria-live="polite">${nx ? (nx - d === 1 ? t('ms_togo1') : t('ms_togo', { n: nx - d })) : all ? t('ms_all') : t('ch_ms_open')}</div></div>`;
}

/* ---------- Schermen ---------- */
// Gemeenschappelijke poort: laden/fout/niet betaald/geen doel. Geeft HTML terug of null (= ga door).
function gate() {
  if (S.confirming) return page('starpyr', t('s30h'), '', loadingCard(t('ch_confirming')));
  if (!S.st) return page('welcome', t('journey30'), '', S.err ? errorCard(S.err) : loadingCard());
  if (!S.st.paid || S.st.status === 'none') return invite(); // de doelvragen komen pas na het startscherm (#goal)
  return null;
}

function invite() {
  const h = new Date().getHours(), nm = esc(firstName());
  return `<div class="light"><div class="hero" style="background-image:url(${IMG('welcome')})"><div class="topabs">${topbar()}</div><h2 class="t">${h < 17 ? t('gm') : t('ge')}${nm ? ', ' + nm : ''}</h2><p class="it" style="margin:0">${t('ryw')}</p></div><div class="pad">
   <div class="card"><div class="row" style="align-items:flex-start"><div data-act="vid" data-v="welcome" aria-label="${t('video_t')}" role="button" tabindex="0" style="cursor:pointer;width:80px;height:80px;border-radius:12px;background:url(${IMG('ready')}) center/cover;flex:none;display:flex;align-items:center;justify-content:center"><span style="width:36px;height:36px;border-radius:50%;background:rgba(13,10,7,.6);color:#fff;display:flex;align-items:center;justify-content:center">[[play]]</span></div><div><div class="lbl">${t('start_here')}</div><div style="font-family:var(--serif);font-size:21px">${t('first_step')}</div><div class="note">${t('first_tx')}</div></div></div></div>
   <div class="card" style="background:#FBF1DC;border-color:var(--gold2)"><div class="lbl">${t('journey30')}</div><div style="font-family:var(--serif);font-size:25px;margin:4px 0">${t('ch_t')}</div><p style="margin:0 0 8px">${t('ch_tx')}</p><p class="note" style="margin:0 0 12px">${t('ch_tip')}</p><button class="btn" data-c="go" data-to="start30">${t('ch_btn')} →</button>${S.st && S.st.paid ? '' : `<p class="note c" style="margin:8px 0 0">${t('per30')}</p>`}</div>
   <div class="grid2">${tile('bp', 'pyramid', 'book', t('my_bp'))}${tile('disc', 'nile', 'compass', t('n_disc'))}${compTile()}${tile('more', 'coast', 'menu', t('n_more'))}</div></div></div>`;
}

function start30() {
  const paid = S.st && S.st.paid;
  if (S.confirming || (paid && S.st.status !== 'none')) return gate() || todayScreen();
  const rows = [['i1', 'target', 'r1', 'r1s'], ['i2', 'cal', 'r2'], ['i3', 'chat', 'r3'], ['i4', 'moon', 'r4'], ['ch_i5', 'lotus', 'r5', 'r5s']];
  return `<div class="light full" style="--bg:url(${IMG('starpyr')});--h:560px">${topbar('today')}<div class="pad" style="text-align:center">
   <h1 class="t" style="font-size:36px;margin-top:8px">${t('s30h')}</h1><p class="lead" style="margin:0 0 6px">${t('s30sub')}</p>
   <div class="spc" style="height:150px"></div>
   <button class="btn ghost" style="width:auto;padding:10px 18px;color:#FFF8EC;margin:0 auto 14px" data-act="vid" data-v="challenge">[[play]] ${t('v_ch_b')} →</button>
   <div class="cardc" style="text-align:left">${rows.map(r => `<div class="rw" data-c="info" data-k="${r[0]}" data-r="${r[2]}" role="button" tabindex="0">[[${r[1]}]]<span>${t(r[2])}${r[3] ? `<small>${t(r[3])}</small>` : ''}</span><span class="chev">›</span></div>`).join('')}</div>
   ${paid ? `<button class="btn" style="margin-top:14px" data-c="go" data-to="goal">${t('start_j')} →</button></div></div>` : `<p class="lead" style="font-family:var(--serif);font-size:24px;margin:10px 0">${t('per30')}</p>
   <button class="btn" data-c="pay" ${S.busy === 'pay' ? 'disabled' : ''}>${S.busy === 'pay' ? t('ch_paying') : t('start_j') + ' →'}</button>
   ${S.payErr ? `<div class="err" role="alert">${esc(S.payErr)}</div>` : ''}
   <p class="note" style="color:#BFAF92;margin-top:8px">${t('ch_pay')}</p></div></div>`}`;
}

function goalScreen() {
  const active = S.st && S.st.status === 'active', busy = S.busy === 'goal';
  const g = S.draft || (active ? (S.st.pendingGoal || S.st.goal) : S.st && S.st.goal) || {};
  const lbl = 'style="display:block;text-transform:none;letter-spacing:0;font-size:15px;color:var(--ink)"';
  const field = (q, k) => `<div class="card"><label class="lbl" for="${q}" ${lbl}>${t(k || q)}</label><textarea id="${q}" rows="2" style="margin-top:8px" ${busy ? 'disabled' : ''}>${esc(g[q] || '')}</textarea></div>`;
  const talk = active ? '' : `<button class="card chtalk" data-c="talk" data-m="intake"><span>[[chat]]</span><span><b>${t('cx_talk_i')}</b><small>${t('cx_talk_is')}</small></span><span class="chev">›</span></button>${S.filled ? `<p class="note" role="status">${t('cx_filled')}</p>` : ''}`;
  return `<div class="light"><div class="hero" style="background-image:url(${IMG('olivetree')})"><div class="topabs">${topbar(S.st && S.st.status !== 'none' ? 'today' : 'start30')}</div><h2 class="t">${active ? t('cx_adj_t') : t('goal_t')}</h2></div><div class="pad"><p class="lead" style="color:#E4D6BC;margin:0 0 var(--s2)">${active ? t('cx_adj_tx') : t('ch_goal_tx')}</p>
   ${talk}${field('q1')}${field('q2')}${field('q3')}${field('intention', 'cx_int')}
   <div class="err" id="cherr" role="alert">${S.goalErr || ''}</div>
   ${active ? `<p class="note">${t('cx_adj_keep')}</p>` : `<p class="note">${t('cx_when')}</p>`}
   <button class="btn" data-c="goal" ${busy ? 'disabled' : ''}>${busy ? t('ch_saving') : (active ? t('cx_adj_b') : t('start_d1')) + ' →'}</button>${busy && !active ? loadingCard(`${t('ch_making')}<small id="chmk" style="display:block;margin-top:2px">${t('mk' + Math.min(5, 1 + (S.mkI || 0)))}</small>`) : ''}</div></div>`;
}

function doneScreen() {
  const st = S.st, s = stats(st.days, 30), ms15 = (st.milestones && st.milestones[15]) || {}, sc = ms15.score || locMs(15).sc;
  return `<div class="light full" style="--bg:url(${IMG('starpyr')});--h:470px">${topbar()}<div class="pad">
   <div style="height:110px"></div><div style="font-family:var(--serif);font-size:34px;line-height:1.05;color:#FFF6E6">${t('ch_done_t')}</div><p class="note" style="color:#BFAF92">${t('ch_done_sub')}</p>
   <div class="cardc row rgoal" style="padding:12px 14px"><span style="color:var(--gold2)">[[target]]</span><span style="flex:1"><b>${t('my_goal')}</b><small style="display:block;color:var(--soft)">${goalText()}</small></span></div>
   ${msRow()}
   <div class="grid2"><div class="tile"><b style="font-family:var(--serif);font-size:30px">${s.ev}</b><small>${t('evenings')}</small></div><div class="tile"><b style="font-family:var(--serif);font-size:30px">${s.st}</b><small>${t('steps_t')}</small></div><div class="tile"><b style="font-family:var(--serif);font-size:30px">${s.mo}</b><small>${t('mornings')}</small></div><div class="tile"><b style="font-family:var(--serif);font-size:30px">${s.avg == null ? '–' : s.avg.toFixed(1)}</b><small>${t('avg_al')}</small></div></div>
   ${sc ? `<p class="note">${t('ms_half_was', { n: esc(sc) })}</p>` : ''}
   ${endBtn()}
   <div class="msend" style="margin-top:14px">${resetBtns()}</div>
   <div class="grid2" style="margin-top:14px">${tile('rhythm', 'sundial', 'chart', t('my_prog'))}${tile('bp', 'pyramid', 'book', t('my_bp'))}</div></div></div>`;
}
const endBtn = () => `<button class="card chtalk" data-c="endq"><span>[[spark]]</span><span><b>${t('cx_end_t')}</b><small>${t('cx_end_s')}</small></span><span class="chev">›</span></button>`;
const resetBtns = () => S.busy === 'reset' ? loadingCard(t('ch_saving')) : `<button class="btn" data-c="reset" data-mode="extend"><b>${t('ms_ext')}</b><small>${t('ms_ext_s')}</small></button><button class="btn dk" data-c="reset" data-mode="new"><b>${t('ms_new')}</b><small>${t('ms_new_s')}</small></button>`;

// Sectie S6: q = [ochtend denken, voelen, handelen, doen, avond denken, voelen, morgen, label, bron].
const qOf = d => (Array.isArray(d.q) && d.q.length === 9 ? d.q : [d.think, d.feel, d.act, '', (d.eveningQuestions || [])[0], t('e_q2'), (d.eveningQuestions || [])[1], d.title, '']);
function morningList(n, d) {
  const im = dayImgs(n - 1), l = locDay(n), c = l.c || {}, r = rec(S.st.days, n), md = mDone(r), q = qOf(d);
  const pr = d.practice || {}, prImg = PRACIMG[pr.kind] || 'olive';
  const fw = l.f || (r.morning && r.morning.feel) || '';
  const feels = Array.isArray(d.feels) && d.feels.length ? `<div class="lbl" style="margin:0 16px 6px">${t('feel_pick')}</div><div class="opts chfeel" role="radiogroup" aria-label="${t('feel_pick')}" style="margin:0 16px 10px">${d.feels.map(w => `<button data-c="feelw" data-v="${esc(w)}" data-n="${n}" class="${fw === w ? 'on' : ''}" role="radio" aria-checked="${fw === w}">${esc(w)}</button>`).join('')}</div>` : '';
  const under = { th: '', fe: feels, ac: `${d.step ? `<div class="chstep"><div class="lbl">${t('step_t')}</div><p>${esc(d.step)}</p></div>` : ''}${q[3] ? `<div class="chstep"><div class="lbl">${t('do_t')}</div><p>${esc(q[3])}</p></div>` : ''}` };
  const trio = [['think', 'th', q[0]], ['feel', 'fe', q[1]], ['act', 'ac', q[2]]].map((x, i) => `<div class="card stp ${c[x[1]] ? 'dn' : ''}" style="padding:0;overflow:hidden"><div class="hero" ${c[x[1]] ? 'data-c="peek" role="button" tabindex="0"' : ''} style="height:110px;padding:0 16px 10px;background-image:url(${IMG(im[i])})"><h3 style="margin:0;font-family:var(--serif);font-weight:500;font-size:26px">${t(x[0])}</h3>${c[x[1]] ? `<span class="dnb">[[check]] ${t('done_step')}<i class="o">· ${t('gd_tap')}</i><i class="c">· ${t('gd_close')}</i></span>` : ''}</div><p class="chq" style="margin:12px 16px 10px">${esc(x[2])}</p>${under[x[1]]}<label class="stepchk"><input type="checkbox" data-cstep="${x[1]}" data-n="${n}" ${c[x[1]] ? 'checked' : ''}> ${t('done_step')}</label></div>`).join('');
  const intent = l.i != null ? l.i : ((r.morning && r.morning.intention) || '');
  return `${n === 1 ? vTile('day1', 'v_d1', 'v_d1_s') : ''}${q[7] ? `<div class="mtag">${esc(q[7])}</div>` : d.theme ? `<div class="mtag">${esc(d.theme)}</div>` : ''}<div class="trio">${trio}</div>
   <div class="mdx">${MC(prImg, t('ground'), esc(pr.title || '') + (l.p ? ' · ' + t('done_short') : ''), 'data-c="prac"')}${MC('geo', t('ins_t'), tn('go_deeper') + (d.title ? ' · ' + esc(d.title) : ''), 'data-c="insight"')}</div>
   <div class="card"><label class="lbl" for="intent">${t('intention')}</label><textarea id="intent" data-cin="i" data-n="${n}" rows="2" style="margin-top:6px">${esc(intent)}</textarea></div>
   <div class="mbar"><button class="btn mgo ${md ? 'sv' : ''}" data-c="mdone" style="--mi:url(${IMG('milky')})" ${S.busy === 'mdone' ? 'disabled' : ''}>${S.busy === 'mdone' ? t('ch_saving') : (md ? '[[check]] ' + t('save_m') : '[[sun]] ' + t('start_day')) + ' →'}</button></div>`;
}

// Eén 1-10-schaal; f = 'score' (vital) of de check-sleutel c1..c4.
const scale = (n, f, v, lb) => `<div class="opts msc" role="radiogroup" aria-label="${esc(lb || '')}" style="margin-top:8px">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(x => `<button data-c="ev" data-f="${f}" data-v="${x}" data-n="${n}" class="${+v === x ? 'on' : ''}" role="radio" aria-checked="${+v === x}">${x}</button>`).join('')}</div>`;
function sundayChecks(n, d, ev, dr) {
  if (!d.sunday || !Array.isArray(d.checks)) return '';
  const ck = Object.assign({}, ev.checks, dr.checks);
  return `<div class="card"><div class="lbl">${t('cx_sun')}</div>${d.checks.filter(x => x.key !== 'vital').map(x => `<div style="margin-top:12px"><div style="font-size:15px;color:var(--ink)">${esc(x.q)}</div>${scale(n, x.key, ck[x.key], x.q)}</div>`).join('')}</div>`;
}
function eveningList(n, d) {
  const r = rec(S.st.days, n), ev = r.evening || {}, l = locDay(n), dr = l.e || {}, q = qOf(d);
  const did = dr.did || ev.did, sc = dr.score || ev.score, note = dr.note != null ? dr.note : (ev.note || '');
  const sleep = Array.isArray(d.sleep) ? d.sleep : null, m = Math.min(7, 1 + Math.floor((n - 1) / 4));
  return `<div class="card evtop"><div class="lbl">${t('step_t')}</div><div class="evs">${esc(d.step || d.act || '')}</div></div>
   <div class="card"><div class="lbl">${esc(d.didQ || t('e_q1'))}</div><div class="opts" role="radiogroup" aria-label="${esc(d.didQ || t('e_q1'))}">${[['yes', 'yes'], ['partly', 'partly'], ['no', 'notyet']].map(x => `<button data-c="ev" data-f="did" data-v="${x[0]}" data-n="${n}" class="${did === x[0] ? 'on' : ''}" role="radio" aria-checked="${did === x[0]}">${t(x[1])}</button>`).join('')}</div></div>
   <div class="card"><label class="lbl" for="eline" style="text-transform:none;letter-spacing:0;font-size:15px;color:var(--ink)">${esc(q[4] || t('e_q3'))}</label><textarea id="eline" data-cin="note" data-n="${n}" rows="2" style="margin-top:6px">${esc(note)}</textarea></div>
   <div class="card"><div class="lbl" style="text-transform:none;letter-spacing:0;font-size:15px;color:var(--ink)">${esc(q[5] || t('e_q2'))}</div>${scale(n, 'score', sc, q[5] || t('e_q2'))}</div>
   ${sundayChecks(n, d, ev, dr)}<div class="err" id="everr" role="alert">${S.evErr || ''}</div>
   ${q[6] ? `<div class="card"><div class="lbl">${t('tmrw_t')}</div><p class="chq" style="margin:6px 0 0">${esc(q[6])}</p></div>` : ''}
   <div class="mbar"><button class="btn mgo ${r.evening ? 'sv' : ''}" data-c="edone" style="--mi:url(${IMG('milky')})" ${S.busy === 'edone' ? 'disabled' : ''}>${S.busy === 'edone' ? t('ch_saving') : (r.evening ? '[[check]] ' : '[[moon]] ') + t('close_day') + ' →'}</button></div>
   <div style="height:12px"></div>${MC('milky', t('moon_now') + ': ' + moon(), moonTx(), 'data-c="insight"')}
   <div class="card tmrw"><div class="sleep"><div class="slimg" style="background-image:url(${IMG('milky')})"><span>[[moon]]</span></div><h3 class="slt">${tn('sleep_t')}</h3><div class="note" style="margin-top:4px">${t('sleep_s')}</div>${vTile('evening', 'v_ev', 'v_ev_s')}${sleep ? `<ol class="slsteps">${sleep.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="slmin">${t('sl_min', { m: m === 1 ? t('sl_m1') : t('sl_mn', { m }) })}</div>` : ''}<p>${t('sleep_end')}</p></div></div>`;
}

function todayScreen() {
  const g = gate(); if (g) return g;
  if (S.st.status === 'done') return doneScreen();
  const n = Math.max(1, Math.min(30, S.st.day || 1)), wi = weekIdx(n), w0 = wi * 7 + 1, h = new Date().getHours(), tb = S.tab;
  ensureDay(n);
  const dots = Array.from({ length: 7 }, (_, i) => { const di = w0 + i, q = rec(S.st.days, di); return (i ? `<s class="${di <= n ? 'on' : ''}"></s>` : '') + `<i class="${di === n ? 'now' : (mDone(q) || eDone(q)) && di < n ? 'on' : ''}"></i>`; }).join('');
  const d = dayData(n), de = S.dayErr[dkey(n)];
  const list = d ? (tb === 'e' ? eveningList(n, d) : morningList(n, d)) : de ? errorCard(de, 'dayretry') : loadingCard(t('ch_day_loading'));
  return `<div class="light full" style="--bg:url(${IMG(h < 17 ? 'welcome' : 'world')});--h:470px">${topbar()}<div class="pad">
   <div style="height:110px"></div><div class="row" style="margin-top:6px"><div style="flex:1"><div style="font-family:var(--serif);font-size:34px;line-height:1.05;color:#FFF6E6">${t('dayof', { d: n })}</div><div class="note" style="color:#BFAF92;margin-top:4px">${dLong(n)} · Week ${wi + 1} · ${weekTheme(wi)}</div><div class="note" style="color:#BFAF92">${t('ends_on', { d: dLong(30) })} · ${moonIco(new Date())}${moon()}</div></div><div class="ring2" style="--p:${Math.round(100 * n / 30)}"><b>${n}/30</b></div></div>
   <div class="dots">${dots}</div>
   <div class="seg tseg">${[['m', 'sun', 't_m'], ['e', 'moon', 't_e']].map(x => `<button data-c="tab" data-v="${x[0]}" class="${tb === x[0] ? 'on' : ''}">[[${x[1]}]] ${t(x[2])}</button>`).join('')}</div>
   <div class="cardc row" style="padding:12px 14px"><span style="color:var(--gold2)">[[target]]</span><span style="flex:1"><b>${t('my_goal')}</b><small style="display:block;color:var(--soft)">${goalText()}</small></span><button class="ib" data-c="editgoal" aria-label="${t('goal_t')}" style="color:var(--gold2)">[[pen]]</button></div>
   ${pendCard()}
   <div class="mlist tb-${tb}">${list}</div>
   <div class="chacts">${S.st.canComplete ? endBtn() : ''}<button class="card chtalk" data-c="stand"><span>[[chat]]</span><span><b>${t('cx_stand_t')}</b><small>${t('cx_stand_s')}</small></span><span class="chev">›</span></button><button class="card chtalk" data-c="shift"><span>[[lotus]]</span><span><b>${t('cx_shift_t')}</b><small>${t('cx_shift_s')}</small></span><span class="chev">›</span></button></div>
   <div class="grid2" style="margin-top:14px">${tile('bp', 'pyramid', 'book', t('my_bp'))}${tile('rhythm', 'sundial', 'chart', t('my_prog'))}<a class="ptile" href="/portaal/mandala?from=app" style="background-image:url(${IMG('flower')});text-decoration:none">[[mandala]]<b>${t('my_mandala')} ↗</b></a><a class="ptile" href="/szinn-portal/app/cards.html?lang=${L()}&day=${n}" style="background-image:url(${IMG('milky')});text-decoration:none">[[cardsic]]<b>${t('card_day')} ↗</b></a>${compTile()}<a class="ptile" href="/szinn-portal/app/guide.html?lang=${L()}" style="background-image:url(${IMG('arch')});text-decoration:none">[[book]]<b>${t('coach_guide')} ↗</b></a></div></div></div>`;
}

// §12.2: nieuw doel wacht op het gesprek; stappen en dagen blijven tot bevestiging.
function pendCard() {
  const p = S.st && S.st.pendingGoal; if (!p) return '';
  return `<div class="card chpend"><div class="lbl">${t('cx_pend')}</div><p style="margin:4px 0 6px">${esc(p.q1)}</p><p class="note" style="margin:0 0 10px">${t('cx_adj_keep')}</p><button class="btn" data-c="talk" data-m="goal_change">${t('cx_talk')} →</button><button class="btn dk" style="margin-top:8px" data-c="gcancel">${t('cx_keep')}</button></div>`;
}

// S5: na de weektekst de sleutelmomenten van die week (datum · label).
function kmLine(wi) {
  const w = S.st && S.st.weeks && S.st.weeks[wi], km = (w && w.moments) || [];
  return km.length ? `<p class="note chkm"><b>${t('km_t')}:</b> ${km.map(x => `${dLong(x.n)} · ${esc(x.label)}`).join('; ')}</p>` : '';
}
function rhythmScreen() {
  if (!S.st || !S.st.paid || S.st.status === 'none') {
    const body = !S.st ? (S.err ? errorCard(S.err) : loadingCard()) : `<div class="card"><p>${t('not_started')}</p><button class="btn" data-c="go" data-to="start30">${t('ch_btn')} →</button></div>`;
    return page('hills', t('rh_t'), t('rh_sub'), body);
  }
  const k = Math.max(1, Math.min(30, S.st.day || 1)), days = S.st.days || {}, tab = S.rtab, cw = weekIdx(k), p = Math.round(100 * k / 30);
  let body = '';
  if (tab === 'ov') body = [0, 1, 2, 3].map(wi => { const [a, b] = weekRange(wi), dn = weekDone(days, wi, k), len = b - a + 1; return `<div class="wk2 ${wi === cw ? 'cur' : ''} ${wi < cw ? 'past' : ''}"><div class="wkh"><span>Week ${wi + 1} · <i>${weekTheme(wi)}</i></span><span class="note">${t('wdays', { a: dn, b: len })}</span>${dn === len ? '<span class="ok">[[check]]</span>' : ''}</div><p>${weekIntro(wi)}</p>${kmLine(wi)}<small>${dShort(a)} – ${dShort(b)}${wi === cw ? ' · ' + t('you_here') : ''}</small></div>`; }).join('');
  else if (tab === 'cal') body = `<div class="cal cal2">${Array.from({ length: 30 }, (_, i) => { const n = i + 1, r = rec(days, n), ok = n <= k, tag = ok ? 'button' : 'div'; return `<${tag} ${ok ? `data-c="cday" data-n="${n}"` : ''} class="${cellState(days, n, k)}"><b>${n}</b><em>${dShort(n)}</em><span class="mph">${moonIco(dateOf(n))}</span><span class="mk">${mDone(r) ? '[[sun]]' : ''}${eDone(r) ? '[[moon]]' : ''}</span></${tag}>`; }).join('')}</div><p class="note">${moonIco(new Date(2026, 0, 3))} ${t('cal_moon')} · [[sun]] ${t('j_morning')} · [[moon]] ${t('j_evening')}</p><p class="note">${t('cal_tap')}</p>`;
  else {
    const s = stats(days, k); let rows = '';
    for (let n = k; n >= 1; n--) { const r = rec(days, n); if (!(mDone(r) || eDone(r))) continue; const e = r.evening || {}, txt = e.note || (r.morning && r.morning.intention) || locDay(n).i || ''; rows += `<button class="insrow" data-c="cday" data-n="${n}"><span class="d"><b>${n}</b><small>${dShort(n)}</small></span><span class="tx">${e.did ? `<b>${t(e.did === 'yes' ? 'yes' : e.did === 'partly' ? 'partly' : 'notyet')}</b> · ` : ''}${e.score ? t('align_n', { n: esc(e.score) }) + ' · ' : ''}${esc(txt) || t('no_note')}</span><span class="ar">›</span></button>`; }
    const T = (v, k2) => `<div class="tile"><b style="font-family:var(--serif);font-size:30px">${v}</b><small>${t(k2)}</small></div>`;
    body = `<div class="grid2">${T(s.mo, 'mornings')}${T(s.ev, 'evenings')}${T(s.st, 'steps_t')}${T(s.avg == null ? '–' : s.avg.toFixed(1), 'avg_al')}</div><h3 class="parts" style="text-align:left;font-size:22px;margin:18px 2px 8px">${t('what_did')}</h3>${rows || `<p class="note">${t('nothing_yet')}</p>`}`;
  }
  return page('hills', t('rh_t'), t('rh_sub'), `<div class="tabs">${[['ov', 'overview'], ['cal', 'calendar'], ['ins', 'insights']].map(x => `<button data-c="rtab" data-v="${x[0]}" class="${tab === x[0] ? 'on' : ''}">${t(x[1])}</button>`).join('')}</div>
   <div class="card row"><div class="ring" style="--p:${p}"><b>${p}%</b></div><div style="flex:1"><div style="font-family:var(--serif);font-size:24px">${t('ofdays', { d: k })}</div><div class="note">${dLong(1)} → ${dLong(30)}</div></div></div>
   <div class="card row rgoal"><span style="color:#A8884A">[[target]]</span><div style="flex:1"><div class="lbl">${t('my_goal')}</div><div class="rg">${goalText()}</div></div></div>${msRow()}${body}`);
}

/* ---------- Sheets ---------- */
const sheet = h => SZ.sheet(ic(h));
const closeBtn = (k) => `<button class="btn dk" style="margin-top:var(--s3)" data-c="close">${t(k || 'close')}</button>`;

function msSheet(n) {
  const m = MS[n]; if (!m) return;
  const st = S.st || {}, srv = (st.milestones && st.milestones[n]) || {}, lm = locMs(n), d = st.doneDays || 0, p = Math.round(100 * Math.min(d, 30) / 30);
  const sg = srv.signed || lm.sg, sc = srv.score || lm.sc, ans = srv.answer != null ? srv.answer : (lm.a || ''), x = srv.text ? esc(srv.text) : P2(m.x);
  let body = '';
  if (m.k === 'sign') body = `<button class="btn" data-c="mssign" data-n="${n}">${sg ? '[[check]] ' + t('ms_signed') : t('ms_sign')}</button>`;
  if (m.k === 'score' || m.k === 'end') { const h15 = ((st.milestones && st.milestones[15]) || {}).score || locMs(15).sc; body = `${m.k === 'end' && h15 ? `<p class="note">${t('ms_half_was', { n: esc(h15) })}</p>` : ''}<div class="lbl" style="margin-top:6px">${t('ms_score')}</div><div class="opts msc" role="radiogroup" aria-label="${t('ms_score')}">${Array.from({ length: 10 }, (_, j) => `<button data-c="mssc" data-n="${n}" data-v="${j + 1}" class="${+sc === j + 1 ? 'on' : ''}" role="radio" aria-checked="${+sc === j + 1}">${j + 1}</button>`).join('')}</div><label class="lbl" for="msans" style="display:block;margin-top:12px">${t('ms_moved')}</label><textarea id="msans" rows="3" style="margin-top:6px">${esc(ans)}</textarea><button class="btn" style="margin-top:10px" data-c="mssave" data-n="${n}">${t('save')}</button>`; }
  if (m.k === 'ask') body = `<label class="lbl" for="msans" style="display:block;margin-top:6px">${t('ms_ans')}</label><textarea id="msans" rows="3" style="margin-top:6px">${esc(ans)}</textarea><button class="btn" style="margin-top:10px" data-c="mssave" data-n="${n}">${t('save')}</button>`;
  if (m.k === 'end') body += `<div class="msend">${resetBtns()}</div>`;
  sheet(`<div class="mshero" style="background-image:url(${IMG('starpyr')})"><span class="msgift">[[gift]]</span><div class="lbl" style="color:#E9D3A4">${t('ms_reached', { n })}</div><h3>${P2(m.t)}</h3></div>
   <div class="msbar"><i style="width:${p}%"></i></div><p class="note c" style="margin:6px 0 0">${t('ms_prog', { d, s: stats(st.days, 30).st })} · ${t('ms_close', { p })}</p>
   <div class="cardc" style="margin:14px 0 0"><div class="lbl">${t('ms_gift')} · ${P2(m.g)}</div><p class="msq">${x}</p>${body}</div>${closeBtn()}`);
  setTimeout(celebrate, 250);
}
// Mijlpaal als gezien markeren (server = bron). Optionele velden gaan mee; de backend mag ze negeren.
function msPost(n, extra) {
  const ms = (S.st && (S.st.milestones = S.st.milestones || {})); if (ms) ms[n] = Object.assign({}, ms[n], { seen: true }, extra || {});
  return call('/api/challenge/milestone/' + n + '/seen', { method: 'POST', body: extra || {} }).then(r => { setState(r); }).catch(() => { });
}
function takePending() { const n = pendingMilestone(S.st); if (n) msPost(n); return n; }

function wrapTx(c, tx, w) { const ws = tx.split(' '), ln = []; let l = ''; for (const x of ws) { const tt = l ? l + ' ' + x : x; if (c.measureText(tt).width > w && l) { ln.push(l); l = x; } else l = tt; } ln.push(l); return ln; }
// Quote van de dag als 1080x1350-afbeelding (prototype quoteCanvas); tekst van de server.
async function quoteCanvas(n, q) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  try { await document.fonts.load('italic 60px "Playfair Display"'); await document.fonts.load('400 30px Jost'); } catch (e) { }
  const ld = src => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
  const [bg, lg] = await Promise.all([ld(IMG(dayImgs(n - 1)[0])), ld(LOGO)]);
  x.fillStyle = '#0D0A07'; x.fillRect(0, 0, W, H);
  if (bg) {
    const s = Math.max(W / bg.width, H / bg.height); x.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s);
    try { const id = x.getImageData(0, 0, W, H), d = id.data, br = 1.22, ct = 1.12, sa = 1.22; for (let i = 0; i < d.length; i += 4) { let r = d[i], gg = d[i + 1], bb = d[i + 2]; const l = .299 * r + .587 * gg + .114 * bb; r = l + (r - l) * sa; gg = l + (gg - l) * sa; bb = l + (bb - l) * sa; r = ((r * br - 128) * ct + 128); gg = ((gg * br - 128) * ct + 128); bb = ((bb * br - 128) * ct + 128); d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = gg < 0 ? 0 : gg > 255 ? 255 : gg; d[i + 2] = bb < 0 ? 0 : bb > 255 ? 255 : bb; } x.putImageData(id, 0, 0); } catch (e) { }
    x.save(); x.globalCompositeOperation = 'screen'; const sh = x.createRadialGradient(W * .62, H * .42, 0, W * .62, H * .42, H * .6); sh.addColorStop(0, 'rgba(255,226,170,.38)'); sh.addColorStop(.5, 'rgba(255,214,150,.12)'); sh.addColorStop(1, 'rgba(255,214,150,0)'); x.fillStyle = sh; x.fillRect(0, 0, W, H); x.restore();
  }
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(10,8,5,.42)'); g.addColorStop(.24, 'rgba(10,8,5,.04)'); g.addColorStop(.68, 'rgba(10,8,5,.06)'); g.addColorStop(1, 'rgba(10,8,5,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 18; x.shadowOffsetY = 2;
  if (lg) { const h = 170, w = lg.width * h / lg.height; x.drawImage(lg, (W - w) / 2, 70, w, h); }
  x.fillStyle = '#FFF8EC'; x.font = '500 76px "Playfair Display", Georgia, serif'; const wm = 'SZINN', sp = 22; let tw = 0; for (const ch of wm) tw += x.measureText(ch).width; tw += sp * (wm.length - 1); let cx = W / 2 - tw / 2; x.textAlign = 'left'; for (const ch of wm) { x.fillText(ch, cx, 320); cx += x.measureText(ch).width + sp; } x.textAlign = 'center';
  x.shadowBlur = 0; x.strokeStyle = '#E2C98F'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 60, 370); x.lineTo(W / 2 + 60, 370); x.stroke(); x.shadowBlur = 18;
  x.fillStyle = '#FFFFFF'; let fs = 72; const qq = '“' + q + '”'; x.font = `italic 600 ${fs}px "Playfair Display", Georgia, serif`; let ln = wrapTx(x, qq, W - 170); while (ln.length > 5 && fs > 48) { fs -= 4; x.font = `italic 600 ${fs}px "Playfair Display", Georgia, serif`; ln = wrapTx(x, qq, W - 170); }
  const lh = fs * 1.28, y0 = H * 0.53 - ((ln.length - 1) * lh) / 2; ln.forEach((l, j) => x.fillText(l, W / 2, y0 + j * lh));
  x.shadowBlur = 0; x.strokeStyle = '#E2C98F'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 60, H - 240); x.lineTo(W / 2 + 60, H - 240); x.stroke(); x.shadowBlur = 14;
  x.fillStyle = '#FFF8EC'; x.font = 'italic 44px "Playfair Display", Georgia, serif'; x.fillText('Remember who you are', W / 2, H - 165);
  x.font = '500 32px Jost'; x.fillText('szinn.ai', W / 2, H - 105); return c;
}
let QC = null, QT = '', QN = 0;
async function quoteSheet(n, q, ms) {
  QC = null; QT = q; QN = n;
  sheet(`<div class="lbl c">${t('q_lbl')}</div><div class="qwrap"><img id="chqimg" alt="${esc(q)}"></div>${ms ? `<button class="msban" data-c="ms" data-n="${ms}">[[gift]] ${t('ms_reached', { n: ms })} · ${t('ms_open')} →</button>` : ''}<div class="row" style="gap:10px;margin-top:12px"><button class="btn" style="flex:1" data-c="qsave">[[download]] ${t('q_save')}</button><button class="btn" style="flex:1" data-c="qshare">[[share]] ${t('q_share')}</button></div><button class="btn dk" style="margin-top:10px" data-c="close">${t('q_to_day')} →</button>`);
  try { QC = await quoteCanvas(n, q); const im = document.getElementById('chqimg'); if (im) im.src = QC.toDataURL('image/jpeg', .9); } catch (e) { }
}
const qBlob = () => new Promise((r, j) => (QC ? QC.toBlob(r, 'image/jpeg', .92) : j(new Error('no canvas'))));

function daySheet(n) {
  const d = dayData(n);
  if (!d) {
    const er = S.dayErr[dkey(n)];
    sheet(`<div class="lbl">${t('dayof', { d: n })} · ${dLong(n)}</div>${er ? `<div class="card chfail" role="alert"><p>${errMsg(er)}</p><button class="btn dk" data-c="cday" data-n="${n}">${t('ch_retry')}</button></div>` : loadingCard(t('ch_day_loading'))}${closeBtn()}`);
    if (!er) { S.pendingSheet = n; ensureDay(n); }
    return;
  }
  const r = rec(S.st.days, n), l = locDay(n), c = l.c || {}, e = r.evening || {}, intent = (r.morning && r.morning.intention) || l.i;
  const ok = k => (c[k] ? '<span class="okc">[[check]]</span>' : '');
  sheet(`<div class="lbl">${t('dayof', { d: n })} · ${dLong(n)}</div><h2 class="t" style="margin:4px 0 8px">${t('day_sum')}</h2>${d.theme ? `<div class="mtag" style="color:#7A5C22;background:#F4E7CB;border-color:#C9A96E">${esc(d.theme)}</div>` : ''}
   <div class="sumb"><b>${t('think')} ${ok('th')}</b><p>${esc(d.think)}</p><b>${t('feel')} ${ok('fe')}</b><p>${esc(d.feel)}${(r.morning && r.morning.feel) || l.f ? ' · <b>' + esc((r.morning && r.morning.feel) || l.f) + '</b>' : ''}</p><b>${t('act')} ${ok('ac')}</b><p>${esc(d.act)}${d.step ? '<br>' + esc(d.step) : ''}</p></div>
   ${intent ? `<div class="sumb"><b>${t('intention')}</b><p>${esc(intent)}</p></div>` : ''}
   ${d.practice && d.practice.title ? `<div class="sumb"><b>${t('ground')}</b><p>${esc(d.practice.title)}${l.p ? ' · ' + t('done_short') : ''}</p></div>` : ''}
   ${r.evening ? `<div class="sumb"><b>${t('evening_ref')}</b><p>${e.did ? t('e_q1') + ' <b>' + t(e.did === 'yes' ? 'yes' : e.did === 'partly' ? 'partly' : 'notyet') + '</b><br>' : ''}${e.score ? t('e_q2') + ' <b>' + esc(e.score) + '/10</b><br>' : ''}${e.note ? '"' + esc(e.note) + '"' : ''}</p></div>` : ''}
   ${closeBtn()}`);
}

// Gesprek met de Companion binnen de 30 dagen (intake, goal_change, question, completion).
const TK = { m: '', msgs: [], busy: false, err: '', full: false };
function talkSheet() {
  const extra = TK.m === 'intake' && TK.msgs.some(m => m.role === 'user') ? `<button class="btn" style="margin-top:10px" data-c="tsum" ${TK.busy ? 'disabled' : ''}>${t('cx_fill')} →</button>`
    : TK.m === 'goal_change' ? `<button class="btn" style="margin-top:10px" data-c="gconf" ${TK.busy ? 'disabled' : ''}>${t('cx_conf')}</button><button class="btn dk" style="margin-top:8px" data-c="gcancel">${t('cx_keep')}</button>` : '';
  sheet(`<div class="lbl">${t('companion')}</div><div class="chlog" aria-live="polite">${TK.msgs.map(m => `<p class="chm ${m.role === 'user' ? 'me' : ''}">${esc(m.content)}</p>`).join('')}${TK.busy ? `<p class="chm">${t('cx_thinking')}</p>` : ''}</div>
   ${TK.full ? `<p class="note">${t('cx_full')}</p>` : `<label class="lbl" for="tmsg" style="display:block;margin-top:8px">${t('cx_msg')}</label><textarea id="tmsg" rows="2" style="margin-top:6px" ${TK.busy ? 'disabled' : ''}></textarea><button class="btn" style="margin-top:8px" data-c="tsend" ${TK.busy ? 'disabled' : ''}>${t('cx_send')}</button>`}
   <div class="err" role="alert">${esc(TK.err)}</div>${extra}${closeBtn()}`);
  const lg = document.querySelector('#sheet .chlog'); if (lg && lg.lastElementChild) lg.scrollTop += lg.lastElementChild.getBoundingClientRect().top - lg.getBoundingClientRect().top; // begin van het laatste bericht in beeld
  const ta = document.getElementById('tmsg'); if (ta && ta.focus) ta.focus({ preventScroll: true });
}
async function openTalk(m) {
  Object.assign(TK, { m, msgs: [], busy: true, err: '', full: false }); talkSheet();
  try { const r = await call('/api/challenge/talk?moment=' + m + '&lang=' + L()); TK.msgs = r.messages || []; TK.full = r.turns >= r.max; }
  catch (e) { TK.err = e && e.status === 401 ? t('ch_login') : (e && e.message) || t('ch_err'); }
  TK.busy = false; talkSheet();
}
const fields = (ids) => ids.map(id => ((document.getElementById(id) || {}).value || '').trim());
function standSheet(err) {
  const s0 = (S.st && S.st.stand) || {};
  sheet(`<h2 class="t">${t('cx_stand_t')}</h2>${['cx_s1', 'cx_s2', 'cx_s3'].map((k, i) => `<label class="lbl" for="sa${i + 1}" style="display:block;margin-top:12px;text-transform:none;letter-spacing:0;font-size:15px">${t(k)}</label><textarea id="sa${i + 1}" rows="2" style="margin-top:6px">${esc(s0.n === (S.st && S.st.day) ? s0['a' + (i + 1)] || '' : '')}</textarea>`).join('')}<div class="err" role="alert">${err || ''}</div><button class="btn" style="margin-top:10px" data-c="standgo">${t('cx_on')} →</button>${closeBtn()}`);
}
function endSheet(err) {
  const a = ((S.st && S.st.completion) || {}).answers || [];
  sheet(`<h2 class="t">${t('cx_end_t')}</h2>${['cx_e1', 'cx_e2', 'cx_e3', 'cx_e4', 'cx_e5'].map((k, i) => `<label class="lbl" for="ea${i}" style="display:block;margin-top:12px;text-transform:none;letter-spacing:0;font-size:15px">${t(k)}</label><textarea id="ea${i}" rows="2" style="margin-top:6px">${esc(a[i] || '')}</textarea>`).join('')}<div class="err" role="alert">${err || ''}</div><button class="btn" style="margin-top:10px" data-c="endgo">${t('cx_on')} →</button>${closeBtn()}`);
}
const shiftSheet = () => sheet(`<h2 class="t">${t('cx_shift_t')}</h2><p class="note">${t('cx_shift_x')}</p><ol class="slsteps">${SHIFT.map(x => `<li><b>${P2(x)[0]}</b><br>${P2(x)[1]}</li>`).join('')}</ol><button class="btn" style="margin-top:10px" data-c="talk" data-m="question">${t('cx_on')} →</button>${closeBtn()}`);

function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.getElementById('chfx')) return;
  const c = document.createElement('canvas'); c.id = 'chfx'; c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
  document.body.appendChild(c);
  const W = c.width = innerWidth * 2, H = c.height = innerHeight * 2, x = c.getContext('2d'), cols = ['#E2C68D', '#C9A96E', '#FFF1CF', '#D9BE86', '#B8964F'];
  const P = Array.from({ length: 110 }, () => ({ x: Math.random() * W, y: -Math.random() * H * .6, r: 2 + Math.random() * 5, v: 1.6 + Math.random() * 3.2, w: Math.random() * 6.28, s: Math.random() < .35, c: cols[Math.floor(Math.random() * 5)] }));
  const star = (px, py, r) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * .38 : r * 1.6; x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } x.closePath(); x.fill(); };
  const t0 = performance.now();
  (function f(now) { const e = now - t0; x.clearRect(0, 0, W, H); x.globalAlpha = e > 4200 ? Math.max(0, 1 - (e - 4200) / 1200) : 1; P.forEach(p => { p.y += p.v * 2; p.w += .05; p.x += Math.sin(p.w) * 1.4; x.fillStyle = p.c; if (p.s) star(p.x, p.y, p.r * 1.3); else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.28); x.fill(); } }); if (e < 5400) requestAnimationFrame(f); else c.remove(); })(t0);
}

/* ---------- Registratie + herteken ---------- */
const MINE = ['today', 'rhythm', 'start30', 'goal', 'morning', 'evening'];
const RENDER = {
  today: todayScreen, rhythm: rhythmScreen, start30: start30,
  goal: () => (S.confirming || !S.st || !S.st.paid ? gate() : (S.st.status === 'none' || S.busy === 'goal' || S.goalEdit) ? goalScreen() : todayScreen()),
  morning: () => { S.tab = 'm'; return todayScreen(); },
  evening: () => { S.tab = 'e'; return todayScreen(); }
};
let cur = null;
MINE.forEach(name => {
  SZ.screens[name] = {
    render: p => ic(RENDER[name](p || {})),
    mount(root, p) { cur = { name, root, p: p || {} }; load(); }
  };
});
const curName = () => (location.hash || '').replace(/^#\/?/, '').split(/[/?&]/)[0];
function paint() {
  if (!cur || !cur.root || !cur.root.isConnected || curName() !== cur.name) return;
  const sx = cur.root.scrollTop, wy = window.scrollY;
  cur.root.innerHTML = SZ.screens[cur.name].render(cur.p);
  cur.root.scrollTop = sx; if (window.scrollY !== wy) window.scrollTo(0, wy);
  if (S.pendingSheet && (dayData(S.pendingSheet) || S.dayErr[dkey(S.pendingSheet)])) { const n = S.pendingSheet; S.pendingSheet = 0; daySheet(n); }
}

/* ---------- Acties ---------- */
async function act(el) {
  const c = el.dataset.c, n = +el.dataset.n || 0;
  switch (c) {
    case 'go': return SZ.go(el.dataset.to);
    case 'comp': return typeof SZ.openCompanion === 'function' ? SZ.openCompanion() : SZ.go('more');
    case 'close': return SZ.closeSheet();
    case 'retry': S.err = null; paint(); return load(true);
    case 'dayretry': { const k = (S.st && S.st.day) || 1; delete S.dayErr[dkey(k)]; ensureDay(k); return paint(); }
    case 'tab': S.tab = el.dataset.v; return SZ.go(el.dataset.v === 'e' ? 'evening' : 'morning');
    case 'rtab': S.rtab = el.dataset.v; return paint();
    case 'info': return sheet(`<h2 class="t">${t(el.dataset.r)}</h2><p>${t(el.dataset.k)}</p>${closeBtn()}`);
    case 'peek': return el.closest('.stp').classList.toggle('op');
    case 'ms': return msSheet(n);
    case 'mslock': { const no = el.closest('.msrow').querySelector('.note'); if (no) no.textContent = t('ms_lock', { n }); return; }
    case 'editgoal': S.goalEdit = true; S.draft = null; return SZ.go('goal'); // §12.2: voorstel, server behoudt alles tot bevestiging
    case 'talk': return openTalk(el.dataset.m);
    case 'shift': return shiftSheet();
    case 'stand': return standSheet();
    case 'endq': return endSheet();
    case 'tsend': {
      const ta = document.getElementById('tmsg'), msg = ((ta && ta.value) || '').trim(); if (!msg || TK.busy) return;
      TK.msgs.push({ role: 'user', content: msg }); TK.busy = true; TK.err = ''; talkSheet();
      try { const r = await call('/api/challenge/talk', { method: 'POST', body: { moment: TK.m, message: msg, lang: L() } }); TK.msgs = r.messages || TK.msgs; TK.full = r.turns >= r.max; }
      catch (e) { TK.msgs.pop(); TK.err = e && e.status === 401 ? t('ch_login') : (e && e.message) || t('ch_err'); }
      TK.busy = false; talkSheet(); const ta2 = document.getElementById('tmsg'); if (ta2 && TK.err) ta2.value = msg;
      return;
    }
    case 'tsum': {
      TK.busy = true; talkSheet();
      try { const r = await call('/api/challenge/intake/summary', { method: 'POST', body: { lang: L() } }); S.draft = r.goal || null; S.filled = true; TK.busy = false; SZ.closeSheet(); paint(); }
      catch (e) { TK.busy = false; TK.err = (e && e.message) || t('ch_err'); talkSheet(); }
      return;
    }
    case 'gconf': case 'gcancel': {
      TK.busy = true; if (c === 'gconf') talkSheet();
      try { setState(await call('/api/challenge/goal/' + (c === 'gconf' ? 'confirm' : 'cancel'), { method: 'POST', body: { lang: L() } })); TK.busy = false; S.day = {}; SZ.closeSheet(); SZ.toast(t('saved')); paint(); }
      catch (e) { TK.busy = false; TK.err = (e && e.message) || t('ch_err'); talkSheet(); }
      return;
    }
    case 'standgo': {
      const [a1, a2, a3] = fields(['sa1', 'sa2', 'sa3']); if (!a1 && !a2 && !a3) return standSheet(t('cx_one'));
      try { setState(await call('/api/challenge/stand', { method: 'POST', body: { a1, a2, a3, lang: L() } })); return openTalk('question'); }
      catch (e) { return standSheet(esc((e && e.message) || t('ch_err'))); }
    }
    case 'endgo': {
      const answers = fields(['ea0', 'ea1', 'ea2', 'ea3', 'ea4']); if (!answers.some(Boolean)) return endSheet(t('cx_one'));
      try { setState(await call('/api/challenge/complete', { method: 'POST', body: { answers, lang: L() } })); return openTalk('completion'); }
      catch (e) { return endSheet(esc((e && e.message) || t('ch_err'))); }
    }
    case 'cday': delete S.dayErr[dkey(n)]; return daySheet(n);
    case 'pay': {
      S.busy = 'pay'; S.payErr = ''; paint();
      try { const r = await SZ.api('/api/subscription/checkout', { method: 'POST', body: { return: '/app' } }); if (r && r.url) { location.href = r.url; return; } throw new Error(''); }
      catch (e) {
        S.busy = '';
        if (e && e.status === 400) { await load(true); if (S.st && S.st.paid) return SZ.go('goal'); } // al een abonnement
        S.payErr = e && e.status === 401 ? t('ch_login') : (e && e.message) || t('ch_err'); paint();
      }
      return;
    }
    case 'goal': {
      const v = id => ((document.getElementById(id) || {}).value || '').trim(), g = { q1: v('q1'), q2: v('q2'), q3: v('q3'), intention: v('intention') };
      if (!g.q1) { S.goalErr = t('goal_err'); const e = document.getElementById('cherr'); if (e) e.textContent = S.goalErr; return; }
      let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { }
      S.goalErr = ''; S.busy = 'goal'; S.draft = g; const fresh = !S.st || S.st.status !== 'active'; S.mkI = 0; paint();
      // Plan maken duurt ~8 s: voortgangstekst in beeld en elke 2 s een stap verder.
      const mk = () => document.getElementById('chmk'); if (mk()) mk().closest('.chload').scrollIntoView({ block: 'center', behavior: 'smooth' });
      const mkT = setInterval(() => { S.mkI = Math.min(4, (S.mkI || 0) + 1); if (mk()) mk().textContent = t('mk' + (S.mkI + 1)); }, 2000);
      try {
        setState(await call('/api/challenge/goal', { method: 'POST', body: Object.assign({ lang: L(), tz }, g) })); clearInterval(mkT); S.busy = ''; S.goalEdit = false; S.draft = null; S.filled = false;
        if (fresh) { S.day = {}; LOC = { d: {}, ms: {} }; saveLoc(); S.tab = 'm'; SZ.go('morning'); } else { SZ.go('today'); openTalk('goal_change'); }
      }
      catch (e) { clearInterval(mkT); S.busy = ''; S.goalErr = esc(e && e.status === 401 ? t('ch_login') : (e && e.message) || t('ch_err')); paint(); }
      return;
    }
    case 'ev': { const k = +el.dataset.n, l = locDay(k), f = el.dataset.f; l.e = l.e || {}; if (/^c\d$/.test(f)) { l.e.checks = l.e.checks || {}; l.e.checks[f] = +el.dataset.v; } else l.e[f] = f === 'score' ? +el.dataset.v : el.dataset.v; saveLoc(); el.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); }); return; }
    case 'feelw': { const l = locDay(+el.dataset.n); l.f = el.dataset.v; saveLoc(); el.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); }); return; }
    case 'mdone': case 'edone': {
      const k = (S.st && S.st.day) || 1, l = locDay(k), d = dayData(k) || {};
      const ev0 = rec(S.st.days, k).evening || {}, le = l.e || {};
      const body = c === 'mdone' ? { part: 'morning', intention: l.i || '', feel: l.f || '', steps: l.c || {}, practice: !!l.p } : { part: 'evening', did: le.did || ev0.did || null, score: le.score || ev0.score || null, note: le.note != null ? le.note : (ev0.note || '') };
      if (c === 'edone') {
        const ck = Object.assign({}, ev0.checks, le.checks); if (body.score) ck.vital = body.score;
        if (Object.keys(ck).length) body.checks = ck;
        if (d.sunday && ['c1', 'c2', 'c3', 'c4', 'vital'].some(x => !ck[x])) { S.evErr = t('cx_sun_err'); const e = document.getElementById('everr'); if (e) e.textContent = S.evErr; return; }
        S.evErr = '';
      }
      S.busy = c; paint();
      try {
        setState(await call('/api/challenge/day/' + k, { method: 'POST', body }));
        S.busy = ''; if (c === 'edone') delete l.e; saveLoc(); paint();
        const ms = takePending();
        if (c === 'mdone') { if (cur && cur.root) cur.root.scrollTop = 0; if (d.quote) quoteSheet(k, d.quote, ms); else { SZ.toast(t('saved')); if (ms) msSheet(ms); } }
        else { SZ.toast(t('saved')); if (ms) msSheet(ms); }
      } catch (e) { S.busy = ''; paint(); if (e && e.status !== 402) SZ.toast(errMsg(e)); }
      return;
    }
    case 'prac': {
      const k = (S.st && S.st.day) || 1, pr = (dayData(k) || {}).practice || {}, l = locDay(k);
      return sheet(`<div class="hero" style="height:180px;border-radius:16px;background-image:url(${IMG(PRACIMG[pr.kind] || 'olive')})"><h3 style="margin:0;font-family:var(--serif);font-weight:500;font-size:26px">${esc(pr.title || t('ground'))}</h3></div><div class="lbl" style="margin-top:12px">${t('ground')}</div><p style="font-size:17px">${esc(pr.text || '')}</p><button class="btn" style="margin-bottom:10px" data-c="pracdone">${l.p ? t('done_short') : t('prac_done')}</button>${closeBtn()}`);
    }
    case 'pracdone': { const k = (S.st && S.st.day) || 1; locDay(k).p = 1; saveLoc(); SZ.closeSheet(); SZ.toast(t('saved')); return paint(); }
    case 'insight': {
      const k = (S.st && S.st.day) || 1, d = dayData(k) || {};
      return sheet(`<div class="hero" style="height:160px;border-radius:16px;background-image:url(${IMG('geo')})"><h3 style="margin:0;font-family:var(--serif);font-weight:500;font-size:26px">${t('ins_t')}</h3></div><div class="lbl" style="margin-top:12px">${tn('go_deeper')}${d.theme ? ' · ' + esc(d.theme) : ''}</div>${d.title ? `<h3 class="t" style="margin:6px 0">${esc(d.title)}</h3>` : ''}${d.intro ? `<p>${esc(d.intro)}</p>` : ''}${d.timing && d.timing.label ? `<div class="sumb"><b>${t('tm_t')}</b><p>${esc(d.timing.label)}${d.timing.src ? `<br><small class="note">${esc(d.timing.src)}</small>` : ''}</p></div>` : ''}<p><b>${moonIco(new Date())} ${t('moon_now')}: ${moon()}</b>. ${moonTx()}</p>${closeBtn()}`);
    }
    case 'mssign': { locMs(n).sg = 1; saveLoc(); msPost(n, { signed: true }); el.innerHTML = ic('[[check]] ' + t('ms_signed')); return SZ.toast(t('saved')); }
    case 'mssc': { locMs(n).sc = +el.dataset.v; saveLoc(); el.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); }); return; }
    case 'mssave': { const ta = document.getElementById('msans'), lm = locMs(n); if (ta) lm.a = ta.value; saveLoc(); msPost(n, { score: lm.sc || null, answer: lm.a || '' }); return SZ.toast(t('saved')); }
    case 'reset': {
      const mode = el.dataset.mode; S.busy = 'reset'; paint();
      try { setState(await call('/api/challenge/reset', { method: 'POST', body: { mode } })); S.busy = ''; S.day = {}; LOC = { d: {}, ms: {} }; saveLoc(); SZ.closeSheet(); S.tab = 'm'; SZ.go(mode === 'new' ? 'goal' : 'morning'); }
      catch (e) { S.busy = ''; paint(); if (e && e.status !== 402) SZ.toast(errMsg(e)); }
      return;
    }
    case 'qsave': {
      try { const b = await qBlob(), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = 'SZINN-quote-day-' + QN + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); SZ.toast(t('q_saved')); } catch (e) { }
      return;
    }
    case 'qshare': {
      try {
        const b = await qBlob(), f = new File([b], 'SZINN-quote.jpg', { type: 'image/jpeg' }), text = '“' + QT + '” · szinn.ai';
        if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text });
        else if (navigator.share) await navigator.share({ text, url: 'https://szinn.ai' });
        else { const s = document.querySelector('[data-c=qsave]'); if (s) s.click(); }
      } catch (e) { }
      return;
    }
  }
}
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-c]'); if (!el) return; e.preventDefault(); act(el); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-c][role=button]')) { e.preventDefault(); act(e.target); } });
// Radiogroepen (schalen, voelwoorden, ja/deels/nog niet): pijltjes kiezen de volgende/vorige.
document.addEventListener('keydown', e => {
  const g = /^Arrow/.test(e.key) && e.target.closest && e.target.closest('[role=radiogroup]'); if (!g) return;
  const bs = [...g.querySelectorAll('[role=radio]')], i = bs.indexOf(e.target), nx = bs[(i + (/Right|Down/.test(e.key) ? 1 : -1) + bs.length) % bs.length];
  if (i < 0 || !nx) return; e.preventDefault(); nx.focus(); nx.click();
});
document.addEventListener('change', e => {
  const x = e.target; if (!x.dataset || !x.dataset.cstep) return;
  const l = locDay(+x.dataset.n); l.c = l.c || {}; l.c[x.dataset.cstep] = x.checked; saveLoc(); paint();
});
document.addEventListener('input', e => {
  const x = e.target; if (!x.dataset || !x.dataset.cin) return;
  const l = locDay(+x.dataset.n);
  if (x.dataset.cin === 'i') l.i = x.value; else { l.e = l.e || {}; l.e.note = x.value; }
  saveLoc();
});

/* ---------- Terug van Stripe (?sub_session=…) ---------- */
const sid = new URLSearchParams(location.search).get('sub_session');
if (sid) {
  S.confirming = true;
  history.replaceState(null, '', location.pathname + '#goal');
  SZ.api('/api/subscription/confirm', { method: 'POST', body: { session_id: sid } })
    .catch(e => { S.payErr = (e && e.message) || t('ch_err'); })
    .finally(async () => {
      S.confirming = false;
      try { if (SZ.refreshMe) await SZ.refreshMe(); } catch (e) { }
      await load(true);
      SZ.go(S.st && S.st.paid ? (S.st.status === 'none' ? 'goal' : 'today') : 'start30');
    });
}

// App 's nachts open laten staan: bij terugkomen verse staat, anders gaat opslaan naar de dag van gisteren.
document.addEventListener('visibilitychange', () => { if (!document.hidden && cur && SZ.me) load(true); });

// Als de schil al een van onze schermen toonde vóór dit script laadde: opnieuw tonen.
// Pas als de schil al ingelogd is: anders stuurt de router een koude deep-link (#rhythm) naar #land.
if (SZ.me && MINE.includes(curName())) SZ.go(curName());
})();
