'use strict';
// "30 dagen"-coaching: één eigen doel, 4 weekthema's (de arc Herkenning, Helderheid,
// Richting, Integratie) en per dag een Ochtend en Avond in het formaat van Sectie S6:
// q = [ochtend denken, voelen, handelen, doen, avond denken, voelen, vooruitblik, label, bron].
// De timing per dag (S2) is deterministisch (lib/challenge-timing.js); de AI schrijft per
// timing één set van acht regels (S3) in EN én NL tegelijk (S7: exacte tegenhangers),
// gecachet per klant, plus per dag de stap uit het plan. Gedeeld door api.js (Netlify
// Blobs) en server.js (SQLite): beide backends roepen alleen registerChallengeRoutes aan
// met hun eigen auth/betaald/opslag. Staat per gebruiker in `user.challenge`.
//
// De Companion-systeemprompt (lib/companion-prompt.js) gaat letterlijk mee in elke
// 30-dagen-AI-call en in de Companion tijdens de 30 dagen; de §2-variabelen vult
// promptVars. Gesprekken (intake, doel aanpassen, waar ik sta, dag 30) lopen via
// /api/challenge/talk en vallen zonder AI terug op het script uit lib/challenge-coach.js.
//
// AI via de snelle companion-route (Gemini Flash-Lite); elke call blijft ruim
// onder de 10s van Netlify. Een AI-fout geeft altijd een vaste fallbacktekst.

const { companionSystem } = require('./daily-reading');
const { SIGNS_NL, SIGN_EN } = require('./astro');
const TM = require('./challenge-timing');
const CO = require('./challenge-coach');

const LEN = 30;
const MILESTONES = [5, 10, 15, 20, 25, 30];
const AI_TIMEOUT_MS = 7000; // + DB/Blobs blijft onder de 10s van Netlify
const MAX_TALK_TURNS = 20;  // berichten van de klant per gesprek (kostenplafond)
const CHECK_KEYS = ['c1', 'c2', 'c3', 'c4', 'vital'];

// ── Pure logica ───────────────────────────────────────────────────────────────
// Dagnummer sinds start in de tijdzone van de klant (anders Europe/Amsterdam), ongeklemd.
function rawDay(startedAt, now = new Date(), tz) {
  if (!startedAt) return 0;
  const z = TM.validTz(tz);
  const a = Date.parse(TM.ymdIn(new Date(startedAt), z));
  const b = Date.parse(TM.ymdIn(now, z));
  return Math.round((b - a) / 86400000) + 1;
}
const dayNumber = (startedAt, now, tz) => Math.max(1, Math.min(LEN, rawDay(startedAt, now, tz)));
const weekOf = n => Math.min(4, Math.floor((n - 1) / 7) + 1);
const dayOf = (ch, now) => dayNumber(ch.startedAt, now, ch.tz);

function doneDays(days = {}) {
  return Object.values(days).filter(d => d && ((d.morning && d.morning.done) || d.evening)).length;
}
function stepsDone(days = {}) {
  return Object.values(days).filter(d => d && d.evening && d.evening.did === 'yes').length;
}
const nextMilestone = done => MILESTONES.find(m => m > done) || null;
const lived = d => !!(d && ((d.morning && d.morning.done) || d.evening));

function statusOf(ch, now) {
  if (!ch || !ch.startedAt || ch.status === 'none') return 'none';
  const r = rawDay(ch.startedAt, now, ch.tz);
  return (r > LEN || (r === LEN && ch.days?.[LEN]?.evening)) ? 'done' : 'active';
}

const emptyGoal = () => ({ q1: '', q2: '', q3: '', intention: '' });
const emptyChallenge = () => ({ status: 'none', startedAt: null, lang: null, tz: null,
  goal: emptyGoal(), weeks: [], days: {}, content: {}, milestones: {}, history: [],
  ui: null, qset: {}, qkeys: null, intake: null, talks: {}, pendingGoal: null, prevGoal: null,
  goalChanges: 0, stand: [], completion: null });

// S5: sleutelmomenten van een week, met datum en label (label uit de set als die er is).
function momentsOf(ch, wi) {
  if (!Array.isArray(ch.qkeys) || ch.qkeys.length !== LEN) return [];
  const lang = ch.lang || 'nl', sets = (ch.qset && ch.qset[lang]) || {};
  return TM.keyMoments(ch.qkeys, wi).map(k => ({ n: k.n, date: k.date, key: k.key, label: (sets[k.key] && sets[k.key].label) || fallbackLabel(k.key, lang) }));
}

// Publieke vorm (GET /api/challenge); content, gesprekken en samenvatting blijven intern.
function view(ch, paid, now = new Date()) {
  ch = ch || emptyChallenge();
  const status = statusOf(ch, now);
  const done = doneDays(ch.days);
  const milestones = {};
  const gift = CO.milestoneTexts(ch.guide, ch.lang || 'nl'); // cadeautekst uit de eigen Coaching Guide
  for (const m of MILESTONES) if (done >= m) milestones[m] = { seen: !!ch.milestones?.[m]?.seen, ...(gift[m] ? { text: gift[m] } : {}) };
  const days = {};
  for (const [k, d] of Object.entries(ch.days || {})) days[k] = { morning: d.morning || null, evening: d.evening || null };
  const day = status === 'none' ? 0 : dayOf(ch, now);
  return {
    paid: !!paid, status,
    startedAt: status === 'none' ? null : ch.startedAt,
    day, tz: ch.tz || null,
    goal: { ...emptyGoal(), ...(ch.goal || {}) },
    pendingGoal: ch.pendingGoal ? { ...emptyGoal(), ...ch.pendingGoal } : null,
    intake: { done: !!(ch.intake && ch.intake.summary) },
    stand: (ch.stand || []).slice(-1)[0] || null,
    completion: ch.completion || null,
    canComplete: status === 'done' || day >= LEN - 1,
    weeks: (ch.weeks || []).map((w, i) => ({ ...w, moments: momentsOf(ch, i) })), days,
    doneDays: done, stepsDone: stepsDone(ch.days), milestones, nextMilestone: nextMilestone(done),
  };
}

