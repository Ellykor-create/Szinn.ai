'use strict';
// Zelfcontrole: node lib/coaching-guide.test.js
const assert = require('assert');
const express = require('express');
const GD = require('./coaching-guide');
const C = require('./challenge');
const CO = require('./challenge-coach');
const d = require('./demo-blueprint');
const { buildContext } = require('./pipeline');

const order = { id: 'ORD-T', birth_date: d.intake.birthDate, birth_time: d.intake.birthTime, birth_location: 'x', client_name: 'Barry',
  full_birth_name: d.intake.birthName, intake_data: '{}', birth_lat: d.intake.lat, birth_lng: d.intake.lng, birth_tz: d.intake.tz };
const c = { order, ctx: buildContext(order), texts: d.texts, lang: 'nl', now: new Date('2026-12-07T10:00:00Z'), pm: { number: 4 }, pd: 1, sky: { moon: { sign: 'Ram' }, waxing: true } };
const NOW = new Date('2026-12-07T10:00:00Z');
const X = GD.facts(c, { q1: 'Elke week één project afronden' }, null, NOW);

// ── Vaste gegevens ───────────────────────────────────────────────────────────
assert.deepStrictEqual(X.rows.map(r => r.id), ['elements', 'core', 'ascendant', 'nodes', 'numbers', 'tikkun', 'timing']);
assert.strictEqual(X.months.length, 6); assert.strictEqual(X.months[0].ym, '2026-12');
assert.ok(X.rows.find(r => r.id === 'nodes').facts[0].includes('North Node Aquarius (house 6)'));

// ── Geldige AI-uitvoer bouwen uit het schema (EN + NL tegenhangers) ──────────
const LINE = {
  title: ['Choose your own pace', 'Kies je eigen tempo'], short: ['A warm and steady centre', 'Een warm en stevig midden'],
  prose: ['You notice the mood in a room quickly. Use that on purpose (Sun in Cancer).', 'Je merkt de sfeer in een ruimte snel op. Zet dat bewust in (Zon in Kreeft).'],
  long: ['You care deeply and act from feeling. Your growth is giving to the whole without needing applause.', 'Je zorgt diep en handelt vanuit gevoel. Je groei is geven aan het geheel zonder applaus nodig te hebben.'],
  area: ['Focus', 'Focus'], anchor: ['I give what is mine to give.', 'Ik geef wat ik te geven heb.'], plain: ['I can lay down what is done.', 'Ik mag neerleggen wat af is.'],
  perm: ['I give myself permission to rest before I am empty.', 'Ik geef mezelf toestemming om te rusten voordat ik leeg ben.'],
  q: ['What would change if I trusted my first feeling a little more?', 'Wat zou er veranderen als ik mijn eerste gevoel iets meer vertrouwde?'],
};
function fake(part, X, mut) {
  const out = { en: {}, nl: {} };
  for (const [f, k] of Object.entries(GD.SPEC[part])) {
    for (const [l, i] of [['en', 0], ['nl', 1]]) {
      if (typeof k === 'string') { out[l][f] = LINE[k][i]; continue; }
      const n = k.n === 'rows' ? X.rows.length : k.n === 'months' ? X.months.length : k.n;
      // elk item uniek (dubbele items tellen niet)
      out[l][f] = Array.from({ length: n }, (_, j) => typeof k.item === 'string' ? LINE[k.item][i].replace(/([.?]?)$/, ` ${'abcdefgh'[j]}$1`)
        : Object.fromEntries(Object.entries(k.item).map(([g, kk], gi) => [g, gi === 0 ? LINE[kk][i].replace(/([.?]?)$/, ` ${'abcdefgh'[j]}$1`) : LINE[kk][i]])));
    }
  }
  return mut ? mut(out) : out;
}

// Schema: vaste aantallen per sectie, rijen/maanden uit de gegevens.
const sch = GD.schemaFor('core', X);
assert.strictEqual(sch.properties.en.properties.glance.minItems, X.rows.length);
assert.strictEqual(sch.properties.en.properties.think.maxItems, 6);
assert.strictEqual(GD.schemaFor('reflect', X).properties.nl.properties.permissions.minItems, 5);
assert.strictEqual(GD.schemaFor('plan', X).properties.en.properties.checkin.maxItems, 5);
assert.strictEqual(GD.schemaFor('plan', X).properties.en.properties.months.minItems, 6);

