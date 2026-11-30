'use strict';
// "30 dagen"-coaching: één eigen doel, 4 weekthema's en per dag een Ochtend
// (denken/handelen/voelen, één stap, quote, korte oefening) en een Avond
// (stap gezet?, score, één zin). Gedeeld door api.js (Netlify Blobs) en
// server.js (SQLite): beide backends roepen alleen registerChallengeRoutes aan
// met hun eigen auth/betaald/opslag. Staat per gebruiker in `user.challenge`.
//
// AI via de snelle companion-route (Gemini Flash-Lite); elke call blijft ruim
// onder de 10s van Netlify. Een AI-fout geeft altijd een vaste fallbacktekst.

const { tone } = require('./tone-of-voice');
const { amsterdamDate, companionSystem } = require('./daily-reading');

const LEN = 30;
const MILESTONES = [5, 10, 15, 20, 25, 30];
const AI_TIMEOUT_MS = 7000; // + DB/Blobs blijft onder de 10s van Netlify

// ── Pure logica ───────────────────────────────────────────────────────────────
// Dagnummer sinds start in Europe/Amsterdam (dag 1 = startdag), ongeklemd.
function rawDay(startedAt, now = new Date()) {
  if (!startedAt) return 0;
  const a = Date.parse(amsterdamDate(new Date(startedAt)));
  const b = Date.parse(amsterdamDate(now));
  return Math.round((b - a) / 86400000) + 1;
}
const dayNumber = (startedAt, now) => Math.max(1, Math.min(LEN, rawDay(startedAt, now)));
const weekOf = n => Math.min(4, Math.floor((n - 1) / 7) + 1);

function doneDays(days = {}) {
  return Object.values(days).filter(d => d && ((d.morning && d.morning.done) || d.evening)).length;
}
function stepsDone(days = {}) {
  return Object.values(days).filter(d => d && d.evening && d.evening.did === 'yes').length;
}
const nextMilestone = done => MILESTONES.find(m => m > done) || null;

function statusOf(ch, now) {
  if (!ch || !ch.startedAt || ch.status === 'none') return 'none';
  const r = rawDay(ch.startedAt, now);
  return (r > LEN || (r === LEN && ch.days?.[LEN]?.evening)) ? 'done' : 'active';
}

const emptyChallenge = () => ({ status: 'none', startedAt: null, lang: null,
  goal: { q1: '', q2: '', q3: '' }, weeks: [], days: {}, content: {}, milestones: {}, history: [] });

