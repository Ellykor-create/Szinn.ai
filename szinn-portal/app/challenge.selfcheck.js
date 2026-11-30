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
  st.status = 'done'; assert.ok(SZ.screens.today.render({}).includes('data-mode="extend"'));
  st.status = 'none'; assert.ok(SZ.screens.today.render({}).includes('id="q1"'));
  st.paid = false; assert.ok(SZ.screens.today.render({}).includes('data-to="start30"')); assert.ok(SZ.screens.start30.render({}).includes('data-c="pay"'));
  console.log('challenge selfcheck OK');
}, 50);