for (const p of GD.PARTS) {
  const r = GD.normalizePart(p, fake(p, X), X);
  assert.strictEqual(r.ok, r.total, `${p}: alle geldige items blijven (${r.ok}/${r.total})`);
}
const core = GD.normalizePart('core', fake('core', X), X);
assert.strictEqual(core.en.glance[0].lens, 'Elements'); assert.strictEqual(core.nl.glance[0].lens, 'Elementen');
assert.ok(core.nl.glance[3].facts.startsWith('Zuidknoop Leeuw'), 'feitenkolom komt uit de gegevens, niet van de AI');
assert.strictEqual(GD.normalizePart('plan', fake('plan', X), X).en.months[1].label, 'Jan 2027 (PM 3)');

// ── Controles: verzonnen feiten, voorbeeldpersoon, advies, toon, pariteit ────
const one = (part, f, en, nl, i = 0, g) => GD.normalizePart(part, fake(part, X, o => {
  if (g) { o.en[f][i][g] = en; o.nl[f][i][g] = nl; } else if (Array.isArray(o.en[f])) { o.en[f][i] = en; o.nl[f][i] = nl; } else { o.en[f] = en; o.nl[f] = nl; }
  return o;
}), X);
const fb = (part, lang) => GD.fallbackPart(part, lang, X);
// verkeerde stand (Maan staat in Weegschaal), verkeerd huis, getal dat nergens staat
let r = one('core', 'brief', 'You lead from feeling (Moon in Aries).', 'Je leidt vanuit gevoel (Maan in Ram).');
assert.strictEqual(r.en.brief, fb('core', 'en').brief, 'verkeerde stand → terugval');
r = one('core', 'think', 'Steady', 'Stevig', 0, 'title');
assert.strictEqual(r.en.think[0].title, 'Steady');
r = one('swot', 'strengths', 'Drive (Mars in Aquarius, house 7).', 'Daadkracht (Mars in Waterman, huis 7).', 0, 'text');
assert.strictEqual(r.en.strengths[0].text, fb('swot', 'en').strengths[0].text, 'verkeerd huis → terugval');
r = one('swot', 'strengths', 'You have run 42 marathons.', 'Je hebt 42 marathons gelopen.', 0, 'text');
assert.strictEqual(r.nl.strengths[0].text, fb('swot', 'nl').strengths[0].text, 'verzonnen getal → terugval');
// verzonnen namen (bedrijf, plaats) en zinnen/namen van de voorbeeldpersoon
r = one('act', 'act', 'Hand one task at Rebalance to someone else.', 'Geef één taak bij Rebalance aan iemand anders.', 0, 'more');
assert.strictEqual(r.en.act[0].more, fb('act', 'en').act[0].more, 'voorbeeldbedrijf → terugval');
r = one('act', 'act', 'Plan a week in Lisbon with your sister Anna.', 'Plan een week in Lissabon met je zus Anna.', 1, 'more');
assert.strictEqual(r.en.act[1].more, fb('act', 'en').act[1].more, 'verzonnen eigennamen → terugval');
r = one('core', 'anchor', 'Lead from your own centre, then let others carry their part.', 'Leid vanuit je eigen midden, en laat anderen hun deel dragen.');
assert.strictEqual(r.en.anchor, fb('core', 'en').anchor, 'ankerzin van de voorbeeldpersoon → terugval');
assert.ok(GD.sampleHit('Protect two closed-door mornings a week.', X.src));
assert.ok(!GD.sampleHit('Thomas is your middle name.', 'thomas'), 'woord dat in de eigen gegevens staat mag');
// advies, voorspelling, u-vorm, ja/nee-vraag
r = one('chances', 'risks', 'Stop your medication when you feel calm.', 'Stop met je medicijnen als je rustig bent.', 0, 'text');
assert.strictEqual(r.en.risks[0].text, fb('chances', 'en').risks[0].text, 'medisch advies → terugval');
r = one('chances', 'opportunities', 'You will achieve your goal this year.', 'Je zult je doel dit jaar halen.', 0, 'text');
assert.strictEqual(r.nl.opportunities[0].text, fb('chances', 'nl').opportunities[0].text, 'voorspelling → terugval');
r = one('reflect', 'questions', 'Did I rest today?', 'Heb ik vandaag gerust?');
assert.strictEqual(r.en.questions[0], fb('reflect', 'en').questions[0], 'ja/nee-vraag → terugval');
r = one('reflect', 'permissions', 'I allow myself to rest.', 'Ik sta mezelf toe te rusten.');
assert.strictEqual(r.en.permissions[0], fb('reflect', 'en').permissions[0], 'permission zonder vaste opening → terugval');
r = one('reflect', 'shadows', 'You notice that you hide.', 'Je merkt dat u zich verbergt.', 0, 'shadow');
assert.strictEqual(r.nl.shadows[0].shadow, fb('reflect', 'nl').shadows[0].shadow, 'u-vorm → terugval');
r = one('reflect', 'shadows', 'Hiding.', 'Je verbergt je. En je trekt je terug. Altijd.', 1, 'shadow');
assert.strictEqual(r.en.shadows[1].shadow, fb('reflect', 'en').shadows[1].shadow, 'geen tegenhangers → beide talen terug');
r = one('reflect', 'tikkunLine', 'I trust my Moon in Libra.', 'Ik vertrouw mijn Maan in Weegschaal.');
assert.strictEqual(r.en.tikkunLine, fb('reflect', 'en').tikkunLine, 'astrologietaal in een ik-zin → terugval');
// gedachtestreepjes worden een komma (huisstijl), geen weggegooide regel
r = one('core', 'brief', 'You feel first — then you build.', 'Je voelt eerst — dan bouw je.');
assert.strictEqual(r.en.brief, 'You feel first, then you build.');

