// Zelfcheck pure logica + rook-test schermen met nep-SZ. node challenge.selfcheck.js
const assert = require('node:assert');
const P = process.env.CH || '/Users/danil/Documents/UDefine docs/Szinn.ai/szinn-portal/app/challenge.js';
const C = require(P);
const days = { 1: { morning: { done: true }, evening: { did: 'yes', score: 4 } }, 2: { morning: { done: true } }, 3: { evening: { did: 'no', score: 2 } }, 8: { morning: { done: true }, evening: { did: 'partly' } } };
assert.deepStrictEqual(C.stats(days, 8), { mo: 3, ev: 3, st: 1, avg: 3 });
assert.strictEqual(C.weekDone(days, 0, 8), 1);
assert.strictEqual(C.weekDone(days, 1, 8), 1);
assert.deepStrictEqual(C.weekRange(3), [22, 30]);
assert.strictEqual(C.weekIdx(7), 0); assert.strictEqual(C.weekIdx(8), 1); assert.strictEqual(C.weekIdx(30), 3);
assert.strictEqual(C.cellState(days, 1, 3), 'done');
assert.strictEqual(C.cellState(days, 2, 3), 'half');
assert.strictEqual(C.cellState(days, 3, 3), 'half now');
assert.strictEqual(C.cellState(days, 9, 3), 'fut');
assert.strictEqual(C.nextMilestone(0), 5); assert.strictEqual(C.nextMilestone(5), 10); assert.strictEqual(C.nextMilestone(30), 0);
assert.strictEqual(C.pendingMilestone({ doneDays: 4 }), 0);
assert.strictEqual(C.pendingMilestone({ doneDays: 5 }), 5);
assert.strictEqual(C.pendingMilestone({ doneDays: 11, milestones: { 5: { seen: true } } }), 10);
assert.strictEqual(C.pendingMilestone({ doneDays: 11, milestones: { 5: { seen: true }, 10: { seen: true } } }), 0);
assert.strictEqual(C.moonIdx(new Date(Date.UTC(2000, 0, 6, 18, 14))), 0);
assert.strictEqual(C.moonIdx(new Date(Date.UTC(2000, 0, 21, 12))), 4); // ~14.8 dagen = vol
assert.deepStrictEqual(C.dayImgs(3), C.dayImgs(3)); assert.strictEqual(new Set(C.dayImgs(3)).size, 3);

// Rook-test: schermen renderen met nep-SZ zonder te crashen.
const store = {}, T = {};
global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
global.location = { hash: '#today', search: '', pathname: '/app' };
global.history = { replaceState() {} };
global.document = { addEventListener() {}, getElementById: () => null };
global.matchMedia = () => ({ matches: true });
const calls = [];
const st = { paid: true, status: 'active', startedAt: new Date(Date.now() - 2 * 864e5).toISOString(), day: 3, goal: { q1: 'Run 5k <b>' }, weeks: [{ n: 1, theme: 'Wk1', intro: 'Intro' }], days, doneDays: 4, stepsDone: 1, milestones: {}, nextMilestone: 5 };
const day = { n: 3, week: 1, theme: 'Thema', title: 'Titel', intro: 'x', think: 'T<script>', act: 'A', feel: 'F', step: 'S', quote: 'Q', practice: { kind: 'breath', title: 'Adem', text: 'tekst' }, eveningQuestions: ['a?', 'b?'] };
global.window = global;
global.SZ = { lang: 'nl', me: { id: 'u', name: 'Elly X' }, screens: {}, t: (k, v) => { let s = T[k] ? T[k][1] : k; for (const x in v || {}) s = s.split('{' + x + '}').join(v[x]); return s; }, addT: o => Object.assign(T, o),
  api: async p => { calls.push(p); if (p.startsWith('/api/challenge/day/')) return day; return st; }, go() {}, sheet() {}, closeSheet() {}, toast() {} };
