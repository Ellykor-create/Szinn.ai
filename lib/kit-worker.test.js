'use strict';
// Vastgelopen-check: welke orders hebben nog een lopende run op GitHub.
// Draai: node lib/kit-worker.test.js
const assert = require('assert');
const kit = require('./kit-worker');

global.fetch = async () => ({ ok: true, json: async () => ({ workflow_runs: [
  { status: 'in_progress', display_title: 'blueprint · ORD-A' },
  { status: 'queued', display_title: 'rug 12 mm · ORD-B' },
  { status: 'completed', display_title: 'blueprint · ORD-C' },
] }) });

kit.activeRunOrders().then(s => {
  assert.deepStrictEqual([...s].sort(), ['ORD-A', 'ORD-B']);
  console.log('ok');
});

// v7-edities: alleen wat de order heeft; oude kit-order (geen kit_files) = alleen digitaal.
const done = { pipeline: 'kit-v4', status: 'completed' };
assert.deepStrictEqual(kit.editionsOf(done), ['digitaal']);
assert.deepStrictEqual(kit.editionsOf({ ...done, kit_files: ['digitaal', 'a5digitaal', 'a4boek', 'a5boek', 'binnenwerk', 'omslag', 'audit'] }), ['digitaal', 'a5digitaal', 'a4boek', 'a5boek']);
assert.deepStrictEqual(kit.editionsOf({ ...done, kit_files: ['a5boek', 'digitaal'] }), ['digitaal', 'a5boek']);
assert.deepStrictEqual(kit.editionsOf({ ...done, status: 'processing' }), []);
assert.deepStrictEqual(kit.editionsOf({ status: 'completed' }), []);

// Getekende link voor elke soort; onbekende soort weigert.
process.env.WORKER_SECRET = 'test';
for (const s of kit.SOORTEN) assert.match(kit.signedFileUrl('ORD-1', s), new RegExp(`^/kit-files/ORD-1/${s}\\?exp=\\d+&sig=[0-9a-f]{64}$`));
assert.throws(() => kit.signedFileUrl('ORD-1', 'x/../audit'));
console.log('ok edities');

// Order-token: geldig voor de eigen order, niet voor een andere, niet zonder sleutel.
{ process.env.JWT_SECRET = 'k'; const kw = require('./kit-worker'); const a = require('assert');
  a.ok(kw.validCallbackToken('ORD-1', kw.callbackToken('ORD-1')));
  a.ok(!kw.validCallbackToken('ORD-2', kw.callbackToken('ORD-1')) && !kw.validCallbackToken('ORD-1', ''));
  console.log('ok callback-token'); }