// ── EN/NL-pariteit en terugval zonder voorbeeldinhoud ────────────────────────
const SAMPLE = /morgan|gpg|rebalance|aperio|cape town|closed-door|second saturn return|lead from your own cent/i;
for (const p of GD.PARTS) {
  const en = fb(p, 'en'), nl = fb(p, 'nl');
  for (const f of Object.keys(en)) {
    if (Array.isArray(en[f])) assert.strictEqual(en[f].length, nl[f].length, `${p}.${f} zelfde aantal`);
    const flat = x => (Array.isArray(x) ? x : [x]).flatMap(y => (typeof y === 'object' ? Object.values(y) : [y]));
    flat(en[f]).forEach((a, i) => { const b = flat(nl[f])[i]; assert.ok(C.pairOk(a, b), `${p}.${f}: tegenhangers "${a}" / "${b}"`); });
  }
  assert.ok(!SAMPLE.test(JSON.stringify([en, nl])), `${p}: terugval bevat niets van de voorbeeldpersoon`);
}
// elke vaste terugvalregel doorstaat zijn eigen controle
for (const p of GD.PARTS) { const r = GD.normalizePart(p, { en: fb(p, 'en'), nl: fb(p, 'nl') }, X); assert.strictEqual(r.ok, r.total, `${p}: terugval geldig (${r.ok}/${r.total})`); }