store['szinn_ch_u'] = JSON.stringify(st);
delete require.cache[require.resolve(P)]; require(P);
for (const n of ['today', 'rhythm', 'start30', 'goal', 'morning', 'evening']) assert.ok(typeof SZ.screens[n].render({}) === 'string', n);
assert.ok(SZ.screens.today.render({}).includes('chspin')); // dag-inhoud nog niet geladen
const root = { isConnected: true, innerHTML: '', scrollTop: 0 }; global.scrollY = 0;
SZ.screens.today.mount(root, {});
setTimeout(() => {
  assert.ok(calls.some(c => c.startsWith('/api/challenge/day/3')), 'dag 3 opgehaald');
  const h = SZ.screens.morning.render({});
  assert.ok(h.includes('T&lt;script&gt;') && !h.includes('<script>'), 'escapet servertekst');
  assert.ok(h.includes('Dag 3 van 30') && h.includes('Run 5k &lt;b&gt;'));
  location.hash = '#evening'; assert.ok(SZ.screens.evening.render({}).includes('a?'));
  assert.ok(SZ.screens.rhythm.render({}).includes('Week 4'));
  // Sectie S6: dag met q-array → alle negen delen in beeld (ochtend, avond, label), voelwoorden en 1-10-schaal.
  const q = ['QT1?', 'QF2?', 'QA3?', 'QD4?', 'ET5?', 'EF6?', 'PV7?', 'Label 8', 'Bron 9'];
  Object.assign(day, { q, feels: ['kalm', 'open', 'stevig'], didQ: 'Stap gezet?', timing: { key: 'pd4', label: 'Label 8', src: 'Bron 9' } });
  location.hash = '#morning'; const mh = SZ.screens.morning.render({});
  for (const x of ['QT1?', 'QF2?', 'QA3?', 'QD4?', 'Label 8', 'data-c="feelw"', 'stevig', '>S<']) assert.ok(mh.includes(x), 'S6 ochtend: ' + x);
  assert.ok(mh.indexOf('QT1?') < mh.indexOf('QF2?') && mh.indexOf('QF2?') < mh.indexOf('QA3?'), 'S6-volgorde denken, voelen, handelen');
  location.hash = '#evening'; const eh = SZ.screens.evening.render({});
  for (const x of ['ET5?', 'EF6?', 'PV7?', 'Stap gezet?']) assert.ok(eh.includes(x), 'S6 avond: ' + x);
  assert.strictEqual((eh.match(/data-f="score"/g) || []).length, 10, 'avondcijfer 1 tot 10');
  // S3 SUN: zondag → vier extra 1-10-schalen (c1..c4) naast de vaste.
  Object.assign(day, { sunday: true, checks: [{ key: 'c1', q: 'C1?' }, { key: 'c2', q: 'C2?' }, { key: 'c3', q: 'C3?' }, { key: 'c4', q: 'C4?' }, { key: 'vital', q: 'V?' }] });
  const sh = SZ.screens.evening.render({});
  assert.strictEqual((sh.match(/data-f="(score|c\d)"/g) || []).length, 50, 'zondag: vijf schalen van tien');
  for (const x of ['C1?', 'C4?', 'id="everr"']) assert.ok(sh.includes(x), 'zondag: ' + x);
  delete day.sunday;
  // Vandaag: Waar ik sta, de Shift; afronding pas vanaf dag 29; voorgesteld doel (§12.2).
  location.hash = '#today';
  let th = SZ.screens.today.render({});
  assert.ok(th.includes('data-c="stand"') && th.includes('data-c="shift"') && !th.includes('data-c="endq"'));
  st.canComplete = true; st.pendingGoal = { q1: 'Nieuw <i>' };
  th = SZ.screens.today.render({});
  assert.ok(th.includes('data-c="endq"') && th.includes('data-m="goal_change"') && th.includes('Nieuw &lt;i&gt;'), 'afronding + voorgesteld doel');
  // Doelscherm: intake (gesprek + vier velden, exacte §12.1-vragen) en aanpassen.
  st.status = 'none'; let gh = SZ.screens.goal.render({});
  assert.ok(gh.includes('data-m="intake"') && gh.includes('id="intention"') && gh.includes('Wat is een meetbare uitkomst die je wilt creëren in de komende 30 dagen?'));
  st.status = 'active'; assert.ok(SZ.screens.today.render({}).includes('data-c="editgoal"'), 'doel aanpassen bereikbaar');
  st.pendingGoal = null; st.canComplete = false;
  st.status = 'done'; assert.ok(SZ.screens.today.render({}).includes('data-mode="extend"'));
  assert.ok(SZ.screens.today.render({}).includes('data-c="endq"'), 'dag 30: afrondingsgesprek');
  // Elke cx_-sleutel heeft EN en NL.
  for (const [k, v] of Object.entries(T)) if (k.startsWith('cx_')) assert.ok(Array.isArray(v) && v[0] && v[1], 'tweetalig: ' + k);
  // Betaald zonder doel: Vandaag toont de uitnodiging, startscherm leidt naar de vragen (#goal).
  st.status = 'none'; th = SZ.screens.today.render({}); assert.ok(th.includes('data-to="start30"') && !th.includes('id="q1"'), 'vandaag: eerst de 30 dagen-kaart');
  const sh30 = SZ.screens.start30.render({}); assert.ok(sh30.includes('data-to="goal"') && !sh30.includes('data-c="pay"'), 'startscherm: betaald gaat naar doel');
  assert.ok(SZ.screens.goal.render({}).includes('id="q1"'));
  st.paid = false; assert.ok(SZ.screens.today.render({}).includes('data-to="start30"')); assert.ok(SZ.screens.start30.render({}).includes('data-c="pay"'));
  console.log('challenge selfcheck OK');
}, 50);
