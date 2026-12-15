'use strict';
// Zelfcontrole: node lib/challenge.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const express = require('express');
const C = require('./challenge');
const CO = require('./challenge-coach');
const CP = require('./companion-prompt');
const TM = require('./challenge-timing');
const { TONE_NL } = require('./tone-of-voice');

// ── Companion-prompt letterlijk (§1-12) ──────────────────────────────────────
{
  const src = path.join(__dirname, '..', 'additionInfo', 'SZINN_Companion_Systeemprompt_30_Dagen.md');
  if (fs.existsSync(src)) { // additionInfo/ is niet getrackt: alleen lokaal te vergelijken
    const L = fs.readFileSync(src, 'utf8').split('\n');
    assert.strictEqual(CP.PROMPT, L.slice(L.indexOf('---') + 1, L.lastIndexOf('---')).join('\n').trim(), 'prompt wijkt af van de bron');
  }
  for (const x of ['## 1. WHO YOU ARE', '## 9. GUARDRAILS (NON-NEGOTIABLE)', '113 Zelfmoordpreventie: call 113 or 0800-0113 (free), or chat at 113.nl', 'emergency services (112 in the EU)',
    'a GP / huisarts, psychologist or therapist', '### The Shift (5 steps for stuck moments)', '### 12.5 What the platform keeps', 'Name this only when the client asks'])
    assert.ok(CP.PROMPT.includes(x), 'prompt bevat: ' + x);
  assert.ok(!CP.PROMPT.includes('©'), 'de ©-regel hoort er niet bij');
  const f = CP.fillPrompt({ client_name: 'Kim', goal: '', moment: 'day' });
  assert.ok(f.includes('**Name:** Kim') && f.includes('{{goal}}') && f.includes('{{moment}}') === false, 'lege variabele blijft staan, gevulde wordt vervangen');
}

// ── Dagnummer in de tijdzone van de klant ────────────────────────────────────
// 23:30 UTC op 1 jan = 00:30 op 2 jan in Amsterdam → zelfde dag als 2 jan 12:00.
assert.strictEqual(C.rawDay('2026-01-01T23:30:00Z', new Date('2026-01-02T12:00:00Z')), 1);
assert.strictEqual(C.rawDay('2026-01-01T23:10:00Z', new Date('2026-01-02T22:50:00Z')), 1); // beide 2 jan in A'dam (00:10 en 23:50)
assert.strictEqual(C.rawDay('2026-01-01T10:00:00Z', new Date('2026-01-01T23:30:00Z')), 2); // middernacht A'dam gepasseerd
assert.strictEqual(C.rawDay('2026-03-28T12:00:00Z', new Date('2026-03-30T12:00:00Z')), 3); // over de zomertijd heen
assert.strictEqual(C.rawDay('2026-01-01T10:00:00Z', new Date('2026-01-01T23:30:00Z'), 'America/New_York'), 1, 'New York: nog dezelfde dag');
assert.strictEqual(C.rawDay('2026-01-01T10:00:00Z', new Date('2026-01-01T23:30:00Z'), 'Not/AZone'), 2, 'ongeldige tz → Amsterdam');
assert.strictEqual(C.dayNumber('2026-01-01T12:00:00Z', new Date('2026-03-01T12:00:00Z')), 30); // max 30
assert.deepStrictEqual([1, 7, 8, 21, 22, 30].map(C.weekOf), [1, 1, 2, 3, 4, 4]);

// ── doneDays / stepsDone / nextMilestone ─────────────────────────────────────
const days = { 1: { morning: { done: true } }, 2: { evening: { did: 'yes' } }, 3: { evening: { did: 'partly' } }, 4: {} };
assert.strictEqual(C.doneDays(days), 3);
assert.strictEqual(C.stepsDone(days), 1);
assert.strictEqual(C.nextMilestone(0), 5);
assert.strictEqual(C.nextMilestone(5), 10);
assert.strictEqual(C.nextMilestone(30), null);

// ── Modeloutput ──────────────────────────────────────────────────────────────
assert.deepStrictEqual(C.parseJSON('```json\n{"a":1}\n```'), { a: 1 });
assert.throws(() => C.parseJSON('sorry, geen json'));
const fb = C.fallbackDay(1, { goal: { q1: 'x' }, weeks: [] }, 'nl');
const d = C.normalizeDay({ step: 'S', practice: { kind: 'dance' } }, fb);
assert.strictEqual(d.step, 'S');
assert.strictEqual(d.quote, fb.quote);
assert.strictEqual(d.practice.kind, fb.practice.kind);
assert.strictEqual(C.normalizeWeeks(null, 'en')[0].theme, 'See the pattern');
// S7(a) dagtekst: getallen/tekens alleen uit de gegevens; S7(b) toon; §12.4 eetdoel.
assert.strictEqual(C.normalizeDay({ intro: 'Today, Full Moon in Gemini, speaks to your goal.' }, fb, { source: 'Full Moon 2°20\' Gemini', nums: [3] }).intro, 'Today, Full Moon in Gemini, speaks to your goal.');
assert.strictEqual(C.normalizeDay({ intro: 'Your Sun in Leo and Life Path 7 shape today.' }, fb, { source: 'Life Path 2', nums: [3] }).intro, fb.intro, 'verzonnen teken/getal → fallback');
assert.strictEqual(C.normalizeDay({ step: 'Weigh yourself and eat 1200 kcal.' }, fb, { body: true }).step, fb.step, 'eetdoel: geen calorieën');
assert.strictEqual(C.normalizeDay({ quote: 'The universe has a plan and you will reach it.' }, fb).quote, fb.quote, 'cliché → fallback');
// Neutrale affirmaties (geen persoonlijke decks).
for (const [e, n] of C.QUOTES) for (const x of [e, n]) assert.ok(!/feel first|wave|foundation|permission|finish before|lightly/i.test(x), 'neutraal: ' + x);