// ── Modeloutput ───────────────────────────────────────────────────────────────
// Tolerant: object, of tekst met ```json-hekken/tekst eromheen.
function parseJSON(x) {
  if (x && typeof x === 'object') return x;
  const s = String(x || '').replace(/```(?:json)?/gi, '');
  const i = s.indexOf('{'), j = s.lastIndexOf('}');
  if (i < 0 || j <= i) throw new Error('geen JSON in modeloutput');
  return JSON.parse(s.slice(i, j + 1));
}
const str = (v, max = 900) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// ── Fallbacks ─────────────────────────────────────────────────────────────────
// Weekthema's volgen de arc uit de Companion-systeemprompt (§6).
const WEEKS_FB = {
  en: [['See the pattern', 'Recognition. Notice where your old pattern shows up around your goal, without judging it. Noticing is the win this week.'],
    ['See what is possible', 'Clarity. What does the old pattern give you, and what does it cost you? Live a little from the version of you who has already reached your goal.'],
    ['Move in your direction', 'Direction. Small, slightly uncomfortable steps toward your goal, clear asks and clear promises. Every attempt counts.'],
    ['Become it', 'Integration. Notice what is becoming natural, and choose what you keep after day 30.']],
  nl: [['Zie het patroon', 'Herkenning. Merk op waar je oude patroon opduikt rond je doel, zonder oordeel. Opmerken is deze week de winst.'],
    ['Zie wat mogelijk is', 'Helderheid. Wat levert het oude patroon je op, en wat kost het je? Leef een beetje vanuit de versie van jou die je doel al bereikt heeft.'],
    ['Beweeg in je richting', 'Richting. Kleine, net iets spannende stappen naar je doel, helder vragen en helder beloven. Elke poging telt.'],
    ['Word het', 'Integratie. Merk wat vanzelf begint te gaan, en kies wat je na dag 30 houdt.']],
};
const fallbackWeeks = lang => WEEKS_FB[lang].map(([theme, intro], i) => ({ n: i + 1, theme, intro }));

// Neutrale affirmaties voor elke klant (alleen als de AI faalt); niets uit een persoonlijk deck.
const QUOTES = [
  ['I take one small step, and that counts.', 'Ik zet één kleine stap, en dat telt.'],
  ['I notice my old pattern, and I choose again.', 'Ik merk mijn oude patroon op, en ik kies opnieuw.'],
  ['I move at my own pace, in my own direction.', 'Ik beweeg in mijn eigen tempo, in mijn eigen richting.'],
  ['What I do today is enough for today.', 'Wat ik vandaag doe, is genoeg voor vandaag.'],
  ['I can feel unsure and still take my step.', 'Ik mag twijfelen en toch mijn stap zetten.'],
  ['I own my part, and I let the rest be.', 'Ik neem mijn eigen aandeel, en de rest laat ik.'],
  ['I remember who I am.', 'Ik herinner me wie ik ben.'],
];
const PRACTICES = {
  en: [['breath', 'Three slow breaths', 'Sit or stand, feet on the floor. Breathe in for four counts, out for six. Three times. Notice where your body softens.'],
    ['meditation', 'One quiet minute', 'Close your eyes for one minute. Let thoughts pass like clouds and come back to your breath each time you drift.'],
    ['movement', 'Shake it loose', 'Stand up and gently shake your hands, arms and legs for thirty seconds. Then stand still and feel what is moving.']],
  nl: [['breath', 'Drie langzame ademhalingen', 'Ga zitten of staan, voeten op de grond. Adem vier tellen in, zes tellen uit. Drie keer. Merk waar je lijf zachter wordt.'],
    ['meditation', 'Eén stille minuut', 'Sluit een minuut je ogen. Laat gedachten voorbijdrijven als wolken en kom steeds terug bij je adem.'],
    ['movement', 'Schud het los', 'Sta op en schud dertig seconden zachtjes je handen, armen en benen los. Sta daarna stil en voel wat er beweegt.']],
};

// Vaste klant-UI (S1.2): drie voelwoorden, de vaste ja/nee-avondvraag, de vier extra
// check-ins (ui.checks) en als laatste de 1-10 check-in `vital`. EN en NL zijn tegenhangers.
const UI_FB = {
  en: { feels: ['calm', 'clear', 'light'], didQ: 'Did I take my step today?', vitalQ: 'How aligned did I feel today?',
    checks: ['How much of what I did today was truly my own choice?', 'How close did I come to my step today?', 'How focused was I on my goal today?', 'How well did I look after my energy today?'] },
  nl: { feels: ['rustig', 'helder', 'licht'], didQ: 'Heb ik vandaag mijn stap gezet?', vitalQ: 'Hoe afgestemd voelde ik me vandaag?',
    checks: ['Hoeveel van wat ik vandaag deed, was echt mijn eigen keuze?', 'Hoe dicht kwam ik vandaag bij mijn stap?', 'Hoe gefocust was ik vandaag op mijn doel?', 'Hoe goed zorgde ik vandaag voor mijn energie?'] },
};
// UI voor een taal: tweetalige opslag (nieuw), of de oude eentalige vorm alleen in zijn eigen taal.
function uiFor(ch, lang) {
  const u = ch && ch.ui;
  if (u && u.en && u.nl) return u[lang];
  if (u && u.feels && ch.lang === lang) return { ...UI_FB[lang], ...u, checks: Array.isArray(u.checks) && u.checks.length === 4 ? u.checks : UI_FB[lang].checks };
  return UI_FB[lang];
}
const checksOf = ui => [...ui.checks.map((q, i) => ({ key: CHECK_KEYS[i], q })), { key: 'vital', q: ui.vitalQ }];

// ── Sectie S: timings, vaste uitzonderingen en de controles van S7 ───────────
// Waar elke timing over gaat (S2), als zinsdeel voor label en vooruitblik.
const ABOUT = {
  day30: ['looking back on where you stand now', 'terugkijken op waar je nu staat'],
  newmoon: ['setting the intention for your goal', 'de intentie zetten voor je doel'],
  fullmoon: ['an honest look at where you stand', 'een eerlijke blik op waar je staat'],
  station: ['letting a stuck decision land', 'een vastzittende beslissing laten landen'],
  chiron: ['your worth without proof', 'je waarde zonder bewijs'],
  pd1: ['beginning', 'beginnen'], pd3: ['a light, playful step', 'een lichte, speelse stap'], pd4: ['building structure', 'structuur bouwen'],
  pd7: ['reflecting and listening inward', 'reflecteren en naar binnen luisteren'], pd8: ['deciding on your own authority', 'beslissen vanuit je eigen gezag'],
  pd9: ['closing and letting go', 'afronden en loslaten'], pd11: ['trusting your own feeling', 'je eigen gevoel vertrouwen'],
  pd22: ['building what lasts', 'bouwen wat blijft'], pd33: ['caring with an open heart', 'zorgen met een open hart'],
  nn: ['a first step in your own direction', 'een eerste stap in je eigen richting'], sn: ['noticing the old pattern', 'het oude patroon opmerken'],
  pd2: ['listening and attuning', 'luisteren en afstemmen'], pd5: ['trying something different', 'iets anders proberen'],
  pd6: ['caring, and receiving care', 'zorgen, en zorg ontvangen'], gen: ['one small step', 'één kleine stap'],
};
const LABEL_HEAD = { day30: ['Day 30', 'Dag 30'], newmoon: ['New Moon', 'Nieuwe Maan'], fullmoon: ['Full Moon', 'Volle Maan'] };
const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
function fallbackLabel(key, lang) {
  const i = lang === 'en' ? 0 : 1, a = ABOUT[key][i], pd = /^pd(\d+)$/.exec(key);
  if (pd) return lang === 'en' ? `${/^(8|11)$/.test(pd[1]) ? 'An' : 'A'} ${pd[1]} day: ${a}` : `Een ${pd[1]}-dag: ${a}`;
  return LABEL_HEAD[key] ? `${LABEL_HEAD[key][i]}: ${a}` : cap(a);
}
const FIXED = {
  D1: ['Day 1 of 30. What does your goal look like when it is done?', 'Dag 1 van 30. Hoe ziet je doel eruit als het af is?'],
  D1E: ['Day 1 done. What became clearer today about your goal when it is done?', 'Dag 1 zit erop. Wat werd vandaag duidelijker over je doel als het af is?'],
  SUN: ['Weekly review: what has moved on your goal since your last review, or since Day 1?', 'Weekoverzicht: wat is er bewogen in je doel sinds je vorige overzicht, of sinds dag 1?'],
  P30: ['Tomorrow is Day 30. What do you most want to look back on?', 'Morgen is dag 30. Waar wil je het liefst op terugkijken?'],
  END: ['What do you take with you from these 30 days?', 'Wat neem je mee uit deze 30 dagen?'],
  GEN: ['What is one thing you will carry into tomorrow?', 'Wat is één ding dat je meeneemt naar morgen?'],
};
const SET_FIELDS = ['label', 'mThink', 'mFeel', 'mAct', 'mDo', 'eThink', 'eFeel', 'preview'];
const GOAL_FIELDS = ['mThink', 'mAct', 'eThink']; // S3/S4: Think en Act noemen het doel
function fallbackSet(key, lang, ui) {
  const en = lang === 'en', a = ABOUT[key][en ? 0 : 1];
  return {
    label: fallbackLabel(key, lang),
    mThink: en ? 'What do you tell yourself about your goal today?' : 'Wat vertel je jezelf vandaag over je doel?',
    mFeel: en ? 'How do you want to feel today?' : 'Hoe wil je je vandaag voelen?',
    mAct: en ? 'Which step do you take today for your goal?' : 'Welke stap zet je vandaag voor je doel?',
    mDo: en ? 'When do you take your step today, and for how long?' : 'Wanneer zet je vandaag je stap, en hoe lang?',
    eThink: en ? 'What did you tell yourself about your goal today, however small?' : 'Wat vertelde je jezelf vandaag over je doel, hoe klein ook?',
    eFeel: (ui || UI_FB[lang]).vitalQ,
    preview: en ? `Tomorrow is about ${a}. What do you want to bring to it?` : `Morgen draait om ${a}. Wat wil je erin meenemen?`,
  };
}

// S7: elke vraag eindigt op een vraagteken, max twintig woorden, geen astrologietaal, geen streepjes.
const ASTRO_RX = /\b(moon|maan|mercur\w*|venus|mars|jupiter|saturn\w*|chiron|node\w*|\w*knoop|planet\w*|retrograde|horoscoo?pe?|zodiac|dierenriem|astrolog\w*|transit\w*|aries|taurus|gemini|tweelingen|cancer|kreeft|virgo|maagd|libra|weegschaal|scorpio|schorpioen|sagittarius|boogschutter|capricorn|steenbok|aquarius|waterman|pisces|personal (day|month|year)|persoonlijke (dag|maand|jaar))\b/i;
const words = s => s.split(/\s+/).filter(Boolean).length;
// S4 open vraag: een ja/nee-vraag begint met een werkwoord (EN en NL).
const YESNO_RX = /^(did|do|does|is|are|was|were|have|has|had|can|could|will|would|should|shall|may|might|am|heb|hebt|heeft|ben|bent|waren|kun|kan|kon|wil|wilde|zal|zou|doe|deed|mag|moet|ga|gaat|voel|voelde|zet|zette|lukt|lukte|durf|durfde|weet|zie)\b/i;
const lastQ = s => (String(s).trim().split(/(?<=[.!?])\s+/).filter(Boolean).pop() || '');
const isYesNo = s => YESNO_RX.test(lastQ(s).replace(/^["'“‘(]+/, ''));
const namesGoal = s => /\b(your goal|je doel|jouw doel)\b/i.test(s);
// S7(b) Morgans toon, deterministisch: geen voorspellingen, geen schuld of inhalen, geen
// clichés, geen u in het Nederlands.
const TONE_BAD = /\b(will happen|that will last|the universe|everything happens for a reason|catch(ing)? up|make up for|should have|you will (reach|achieve|make|earn|get|succeed|have)|guarantee\w*|het universum|alles gebeurt met een reden|inhalen|had moeten|je zult|zal gebeuren|gaat gebeuren|gegarandeerd)\b/i;
const FORMAL_NL = /(^|[^\p{L}])(u|uw|uzelf)(?=[^\p{L}]|$)/u;
const toneOk = s => !TONE_BAD.test(s) && !FORMAL_NL.test(s);
// S7(a) timing: een label noemt de eigen timing en geen andere; getallen alleen die van de timing.
const HEADS = { newmoon: /new moon|nieuwe maan/i, fullmoon: /full moon|volle maan/i, day30: /day 30|dag 30/i };
function labelOk(l, key) {
  for (const [k, rx] of Object.entries(HEADS)) if (k !== key && rx.test(l)) return false;
  if (HEADS[key] && !HEADS[key].test(l)) return false;
  const pd = /^pd(\d+)$/.exec(key), nums = l.match(/\d+/g) || [];
  if (pd) return nums.length === 1 && nums[0] === pd[1];
  return nums.every(x => key === 'day30' && x === '30');
}
function lineOk(s, field, key) {
  if (typeof s !== 'string' || !s.trim() || /[—–]/.test(s) || !toneOk(s)) return false;
  if (field === 'label') return words(s) <= 12 && !s.includes('?') && (!key || labelOk(s, key));
  if (ASTRO_RX.test(s) || /\d/.test(s)) return false; // geen astrologie- of getallentaal in een vraag
  if (!s.trim().endsWith('?') || words(s) > 20) return false;
  if (isYesNo(s)) return false;
  return !GOAL_FIELDS.includes(field) || namesGoal(s);
}
// S7 tegenhangers: zelfde aantal zinnen en vragen, vergelijkbare lengte.
const sentCount = s => (String(s).match(/[.!?](\s|$)/g) || []).length;
const qCount = s => (String(s).match(/\?/g) || []).length;
function pairOk(a, b) {
  const r = words(b) / Math.max(1, words(a));
  return sentCount(a) === sentCount(b) && qCount(a) === qCount(b) && r >= 0.5 && r <= 2;
}
// Modelset → geldige set: elke ongeldige regel valt terug op de vaste tekst.
function normalizeSet(raw, key, lang, ui) {
  const fb = fallbackSet(key, lang, ui), out = {};
  for (const f of SET_FIELDS) { const v = str(raw && raw[f], 300); out[f] = lineOk(v, f, key) ? v : fb[f]; }
  return out;
}
// Tweetalige set: een regel is alleen geldig als EN én NL geldig zijn en tegenhangers;
// anders vallen beide talen terug op de vaste (gelijke) tekst.
function normalizeSetPair(raw, key, ui) {
  const fe = fallbackSet(key, 'en', ui.en), fn = fallbackSet(key, 'nl', ui.nl), en = {}, nl = {};
  for (const f of SET_FIELDS) {
    const a = str(raw && raw.en && raw.en[f], 300), b = str(raw && raw.nl && raw.nl[f], 300);
    const ok = lineOk(a, f, key) && lineOk(b, f, key) && pairOk(a, b);
    en[f] = ok ? a : fe[f]; nl[f] = ok ? b : fn[f];
  }
  return { en, nl };
}

// S6: q-regel voor dag n uit de sets van vandaag en morgen, met D1, D1E, SUN, P30 en dag 30.
function buildQ(n, today, tomorrow, set, nextSet, lang) {
  const i = lang === 'en' ? 0 : 1;
  const q = [set.mThink, set.mFeel, set.mAct, set.mDo, set.eThink, set.eFeel,
    n === 30 ? FIXED.END[i] : n === 29 ? FIXED.P30[i] : (nextSet ? nextSet.preview : FIXED.GEN[i]),
    set.label, (today.src && today.src[i]) || ''];
  if (n === 1) { q[0] = FIXED.D1[i]; q[4] = FIXED.D1E[i]; }
  else if (today.sunday && n < 30) q[4] = FIXED.SUN[i];
  return q;
}
// Model-UI (tweetalig) → geldige UI; per veld vallen beide talen samen terug (tegenhangers).
const scoreQOk = v => v && v.endsWith('?') && words(v) <= 14 && !ASTRO_RX.test(v) && !/[—–]/.test(v) && toneOk(v) && !isYesNo(v);
function normalizeUI(raw) {
  const r = { en: (raw && raw.en) || {}, nl: (raw && raw.nl) || {} }, out = { en: {}, nl: {} };
  const both = (f, ok) => { if (ok('en') && ok('nl')) for (const l of ['en', 'nl']) out[l][f] = r[l][f]; else for (const l of ['en', 'nl']) out[l][f] = UI_FB[l][f]; };
  for (const l of ['en', 'nl']) {
    r[l] = { ...r[l] };
    r[l].feels = Array.isArray(r[l].feels) ? r[l].feels.map(w => str(w, 30).toLowerCase()) : [];
    r[l].didQ = str(r[l].didQ, 200); r[l].vitalQ = str(r[l].vitalQ, 200);
    r[l].checks = Array.isArray(r[l].checks) ? r[l].checks.map(x => str(x, 200)) : [];
  }
  both('feels', l => r[l].feels.length === 3 && r[l].feels.every(w => w && !/\s/.test(w)));
  // De avond-Handelen-vraag blijft de vaste ja/nee-vraag (S3); alle andere zijn open.
  both('didQ', l => { const v = r[l].didQ; return v && v.endsWith('?') && words(v) <= 14 && !ASTRO_RX.test(v) && toneOk(v) && isYesNo(v); });
  both('vitalQ', l => scoreQOk(r[l].vitalQ));
  both('checks', l => r[l].checks.length === 4 && r[l].checks.every(scoreQOk));
  return out;
}

// S7(a) voor de dagtekst: getallen en tekens alleen als ze in de meegegeven gegevens staan.
const SIGN_RX = new RegExp(`\\b(${[...SIGNS_NL, ...SIGN_EN].join('|')})\\b`, 'gi');
function factsOk(text, source, nums = []) {
  const src = String(source || '').toLowerCase();
  for (const m of String(text).match(SIGN_RX) || []) if (!src.includes(m.toLowerCase())) return false;
  const ok = new Set([...(src.match(/\d+/g) || []), ...nums.map(String)]);
  return (String(text).match(/\d+/g) || []).every(x => ok.has(x));
}
const BODY_STEP = /\d\s?(kg|kilo|kcal|calor|lbs?)\b|calori|kcal|weeg|weigh|dieet|\bdiet/i;

function fallbackDay(n, ch, lang) {
  const en = lang === 'en';
  const g = str(ch.goal?.q1, 200) || '…';
  const w = (ch.weeks && ch.weeks[weekOf(n) - 1]) || fallbackWeeks(lang)[weekOf(n) - 1];
  const [kind, title, text] = PRACTICES[lang][(n - 1) % 3];
  return {
    title: en ? `Day ${n}: one small step` : `Dag ${n}: één kleine stap`,
    intro: w.intro,
    step: en ? `Choose one action for “${g}” that takes less than fifteen minutes, and do it before tonight.`
      : `Kies één actie voor “${g}” die minder dan een kwartier kost, en doe hem vóór vanavond.`,
    quote: QUOTES[(n - 1) % QUOTES.length][en ? 0 : 1],
    practice: { kind, title, text },
  };
}

// Vult ontbrekende/ongeldige velden uit de fallback; modeloutput is nooit leidend voor de vorm.
// opts.source + opts.nums: S7(a) voor intro; opts.body: eetdoel (§12.4) → geen cijfers/diëten in de stap.
function normalizeDay(raw, fb, opts = {}) {
  const out = {};
  for (const k of ['title', 'intro', 'step', 'quote']) {
    const v = str(raw?.[k]);
    let ok = !!v && !/[—–]/.test(v) && toneOk(v);
    if (ok && k === 'intro' && opts.source != null) ok = factsOk(v, opts.source, opts.nums);
    if (ok && k === 'step' && opts.body) ok = !BODY_STEP.test(v);
    if (ok && k === 'quote') ok = !v.includes('?') && words(v) <= 20;
    out[k] = ok ? v : fb[k];
  }
  const p = raw?.practice || {};
  out.practice = {
    kind: ['breath', 'meditation', 'movement'].includes(p.kind) ? p.kind : fb.practice.kind,
    title: str(p.title, 120) || fb.practice.title,
    text: str(p.text) || fb.practice.text,
  };
  return out;
}
function normalizeWeeks(raw, lang) {
  const fb = fallbackWeeks(lang);
  const arr = Array.isArray(raw?.weeks) ? raw.weeks : [];
  return fb.map((w, i) => ({ n: i + 1, theme: str(arr[i]?.theme, 120) || w.theme, intro: str(arr[i]?.intro, 600) || w.intro }));
}

// ── Prompts ───────────────────────────────────────────────────────────────────
// Sectie S4: de stem van de ochtend- en avondvragen.
const VOICE = `QUESTION VOICE (Coaching Guide, Section S4): direct, warm and practical. One question per line, twenty words at most, open (never yes/no), ending with a question mark. Aimed at the client's goal: say "your goal" (the goal itself is already on the card); the Think and Act questions always name the goal ("your goal" / "je doel"). Own authority and things the client controls; never catching up, never guilt. Coloured by this Blueprint: the North Node growth direction, the old South Node and Tikkun pattern, the anchor sentence. No astrology or numerology language in any question (no planets, moon, signs, houses, nodes, day numbers, no digits). No life facts, no assumptions, nothing invented, no predictions. No em-dashes or en-dashes.`;

const goalOneLine = (g, en) => !g || !g.q1 ? '' : `${str(g.q1, 400)}${g.intention ? ` (${en ? 'intention' : 'intentie'}: ${str(g.intention, 300)})` : ''}`;
function goalLines(goal, en) {
  goal = goal || {};
  return [en ? `Their 30-day goal: "${str(goal.q1, 400)}"` : `Hun doel voor 30 dagen: "${str(goal.q1, 400)}"`,
    goal.q2 ? (en ? `Why it matters: "${str(goal.q2, 400)}"` : `Waarom belangrijk: "${str(goal.q2, 400)}"`) : '',
    goal.q3 ? (en ? `What it makes possible: "${str(goal.q3, 400)}"` : `Wat het mogelijk maakt: "${str(goal.q3, 400)}"`) : '',
    goal.intention ? (en ? `Their intention: "${str(goal.intention, 300)}"` : `Hun intentie: "${str(goal.intention, 300)}"`) : '',
  ].filter(Boolean).join('\n');
}
function blueprintLines(c, en) {
  const t = c && c.texts;
  const P = c && c.ctx && c.ctx.chart && c.ctx.chart.planets;
  const n = c && c.ctx && c.ctx.numerology;
  const lines = [];
  if (P && P.southNode && P.northNode) lines.push(`${en ? 'South Node' : 'Zuidknoop'}: ${P.southNode.sign}${P.southNode.house ? ` (${en ? 'house' : 'huis'} ${P.southNode.house})` : ''}; ${en ? 'North Node' : 'Noordknoop'}: ${P.northNode.sign}${P.northNode.house ? ` (${en ? 'house' : 'huis'} ${P.northNode.house})` : ''}`);
  if (n && n.lifePath) lines.push(`${en ? 'Life Path' : 'Levenspad'}: ${n.lifePath}`);
  if (t) {
    const tk = (t.tikkun && t.tikkun.cards) || [];
    const L = t.integration && t.integration.layers;
    if (t.summary?.oneLiner) lines.push(`${en ? 'Blueprint core' : 'Kern Blueprint'}: ${t.summary.oneLiner}`);
    if (t.summary?.tikkunSub) lines.push(`Tikkun: ${t.summary.tikkunSub}`);
    for (const x of tk.slice(0, 2)) lines.push(`- ${x.title}: ${str(x.body, 400)}`);
    if (t.nodes?.south) lines.push(`${en ? 'Old pattern (South Node)' : 'Oud patroon (Zuidknoop)'}: ${str(String(t.nodes.south).replace(/<[^>]+>/g, ''), 400)}`);
    if (t.nodes?.north) lines.push(`${en ? 'Growth direction (North Node)' : 'Groeirichting (Noordknoop)'}: ${str(String(t.nodes.north).replace(/<[^>]+>/g, ''), 400)}`);
    if (L?.focus) lines.push(`Focus: ${L.focus}`);
  }
  return lines.join('\n');
}

// §2-variabelen uit de echte gegevens. Ontbreekt iets, dan blijft de {{variabele}} staan.
function promptVars(ch, c, lang, moment, now) {
  ch = ch || emptyChallenge();
  const en = lang === 'en', st = statusOf(ch, now), n = st === 'none' ? 0 : dayOf(ch, now);
  const today = n && ch.content && ch.content[n] && ch.content[n].data;
  const k = n && Array.isArray(ch.qkeys) ? ch.qkeys[n - 1] : null;
  const sets = (ch.qset && ch.qset[lang]) || {};
  const ui = uiFor(ch, lang), stand = (ch.stand || []).slice(-1)[0];
  return {
    ...CO.blueprintVars(c, en),
    language: CO.langName(lang),
    day_number: n ? String(n) : (en ? '0 (the 30 days have not started yet)' : '0 (de 30 dagen zijn nog niet begonnen)'),
    goal: goalOneLine(ch.goal, en),
    daily_action: (today && today.step) || '',
    daily_reading: k ? [(sets[k.key] && sets[k.key].label) || fallbackLabel(k.key, lang), k.src && k.src[en ? 0 : 1], today && today.intro].filter(Boolean).join(' · ') : '',
    intake_summary: (ch.intake && ch.intake.summary) || '',
    history: CO.historyLines(ch, n || 0, en, checksOf(ui)),
    coaching_guide: CO.coachingGuideLines(ch.guide, lang),
    moment: moment === 'completion' ? 'day' : moment,
    previous_goal: (ch.prevGoal && ch.prevGoal.q1) || (moment === 'goal_change' && ch.goal && ch.goal.q1) || '',
    where_i_stand: stand ? CO.standText(stand, en) : '',
  };
}
function platformNotes(ch, moment, n) {
  const notes = [];
  if (moment === 'completion') notes.push('This is the Day 30 completion conversation (section 6): ask its five questions one at a time. If the client already wrote answers (see history), start from those and do not ask them again. Then offer the three choices of 12.1 (same goal, adjust, new goal).');
  else if (n === LEN) notes.push('Today is Day 30: make sure the Day 30 completion conversation (section 6) happens.');
  if (moment === 'goal_change' && ch && ch.pendingGoal) notes.push(`The client typed this new goal in the dashboard: "${str(ch.pendingGoal.q1, 400)}"${ch.pendingGoal.intention ? ` (intention: "${str(ch.pendingGoal.intention, 300)}")` : ''}. Their daily steps stay as they are until you have talked it through and they confirm it.`);
  if (ch && CO.bodyGoal(ch.pendingGoal || ch.goal)) notes.push('This goal touches food, weight, body or health: follow 12.4 strictly (no Comfort Test stretch, no weights, calories or diets).');
  return notes;
}
const baseSystem = (c, lang) => (c && c.ctx ? companionSystem({ ...c, lang }) : CO.baseLine(lang));
// Systeemprompt voor alle 30-dagen-AI-calls: basis + letterlijke Companion-prompt.
function systemFor(c, lang, ch, moment = 'day', now = new Date()) {
  const n = ch && statusOf(ch, now) !== 'none' ? dayOf(ch, now) : 0;
  return `${baseSystem(c, lang)}\n\n${CO.companionPrompt(promptVars(ch, c, lang, moment, now), platformNotes(ch, moment, n))}`;
}

const S = { type: 'string' };
const UI_LANG = { type: 'object', additionalProperties: false, required: ['feels', 'didQ', 'vitalQ', 'checks'], properties: {
  feels: { type: 'array', minItems: 3, maxItems: 3, items: S }, didQ: S, vitalQ: S, checks: { type: 'array', minItems: 4, maxItems: 4, items: S } } };
const WEEKS_SCHEMA = { type: 'object', additionalProperties: false, required: ['weeks', 'ui'], properties: {
  weeks: { type: 'array', minItems: 4, maxItems: 4, items: { type: 'object', additionalProperties: false,
    required: ['theme', 'intro'], properties: { theme: S, intro: S } } },
  ui: { type: 'object', additionalProperties: false, required: ['en', 'nl'], properties: { en: UI_LANG, nl: UI_LANG } } } };
const SET_LANG = { type: 'object', additionalProperties: false, required: SET_FIELDS, properties: Object.fromEntries(SET_FIELDS.map(f => [f, S])) };
const SET_SCHEMA = { type: 'object', additionalProperties: false, required: ['key', 'en', 'nl'],
  properties: { key: { type: 'string', enum: TM.KEYS }, en: SET_LANG, nl: SET_LANG } };
const SETS_SCHEMA = { type: 'object', additionalProperties: false, required: ['sets'], properties: { sets: { type: 'array', minItems: 0, maxItems: 2, items: SET_SCHEMA } } };
const DAY_SCHEMA = { type: 'object', additionalProperties: false,
  required: ['title', 'intro', 'step', 'quote', 'practice'],
  properties: { title: S, intro: S, step: S, quote: S,
    practice: { type: 'object', additionalProperties: false, required: ['kind', 'title', 'text'],
      properties: { kind: { type: 'string', enum: ['breath', 'meditation', 'movement'] }, title: S, text: S } } } };
const SUMMARY_FIELDS = ['goal', 'intention', 'day30', 'why', 'possible', 'now', 'stopped', 'timeEnergy', 'keepInMind', 'coachStyle', 'knot'];
const SUMMARY_SCHEMA = { type: 'object', additionalProperties: false, required: SUMMARY_FIELDS, properties: Object.fromEntries(SUMMARY_FIELDS.map(f => [f, S])) };

function weeksPrompt(goal, c, lang) {
  const en = lang === 'en';
  return `${en ? `Design the four weeks of this person's 30-day integration (days 1-7, 8-14, 15-21, 22-30), built from their goal and their Blueprint and following the arc: week 1 Recognition, week 2 Clarity, week 3 Direction, week 4 Integration.`
    : `Ontwerp de vier weken van de 30-dagen-integratie van deze persoon (dag 1-7, 8-14, 15-21, 22-30), gebouwd uit hun doel en hun Blueprint en volgens de arc: week 1 Herkenning, week 2 Helderheid, week 3 Richting, week 4 Integratie.`}
${goalLines(goal, en)}
${blueprintLines(c, en)}
Return JSON: weeks = 4 objects with theme (2-4 words) and intro (1-2 short sentences, speaking to them as "you", linked to their goal and their old pattern or growth direction), written in ${en ? 'English' : 'Dutch'};
ui = { en, nl }: the fixed parts of their evening and morning, written in English first and then translated into Dutch line by line so both are exact counterparts (Dutch: "je", never "u"):
 feels = the three single words for how this person wants to feel each morning, drawn from their Blueprint (lower case, one word each);
 didQ = their fixed evening YES/NO question about today's step, first person, max 10 words, ending with "?" (e.g. "Did I take my step today?" / "Heb ik vandaag mijn stap gezet?");
 vitalQ = their fixed evening check-in, scored 1 to 10, an open first-person "How..." question, max 12 words, ending with "?", coloured by their Blueprint (e.g. "How grounded and steady did I feel today?");
 checks = four more evening check-ins scored 1 to 10, asked together with vitalQ on Sundays: open first-person questions, max 12 words, ending with "?", about things the client controls and their goal or Blueprint pattern (e.g. "How much of what I did today was truly mine?").
No astrology words, no digits, no dashes.`;
}

// Opdracht voor de ontbrekende vragensets (S3), per timing-sleutel, EN en NL samen (S7).
function setsPrompt(keys, ui, goal, c) {
  const list = keys.map(k => `- ${k}: ${ABOUT[k][0]} (label like "${fallbackLabel(k, 'en')}" / "${fallbackLabel(k, 'nl')}")`).join('\n');
  return `Write sets = one set of eight lines for each of these timings:
${list}
Each set has key, en and nl. Write the English lines first (English is the source), then translate each line into Dutch so en and nl are exact counterparts: same meaning, same number of sentences and questions (Dutch: "je", never "u"; "je doel" for "your goal").
Fields per language: label (for the week overview, max 10 words, no question; names this timing as in the example and no other); mThink (morning Think: what you tell yourself about your goal today, from this timing; names your goal); mFeel (morning Feel: how you want to feel today; the client then picks one of their words: ${ui.en.feels.join(', ')} / ${ui.nl.feels.join(', ')}); mAct (morning Act: which step you take today; names your goal; the plan's step sits underneath); mDo (morning Do: when and for how long; speaks of "your step"); eThink (evening Think: mirrors mThink exactly, names your goal, and can be answered whether or not the step happened ("however small", "or what still keeps it open")); eFeel (evening Feel: reads as the 1-to-10 score underneath, like "${ui.en.vitalQ}" / "${ui.nl.vitalQ}"); preview (one short sentence about tomorrow being this kind of day, plus a question; max 20 words in total; shown the evening before).
${goalLines(goal, true)}
${blueprintLines(c, true)}
${VOICE}`;
}

function dayPrompt(n, ch, c, lang, today) {
  const en = lang === 'en';
  const w = ch.weeks[weekOf(n) - 1] || fallbackWeeks(lang)[weekOf(n) - 1];
  const label = fallbackLabel(today.key, lang);
  const sunday = today.sunday && n > 1 && n < 30;
  const body = CO.bodyGoal(ch.goal);
  return [en
    ? `Write the day for day ${n} of 30 (week ${weekOf(n)}: "${w.theme}", ${w.intro}). Today's timing: ${label}${today.src[0] ? ` (${today.src[0]})` : ''}.
Fields: title (max 8 words); intro (today's reading in 2-3 plain sentences: link today's timing and this week's phase to their goal and their pattern; a lens, not a prediction; only numbers and signs given above); step (the plan's step for today: ONE concrete, small step towards the goal that fits this week's phase and passes the Comfort Test (a stretch, never a risk), max 25 words${sunday ? '; today is a Sunday: make it a short written weekly review' : ''}${body ? '; this goal touches food, weight or body: only a direction, no weights, calories or diets' : ''}); quote (a short first-person affirmation that fits their Blueprint, max 20 words); practice (kind breath|meditation|movement, title max 5 words, text: a guided exercise of at most one minute, 2-3 sentences).`
    : `Schrijf de dag voor dag ${n} van 30 (week ${weekOf(n)}: "${w.theme}", ${w.intro}). Timing van vandaag: ${label}${today.src[1] ? ` (${today.src[1]})` : ''}.
Velden: title (max 8 woorden); intro (de duiding van vandaag in 2-3 gewone zinnen: verbind de timing van vandaag en de fase van deze week met hun doel en hun patroon; een lens, geen voorspelling; alleen getallen en tekens die hierboven staan); step (de stap uit het plan voor vandaag: ÉÉN concrete kleine stap richting het doel die past bij de fase van deze week en de comforttest doorstaat (een rek, nooit een risico), max 25 woorden${sunday ? '; vandaag is het zondag: maak er een kort geschreven weekoverzicht van' : ''}${body ? '; dit doel gaat over eten, gewicht of lichaam: alleen een richting, geen gewicht, calorieën of dieet' : ''}); quote (korte affirmatie in de ik-vorm die past bij hun Blueprint, max 20 woorden); practice (kind breath|meditation|movement, title max 5 woorden, text: een begeleide oefening van hooguit een minuut, 2-3 zinnen).`,
  goalLines(ch.goal, en), blueprintLines(c, en),
  en ? 'Never calculate anything yourself; the timings above come from the platform.' : 'Reken nooit zelf iets uit; de timings hierboven komen van het platform.'].filter(Boolean).join('\n');
}

// Companion tijdens de 30 dagen (chat via het icoon): de letterlijke prompt met de
// §2-variabelen, moment `question` of `goal_change`. c = companionContext (mag null zijn).
function coachContext(ch, lang, now = new Date(), c = null) {
  if (!ch || (statusOf(ch, now) === 'none' && !ch.pendingGoal)) return '';
  const moment = ch.pendingGoal ? 'goal_change' : 'question';
  const n = statusOf(ch, now) === 'none' ? 0 : dayOf(ch, now);
  return CO.companionPrompt(promptVars(ch, c, lang, moment, now), platformNotes(ch, moment, n));
}
// Na een companionTurn in de backends: prijsregel en crisisprotocol afdwingen, ook in het geheugen.
function guardTurn(state, userMessage, content, lang) {
  const out = CO.guardReply(content, userMessage, lang);
  const last = state && Array.isArray(state.messages) && state.messages[state.messages.length - 1];
  if (last && last.role === 'assistant') last.content = out;
  return out;
}

// Standaard-LLM: companion-provider. Geeft null zonder sleutel (→ fallback).
async function defaultChat({ system, prompt, messages, schema, maxTokens, timeoutMs }) {
  const { companionChat, companionConfigured } = require('./companion-llm');
  if (!companionConfigured()) return null;
  return companionChat({ system, messages: messages || [{ role: 'user', content: prompt }], maxTokens, jsonSchema: schema || null, timeoutMs: timeoutMs || AI_TIMEOUT_MS });
}

async function aiOrNull(chat, args, label) {
  try {
    const out = await chat(args);
    return out == null ? null : parseJSON(out);
  } catch (e) {
    console.error(`challenge ${label} AI-fout:`, e.message);
    return null;
  }
}
async function aiText(chat, args, label) {
  try {
    const out = await chat(args);
    return typeof out === 'string' && out.trim() ? out.trim().slice(0, 3000) : null;
  } catch (e) {
    console.error(`challenge ${label} AI-fout:`, e.message);
    return null;
  }
}

// ── §12.5 samenvatting ───────────────────────────────────────────────────────
const SUM_LABEL = {
  goal: ['Goal', 'Doel'], intention: ['Intention', 'Intentie'], day30: ['On Day 30 it is working when', 'Op dag 30 merk ik dat het werkt aan'],
  why: ['Why it matters', 'Waarom het belangrijk is'], possible: ['What it makes possible', 'Wat het mogelijk maakt'],
  now: ['Where I am now (1-10)', 'Waar ik nu sta (1-10)'], stopped: ['What stopped me before', 'Wat me eerder in de weg zat'],
  timeEnergy: ['Time and energy each day', 'Tijd en energie per dag'], keepInMind: ['Keep in mind', 'Om rekening mee te houden'],
  coachStyle: ['How I want to be coached', 'Hoe ik gecoacht wil worden'], knot: ['The Knot', 'Waar oud patroon en groei vastzitten'],
};
const summaryText = (f, en) => SUMMARY_FIELDS.filter(k => f[k]).map(k => `${SUM_LABEL[k][en ? 0 : 1]}: ${f[k]}`).join('\n');
// Zonder AI: de eigen woorden van de klant uit het script (antwoord na vraag k) en het formulier.
function scriptFields(talk, moment) {
  const f = {}, msgs = (talk && talk.messages) || [];
  const map = moment === 'intake' ? ['goal', 'why', 'possible', 'now', 'stopped', 'timeEnergy', 'coachStyle', 'intention']
    : ['', 'goal', 'why', 'now'];
  msgs.forEach((m, i) => {
    const prev = msgs[i - 1];
    if (m.role === 'user' && !CO.crisisIn(m.content) && prev && prev.role === 'assistant' && Number.isInteger(prev.step) && map[prev.step]) f[map[prev.step]] = str(m.content, 400);
  });
  return f;
}
// ponytail: woord-overlap als toets op "niets verzonnen"; vangt verzonnen cijfers en zinnen,
// geen parafrase-detectie. Upgrade: één goedkope verificatie-call als dit te streng blijkt.
const contentWords = t => (String(t).toLowerCase().match(/[\p{L}]{4,}/gu) || []);
function grounded(v, said, needNum) {
  const src = String(said).toLowerCase();
  const nums = String(v).match(/\d+/g) || [];
  if (nums.some(x => !new RegExp(`(^|\\D)${x}(\\D|$)`).test(src))) return false;
  if (needNum && !nums.length) return false;
  const w = contentWords(v), sw = new Set(contentWords(src));
  return !w.length || w.filter(x => sw.has(x)).length / w.length >= 0.4;
}
async function summarize(chat, { ch, c, lang, moment, now, base }) {
  const talk = (ch.talks && ch.talks[moment]) || { messages: [] };
  const en = lang === 'en';
  let fields = null, src = 'script';
  if (talk.messages.some(m => m.role === 'user')) {
    const raw = await aiOrNull(chat, { system: systemFor(c, lang, ch, moment, now), schema: SUMMARY_SCHEMA, maxTokens: 900,
      messages: [...talk.messages.map(m => ({ role: m.role, content: m.content })), { role: 'user', content: en
        ? 'The client has said yes. Write the full summary of 12.5 as JSON, in English, each field one or two sentences in the client\'s own words where possible; use "" for anything the client did not tell you. Invent nothing.'
        : 'De klant heeft ja gezegd. Schrijf de volledige samenvatting van 12.5 als JSON, in het Nederlands, elk veld één of twee zinnen, waar mogelijk in de eigen woorden van de klant; gebruik "" voor alles wat de klant niet vertelde. Verzin niets.' }],
      prompt: 'summary' }, 'samenvatting');
    if (raw) {
      // Niets verzinnen (§12.5 "in their own words"): een veld blijft alleen als het steunt op wat
      // er gezegd is (de Knoop mag ook op de eigen terugspiegeling van de Companion steunen).
      const said = talk.messages.filter(m => m.role === 'user').map(m => m.content).join(' ');
      const all = talk.messages.map(m => m.content).join(' ');
      fields = {};
      for (const k of SUMMARY_FIELDS) { const v = str(raw[k], 600); fields[k] = v && grounded(v, k === 'knot' ? all : said, k === 'now') ? v : ''; }
      src = 'ai';
    }
  }
  // Wat de AI leeg liet (of niet kon onderbouwen), uit de eigen woorden van het script.
  const sf = scriptFields(talk, moment);
  fields = fields ? Object.fromEntries(SUMMARY_FIELDS.map(k => [k, fields[k] || sf[k] || ''])) : sf;
  // 12.2 stap 3: wat de wijziging niet raakt, blijft uit de vorige samenvatting.
  const out = { ...(base || {}) };
  for (const k of SUMMARY_FIELDS) if (fields[k]) out[k] = fields[k];
  return { fields: out, src };
}
function withForm(fields, goal) {
  const f = { ...(fields || {}) };
  if (goal.q1) f.goal = str(goal.q1, 600);
  if (goal.q2) f.why = str(goal.q2, 600);
  if (goal.q3) f.possible = str(goal.q3, 600);
  if (goal.intention) f.intention = str(goal.intention, 400);
  return f;
}

// ── Opslag-adapters ───────────────────────────────────────────────────────────
// store.read(userId) → challenge|null; store.update(userId, fn) → fn(ch) muteert/vervangt, geeft resultaat terug.
function blobsStore() {
  const { loadDB, updateDB } = require('./db');
  return {
    async read(uid) { const db = await loadDB(); return db.users.find(u => u.id === uid)?.challenge || null; },
    // updateDB herleest vers en probeert opnieuw bij een gelijktijdige schrijfactie (geen lost update).
    update: (uid, fn) => updateDB(db => {
      const u = db.users.find(x => x.id === uid);
      if (!u) return null;
      u.challenge = fn(u.challenge ? JSON.parse(JSON.stringify(u.challenge)) : emptyChallenge());
      return u.challenge;
    }),
  };
}
function sqliteStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS challenge_state (user_id INTEGER PRIMARY KEY, state TEXT NOT NULL,
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP))`);
  const read = uid => {
    const row = db.prepare('SELECT state FROM challenge_state WHERE user_id = ?').get(uid);
    try { return row ? JSON.parse(row.state) : null; } catch { return null; }
  };
  return {
    read: async uid => read(uid),
    async update(uid, fn) { // synchroon tussen read en write: atomair binnen één Node-proces
      const ch = fn(read(uid) || emptyChallenge());
      db.prepare(`INSERT INTO challenge_state (user_id, state, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET state=excluded.state, updated_at=CURRENT_TIMESTAMP`).run(uid, JSON.stringify(ch));
      return ch;
    },
  };
}

// ── Alignment Deck (szinn-portal/app/cards.html): 30 kaarten uit de eigen Blueprint ──
// Categorie per dag zoals het voorbeelddeck: 1-7 herkenning, 8-14 schaduw & anker,
// 15-21 groei, 22-28 zielstaak, 29-30 integratie. Beelden zijn algemene sfeerfoto's.
const DECK_CAT = n => (n <= 7 ? 'rec' : n <= 14 ? 'sha' : n <= 21 ? 'gro' : n <= 28 ? 'sou' : 'int');
const DECK_IMG = ['g08', 'g10', 'g13', 'g04', 'g03', 'g02', 'g19', 'g12', 'g11', 'g16', 'g01', 'g15', 'g06', 'g14', 'g18', 'g20', 'g07', 'g05', 'g03', 'g09', 'g19', 'g17', 'g12', 'g01', 'g09', 'g08', 'g14', 'g16', 'g10', 'g20'];
const CAT_TX = { rec: ['Recognition: who you are at your core', 'Herkenning: wie je in de kern bent'], sha: ['Shadow & anchor: the old pattern and what steadies you', 'Schaduw & anker: het oude patroon en wat je houvast geeft'],
  gro: ['Growth: your North Node direction', 'Groei: de richting van je Noordknoop'], sou: ['Soul task: your Tikkun', 'Zielstaak: je Tikkun'], int: ['Integration: living it every day', 'Integratie: het elke dag leven'] };
const DECK_CHUNKS = [[1, 10], [11, 20], [21, 30]];
const CARD_SCHEMA = { type: 'object', additionalProperties: false, required: ['cards'], properties: { cards: { type: 'array', minItems: 10, maxItems: 10,
  items: { type: 'object', additionalProperties: false, required: ['q', 'src', 'ask'], properties: { q: S, src: S, ask: S } } } } };
// Leesbare tekst uit de Blueprint-teksten (alle langere zinnen, zonder HTML), begrensd:
// de bron waaruit het deck put, zodat elke kaart over deze persoon gaat.
function blueprintExcerpt(t, max = 7000) {
  const out = [];
  (function walk(v) {
    if (typeof v === 'string') { const x = v.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); if (x.length > 60) out.push(x); }
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  })(t);
  return [...new Set(out)].join('\n').slice(0, max);
}
// Versie van het deck: bij een nieuwe versie worden oudere (minder persoonlijke) kaarten opnieuw gemaakt.
const DECK_V = 2;
function deckPrompt(a, b, c, lang) {
  const en = lang === 'en', i = en ? 0 : 1;
  const ex = blueprintExcerpt(c && c.texts);
  const rows = Array.from({ length: b - a + 1 }, (_, k) => `${a + k}: ${CAT_TX[DECK_CAT(a + k)][i]}`).join('\n');
  return `${en ? `Write cards ${a} to ${b} of this person's SZINN Alignment Deck: thirty cards from their own Blueprint, one for every day of their journey. Each card in its own category:` : `Schrijf kaart ${a} tot en met ${b} van het SZINN Alignment Deck van deze persoon: dertig kaarten uit hun eigen Blueprint, één voor elke dag van hun reis. Elke kaart in zijn eigen categorie:`}
${rows}
${blueprintLines(c, en)}
${ex ? `${en ? 'From their Blueprint (use this as your source)' : 'Uit hun Blueprint (gebruik dit als bron)'}:\n${ex}\n` : ''}${en
    ? 'Every card is about THIS person only: build it on one concrete thing from their Blueprint (a placement, a number, their Tikkun, a pattern or quality named above) and say what it means for them. A card that could be handed to anyone is wrong.'
    : 'Elke kaart gaat alleen over DEZE persoon: bouw hem op één concreet gegeven uit hun Blueprint (een plaatsing, een getal, hun Tikkun, een patroon of kwaliteit die hierboven staat) en zeg wat dat voor hen betekent. Een kaart die je aan iedereen zou kunnen geven is fout.'}
${en ? 'Fields per card, in this order: q (a first-person affirmation, max 20 words, no question); src (where in the Blueprint it comes from, plain and short, e.g. "Sun, Moon and Venus in Cancer" or "Life Path 2"; ONLY from the fixed data you were given, never invented); ask (one open reflection question for today, max 16 words, ending with "?"). Every card different. No predictions, no em-dashes.'
    : 'Velden per kaart, in deze volgorde: q (een affirmatie in de ik-vorm, max 20 woorden, geen vraag); src (waar in de Blueprint het vandaan komt, kort en gewoon, bijv. "Zon, Maan en Venus in Kreeft" of "Levenspad 2"; ALLEEN uit de vaste gegevens die je kreeg, nooit verzonnen); ask (één open reflectievraag voor vandaag, max 16 woorden, eindigt op "?"). Elke kaart anders. Geen voorspellingen, geen gedachtestreepjes.'}`;
}
const cardOk = x => x && str(x.q, 300) && str(x.src, 200) && str(x.ask, 300).endsWith('?') && !/[—–]/.test(x.q + x.ask);

// Maakt de ontbrekende stukken (tien kaarten per AI-call) van het deck in één taal.
// have = wat er al ligt ({ 0: [...], 1: [...] }); geeft alleen de nieuw gemaakte stukken terug.
async function makeDeck({ chat, c, lang, have = {} }) {
  const missing = DECK_CHUNKS.map((r, i) => i).filter(i => !Array.isArray(have[i]));
  const outs = await Promise.all(missing.map(i => aiOrNull(chat, { system: baseSystem(c, lang), prompt: deckPrompt(...DECK_CHUNKS[i], c, lang), schema: CARD_SCHEMA, maxTokens: 1200 }, `deck ${i}`)));
  const made = {};
  missing.forEach((i, k) => {
    const cards = outs[k] && Array.isArray(outs[k].cards) ? outs[k].cards.slice(0, 10) : [];
    if (cards.length === 10 && cards.every(cardOk)) made[i] = cards.map(x => ({ q: str(x.q, 300), src: str(x.src, 200), ask: str(x.ask, 300) }));
  });
  return made;
}
// Wat er van het deck in deze taal en versie al ligt.
const deckHave = (ch, lang) => (ch && ch.deck && ch.deck.v === DECK_V && ch.deck[lang]) || {};
// Bewaart nieuwe stukken; een deck van een oudere versie (of bij replace) wordt daarbij vervangen.
const deckSave = (store, uid, lang, made, replace = false) => store.update(uid, x => {
  if (!x.deck || x.deck.v !== DECK_V) x.deck = { v: DECK_V };
  x.deck[lang] = { ...((!replace && x.deck[lang]) || {}), ...made };
  return x;
});

// ── Timings per klant (S6 qkeys/qsrc) ────────────────────────────────────────
const startYmd = ch => TM.ymdIn(new Date(ch.startedAt), TM.validTz(ch.tz));
const planOk = ch => Array.isArray(ch.qkeys) && ch.qkeys.length === LEN && ch.qkeys[0].date === startYmd(ch);
function planFor(ch, c) {
  const info = { birthDate: c && c.order && c.order.birth_date, chart: c && c.ctx ? c.ctx.chart : undefined, tz: ch.tz };
  return TM.planKeys(startYmd(ch), info);
}
const sundayOf = (ch, n) => (planOk(ch) ? !!ch.qkeys[n - 1].sunday : TM.isSunday(TM.addDays(startYmd(ch), n - 1)));
const allScores = (ch, n) => n > 1 && n < LEN && sundayOf(ch, n); // S3 SUN: zondag dag 2-29 → alle vijf cijfers

// ── Coach-overzicht (admin): één deelnemer met voortgang uit de opgeslagen staat ──
const hasGuide = ch => !!(ch && ch.guide && ch.guide.parts && Object.keys(ch.guide.parts).length);
function adminRow(u, ch, now = new Date()) {
  const status = statusOf(ch, now), day = status === 'none' ? 0 : dayOf(ch, now), d = (ch && ch.days) || {};
  return { userId: u.id, name: u.name || '', email: u.email || '', status,
    startedAt: status === 'none' ? null : ch.startedAt, day, goal: (ch && ch.goal && ch.goal.q1) || '',
    days: Array.from({ length: day }, (_, i) => { const x = d[i + 1] || {};
      return { n: i + 1, morning: !!(x.morning && x.morning.done), evening: !!x.evening, did: (x.evening && x.evening.did) || null }; }),
    doneDays: doneDays(d), stepsDone: stepsDone(d), hasGuide: hasGuide(ch) };
}
// Deelnemers = wie de 30 dagen gestart heeft of al een gids heeft; nieuwste start eerst.
const adminRows = (people, now = new Date()) => people.filter(p => p && p.challenge)
  .map(p => adminRow(p, p.challenge, now)).filter(r => r.status !== 'none' || r.hasGuide)
  .sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')));

// ── Routes ────────────────────────────────────────────────────────────────────
// deps: { userId(req), paid(req), context(userId, lang), store, chat?, now?, isAdmin?(req), participants?() }
function registerChallengeRoutes(app, deps) {
  const chat = deps.chat || defaultChat;
  const now = () => (deps.now ? deps.now() : new Date());
  const reqLang = req => { const l = req.query?.lang || req.body?.lang; return l === 'en' || l === 'nl' ? l : null; };
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
  const en = req => reqLang(req) === 'en';

  // Login (401) en, voor schrijven/inhoud, betaald (402).
  async function gate(req, res, needPaid) {
    const uid = deps.userId(req);
    if (!uid) { res.status(401).json({ error: en(req) ? 'Not logged in' : 'Niet ingelogd' }); return null; }
    const paid = !!(await deps.paid(req));
    if (needPaid && !paid) {
      res.status(402).json({ error: en(req) ? 'The 30 days are part of the subscription.' : 'De 30 dagen horen bij het abonnement.', needPayment: true });
      return null;
    }
    return { uid, paid };
  }
  const dayParam = (req, ch, res) => {
    const n = Number(req.params.n);
    if (statusOf(ch, now()) === 'none') { res.status(409).json({ error: en(req) ? 'Your 30 days have not started yet.' : 'Je 30 dagen zijn nog niet gestart.' }); return null; }
    if (!Number.isInteger(n) || n < 1 || n > dayOf(ch, now())) { res.status(400).json({ error: en(req) ? 'Invalid day' : 'Ongeldige dag' }); return null; }
    return n;
  };
  const ctxFor = async (uid, lang) => { try { return (await deps.context(uid, lang)) || null; } catch (e) { console.error('challenge context:', e.message); return null; } };
  const readGoal = b => ({ q1: str(b.q1, 1000), q2: str(b.q2, 1000), q3: str(b.q3, 1000), intention: str(b.intention, 400) });

  app.get('/api/challenge', wrap(async (req, res) => {
    const g = await gate(req, res, false); if (!g) return;
    res.json(view(await deps.store.read(g.uid), g.paid, now()));
  }));

  // Doel zetten. Zonder lopende reis: start dag 1 (de klant kiest het moment door te drukken).
  // Met lopende reis (§12.2): alleen een voorstel; stappen en dagen blijven tot het gesprek
  // en /goal/confirm.
  app.post('/api/challenge/goal', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const goal = readGoal(req.body || {});
    if (!goal.q1) return res.status(400).json({ error: en(req) ? 'Fill in at least your goal.' : 'Vul in elk geval je doel in.' });
    const cur = (await deps.store.read(g.uid)) || emptyChallenge();
    if (statusOf(cur, now()) === 'active') {
      const ch = await deps.store.update(g.uid, x => { x.pendingGoal = { ...goal, at: now().toISOString() }; x.talks = { ...(x.talks || {}), goal_change: { messages: [] } }; return x; });
      return res.json(view(ch, g.paid, now()));
    }
    const c = await ctxFor(g.uid, reqLang(req));
    const lang = reqLang(req) || (c && c.lang) || 'nl';
    const tz = TM.validTz(req.body && req.body.tz);
    const at = now().toISOString();
    const draft = { ...emptyChallenge(), status: 'active', startedAt: at, lang, tz, goal };
    // De Coaching Guide (lib/coaching-guide.js) parallel, zodat de dag-AI hem meteen heeft.
    const [raw, gd] = await Promise.all([
      aiOrNull(chat, { system: systemFor(c, lang, draft, 'day', now()), prompt: weeksPrompt(goal, c, lang), schema: WEEKS_SCHEMA, maxTokens: 1400 }, 'weken'),
      require('./coaching-guide').ensureGuide({ chat, guide: cur.guide, c, goal, intake: cur.intake && cur.intake.summary, now: now() })
        .catch(e => { console.error('coaching guide:', e.message); return { guide: cur.guide || null }; }),
    ]);
    const weeks = normalizeWeeks(raw, lang);
    const ui = normalizeUI(raw && raw.ui);
    // Samenvatting (§12.5): uit het intakegesprek als die er is, anders uit het formulier.
    const fields = withForm(cur.intake && cur.intake.fields, goal);
    const ch = await deps.store.update(g.uid, x => {
      const history = [...(x.history || [])];
      if (statusOf(x, now()) === 'done') history.push({ startedAt: x.startedAt, goal: x.goal, days: x.days, completion: x.completion || null });
      const fresh = { ...emptyChallenge(), history, deck: x.deck, guide: gd.guide || x.guide, status: 'active', startedAt: at, lang, tz, goal, weeks, ui,
        intake: { fields, summary: summaryText(fields, lang === 'en'), at, src: (x.intake && x.intake.src) || 'form' } };
      fresh.qkeys = planFor(fresh, c);
      return fresh;
    });
    res.json(view(ch, g.paid, now()));
  }));

  // §12.2 na het gesprek: nieuw doel geldt vanaf vandaag; geleefde dagen blijven zoals ze waren.
  app.post('/api/challenge/goal/confirm', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const cur = await deps.store.read(g.uid);
    if (!cur || !cur.pendingGoal) return res.status(409).json({ error: en(req) ? 'There is no new goal to confirm.' : 'Er is geen nieuw doel om te bevestigen.' });
    const talk = cur.talks && cur.talks.goal_change;
    if (!talk || !talk.messages.some(m => m.role === 'user'))
      return res.status(409).json({ error: en(req) ? 'Talk it through with your Companion first.' : 'Praat het eerst even door met je Companion.', needTalk: true });
    const lang = reqLang(req) || cur.lang || 'nl';
    const c = await ctxFor(g.uid, lang);
    const t = now(), n = dayOf(cur, t);
    // 12.2 stap 3: doel, dag 30, waarom en het cijfer worden opnieuw gevraagd; de rest blijft.
    const { goal: _g, day30: _d, why: _w, possible: _p, now: _n, ...kept } = (cur.intake && cur.intake.fields) || {};
    const { fields } = await summarize(chat, { ch: cur, c, lang, moment: 'goal_change', now: t, base: kept });
    const ch = await deps.store.update(g.uid, x => {
      if (!x.pendingGoal) return x;
      const { at, ...goal } = x.pendingGoal;
      const f = withForm(fields, goal);
      x.prevGoal = x.goal; x.goal = goal; x.pendingGoal = null; x.goalChanges = (x.goalChanges || 0) + 1;
      x.goalLog = [...(x.goalLog || []), { n, at: t.toISOString(), from: x.prevGoal.q1, to: goal.q1 }];
      x.intake = { ...(x.intake || {}), fields: f, summary: summaryText(f, lang === 'en'), at: t.toISOString() };
      // Vanaf vandaag de stap op het nieuwe doel; wat al geleefd is, blijft.
      for (const k of Object.keys(x.content || {})) if (+k >= n && !lived(x.days && x.days[k])) delete x.content[k];
      x.talks = { ...(x.talks || {}), goal_change: { messages: [] } };
      return x;
    });
    res.json(view(ch, g.paid, now()));
  }));
  app.post('/api/challenge/goal/cancel', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const ch = await deps.store.update(g.uid, x => { x.pendingGoal = null; x.talks = { ...(x.talks || {}), goal_change: { messages: [] } }; return x; });
    res.json(view(ch, g.paid, now()));
  }));

  // §4/§12.5: na het intakegesprek de samenvatting maken en het formulier vooraf invullen.
  app.post('/api/challenge/intake/summary', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const cur = (await deps.store.read(g.uid)) || emptyChallenge();
    if (statusOf(cur, now()) !== 'none') return res.status(409).json({ error: en(req) ? 'Your 30 days are already running.' : 'Je 30 dagen lopen al.' });
    const lang = reqLang(req) || 'nl';
    const c = await ctxFor(g.uid, lang);
    const { fields, src } = await summarize(chat, { ch: cur, c, lang, moment: 'intake', now: now() });
    const intake = { fields, summary: summaryText(fields, lang === 'en'), at: now().toISOString(), src };
    await deps.store.update(g.uid, x => { x.intake = intake; return x; });
    res.json({ summary: intake.summary, goal: { q1: fields.goal || '', q2: fields.why || '', q3: fields.possible || '', intention: fields.intention || '' } });
  }));

  // §12.3 "Waar ik sta": drie vragen; daarna begint een vers gesprek dat daarvan uitgaat.
  app.post('/api/challenge/stand', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const cur = await deps.store.read(g.uid);
    if (statusOf(cur, now()) === 'none') return res.status(409).json({ error: en(req) ? 'Your 30 days have not started yet.' : 'Je 30 dagen zijn nog niet gestart.' });
    const b = req.body || {}, a = { a1: str(b.a1, 1000), a2: str(b.a2, 1000), a3: str(b.a3, 1000) };
    if (!a.a1 && !a.a2 && !a.a3) return res.status(400).json({ error: en(req) ? 'Answer at least one question.' : 'Beantwoord minstens één vraag.' });
    const ch = await deps.store.update(g.uid, x => {
      x.stand = [...(x.stand || []), { n: dayOf(x, now()), at: now().toISOString(), ...a }].slice(-10);
      x.talks = { ...(x.talks || {}), question: { messages: [] } };
      return x;
    });
    res.json(view(ch, g.paid, now()));
  }));

  // §6: de vijf vragen van het afrondingsgesprek, vanaf dag 29.
  app.post('/api/challenge/complete', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const cur = await deps.store.read(g.uid);
    const st = statusOf(cur, now());
    if (st === 'none' || (st === 'active' && dayOf(cur, now()) < LEN - 1)) return res.status(409).json({ error: en(req) ? 'This opens on day 29.' : 'Dit gaat open op dag 29.' });
    const arr = Array.isArray(req.body && req.body.answers) ? req.body.answers : [];
    const answers = CO.COMPLETE_Q.map((_, i) => str(arr[i], 1500));
    if (!answers.some(Boolean)) return res.status(400).json({ error: en(req) ? 'Answer at least one question.' : 'Beantwoord minstens één vraag.' });
    const ch = await deps.store.update(g.uid, x => { x.completion = { answers, at: now().toISOString() }; return x; });
    res.json(view(ch, g.paid, now()));
  }));

  // Gesprekken met de Companion binnen de 30 dagen: intake, doel aanpassen, vraag, dag 30.
  const momentOk = (ch, m, t) => {
    const st = statusOf(ch, t);
    if (m === 'intake') return st === 'none';
    if (m === 'goal_change') return !!(ch && ch.pendingGoal);
    if (m === 'completion') return st === 'done' || (st === 'active' && dayOf(ch, t) >= LEN - 1);
    return m === 'question' && st !== 'none';
  };
  const talkOut = (moment, talk) => ({ moment, messages: talk.messages.map(({ role, content }) => ({ role, content })),
    turns: talk.messages.filter(m => m.role === 'user').length, max: MAX_TALK_TURNS, crisis: !!talk.crisis });

  app.get('/api/challenge/talk', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const moment = req.query.moment, ch = (await deps.store.read(g.uid)) || emptyChallenge();
    if (!CO.MOMENTS.includes(moment) || !momentOk(ch, moment, now())) return res.status(409).json({ error: en(req) ? 'This conversation is not open right now.' : 'Dit gesprek is nu niet open.' });
    const talk = (ch.talks && ch.talks[moment]) || { messages: [] };
    if (!talk.messages.length) talk.messages = [{ role: 'assistant', ...CO.opener(moment, ch, reqLang(req) || ch.lang || 'nl') }];
    res.json(talkOut(moment, talk));
  }));

  app.post('/api/challenge/talk', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const b = req.body || {}, moment = b.moment, t = now();
    const cur = (await deps.store.read(g.uid)) || emptyChallenge();
    if (!CO.MOMENTS.includes(moment) || !momentOk(cur, moment, t)) return res.status(409).json({ error: en(req) ? 'This conversation is not open right now.' : 'Dit gesprek is nu niet open.' });
    const lang = reqLang(req) || cur.lang || 'nl';
    const message = str(b.message, 2000);
    if (!message) return res.status(400).json({ error: lang === 'en' ? 'Write a message first.' : 'Schrijf eerst een bericht.' });
    const talk = JSON.parse(JSON.stringify((cur.talks && cur.talks[moment]) || { messages: [] }));
    if (!talk.messages.length) talk.messages.push({ role: 'assistant', ...CO.opener(moment, cur, lang) });
    if (talk.messages.filter(m => m.role === 'user').length >= MAX_TALK_TURNS)
      return res.status(429).json({ error: lang === 'en' ? 'This conversation is full. Save what you have, or start a new one later.' : 'Dit gesprek is vol. Bewaar wat je hebt, of begin later een nieuw gesprek.', limit: true });
    talk.messages.push({ role: 'user', content: message, at: t.toISOString() });
    const crisis = CO.crisisIn(message);
    const c = await ctxFor(g.uid, lang);
    let reply = await aiText(chat, { system: systemFor(c, lang, cur, moment, t), prompt: message, maxTokens: 600,
      messages: talk.messages.slice(-16).map(m => ({ role: m.role, content: m.content })) }, `gesprek ${moment}`);
    let entry;
    if (reply) entry = { content: CO.guardReply(reply, message, lang), src: 'ai' };
    else if (crisis) entry = { content: CO.CRISIS_TX[lang === 'en' ? 'en' : 'nl'], src: 'safety' };
    else if (CO.referIn(message)) entry = { content: CO.REFER_TX[lang === 'en' ? 'en' : 'nl'], src: 'safety' };
    else { const sr = CO.scriptedReply(moment, talk, lang, cur.pendingGoal || cur.goal); entry = { content: sr.content, step: sr.step, src: 'script' }; }
    talk.messages.push({ role: 'assistant', ...entry, at: t.toISOString() });
    if (crisis) talk.crisis = true;
    talk.messages = talk.messages.slice(-40);
    await deps.store.update(g.uid, x => { x.talks = { ...(x.talks || {}), [moment]: talk }; return x; });
    res.json({ ...talkOut(moment, talk), reply: entry.content, source: entry.src });
  }));

  app.get('/api/challenge/day/:n', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const ch = await deps.store.read(g.uid);
    const n = dayParam(req, ch, res); if (!n) return;
    const lang = reqLang(req) || ch.lang || 'nl';
    const week = weekOf(n);
    const theme = (ch.weeks[week - 1] || fallbackWeeks(lang)[week - 1]).theme;
    const uiL = uiFor(ch, lang);
    const uiBoth = { en: uiFor(ch, 'en'), nl: uiFor(ch, 'nl') };
    let c; const ctx = async () => (c === undefined ? (c = await ctxFor(g.uid, lang)) : c);
    const keys = planOk(ch) ? ch.qkeys : planFor(ch, await ctx());
    const today = keys[n - 1], tomorrow = n < LEN ? keys[n] : null;
    const sets = (ch.qset && ch.qset[lang]) || {};
    const need = [...new Set([today.key, tomorrow && tomorrow.key].filter(k => k && !sets[k]))];
    const cached = ch.content && ch.content[n] && ch.content[n].lang === lang ? ch.content[n].data : null;

    let data = cached, fresh = null;
    if (!cached || need.length) {
      const fb = fallbackDay(n, ch, lang);
      const sys = systemFor(await ctx(), lang, ch, 'day', now());
      // Dagtekst en vragensets parallel: elke call blijft onder de tijdslimiet.
      const [rawDay, rawSets] = await Promise.all([
        cached ? null : aiOrNull(chat, { system: sys, prompt: dayPrompt(n, ch, await ctx(), lang, today), schema: DAY_SCHEMA, maxTokens: 900 }, `dag ${n}`),
        need.length ? aiOrNull(chat, { system: sys, prompt: setsPrompt(need, uiBoth, ch.goal, await ctx()), schema: SETS_SCHEMA, maxTokens: 2200 }, `sets dag ${n}`) : null,
      ]);
      const en0 = lang === 'en';
      if (!cached) data = normalizeDay(rawDay, fb, { source: [blueprintLines(await ctx(), en0), today.src.join(' '), goalLines(ch.goal, en0)].join('\n'), nums: [n, LEN, week], body: CO.bodyGoal(ch.goal) });
      if (rawSets && Array.isArray(rawSets.sets)) {
        fresh = { en: {}, nl: {} };
        for (const x of rawSets.sets) if (x && need.includes(x.key)) { const p = normalizeSetPair(x, x.key, uiBoth); fresh.en[x.key] = p.en; fresh.nl[x.key] = p.nl; }
      }
      // Alleen AI-inhoud cachen; de fallback niet, zodat een volgende opvraag het opnieuw probeert.
      if (rawDay || fresh) {
        try {
          await deps.store.update(g.uid, x => {
            if (!cached && rawDay) { x.content = x.content || {}; x.content[n] = { lang, data }; }
            if (fresh) { x.qset = x.qset || {}; for (const l of ['en', 'nl']) x.qset[l] = { ...(x.qset[l] || {}), ...fresh[l] }; }
            if (!planOk(x)) x.qkeys = keys;
            return x;
          });
        } catch (e) { console.error('challenge cache-fout:', e.message); }
      }
    }
    const all = { ...sets, ...((fresh && fresh[lang]) || {}) };
    const set = all[today.key] || fallbackSet(today.key, lang, uiL);
    const next = tomorrow ? (all[tomorrow.key] || fallbackSet(tomorrow.key, lang, uiL)) : null;
    const q = buildQ(n, today, tomorrow, set, next, lang);
    const sunday = allScores(ch, n);
    res.json({ n, week, theme, ...data, q, feels: uiL.feels, didQ: uiL.didQ, vitalQ: uiL.vitalQ,
      sunday, checks: sunday ? checksOf(uiL) : checksOf(uiL).slice(-1),
      timing: { key: today.key, label: q[7], src: q[8] },
      // Oude velden voor bestaande schermen (dagoverzicht): de vragen zelf.
      think: q[0], feel: q[1], act: q[2], eveningQuestions: [q[4], q[6]] });
  }));

  app.post('/api/challenge/day/:n', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const cur = await deps.store.read(g.uid);
    const n = dayParam(req, cur, res); if (!n) return;
    const b = req.body || {};
    const at = now().toISOString();
    const L = en(req);
    let entry;
    if (b.part === 'morning') {
      entry = { done: true, at };
      if (typeof b.intention === 'string') entry.intention = str(b.intention, 1000);
      if (typeof b.feel === 'string' && b.feel.trim()) entry.feel = str(b.feel, 40);
    } else if (b.part === 'evening') {
      if (b.did != null && !['yes', 'partly', 'no'].includes(b.did)) return res.status(400).json({ error: L ? 'did must be yes, partly or no' : 'did moet yes, partly of no zijn' });
      const sc = v => (v == null || v === '' ? null : Number(v));
      const okSc = v => v === null || (Number.isInteger(v) && v >= 1 && v <= 10);
      const checks = {};
      if (b.checks != null) {
        if (typeof b.checks !== 'object') return res.status(400).json({ error: L ? 'checks must be an object' : 'checks moet een object zijn' });
        for (const [k, v] of Object.entries(b.checks)) {
          if (!CHECK_KEYS.includes(k) || !okSc(sc(v)) || sc(v) === null) return res.status(400).json({ error: L ? 'each score must be 1-10' : 'elk cijfer moet 1-10 zijn' });
          checks[k] = sc(v);
        }
      }
      const score = checks.vital != null ? checks.vital : sc(b.score);
      if (!okSc(score)) return res.status(400).json({ error: L ? 'score must be 1-10' : 'score moet 1-10 zijn' });
      // S3 SUN: op zondag (dag 2-29) vraagt het dashboard alle vijf cijfers.
      if (allScores(cur, n)) {
        if (score != null) checks.vital = score;
        const miss = CHECK_KEYS.filter(k => checks[k] == null);
        if (miss.length) return res.status(400).json({ error: L ? 'On Sundays all five scores are asked.' : 'Op zondag horen alle vijf cijfers erbij.', missing: miss });
      }
      entry = { did: b.did || null, score, note: str(b.note, 1000), at };
      if (Object.keys(checks).length) entry.checks = checks;
    } else return res.status(400).json({ error: L ? 'part must be morning or evening' : 'part moet morning of evening zijn' });
    const ch = await deps.store.update(g.uid, x => {
      x.days = x.days || {};
      x.days[n] = { ...(x.days[n] || {}), [b.part]: entry };
      return x;
    });
    res.json(view(ch, g.paid, now()));
  }));

  // Het eigen deck (gratis deel, hoort bij de Blueprint): per taal in drie stukken van tien
  // gemaakt en gecachet; zo blijft elke AI-call ruim onder de 10s van Netlify.
  app.get('/api/challenge/deck', wrap(async (req, res) => {
    const g = await gate(req, res, false); if (!g) return;
    const cur = (await deps.store.read(g.uid)) || emptyChallenge();
    const lang = reqLang(req) || cur.lang || 'nl';
    // Normaal ligt het deck er al (gemaakt direct na de Blueprint, zie buildDeck); dit is het vangnet.
    const have = deckHave(cur, lang);
    let made = {};
    if (DECK_CHUNKS.some((r, i) => !Array.isArray(have[i]))) {
      const c = await ctxFor(g.uid, lang);
      if (!c || !c.ctx) return res.status(409).json({ error: lang === 'en' ? 'Your deck appears once your Blueprint is ready.' : 'Je deck verschijnt zodra je Blueprint klaar is.', noBlueprint: true });
      made = await makeDeck({ chat, c, lang, have });
      if (Object.keys(made).length) {
        try { await deckSave(deps.store, g.uid, lang, made); }
        catch (e) { console.error('challenge deck-cache:', e.message); }
      }
    }
    const all = { ...have, ...made }, cards = [];
    DECK_CHUNKS.forEach(([a], i) => (all[i] || []).forEach((x, k) => cards.push({ n: a + k, cat: DECK_CAT(a + k), img: DECK_IMG[a + k - 1], ...x })));
    res.json({ lang, cards, complete: cards.length === LEN });
  }));

  // De eigen Coaching Guide (szinn-portal/app/guide.html): hoort bij de betaalde 30 dagen.
  // Eén keer gemaakt en bewaard in `challenge.guide`; alleen het plan-deel volgt het doel.
  // Gedeeld door de klant-route en de coach-route (admin), zodat beide exact dezelfde gids zien.
  async function sendGuide(uid, cur, req, res) {
    const GD = require('./coaching-guide');
    cur = cur || emptyChallenge();
    const lang = reqLang(req) || cur.lang || 'nl';
    const c = await ctxFor(uid, lang);
    if (!c || !c.ctx) return res.status(409).json({ error: lang === 'en' ? 'Your Coaching Guide appears once your Blueprint is ready.' : 'Je Coaching Guide verschijnt zodra je Blueprint klaar is.', noBlueprint: true });
    const goal = cur.goal && cur.goal.q1 ? cur.goal : null, intake = cur.intake && cur.intake.summary;
    const r = await GD.ensureGuide({ chat, guide: cur.guide, c, goal, intake, now: now() });
    if (r.made) {
      try { await deps.store.update(uid, x => { x.guide = r.guide; return x; }); }
      catch (e) { console.error('coaching guide opslaan:', e.message); }
    }
    res.json(GD.guideView(r.guide, c, lang, { goal, intake, now: now(), shown: r.shown }));
  }
  app.get('/api/challenge/guide', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    await sendGuide(g.uid, await deps.store.read(g.uid), req, res);
  }));

  // Coach (admin): deelnemers met voortgang, en per deelnemer dezelfde Coaching Guide.
  // deps.isAdmin(req) en deps.participants() → [{ id, name, email, challenge }].
  if (deps.isAdmin && deps.participants) {
    app.get('/api/admin/challenge', wrap(async (req, res) => {
      if (!deps.isAdmin(req)) return res.status(401).json({ error: 'Geen toegang' });
      res.json(adminRows(await deps.participants(), now()));
    }));
    app.get('/api/admin/challenge/:userId/guide', wrap(async (req, res) => {
      if (!deps.isAdmin(req)) return res.status(401).json({ error: 'Geen toegang' });
      const p = (await deps.participants()).find(x => String(x.id) === String(req.params.userId));
      if (!p || !p.challenge) return res.status(404).json({ error: 'Deze gebruiker doet (nog) niet mee aan de 30 dagen.' });
      if (!hasGuide(p.challenge) && !(p.challenge.goal && p.challenge.goal.q1))
        return res.status(404).json({ error: 'Nog geen Coaching Guide: deze deelnemer heeft nog geen doel gezet.' });
      await sendGuide(p.id, p.challenge, req, res);
    }));
  }

  app.post('/api/challenge/milestone/:m/seen', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const m = Number(req.params.m);
    if (!MILESTONES.includes(m)) return res.status(400).json({ error: en(req) ? 'Invalid milestone' : 'Ongeldige mijlpaal' });
    const ch = await deps.store.update(g.uid, x => { x.milestones = { ...(x.milestones || {}), [m]: { seen: true } }; return x; });
    res.json(view(ch, g.paid, now()));
  }));

  // Na dag 30 (§12.1): zelfde doel opnieuw (extend), aanpassen = extend + doel aanpassen
  // in de app, of een nieuw doel (new → intake opnieuw). De klant kiest het moment.
  app.post('/api/challenge/reset', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const mode = req.body?.mode;
    if (mode !== 'extend' && mode !== 'new') return res.status(400).json({ error: 'mode moet extend of new zijn' });
    const cur = await deps.store.read(g.uid);
    if (statusOf(cur, now()) === 'none' || dayOf(cur, now()) < LEN)
      return res.status(409).json({ error: en(req) ? 'Only after day 30' : 'Kan pas na dag 30' });
    const at = now().toISOString();
    const ch = await deps.store.update(g.uid, x => {
      const history = [...(x.history || []), { startedAt: x.startedAt, goal: x.goal, days: x.days, completion: x.completion || null }];
      if (mode === 'new') return { ...emptyChallenge(), history, deck: x.deck, guide: x.guide };
      // extend: nieuwe ronde van 30 dagen, zelfde doel, weekthema's, vragen en samenvatting.
      return { ...emptyChallenge(), history, status: 'active', startedAt: at, lang: x.lang, tz: x.tz || null, goal: x.goal, weeks: x.weeks,
        ui: x.ui || null, qset: x.qset || {}, deck: x.deck, guide: x.guide, intake: x.intake || null };
    });
    res.json(view(ch, g.paid, now()));
  }));
}

// Coaching Guide vooraf maken, direct na de Blueprint (netlify/functions/guide-background.js).
// Daar geldt de 10s-limiet niet: ruime AI-timeout en een paar pogingen tot alle delen bewaard
// zijn. Zelfde ensureGuide als de routes; het plan-deel volgt later het doel van de klant.
async function buildGuide({ uid, c, store, chat, tries = 3, now = () => new Date() }) {
  const GD = require('./coaching-guide');
  if (!c || !c.ctx) return { ok: false, missing: GD.PARTS };
  const ask = chat || (a => defaultChat({ ...a, timeoutMs: 60000 }));
  let missing = GD.PARTS;
  for (let i = 0; i < tries && missing.length; i++) {
    const cur = (await store.read(uid)) || emptyChallenge();
    const goal = cur.goal && cur.goal.q1 ? cur.goal : null;
    const r = await GD.ensureGuide({ chat: ask, guide: cur.guide, c, goal, intake: cur.intake && cur.intake.summary, now: now() });
    if (r.made) await store.update(uid, x => { x.guide = r.guide; return x; });
    missing = GD.PARTS.filter(p => !(r.guide && r.guide.parts[p]));
  }
  return { ok: !missing.length, missing };
}

// Alignment Deck vooraf maken, direct na de Blueprint (guide-background.js): dertig kaarten
// uit de zojuist geschreven Blueprint-teksten, in de taal van de Blueprint. Bij een
// her-generatie (fresh) wordt het deck opnieuw gemaakt uit de nieuwe teksten.
async function buildDeck({ uid, c, store, chat, tries = 3, fresh = true }) {
  if (!c || !c.ctx) return { ok: false, cards: 0 };
  const ask = chat || (a => defaultChat({ ...a, timeoutMs: 60000 }));
  const lang = c.lang === 'en' ? 'en' : 'nl';
  let have = fresh ? {} : deckHave(await store.read(uid), lang);
  // Het oude deck blijft staan tot er nieuwe kaarten zijn; pas de eerste opslag vervangt het.
  let replace = fresh;
  for (let i = 0; i < tries && Object.keys(have).length < DECK_CHUNKS.length; i++) {
    const made = await makeDeck({ chat: ask, c, lang, have });
    if (Object.keys(made).length) { await deckSave(store, uid, lang, made, replace); replace = false; }
    have = { ...have, ...made };
  }
  const n = Object.keys(have).length;
  return { ok: n === DECK_CHUNKS.length, cards: n * 10 };
}

module.exports = {
  registerChallengeRoutes, buildGuide, buildDeck, blueprintExcerpt, blobsStore, sqliteStore, coachContext, guardTurn,
  // voor de test
  rawDay, dayNumber, weekOf, doneDays, stepsDone, nextMilestone, statusOf, view, parseJSON, adminRow, adminRows,
  normalizeDay, normalizeWeeks, fallbackDay, emptyChallenge, MILESTONES, QUOTES,
  normalizeSet, normalizeSetPair, fallbackSet, buildQ, lineOk, pairOk, isYesNo, labelOk, toneOk, factsOk,
  normalizeUI, uiFor, checksOf, promptVars, systemFor, summaryText, scriptFields, FIXED, CHECK_KEYS, UI_FB,
  // gedeeld met lib/coaching-guide.js
  baseSystem, ASTRO_RX,
};