(async () => {
  // ── ensureGuide: zonder AI niets bewaard; met AI alles; plan volgt het doel ──
  let calls = 0, fail = false, bad = false;
  const chat = async ({ prompt, schema }) => {
    calls++; if (fail) throw new Error('boem');
    const part = GD.PARTS.find(p => JSON.stringify(GD.schemaFor(p, X).properties.en.required) === JSON.stringify(schema.properties.en.required));
    if (bad) return { en: {}, nl: {} };
    return fake(part, X);
  };
  fail = true;
  let r0 = await GD.ensureGuide({ chat, guide: null, c, goal: { q1: 'Elke week één project afronden' }, now: NOW });
  assert.strictEqual(calls, GD.PARTS.length, 'één call per deel'); assert.strictEqual(r0.made, false);
  let v = GD.guideView(r0.guide, c, 'nl', { now: NOW });
  assert.strictEqual(v.complete, false); assert.strictEqual(v.anchor, fb('core', 'nl').anchor, 'AI weg → neutrale terugval');
  assert.strictEqual(v.glance.length, X.rows.length); assert.strictEqual(v.months.length, 6);
  bad = true; fail = false; calls = 0;
  r0 = await GD.ensureGuide({ chat, guide: null, c, now: NOW });
  assert.strictEqual(Object.keys(r0.guide.parts).length, 0, 'ongeldige uitvoer wordt niet bewaard'); bad = false;
  calls = 0;
  const r1 = await GD.ensureGuide({ chat, guide: null, c, goal: { q1: 'Doel A' }, now: NOW });
  assert.ok(r1.made); assert.strictEqual(Object.keys(r1.guide.parts).length, GD.PARTS.length);
  calls = 0;
  const r2 = await GD.ensureGuide({ chat, guide: r1.guide, c, goal: { q1: 'Doel A' }, now: NOW });
  assert.strictEqual(calls, 0, 'eenmaal gemaakt: geen nieuwe calls'); assert.strictEqual(r2.made, false);
  const r3 = await GD.ensureGuide({ chat, guide: r1.guide, c, goal: { q1: 'Doel B' }, now: NOW });
  assert.strictEqual(calls, 1, 'ander (bevestigd) doel: alleen het plan opnieuw'); assert.strictEqual(r3.guide.parts.plan.goal, 'Doel B');
  calls = 0;
  await GD.ensureGuide({ chat, guide: r3.guide, c, goal: { q1: 'Doel B' }, now: new Date('2027-08-01T10:00:00Z') });
  assert.strictEqual(calls, 1, 'maanden verlopen: alleen het plan opnieuw');
  const en = GD.guideView(r1.guide, c, 'en', { now: NOW }), nl = GD.guideView(r1.guide, c, 'nl', { now: NOW });
  assert.ok(en.complete && nl.complete);
  for (const k of Object.keys(en)) if (Array.isArray(en[k])) assert.strictEqual(en[k].length, nl[k].length, `view ${k}: EN en NL even lang`);

  // ── Naad: compacte velden van S1.2, en de mijlpaalteksten ──────────────────
  assert.strictEqual(CO.coachingGuideLines(null, 'en'), '', 'zonder gids leeg (variabele blijft staan)');
  const lines = CO.coachingGuideLines(r1.guide, 'en');
  for (const x of ['Anchor sentence: I give what is mine to give.', 'Shadow sides and their anchors:', 'Inner Permissions: I give myself permission', 'How to think:', 'How to act (do more of / do less of):', 'How to feel:', 'SWOT. Strengths:', 'Risks:'])
    assert.ok(lines.includes(x), 'naad bevat: ' + x);
  assert.ok(lines.length <= 4000);
  assert.ok(CO.coachingGuideLines(r1.guide, 'nl').startsWith('Ankerzin: Ik geef wat ik te geven heb.'));
  const ch = { ...C.emptyChallenge(), status: 'active', startedAt: '2026-12-01T09:00:00Z', lang: 'nl', guide: r1.guide, goal: { q1: 'x' } };
  assert.ok(C.promptVars(ch, null, 'en', 'day', NOW).coaching_guide.startsWith('Anchor sentence'), '{{coaching_guide}} gevuld');
  assert.ok(!C.systemFor(null, 'en', ch, 'day', NOW).includes('{{coaching_guide}}'));
  ch.days = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, { morning: { done: true } }]));
  const ms = C.view(ch, true, NOW).milestones;
  assert.strictEqual(ms[10].text, nl.permissions[0], 'mijlpaal 10 = eerste Inner Permission');
  assert.strictEqual(ms[5].text, nl.strengths[0].text);
  assert.ok(!C.view({ ...ch, guide: null }, true, NOW).milestones[10].text, 'zonder gids: UI-terugval');

  // ── Route: login, betaald, geen Blueprint, eenmaal maken en bewaren ────────
  const state = new Map(); let ctx = c; calls = 0;
  const app = express(); app.use(express.json());
  C.registerChallengeRoutes(app, { userId: q => Number(q.headers['x-user']) || null, paid: q => q.headers['x-paid'] === '1', context: async () => ctx, now: () => NOW,
    store: { read: async u => state.get(u) || null, update: async (u, fn) => { const x = fn(JSON.parse(JSON.stringify(state.get(u) || C.emptyChallenge()))); state.set(u, x); return x; } }, chat });
  const srv = app.listen(0), base = `http://127.0.0.1:${srv.address().port}`;
  const get = async (p, h = { 'x-user': '1', 'x-paid': '1' }) => { const x = await fetch(base + p, { headers: h }); return { status: x.status, body: await x.json() }; };
  try {
    assert.strictEqual((await get('/api/challenge/guide', {})).status, 401);
    const free = await get('/api/challenge/guide', { 'x-user': '1', 'x-paid': '0' });
    assert.strictEqual(free.status, 402); assert.strictEqual(free.body.needPayment, true);
    ctx = null; const nb = await get('/api/challenge/guide'); assert.strictEqual(nb.status, 409); assert.ok(nb.body.noBlueprint); ctx = c;
    const g1 = await get('/api/challenge/guide?lang=en');
    assert.strictEqual(g1.status, 200); assert.strictEqual(g1.body.lang, 'en'); assert.ok(g1.body.complete); assert.strictEqual(calls, GD.PARTS.length);
    const g2 = await get('/api/challenge/guide?lang=nl');
    assert.strictEqual(calls, GD.PARTS.length, 'tweede taal uit de opslag, geen nieuwe calls'); assert.strictEqual(g2.body.anchor, 'Ik geef wat ik te geven heb.');
    assert.ok(state.get(1).guide && !('guide' in (await get('/api/challenge')).body), 'gids blijft intern in GET /api/challenge');
  } finally { srv.close(); }
  console.log('coaching guide self-check ok');
})().catch(e => { console.error(e); process.exit(1); });
