'use strict';
// Zelfcontrole: node lib/challenge.test.js
const assert = require('assert');
const express = require('express');
const C = require('./challenge');
const { TONE_NL } = require('./tone-of-voice');

// ── Dagnummer in Europe/Amsterdam ────────────────────────────────────────────
// 23:30 UTC op 1 jan = 00:30 op 2 jan in Amsterdam → zelfde dag als 2 jan 12:00.
assert.strictEqual(C.rawDay('2026-01-01T23:30:00Z', new Date('2026-01-02T12:00:00Z')), 1);
assert.strictEqual(C.rawDay('2026-01-01T23:10:00Z', new Date('2026-01-02T22:50:00Z')), 1); // beide 2 jan in A'dam (00:10 en 23:50)
assert.strictEqual(C.rawDay('2026-01-01T10:00:00Z', new Date('2026-01-01T23:30:00Z')), 2); // middernacht A'dam gepasseerd
assert.strictEqual(C.rawDay('2026-03-28T12:00:00Z', new Date('2026-03-30T12:00:00Z')), 3); // over de zomertijd heen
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
const d = C.normalizeDay({ think: 'T', practice: { kind: 'dance' }, eveningQuestions: ['a'] }, fb);
assert.strictEqual(d.think, 'T');
assert.strictEqual(d.act, fb.act);
assert.strictEqual(d.practice.kind, fb.practice.kind);
assert.deepStrictEqual(d.eveningQuestions, fb.eveningQuestions);
assert.strictEqual(C.normalizeWeeks(null, 'en')[0].theme, 'Start gently');

// ── Routes via een echte Express-app, nep-auth/opslag/AI ─────────────────────
(async () => {
  const state = new Map();
  let clock = new Date('2026-11-30T09:00:00Z');
  let aiCalls = 0, aiFail = false, lastPrompt = null;
  const app = express();
  app.use(express.json());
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
      aiCalls++; lastPrompt = system + prompt;
      if (aiFail) throw new Error('boem');
      if (schema.properties.weeks) return { weeks: [1, 2, 3, 4].map(i => ({ theme: 'W' + i, intro: 'I' + i })) };
      return '```json\n' + JSON.stringify({ title: 'Dag', intro: 'i', think: 't', act: 'a', feel: 'f', step: 's', quote: 'q',
        practice: { kind: 'breath', title: 'p', text: 'pt' }, eveningQuestions: ['e1', 'e2'] }) + '\n```';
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

    // Start
    const g = await call('POST', '/api/challenge/goal', { q1: '5 km hardlopen', q2: 'energie', q3: 'rust' });
    assert.strictEqual(g.status, 200);
    assert.strictEqual(g.body.status, 'active');
    assert.strictEqual(g.body.day, 1);
    assert.deepStrictEqual(g.body.weeks.map(w => w.theme), ['W1', 'W2', 'W3', 'W4']);
    assert.ok(lastPrompt.includes(TONE_NL.slice(0, 40)), 'tone of voice in de prompt');

    // Dag-inhoud: lazy, gecachet, geen toekomstige dagen
    const d1 = await call('GET', '/api/challenge/day/1');
    assert.strictEqual(d1.status, 200);
    assert.strictEqual(d1.body.think, 't');
    assert.strictEqual(d1.body.week, 1);
    assert.strictEqual(d1.body.theme, 'W1');
    const calls = aiCalls;
    await call('GET', '/api/challenge/day/1');
    assert.strictEqual(aiCalls, calls, 'tweede opvraag uit cache');
    assert.strictEqual((await call('GET', '/api/challenge/day/2')).status, 400);

    // AI-fout → fallback, geen 500, niet gecachet
    clock = new Date('2026-12-01T09:00:00Z'); // dag 2
    aiFail = true;
    const d2 = await call('GET', '/api/challenge/day/2');
    assert.strictEqual(d2.status, 200);
    assert.ok(d2.body.act.includes('5 km hardlopen'));
    assert.strictEqual(state.get(1).content[2], undefined);
    aiFail = false;

    // Ochtend/avond
    let r = await call('POST', '/api/challenge/day/1', { part: 'morning' });
    assert.strictEqual(r.body.days[1].morning.done, true);
    assert.strictEqual((await call('POST', '/api/challenge/day/2', { part: 'evening', did: 'maybe' })).status, 400);
    r = await call('POST', '/api/challenge/day/2', { part: 'evening', did: 'yes', score: 7, note: 'goed' });
    assert.strictEqual(r.body.doneDays, 2);
    assert.strictEqual(r.body.stepsDone, 1);
    assert.strictEqual(r.body.nextMilestone, 5);
    assert.strictEqual((await call('POST', '/api/challenge/day/3', { part: 'morning' })).status, 400);

    // Mijlpaal na 5 gedane dagen
    for (let i = 3; i <= 5; i++) { clock = new Date(Date.parse('2026-11-30T09:00:00Z') + (i - 1) * 86400000); await call('POST', `/api/challenge/day/${i}`, { part: 'morning' }); }
    r = await call('GET', '/api/challenge');
    assert.deepStrictEqual(r.body.milestones, { 5: { seen: false } });
    assert.strictEqual(r.body.nextMilestone, 10);
    r = await call('POST', '/api/challenge/milestone/5/seen');
    assert.deepStrictEqual(r.body.milestones, { 5: { seen: true } });
    assert.strictEqual((await call('POST', '/api/challenge/milestone/7/seen')).status, 400);

    // Reset: niet vóór dag 30; extend = nieuwe ronde zelfde doel; new = terug naar none
    assert.strictEqual((await call('POST', '/api/challenge/reset', { mode: 'extend' })).status, 409);
    clock = new Date('2027-01-05T09:00:00Z');
    r = await call('GET', '/api/challenge');
    assert.strictEqual(r.body.status, 'done');
    assert.strictEqual(r.body.day, 30);
    r = await call('POST', '/api/challenge/reset', { mode: 'extend' });
    assert.strictEqual(r.body.status, 'active');
    assert.strictEqual(r.body.day, 1);
    assert.strictEqual(r.body.goal.q1, '5 km hardlopen');
    assert.strictEqual(r.body.doneDays, 0);
    assert.strictEqual(state.get(1).history.length, 1);
    clock = new Date('2027-02-10T09:00:00Z');
    r = await call('POST', '/api/challenge/reset', { mode: 'new' });
    assert.strictEqual(r.body.status, 'none');
    assert.strictEqual(r.body.startedAt, null);
    assert.strictEqual(r.body.goal.q1, '');
    assert.strictEqual(state.get(1).history.length, 2);

    console.log('challenge self-check ok');
  } finally { srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