// ── Sectie S6/S7: q-formaat en controles ─────────────────────────────────────
const isQ = s => typeof s === 'string' && s.trim().endsWith('?') && s.split(/\s+/).length <= 20 && !/[—–]/.test(s);
assert.ok(C.lineOk('What do you tell yourself about your goal today?', 'mThink'));
assert.ok(!C.lineOk('What does the Full Moon say about your goal?', 'mThink'), 'geen astrologietaal');
assert.ok(!C.lineOk('Your goal today — what is it?', 'mThink'), 'geen em-dash');
assert.ok(!C.lineOk('Take your step.', 'mAct'), 'moet een vraag zijn');
assert.ok(!C.lineOk(Array(22).fill('word').join(' ') + '?', 'mThink'), 'max twintig woorden');
assert.ok(C.lineOk('Full Moon: an honest look at where you stand', 'label'), 'label mag de timing noemen');
assert.ok(!C.lineOk('Did you take a step toward your goal?', 'mAct'), 'S4: open, geen ja/nee');
assert.ok(!C.lineOk('Heb je vandaag aan je doel gewerkt?', 'mAct'), 'S4: NL ja/nee');
assert.ok(!C.lineOk('What do you tell yourself today?', 'mThink'), 'S3: Denken noemt het doel');
assert.ok(C.lineOk('What do you want today?', 'mFeel'), 'Voelen hoeft het doel niet te noemen');
assert.ok(!C.lineOk(Array(21).fill('word').join(' ') + '?', 'preview'), 'S7: vooruitblik max twintig woorden');
assert.ok(!C.lineOk('What will 3 small steps do for your goal?', 'mAct'), 'S7(a): geen getallen in een vraag');
assert.ok(!C.lineOk('Wat wilt u vandaag voor uw doel doen?', 'mAct'), 'NL: je, nooit u');
assert.ok(!C.lineOk('How will you catch up on your goal?', 'mAct'), 'nooit inhalen');
assert.ok(C.labelOk('An 8 day: decide on your own authority', 'pd8') && !C.labelOk('A 4 day: build', 'pd8') && !C.labelOk('Full Moon: look', 'newmoon'), 'S7(a) labels');
assert.ok(C.isYesNo('Did I take my step today?') && C.isYesNo('Heb ik vandaag mijn stap gezet?') && !C.isYesNo('Hoe stevig voelde ik me?'));
for (const lang of ['en', 'nl']) for (const key of TM.KEYS) {
  const fs0 = C.fallbackSet(key, lang);
  for (const f of ['mThink', 'mFeel', 'mAct', 'mDo', 'eThink', 'eFeel', 'preview']) assert.ok(C.lineOk(fs0[f], f, key), `fallback ${lang} ${key}.${f}: ${fs0[f]}`);
  assert.ok(C.lineOk(fs0.label, 'label', key), `label ${lang} ${key}`);
  for (const f of ['mThink', 'mFeel', 'mAct', 'mDo', 'eThink', 'preview']) assert.ok(C.pairOk(C.fallbackSet(key, 'en')[f], C.fallbackSet(key, 'nl')[f]), `fallback tegenhangers ${key}.${f}`);
}
for (const lang of ['en', 'nl']) { const u = C.UI_FB[lang]; assert.ok(C.isYesNo(u.didQ)); assert.strictEqual(C.checksOf(u).length, 5); assert.strictEqual(C.checksOf(u)[4].key, 'vital'); }
const ns = C.normalizeSet({ label: 'An 8 day: decide on your own authority', mThink: 'Wat?', mFeel: 'Which word do you choose for today?', mAct: 'Moon step?' }, 'pd8', 'en');
assert.strictEqual(ns.mFeel, 'Which word do you choose for today?');
assert.strictEqual(ns.mAct, C.fallbackSet('pd8', 'en').mAct, 'astrologietaal → vaste regel');
// S7 tegenhangers: als één taal faalt, vallen beide talen terug.
{
  const ui = { en: C.UI_FB.en, nl: C.UI_FB.nl };
  const p = C.normalizeSetPair({ key: 'pd4', en: { mThink: 'What structure does your goal need from you today?', mFeel: 'How do you want to feel today?' },
    nl: { mThink: 'Welke structuur vraagt je doel vandaag van je?', mFeel: 'Heb je zin in vandaag?' } }, 'pd4', ui);
  assert.strictEqual(p.en.mThink, 'What structure does your goal need from you today?'); assert.strictEqual(p.nl.mThink, 'Welke structuur vraagt je doel vandaag van je?');
  assert.strictEqual(p.en.mFeel, C.fallbackSet('pd4', 'en').mFeel, 'NL ja/nee → ook EN terug naar vast');
  assert.strictEqual(p.nl.mFeel, C.fallbackSet('pd4', 'nl').mFeel);
  const u = C.normalizeUI({ en: { feels: ['calm', 'open', 'steady'], didQ: 'Did I take my step today?', vitalQ: 'How steady did I feel today?', checks: ['How mine was today?', 'How close did I come to my step?', 'How focused was I?', 'How rested was I?'] },
    nl: { feels: ['kalm', 'open', 'stevig'], didQ: 'Wat deed ik vandaag?', vitalQ: 'Hoe stevig voelde ik me vandaag?', checks: ['Hoe eigen was vandaag?', 'Hoe dichtbij kwam ik?', 'Hoe gefocust was ik?', 'Hoe uitgerust was ik?'] } });
  assert.deepStrictEqual(u.nl.feels, ['kalm', 'open', 'stevig']); assert.strictEqual(u.en.vitalQ, 'How steady did I feel today?');
  assert.strictEqual(u.en.didQ, C.UI_FB.en.didQ, 'NL avond-Handelen geen ja/nee → beide vast');
  assert.strictEqual(u.nl.checks[2], 'Hoe gefocust was ik?');
  assert.deepStrictEqual(C.normalizeUI({ nl: { feels: ['Rustig', 'twee woorden', 'x'] } }).nl.feels, ['rustig', 'helder', 'licht']);
}
const set = C.fallbackSet('pd4', 'en'), nx = C.fallbackSet('pd9', 'en');
const day = (n, extra) => ({ n, key: 'pd4', src: ['Personal Day 4 in Personal Month 1', 'Persoonlijke Dag 4 in Persoonlijke Maand 1'], sunday: false, ...extra });
let q = C.buildQ(5, day(5), day(6), set, nx, 'en');
assert.strictEqual(q.length, 9, 'S6: negen velden');
q.slice(0, 7).forEach((x, i) => assert.ok(isQ(x), 'S6 vraag ' + i + ': ' + x));
assert.strictEqual(q[6], nx.preview, 'vooruitblik komt uit de set van morgen');
assert.strictEqual(q[7], set.label); assert.strictEqual(q[8], 'Personal Day 4 in Personal Month 1');
q = C.buildQ(1, day(1), day(2), set, nx, 'nl');
assert.strictEqual(q[0], C.FIXED.D1[1]); assert.strictEqual(q[4], C.FIXED.D1E[1]); assert.strictEqual(q[8], 'Persoonlijke Dag 4 in Persoonlijke Maand 1');
assert.strictEqual(C.buildQ(7, day(7, { sunday: true }), day(8), set, nx, 'en')[4], C.FIXED.SUN[0]);
assert.strictEqual(C.buildQ(29, day(29), day(30), set, nx, 'en')[6], C.FIXED.P30[0]);
q = C.buildQ(30, day(30, { key: 'day30', src: ['Day 30 of 30 · x', 'Dag 30 van 30 · x'] }), null, C.fallbackSet('day30', 'en'), null, 'en');
assert.strictEqual(q[6], C.FIXED.END[0]); assert.ok(q[8].startsWith('Day 30 of 30 · '));
// Datalaag S2: dag 30 wint, elke dag precies één timing, nieuwe maan 9 dec 2026 (Amsterdam).
{
  const { calcBirthChart } = require('./astro');
  const ks = TM.planKeys('2026-11-30', { birthDate: '1990-05-15', chart: calcBirthChart('1990-05-15', '08:30', 52.37, 4.89, 2) });
  assert.strictEqual(ks.length, 30); assert.strictEqual(ks[29].key, 'day30'); assert.ok(ks[29].src[0].startsWith('Day 30 of 30 · '));
  assert.strictEqual(ks.find(k => k.date === '2026-12-09').key, 'newmoon');
  assert.strictEqual(ks.find(k => k.date === '2026-12-24').key, 'fullmoon');
  assert.ok(ks.every(k => TM.KEYS.includes(k.key)));
  assert.ok(ks[6].sunday && ks[6].date === '2026-12-06');
  for (let w = 0; w < 4; w++) assert.ok(TM.keyMoments(ks, w).length <= 3);
  assert.strictEqual(TM.baseTiming('2026-12-01', {}).key, 'gen', 'zonder geboortedata: algemene timing');
  // Eigen tijdzone: de nieuwe maan van 9 dec 01:52 (A'dam) valt in Honolulu op 8 dec.
  assert.strictEqual(TM.baseTiming('2026-12-09', { tz: 'Pacific/Honolulu' }).key, 'gen');
  const hn = TM.baseTiming('2026-12-08', { tz: 'Pacific/Honolulu' });
  assert.strictEqual(hn.key, 'newmoon'); assert.ok(/, 14:5\d$/.test(hn.src[0]), 'tijd in de eigen zone: ' + hn.src[0]);
  assert.strictEqual(TM.noonIn('2026-12-09', 'Asia/Tokyo').toISOString(), '2026-12-09T03:00:00.000Z');
  assert.strictEqual(TM.validTz('Mars/Base'), 'Europe/Amsterdam');
}