// Publieke vorm (GET /api/challenge); content blijft intern.
function view(ch, paid, now = new Date()) {
  ch = ch || emptyChallenge();
  const status = statusOf(ch, now);
  const done = doneDays(ch.days);
  const milestones = {};
  for (const m of MILESTONES) if (done >= m) milestones[m] = { seen: !!ch.milestones?.[m]?.seen };
  const days = {};
  for (const [k, d] of Object.entries(ch.days || {})) days[k] = { morning: d.morning || null, evening: d.evening || null };
  return {
    paid: !!paid, status,
    startedAt: status === 'none' ? null : ch.startedAt,
    day: status === 'none' ? 0 : dayNumber(ch.startedAt, now),
    goal: ch.goal || { q1: '', q2: '', q3: '' },
    weeks: ch.weeks || [], days,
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

// ── Fallbacks (prototype-teksten) ─────────────────────────────────────────────
const WEEKS_FB = {
  en: [['Start gently', 'Arrive in your rhythm. Small steps, no pressure: you learn what your morning and evening ask of you.'],
    ['Find what feels good', 'Notice what works for you. Keep what gives energy, adjust what does not.'],
    ['Steady, not strict', 'Keep going with kindness. Consistency matters more than perfection; a missed day is just a new start.'],
    ['Make it yours', 'Make the practice your own and look back on how far you have come towards your goal.']],
  nl: [['Rustig beginnen', 'Kom aan in je ritme. Kleine stappen, geen druk: je leert wat je ochtend en avond van je vragen.'],
    ['Vind wat goed voelt', 'Merk wat voor jou werkt. Houd vast wat energie geeft, pas aan wat dat niet doet.'],
    ['Stevig, niet streng', 'Ga door met mildheid. Volhouden telt meer dan perfectie; een gemiste dag is gewoon een nieuw begin.'],
    ['Maak het van jou', 'Maak de oefening van jezelf en kijk terug hoe ver je bent gekomen richting je doel.']],
};
const fallbackWeeks = lang => WEEKS_FB[lang].map(([theme, intro], i) => ({ n: i + 1, theme, intro }));

const QUOTES = [
  ['I feel first. That is not a weakness; it is how I know.', 'Ik voel eerst. Dat is geen zwakte; zo weet ik het.'],
  ['I name the feeling first. Then I choose.', 'Eerst benoem ik het gevoel. Dan kies ik.'],
  ['My foundation is my strength, not my ceiling.', 'Mijn fundament is mijn kracht, niet mijn plafond.'],
  ['I can feel the wave without becoming the wave.', 'Ik kan de golf voelen zonder de golf te worden.'],
  ["I don't have to wait for permission to take my place.", 'Ik hoef niet op toestemming te wachten om mijn plek in te nemen.'],
  ['I finish before I begin something new.', 'Ik maak af voordat ik aan iets nieuws begin.'],
  ['I may say things lightly. Not everything needs weight.', 'Ik mag dingen licht zeggen. Niet alles hoeft zwaar te zijn.'],
];
const PRACTICES = {
  en: [['breath', 'Three slow breaths', 'Sit or stand, feet on the floor. Breathe in for four counts, out for six. Three times. Notice where your body softens.'],
    ['meditation', 'One quiet minute', 'Close your eyes for one minute. Let thoughts pass like clouds and come back to your breath each time you drift.'],
    ['movement', 'Shake it loose', 'Stand up and gently shake your hands, arms and legs for thirty seconds. Then stand still and feel what is moving.']],
  nl: [['breath', 'Drie langzame ademhalingen', 'Ga zitten of staan, voeten op de grond. Adem vier tellen in, zes tellen uit. Drie keer. Merk waar je lijf zachter wordt.'],
    ['meditation', 'Eén stille minuut', 'Sluit een minuut je ogen. Laat gedachten voorbijdrijven als wolken en kom steeds terug bij je adem.'],
    ['movement', 'Schud het los', 'Sta op en schud dertig seconden zachtjes je handen, armen en benen los. Sta daarna stil en voel wat er beweegt.']],
};

function fallbackDay(n, ch, lang) {
  const en = lang === 'en';
  const g = str(ch.goal?.q1, 200) || '…';
  const w = (ch.weeks && ch.weeks[weekOf(n) - 1]) || fallbackWeeks(lang)[weekOf(n) - 1];
  const [kind, title, text] = PRACTICES[lang][(n - 1) % 3];
  return {
    title: en ? `Day ${n}: one small step` : `Dag ${n}: één kleine stap`,
    intro: w.intro,
    think: en ? `I can go slowly and still arrive. Hold that thought about “${g}” today, especially when the old all-or-nothing shows up.`
      : `Ik mag langzaam gaan en toch aankomen. Houd die gedachte over “${g}” vandaag vast, vooral als het oude alles-of-niets opduikt.`,
    act: en ? `For “${g}”, take one small, steady step and give it your full attention. Keep it small enough to finish today.`
      : `Zet voor “${g}” één kleine, stevige stap en geef hem je volle aandacht. Houd hem klein genoeg om vandaag af te ronden.`,
    feel: en ? 'Feel your feet on the ground and your breath in your belly before you begin. Notice how you feel before you push on.'
      : 'Voel je voeten op de grond en je adem in je buik voordat je begint. Merk op hoe je je voelt voordat je doorzet.',
    step: en ? `Choose one action for “${g}” that takes less than fifteen minutes, and do it before tonight.`
      : `Kies één actie voor “${g}” die minder dan een kwartier kost, en doe hem vóór vanavond.`,
    quote: QUOTES[(n - 1) % QUOTES.length][en ? 0 : 1],
    practice: { kind, title, text },
    eveningQuestions: en ? ['What helped you today?', 'What do you want to take into tomorrow?']
      : ['Wat hielp je vandaag?', 'Wat wil je meenemen naar morgen?'],
  };
}

// Vult ontbrekende/ongeldige velden uit de fallback; modeloutput is nooit leidend voor de vorm.
function normalizeDay(raw, fb) {
  const out = {};
  for (const k of ['title', 'intro', 'think', 'act', 'feel', 'step', 'quote']) out[k] = str(raw?.[k]) || fb[k];
  const p = raw?.practice || {};
  out.practice = {
    kind: ['breath', 'meditation', 'movement'].includes(p.kind) ? p.kind : fb.practice.kind,
    title: str(p.title, 120) || fb.practice.title,
    text: str(p.text) || fb.practice.text,
  };
  const qs = Array.isArray(raw?.eveningQuestions) ? raw.eveningQuestions.map(q => str(q, 300)).filter(Boolean).slice(0, 2) : [];
  out.eveningQuestions = qs.length === 2 ? qs : fb.eveningQuestions;
  return out;
}
function normalizeWeeks(raw, lang) {
  const fb = fallbackWeeks(lang);
  const arr = Array.isArray(raw?.weeks) ? raw.weeks : [];
  return fb.map((w, i) => ({ n: i + 1, theme: str(arr[i]?.theme, 120) || w.theme, intro: str(arr[i]?.intro, 600) || w.intro }));
}

// ── Prompts ───────────────────────────────────────────────────────────────────
// c = companionContext-resultaat (kan leeg zijn zonder voltooide Blueprint).
function systemFor(c, lang) {
  if (c && c.ctx) return companionSystem({ ...c, lang }); // bevat tone(lang) + vaste kaartgegevens
  return `${tone(lang)}\n${lang === 'en' ? 'Reply entirely in English.' : 'Antwoord volledig in het Nederlands.'}`;
}
function blueprintLines(c, en) {
  const t = c && c.texts;
  if (!t) return '';
  const tk = (t.tikkun && t.tikkun.cards) || [];
  const L = t.integration && t.integration.layers;
  return [
    t.summary?.oneLiner && `${en ? 'Blueprint core' : 'Kern Blueprint'}: ${t.summary.oneLiner}`,
    t.summary?.tikkunSub && `Tikkun: ${t.summary.tikkunSub}`,
    ...tk.slice(0, 2).map(x => `- ${x.title}: ${str(x.body, 400)}`),
    L?.focus && `${en ? 'Focus' : 'Focus'}: ${L.focus}`,
  ].filter(Boolean).join('\n');
}
function goalLines(goal, en) {
  return en
    ? `Their 30-day goal: "${str(goal.q1, 400)}"\nWhy it matters: "${str(goal.q2, 400)}"\nWhat it makes possible: "${str(goal.q3, 400)}"`
    : `Hun doel voor 30 dagen: "${str(goal.q1, 400)}"\nWaarom belangrijk: "${str(goal.q2, 400)}"\nWat het mogelijk maakt: "${str(goal.q3, 400)}"`;
}

const S = { type: 'string' };
const WEEKS_SCHEMA = { type: 'object', additionalProperties: false, required: ['weeks'], properties: {
  weeks: { type: 'array', minItems: 4, maxItems: 4, items: { type: 'object', additionalProperties: false,
    required: ['theme', 'intro'], properties: { theme: S, intro: S } } } } };
const DAY_SCHEMA = { type: 'object', additionalProperties: false,
  required: ['title', 'intro', 'think', 'act', 'feel', 'step', 'quote', 'practice', 'eveningQuestions'],
  properties: { title: S, intro: S, think: S, act: S, feel: S, step: S, quote: S,
    practice: { type: 'object', additionalProperties: false, required: ['kind', 'title', 'text'],
      properties: { kind: { type: 'string', enum: ['breath', 'meditation', 'movement'] }, title: S, text: S } },
    eveningQuestions: { type: 'array', minItems: 2, maxItems: 2, items: S } } };

function weeksPrompt(goal, c, lang) {
  const en = lang === 'en';
  return en
    ? `Design a 30-day integration journey in four weeks (days 1-7, 8-14, 15-21, 22-30) for this person, built from their goal and their Blueprint. Week 1 is about arriving gently, week 4 about making it their own and looking back.
${goalLines(goal, true)}
${blueprintLines(c, true)}
Return JSON: weeks = 4 objects with theme (2-4 words) and intro (1-2 short sentences, speaking to them as "you", linked to their goal).`
    : `Ontwerp een integratiereis van 30 dagen in vier weken (dag 1-7, 8-14, 15-21, 22-30) voor deze persoon, gebouwd uit hun doel en hun Blueprint. Week 1 gaat over rustig aankomen, week 4 over het eigen maken en terugkijken.
${goalLines(goal, false)}
${blueprintLines(c, false)}
Geef JSON: weeks = 4 objecten met theme (2-4 woorden) en intro (1-2 korte zinnen, in de jij-vorm, gekoppeld aan hun doel).`;
}
function dayPrompt(n, ch, c, lang) {
  const en = lang === 'en';
  const w = ch.weeks[weekOf(n) - 1] || fallbackWeeks(lang)[weekOf(n) - 1];
  return en
    ? `Write the Morning for day ${n} of 30 (week ${weekOf(n)}: "${w.theme}" — ${w.intro}).
${goalLines(ch.goal, true)}
${blueprintLines(c, true)}
Use today's sky and personal numbers from the system prompt where it fits; never calculate anything yourself.
Fields: title (max 8 words), intro (1-2 sentences about today), think (how to think today: 2-3 sentences, a reframe linked to the goal and their pattern), act (how to act: 1-2 sentences, concrete), feel (how to feel: 2 sentences, body-based), step (ONE concrete small step towards the goal that fits in today, max 25 words), quote (a short first-person affirmation that fits their Blueprint, max 20 words), practice (kind breath|meditation|movement, title max 5 words, text: a guided exercise of at most one minute, 2-3 sentences), eveningQuestions (2 short reflection questions for tonight about today's step).`
    : `Schrijf de Ochtend voor dag ${n} van 30 (week ${weekOf(n)}: "${w.theme}" — ${w.intro}).
${goalLines(ch.goal, false)}
${blueprintLines(c, false)}
Gebruik waar het past de lucht en persoonlijke getallen van vandaag uit het systeem-prompt; reken nooit zelf iets uit.
Velden: title (max 8 woorden), intro (1-2 zinnen over vandaag), think (hoe te denken: 2-3 zinnen, een kanteling gekoppeld aan het doel en hun patroon), act (hoe te handelen: 1-2 zinnen, concreet), feel (hoe te voelen: 2 zinnen, vanuit het lijf), step (ÉÉN concrete kleine stap richting het doel die vandaag past, max 25 woorden), quote (korte affirmatie in de ik-vorm die past bij hun Blueprint, max 20 woorden), practice (kind breath|meditation|movement, title max 5 woorden, text: een begeleide oefening van hooguit een minuut, 2-3 zinnen), eveningQuestions (2 korte reflectievragen voor vanavond over de stap van vandaag).`;
}

// Standaard-LLM: companion-provider. Geeft null zonder sleutel (→ fallback).
async function defaultChat({ system, prompt, schema, maxTokens }) {
  const { companionChat, companionConfigured } = require('./companion-llm');
  if (!companionConfigured()) return null;
  return companionChat({ system, messages: [{ role: 'user', content: prompt }], maxTokens, jsonSchema: schema, timeoutMs: AI_TIMEOUT_MS });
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

// ── Routes ────────────────────────────────────────────────────────────────────
// deps: { userId(req), paid(req), context(userId, lang), store, chat?, now? }
function registerChallengeRoutes(app, deps) {
  const chat = deps.chat || defaultChat;
  const now = () => (deps.now ? deps.now() : new Date());
  const reqLang = req => { const l = req.query?.lang || req.body?.lang; return l === 'en' || l === 'nl' ? l : null; };
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

  // Login (401) en, voor schrijven/inhoud, betaald (402).
  async function gate(req, res, needPaid) {
    const uid = deps.userId(req);
    if (!uid) { res.status(401).json({ error: 'Niet ingelogd' }); return null; }
    const paid = !!(await deps.paid(req));
    if (needPaid && !paid) {
      res.status(402).json({ error: reqLang(req) === 'en' ? 'The 30 days are part of the subscription.' : 'De 30 dagen horen bij het abonnement.', needPayment: true });
      return null;
    }
    return { uid, paid };
  }
  const dayParam = (req, ch, res) => {
    const n = Number(req.params.n);
    if (statusOf(ch, now()) === 'none') { res.status(409).json({ error: 'Nog geen 30 dagen gestart' }); return null; }
    if (!Number.isInteger(n) || n < 1 || n > dayNumber(ch.startedAt, now())) { res.status(400).json({ error: 'Ongeldige dag' }); return null; }
    return n;
  };
  const ctxFor = async (uid, lang) => { try { return (await deps.context(uid, lang)) || null; } catch (e) { console.error('challenge context:', e.message); return null; } };

  app.get('/api/challenge', wrap(async (req, res) => {
    const g = await gate(req, res, false); if (!g) return;
    res.json(view(await deps.store.read(g.uid), g.paid, now()));
  }));

  app.post('/api/challenge/goal', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const b = req.body || {};
    const goal = { q1: str(b.q1, 1000), q2: str(b.q2, 1000), q3: str(b.q3, 1000) };
    if (!goal.q1) return res.status(400).json({ error: 'Vul in elk geval je doel in.' });
    const c = await ctxFor(g.uid, reqLang(req));
    const lang = reqLang(req) || (c && c.lang) || 'nl';
    const raw = await aiOrNull(chat, { system: systemFor(c, lang), prompt: weeksPrompt(goal, c, lang), schema: WEEKS_SCHEMA, maxTokens: 700 }, 'weken');
    const weeks = normalizeWeeks(raw, lang);
    const at = now().toISOString();
    const ch = await deps.store.update(g.uid, ch => {
      // Lopende reis: alleen doel/weken bijwerken, voortgang blijft. Anders vers starten.
      if (statusOf(ch, now()) === 'active') return { ...ch, goal, weeks, lang, content: {} };
      return { ...emptyChallenge(), history: ch.history || [], status: 'active', startedAt: at, lang, goal, weeks };
    });
    res.json(view(ch, g.paid, now()));
  }));

  app.get('/api/challenge/day/:n', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const ch = await deps.store.read(g.uid);
    const n = dayParam(req, ch, res); if (!n) return;
    const lang = reqLang(req) || ch.lang || 'nl';
    const week = weekOf(n);
    const theme = (ch.weeks[week - 1] || fallbackWeeks(lang)[week - 1]).theme;
    const cached = ch.content && ch.content[n];
    if (cached && cached.lang === lang) return res.json({ n, week, theme, ...cached.data });

    const fb = fallbackDay(n, ch, lang);
    const c = await ctxFor(g.uid, lang);
    const raw = await aiOrNull(chat, { system: systemFor(c, lang), prompt: dayPrompt(n, ch, c, lang), schema: DAY_SCHEMA, maxTokens: 1000 }, `dag ${n}`);
    const data = normalizeDay(raw, fb);
    // Alleen AI-inhoud cachen; de fallback niet, zodat een volgende opvraag het opnieuw probeert.
    if (raw) {
      try { await deps.store.update(g.uid, x => { x.content = x.content || {}; x.content[n] = { lang, data }; return x; }); }
      catch (e) { console.error('challenge cache-fout:', e.message); }
    }
    res.json({ n, week, theme, ...data });
  }));

  app.post('/api/challenge/day/:n', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const n = dayParam(req, await deps.store.read(g.uid), res); if (!n) return;
    const b = req.body || {};
    const at = now().toISOString();
    let entry;
    if (b.part === 'morning') {
      entry = { done: true, at };
      if (typeof b.intention === 'string') entry.intention = str(b.intention, 1000);
    } else if (b.part === 'evening') {
      if (b.did != null && !['yes', 'partly', 'no'].includes(b.did)) return res.status(400).json({ error: 'did moet yes, partly of no zijn' });
      const score = b.score == null || b.score === '' ? null : Number(b.score);
      if (score !== null && !(Number.isInteger(score) && score >= 1 && score <= 10)) return res.status(400).json({ error: 'score moet 1-10 zijn' });
      entry = { did: b.did || null, score, note: str(b.note, 1000), at };
    } else return res.status(400).json({ error: 'part moet morning of evening zijn' });
    const ch = await deps.store.update(g.uid, x => {
      x.days = x.days || {};
      x.days[n] = { ...(x.days[n] || {}), [b.part]: entry };
      return x;
    });
    res.json(view(ch, g.paid, now()));
  }));

  app.post('/api/challenge/milestone/:m/seen', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const m = Number(req.params.m);
    if (!MILESTONES.includes(m)) return res.status(400).json({ error: 'Ongeldige mijlpaal' });
    const ch = await deps.store.update(g.uid, x => { x.milestones = { ...(x.milestones || {}), [m]: { seen: true } }; return x; });
    res.json(view(ch, g.paid, now()));
  }));

  app.post('/api/challenge/reset', wrap(async (req, res) => {
    const g = await gate(req, res, true); if (!g) return;
    const mode = req.body?.mode;
    if (mode !== 'extend' && mode !== 'new') return res.status(400).json({ error: 'mode moet extend of new zijn' });
    const cur = await deps.store.read(g.uid);
    if (statusOf(cur, now()) === 'none' || dayNumber(cur.startedAt, now()) < LEN)
      return res.status(409).json({ error: 'Kan pas na dag 30' });
    const at = now().toISOString();
    const ch = await deps.store.update(g.uid, x => {
      const history = [...(x.history || []), { startedAt: x.startedAt, goal: x.goal, days: x.days }];
      if (mode === 'new') return { ...emptyChallenge(), history };
      // extend: nieuwe ronde van 30 dagen, zelfde doel en weekthema's.
      return { ...emptyChallenge(), history, status: 'active', startedAt: at, lang: x.lang, goal: x.goal, weeks: x.weeks };
    });
    res.json(view(ch, g.paid, now()));
  }));
}

module.exports = {
  registerChallengeRoutes, blobsStore, sqliteStore,
  // voor de test
  rawDay, dayNumber, weekOf, doneDays, stepsDone, nextMilestone, statusOf, view, parseJSON,
  normalizeDay, normalizeWeeks, fallbackDay, emptyChallenge, MILESTONES,
};
