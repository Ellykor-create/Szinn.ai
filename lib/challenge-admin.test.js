'use strict';
// Zelfcontrole coach-overzicht: node lib/challenge-admin.test.js
const assert = require('assert');
const { adminRows } = require('./challenge');

const now = new Date('2026-01-05T12:00:00Z'); // dag 5 bij start 1 jan
const people = [
  { id: 1, name: 'Kim', email: 'k@x', challenge: { startedAt: '2026-01-01T09:00:00Z', status: 'active', goal: { q1: 'Rust' },
    days: { 1: { morning: { done: true } }, 2: { evening: { did: 'yes' } }, 3: { morning: { done: true }, evening: { did: 'partly' } } } } },
  { id: 2, name: 'Oud', email: 'o@x', challenge: { startedAt: '2025-11-01T09:00:00Z', status: 'active', days: {} } },
  { id: 3, name: 'Niet', email: 'n@x', challenge: { status: 'none' } },                        // nooit gestart, geen gids → weg
  { id: 4, name: 'Gids', email: 'g@x', challenge: { status: 'none', guide: { parts: { think: {} } } } }, // wel gids → blijft
  { id: 5, name: 'Leeg', email: 'l@x' },                                                       // geen challenge → weg
];
const rows = adminRows(people, now);
assert.deepStrictEqual(rows.map(r => r.userId), [1, 2, 4], 'deelnemers, nieuwste start eerst, zonder start en gids weg');
const [kim, oud, gids] = rows;
assert.strictEqual(kim.status, 'active'); assert.strictEqual(kim.day, 5); assert.strictEqual(kim.goal, 'Rust');
assert.strictEqual(kim.days.length, 5, 'één vakje per verstreken dag');
assert.deepStrictEqual(kim.days[0], { n: 1, morning: true, evening: false, did: null });
assert.deepStrictEqual(kim.days[2], { n: 3, morning: true, evening: true, did: 'partly' });
assert.deepStrictEqual(kim.days[4], { n: 5, morning: false, evening: false, did: null });
assert.strictEqual(kim.doneDays, 3); assert.strictEqual(kim.stepsDone, 1); assert.strictEqual(kim.hasGuide, false);
assert.strictEqual(oud.status, 'done'); assert.strictEqual(oud.day, 30);
assert.strictEqual(gids.status, 'none'); assert.strictEqual(gids.day, 0); assert.strictEqual(gids.startedAt, null);
assert.strictEqual(gids.hasGuide, true); assert.deepStrictEqual(gids.days, []);
console.log('challenge-admin: ok');

// buildGuide: zonder Blueprint-context niets maken; alle delen blijven als ontbrekend gemeld.
require("./challenge").buildGuide({ uid: 1, c: null, store: {} }).then(r => { assert.strictEqual(r.ok, false); assert.strictEqual(r.missing.length, 6); console.log('buildGuide: ok'); });