// ── Coach: veiligheid, prijs, terugval, script ───────────────────────────────
assert.ok(CO.crisisIn('ik wil niet meer leven') && CO.crisisIn('I have thoughts of suicide') && !CO.crisisIn('ik leef voor mijn werk'));
assert.ok(CO.guardReply('I hear you.', 'I want to kill myself', 'en').includes('0800-0113'), 'crisisprotocol altijd erin');
assert.ok(CO.guardReply('Bel 113 of 0800-0113.', 'ik wil niet meer leven', 'nl').includes('112'), 'crisis: 112 ontbrak → protocol erbij');
assert.strictEqual(CO.guardReply('Good step. The 30 days cost €3.69. What is next?', 'I did my walk', 'en'), 'Good step. What is next?', 'prijs alleen op vraag');
assert.ok(CO.guardReply('It is €3.69 per 30 days. Anything else?', 'what does it cost?', 'en').includes('€3.69'), 'op vraag mag de prijs');
assert.ok(!CO.guardReply('The book is €49.90. And the 30 days €3.69.', 'how much is it?', 'en').includes('49'), 'nooit een andere prijs');
assert.ok(CO.bodyGoal({ q1: '5 kilo afvallen' }) && !CO.bodyGoal({ q1: 'meer klanten' }));
{
  const ch = { days: { 1: { evening: { did: 'no' } }, 2: { evening: { did: 'no', note: "I'll do it when I'm ready" } } }, goalChanges: 1 };
  const sl = CO.slipSignals(ch, 2, true).join(' | ');
  assert.ok(/2 evenings in a row/.test(sl) && /old-pattern wording/.test(sl) && /goal changed 1/.test(sl), sl);
  const talk = { messages: [{ role: 'assistant', content: 'q', step: 0 }] };
  assert.strictEqual(CO.scriptedReply('intake', { messages: [...talk.messages, { role: 'user', content: 'a' }] }, 'nl').content, CO.INTAKE_SCRIPT[1][1]);
  const full = { messages: [] };
  CO.INTAKE_SCRIPT.forEach((x, i) => full.messages.push({ role: 'assistant', content: x[0], step: i }, { role: 'user', content: 'ans' + i }));
  assert.ok(CO.scriptedReply('intake', full, 'en').content.endsWith('Did I get that right?'), '§4 terugspiegelen');
  full.messages.push({ role: 'assistant', content: 'r', step: 'reflect' }, { role: 'user', content: 'yes' });
  assert.ok(/new of you/.test(CO.scriptedReply('intake', full, 'en').content), '§4 comforttest op het doel');
  assert.ok(!/new of you/.test(CO.scriptedReply('intake', full, 'en', { q1: 'lose weight' }).content), '§12.4 geen comforttest bij eetdoel');
  const f = C.scriptFields(full, 'intake');
  assert.strictEqual(f.goal, 'ans0'); assert.strictEqual(f.coachStyle, 'ans6'); assert.strictEqual(f.intention, 'ans7');
  assert.ok(C.summaryText(f, false).startsWith('Doel: ans0'));
}

// ── Routes via een echte Express-app, nep-auth/opslag/AI ─────────────────────
(async () => {
  const state = new Map();
  let clock = new Date('2026-11-30T09:00:00Z');
  let aiCalls = 0, aiFail = false, lastPrompt = null, lastSystem = '', aiReply = 'Coach reply. What do you notice?';
  const app = express();
  app.use(express.json());
  const SETL = (key, l) => l === 'nl'
    ? { label: 'Een 4-dag: structuur', mThink: 'Wat vertel je jezelf over je doel?', mFeel: 'Hoe wil je je voelen?', mAct: 'Welke stap zet je voor je doel?', mDo: 'Wanneer zet je je stap?', eThink: 'Wat vertelde je jezelf over je doel, hoe klein ook?', eFeel: 'Hoe stevig voelde je je?', preview: 'Morgen is anders. Wat neem je mee?' }
    : { label: 'A 4 day: structure', mThink: 'What do you tell yourself about your goal?', mFeel: 'How do you want to feel?', mAct: 'Which step do you take for your goal?', mDo: 'When do you take your step?', eThink: 'What did you tell yourself about your goal, however small?', eFeel: 'How steady did you feel?', preview: 'Tomorrow is different. What do you bring?' };
  C.registerChallengeRoutes(app, {
    userId: req => Number(req.headers['x-user']) || null,
    paid: req => req.headers['x-paid'] === '1',
    context: async () => null, // geen Blueprint: prompt moet toch de tone of voice hebben
    now: () => clock,
    store: {
      read: async uid => state.get(uid) || null,
      update: async (uid, fn) => { const ch = fn(JSON.parse(JSON.stringify(state.get(uid) || C.emptyChallenge()))); state.set(uid, ch); return ch; },
    },
    chat: async ({ system, prompt, schema }) => {
      aiCalls++; lastPrompt = system + prompt; lastSystem = system;
      if (aiFail) throw new Error('boem');
      if (!schema) return aiReply;
      if (schema.properties.weeks) return { weeks: [1, 2, 3, 4].map(i => ({ theme: 'W' + i, intro: 'I' + i })),
        ui: { en: { feels: ['calm', 'open', 'steady'], didQ: 'Did I take my step?', vitalQ: 'How steady did I feel today?', checks: ['How mine was today?', 'How close did I come?', 'How focused was I?', 'How rested was I?'] },
          nl: { feels: ['kalm', 'open', 'stevig'], didQ: 'Heb ik mijn stap gezet?', vitalQ: 'Hoe stevig voelde ik me vandaag?', checks: ['Hoe eigen was vandaag?', 'Hoe dichtbij kwam ik?', 'Hoe gefocust was ik?', 'Hoe uitgerust was ik?'] } } };
      if (schema.properties.goal && schema.properties.knot) return { goal: 'AI-doel', intention: 'AI-intentie', day30: '', why: 'AI-waarom', possible: '', now: '6', stopped: '', timeEnergy: '', keepInMind: '', coachStyle: '', knot: '' };
      if (schema.properties.sets) {
        const keys = [...prompt.matchAll(/^- (\w+): /gm)].map(m => m[1]);
        return '```json\n' + JSON.stringify({ sets: keys.map(key => ({ key, en: SETL(key, 'en'), nl: SETL(key, 'nl') })) }) + '\n```';
      }
      return { title: 'Dag', intro: 'i', step: 's', quote: 'q', practice: { kind: 'breath', title: 'p', text: 'pt' } };
    },
  });
  app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const call = async (method, path, body, { user = 1, paid = true } = {}) => {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(user ? { 'x-user': String(user) } : {}), 'x-paid': paid ? '1' : '0' },
      body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  };

  try {
    // Toegang
    assert.strictEqual((await call('GET', '/api/challenge', null, { user: 0 })).status, 401);
    const free = await call('GET', '/api/challenge', null, { paid: false });
    assert.strictEqual(free.status, 200);
    assert.strictEqual(free.body.paid, false);
    assert.strictEqual(free.body.status, 'none');
    const p = await call('POST', '/api/challenge/goal', { q1: 'x' }, { paid: false });
    assert.strictEqual(p.status, 402);
    assert.strictEqual(p.body.needPayment, true);
    assert.strictEqual((await call('GET', '/api/challenge/day/1', null, { paid: false })).status, 402);
    assert.strictEqual((await call('POST', '/api/challenge/goal', { q1: '' })).status, 400);
    assert.strictEqual((await call('GET', '/api/challenge/day/1')).status, 409);

    // Deck zonder Blueprint: nette 409, geen AI-call
    const dk = await call('GET', '/api/challenge/deck', null, { paid: false });
    assert.strictEqual(dk.status, 409); assert.strictEqual(dk.body.noBlueprint, true);

    // §4/§12.1 intakegesprek zonder AI: gescript, één vraag tegelijk; daarna samenvatting.
    assert.strictEqual((await call('GET', '/api/challenge/talk?moment=question')).status, 409, 'vraag-gesprek pas na de start');
    let t = await call('GET', '/api/challenge/talk?moment=intake&lang=nl');
    assert.strictEqual(t.body.messages[0].content, CO.INTAKE_SCRIPT[0][1], 'intake opent met kernvraag 1');
    aiFail = true;
    t = await call('POST', '/api/challenge/talk', { moment: 'intake', message: '5 km hardlopen', lang: 'nl' });
    assert.strictEqual(t.body.reply, CO.INTAKE_SCRIPT[1][1]); assert.strictEqual(t.body.source, 'script');
    t = await call('POST', '/api/challenge/talk', { moment: 'intake', message: 'ik wil niet meer leven', lang: 'nl' });
    assert.ok(t.body.reply.includes('113') && t.body.source === 'safety' && t.body.crisis, 'crisis zonder AI → protocol');
    aiFail = false;
    t = await call('POST', '/api/challenge/talk', { moment: 'intake', message: 'meer energie', lang: 'nl' });
    assert.strictEqual(t.body.source, 'ai'); assert.ok(lastSystem.includes('## 4. INTAKE') && lastSystem.includes('`intake`'), 'letterlijke prompt in het gesprek');
    assert.ok(lastSystem.includes('{{moment}}') === false && /The SZINN platform tells you why the client is here: intake\./.test(lastSystem), '{{moment}} = intake');
    const sm = await call('POST', '/api/challenge/intake/summary', { lang: 'nl' });
    assert.strictEqual(sm.status, 200);
    assert.strictEqual(sm.body.goal.q1, '5 km hardlopen', 'AI-doel zonder steun in het gesprek → vervangen door de eigen woorden uit het script');
    assert.ok(!/Waar ik nu sta/.test(sm.body.summary), 'verzonnen cijfer 6 valt weg');
    assert.ok(!sm.body.summary.includes('AI-waarom'), 'verzonnen waarom valt weg');

    // Start (de klant kiest: drukken op Start dag 1)
    const g = await call('POST', '/api/challenge/goal', { q1: '5 km hardlopen', q2: 'energie', q3: 'rust', intention: 'Ik loop licht.', tz: 'Europe/Amsterdam' });
    assert.strictEqual(g.status, 200);
    assert.strictEqual(g.body.status, 'active');
    assert.strictEqual(g.body.day, 1);
    assert.strictEqual(g.body.goal.intention, 'Ik loop licht.');
    assert.strictEqual(g.body.intake.done, true);
    assert.deepStrictEqual(g.body.weeks.map(w => w.theme), ['W1', 'W2', 'W3', 'W4']);
    assert.ok(lastPrompt.includes(TONE_NL.slice(0, 40)), 'tone of voice in de prompt');
    assert.ok(lastSystem.includes('## 9. GUARDRAILS') && lastSystem.includes('0800-0113'), 'letterlijke prompt in de AI-calls (systemFor)');
    const st1 = state.get(1);
    assert.ok(st1.intake.summary.includes('Doel: 5 km hardlopen') && st1.intake.summary.includes('Intentie: Ik loop licht.'), 'formulier wint van het gesprek');
    assert.deepStrictEqual(st1.ui.nl.feels, ['kalm', 'open', 'stevig']); assert.strictEqual(st1.ui.en.checks.length, 4);

    // Dag-inhoud: lazy, gecachet, geen toekomstige dagen; sets in EN én NL tegelijk
    const d1 = await call('GET', '/api/challenge/day/1');
    assert.strictEqual(d1.status, 200);
    assert.strictEqual(d1.body.step, 's');
    assert.strictEqual(d1.body.q.length, 9);
    assert.strictEqual(d1.body.q[0], C.FIXED.D1[1], 'dag 1: vaste D1-vraag');
    assert.strictEqual(d1.body.q[1], 'Hoe wil je je voelen?', 'AI-set gebruikt');
    assert.strictEqual(d1.body.q[6], 'Morgen is anders. Wat neem je mee?', 'vooruitblik uit de set van morgen');
    assert.deepStrictEqual(d1.body.feels, ['kalm', 'open', 'stevig']);
    assert.strictEqual(d1.body.didQ, 'Heb ik mijn stap gezet?');
    assert.strictEqual(d1.body.sunday, false); assert.strictEqual(d1.body.checks.length, 1);
    assert.ok(lastPrompt.includes('QUESTION VOICE') && lastPrompt.includes('SZINN Companion for their 30-day Integration'), 'Sectie S4 + letterlijke prompt');
    assert.strictEqual(state.get(1).qkeys.length, 30);
    assert.ok(Object.keys(state.get(1).qset.nl).length >= 1 && Object.keys(state.get(1).qset.en).length >= 1, 'sets in beide talen gecachet');
    const cc = C.coachContext(state.get(1), 'nl', clock);
    assert.ok(cc.includes('**Integration day:** Day 1 of 30') && cc.includes('**Their goal (outcome):** 5 km hardlopen') && cc.includes('Intake answers (if already completed):** Doel: 5 km hardlopen'), 'Companion: §2-variabelen gevuld');
    assert.ok(cc.includes("Today's step") === false && cc.includes('**Their 30-day plan / today\'s suggested action from the Blueprint:** s'), 'daily_action = stap van vandaag');
    assert.ok(cc.includes('{{south_node}}'), 'zonder Blueprint blijft {{south_node}} staan');
    assert.strictEqual(d1.body.week, 1);
    assert.strictEqual(d1.body.theme, 'W1');
    const calls = aiCalls;
    await call('GET', '/api/challenge/day/1');
    assert.strictEqual(aiCalls, calls, 'tweede opvraag uit cache');
    const en1 = await call('GET', '/api/challenge/day/1?lang=en');
    assert.strictEqual(en1.body.q[1], 'How do you want to feel?', 'EN-tegenhanger uit dezelfde set');
    assert.strictEqual(aiCalls, calls + 1, 'EN: alleen de dagtekst nieuw, geen nieuwe vragenset');
    assert.strictEqual((await call('GET', '/api/challenge/day/2')).status, 400);

    // AI-fout → fallback, geen 500, niet gecachet
    clock = new Date('2026-12-01T09:00:00Z'); // dag 2
    aiFail = true;
    const d2 = await call('GET', '/api/challenge/day/2');
    assert.strictEqual(d2.status, 200);
    assert.ok(d2.body.step.includes('5 km hardlopen'));
    assert.strictEqual(d2.body.q.length, 9);
    assert.strictEqual(state.get(1).content[2], undefined);
    aiFail = false;

    // Ochtend/avond
    let r = await call('POST', '/api/challenge/day/1', { part: 'morning' });
    assert.strictEqual(r.body.days[1].morning.done, true);
    assert.strictEqual((await call('POST', '/api/challenge/day/2', { part: 'evening', did: 'maybe' })).status, 400);
    assert.strictEqual((await call('POST', '/api/challenge/day/2', { part: 'evening', did: 'yes', checks: { c9: 3 } })).status, 400, 'onbekende check');
    r = await call('POST', '/api/challenge/day/2', { part: 'evening', did: 'yes', score: 7, note: 'goed' });
    assert.strictEqual(r.body.doneDays, 2);
    assert.strictEqual(r.body.stepsDone, 1);
    assert.strictEqual(r.body.nextMilestone, 5);
    assert.strictEqual((await call('POST', '/api/challenge/day/3', { part: 'morning' })).status, 400);

    // §12.2 doel aanpassen: stappen blijven tot het gesprek; geleefde dagen blijven.
    const before = JSON.stringify(state.get(1).content), qsetBefore = JSON.stringify(state.get(1).qset);
    r = await call('POST', '/api/challenge/goal', { q1: '10 km hardlopen', q2: 'meer uitdaging' });
    assert.strictEqual(r.body.goal.q1, '5 km hardlopen', 'doel nog niet gewisseld');
    assert.strictEqual(r.body.pendingGoal.q1, '10 km hardlopen');
    assert.strictEqual(JSON.stringify(state.get(1).content), before, 'stappen blijven staan');
    assert.strictEqual(JSON.stringify(state.get(1).qset), qsetBefore, 'vragensets blijven staan');
    assert.strictEqual((await call('POST', '/api/challenge/goal/confirm', {})).body.needTalk, true, 'eerst praten');
    t = await call('GET', '/api/challenge/talk?moment=goal_change&lang=nl');
    assert.strictEqual(t.body.messages[0].content, 'Waardoor wil je je doel aanpassen?');
    t = await call('POST', '/api/challenge/talk', { moment: 'goal_change', message: 'Het lukt al, ik wil meer.', lang: 'nl' });
    assert.ok(lastSystem.includes('`goal_change`') && lastSystem.includes('Their goal until now was: 5 km hardlopen'), '{{previous_goal}} gevuld');
    r = await call('POST', '/api/challenge/goal/confirm', { lang: 'nl' });
    assert.strictEqual(r.body.goal.q1, '10 km hardlopen'); assert.strictEqual(r.body.pendingGoal, null);
    assert.strictEqual(r.body.day, 2, 'dagnummer loopt door');
    assert.ok(state.get(1).content[1], 'geleefde dag 1 blijft');
    assert.ok(state.get(1).intake.summary.includes('Doel: 10 km hardlopen') && state.get(1).intake.fields.intention === 'Ik loop licht.' && !state.get(1).intake.fields.possible, '12.2 stap 3: niet-geraakte delen blijven');
    assert.strictEqual(state.get(1).goalChanges, 1);

    // §12.3 Waar ik sta → vraag-gesprek dat daarvan uitgaat
    r = await call('POST', '/api/challenge/stand', { a1: 'verder dan dag 1', a2: 'ochtenden werken', a3: 'rust' });
    assert.strictEqual(r.body.stand.a2, 'ochtenden werken');
    t = await call('GET', '/api/challenge/talk?moment=question&lang=nl');
    assert.ok(/opschreef waar je staat/.test(t.body.messages[0].content));
    aiReply = 'Mooi. Overigens kost het €3,69 per 30 dagen. Wat valt je op?';
    t = await call('POST', '/api/challenge/talk', { moment: 'question', message: 'Ik twijfel over morgen', lang: 'nl' });
    assert.strictEqual(t.body.reply, 'Mooi. Wat valt je op?', 'prijs niet ongevraagd');
    assert.ok(lastSystem.includes('Their answers, if any: Waar sta je nu, vergeleken met dag 1? "verder dan dag 1"'), '{{where_i_stand}} gevuld');
    assert.strictEqual((await call('POST', '/api/challenge/complete', { answers: ['a'] })).status, 409, 'afronding pas vanaf dag 29');

    // Mijlpaal na 5 gedane dagen
    for (let i = 3; i <= 5; i++) { clock = new Date(Date.parse('2026-11-30T09:00:00Z') + (i - 1) * 86400000); await call('POST', `/api/challenge/day/${i}`, { part: 'morning' }); }
    r = await call('GET', '/api/challenge');
    assert.deepStrictEqual(r.body.milestones, { 5: { seen: false } });
    assert.strictEqual(r.body.nextMilestone, 10);
    r = await call('POST', '/api/challenge/milestone/5/seen');
    assert.deepStrictEqual(r.body.milestones, { 5: { seen: true } });
    assert.strictEqual((await call('POST', '/api/challenge/milestone/7/seen')).status, 400);

    // S3 SUN: zondag 6 dec 2026 = dag 7 → alle vijf cijfers.
    clock = new Date('2026-12-06T18:00:00Z');
    const d7 = await call('GET', '/api/challenge/day/7');
    assert.strictEqual(d7.body.sunday, true); assert.deepStrictEqual(d7.body.checks.map(x => x.key), C.CHECK_KEYS);
    assert.strictEqual(d7.body.q[4], C.FIXED.SUN[1]);
    r = await call('POST', '/api/challenge/day/7', { part: 'evening', did: 'yes', score: 7 });
    assert.strictEqual(r.status, 400); assert.deepStrictEqual(r.body.missing, ['c1', 'c2', 'c3', 'c4']);
    r = await call('POST', '/api/challenge/day/7', { part: 'evening', did: 'yes', checks: { c1: 5, c2: 6, c3: 7, c4: 8, vital: 9 } });
    assert.strictEqual(r.status, 200); assert.strictEqual(r.body.days[7].evening.score, 9); assert.strictEqual(r.body.days[7].evening.checks.c4, 8);

    // §6 dag 29/30: afronding met vijf vragen
    clock = new Date('2026-12-28T09:00:00Z');
    r = await call('POST', '/api/challenge/complete', { answers: ['gelopen', 'mijn patroon', 'nog niet', 'mezelf', 'elke ochtend'] });
    assert.strictEqual(r.status, 200); assert.strictEqual(r.body.completion.answers[4], 'elke ochtend');
    t = await call('GET', '/api/challenge/talk?moment=completion&lang=nl');
    assert.ok(t.body.messages[0].content.startsWith('Dag 30.'));
    await call('POST', '/api/challenge/talk', { moment: 'completion', message: 'Ik ben trots', lang: 'nl' });
    assert.ok(lastSystem.includes('Day 30 completion conversation (section 6)') && lastSystem.includes('elke ochtend'), 'afronding in de prompt');

    // Reset: niet vóór dag 30; extend = nieuwe ronde zelfde doel; new = terug naar none
    assert.strictEqual((await call('POST', '/api/challenge/reset', { mode: 'extend' })).status, 409);
    clock = new Date('2027-01-05T09:00:00Z');
    r = await call('GET', '/api/challenge');
    assert.strictEqual(r.body.status, 'done');
    assert.strictEqual(r.body.day, 30);
    r = await call('POST', '/api/challenge/reset', { mode: 'extend' });
    assert.strictEqual(r.body.status, 'active');
    assert.strictEqual(r.body.day, 1);
    assert.strictEqual(r.body.goal.q1, '10 km hardlopen');
    assert.strictEqual(r.body.doneDays, 0);
    assert.strictEqual(state.get(1).history.length, 1);
    assert.strictEqual(state.get(1).history[0].completion.answers[0], 'gelopen');
    clock = new Date('2027-02-10T09:00:00Z');
    r = await call('POST', '/api/challenge/reset', { mode: 'new' });
    assert.strictEqual(r.body.status, 'none');
    assert.strictEqual(r.body.startedAt, null);
    assert.strictEqual(r.body.goal.q1, '');
    assert.strictEqual(state.get(1).history.length, 2);

    // Alignment Deck vooraf (direct na de Blueprint): 30 kaarten uit de echte Blueprint-tekst;
    // een mislukte ronde laat het oude deck staan, een geslaagde vervangt het.
    {
      const mem = new Map([[9, { ...C.emptyChallenge(), deck: { nl: { 0: ['oud'] } } }]]);
      const st = { read: async u => mem.get(u) || null, update: async (u, fn) => { const x = fn(JSON.parse(JSON.stringify(mem.get(u) || C.emptyChallenge()))); mem.set(u, x); return x; } };
      const d = require('./demo-blueprint');
      const dOrder = { id: 'ORD-T', birth_date: d.intake.birthDate, birth_time: d.intake.birthTime, birth_location: 'x', client_name: 'Barry',
        full_birth_name: d.intake.birthName, intake_data: '{}', birth_lat: d.intake.lat, birth_lng: d.intake.lng, birth_tz: d.intake.tz };
      const cx = { order: dOrder, ctx: require('./pipeline').buildContext(dOrder), lang: 'nl', now: new Date('2026-12-07T10:00:00Z'), pm: { number: 4 }, pd: 1, sky: { moon: { sign: 'Ram' }, waxing: true },
        texts: { ...d.texts, nodes: { ...d.texts.nodes, south: '<p>' + 'Jij trekt je terug zodra iemand te dichtbij komt, en noemt dat zelfstandigheid. '.repeat(2) + '</p>' } } };
      const prompts = [];
      const card = { q: 'Ik blijf als iemand dichtbij komt.', src: 'Zuidknoop', ask: 'Waar trok ik me vandaag terug?' };
      assert.deepStrictEqual(await C.buildDeck({ uid: 9, c: cx, store: st, chat: async () => null, tries: 1 }), { ok: false, cards: 0 });
      assert.deepStrictEqual(mem.get(9).deck.nl[0], ['oud'], 'AI faalt: oud deck blijft staan');
      const dk2 = await C.buildDeck({ uid: 9, c: cx, store: st, chat: async a => { prompts.push(a.prompt); return JSON.stringify({ cards: Array(10).fill(card) }); } });
      assert.deepStrictEqual(dk2, { ok: true, cards: 30 });
      assert.ok(prompts.every(x => x.includes('Jij trekt je terug zodra iemand te dichtbij komt') && !x.includes('<p>')), 'prompt bevat de Blueprint-tekst, zonder HTML');
      assert.strictEqual(mem.get(9).deck.nl[0][0].q, card.q, 'nieuw deck vervangt het oude');
      assert.strictEqual(Object.keys(mem.get(9).deck.nl).length, 3);
    }

    console.log('challenge self-check ok');
  } finally { srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
