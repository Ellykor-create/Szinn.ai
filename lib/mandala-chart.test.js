'use strict';
// Draai: node lib/mandala-chart.test.js
const assert = require('assert');
const { calcBirthChart } = require('./astro');
const { mandalaChart } = require('./mandala-chart');

const chart = calcBirthChart('1963-06-24', '15:15', 51.9225, 4.4792, 2);
const m = mandalaChart(chart, '15:15');
assert.strictEqual(m.hasTime, true);
assert.strictEqual(m.cusps.length, 12);
assert.strictEqual(m.points.length, 13);
const sun = m.points.find(p => p.k === 'sun');
assert.strictEqual(sun.sign, 3);                       // Kreeft/Cancer
assert.ok(sun.house >= 1 && sun.house <= 12);
assert.ok(m.aspects.length > 0);

const noTime = mandalaChart(chart, '');                // geboortetijd onbekend
assert.strictEqual(noTime.hasTime, false);
assert.strictEqual(noTime.asc, null);
assert.strictEqual(noTime.cusps, null);
assert.ok(noTime.points.every(p => p.house === null));
assert.ok(noTime.aspects.every(a => !['ascendant', 'mc'].includes(a.a) && !['ascendant', 'mc'].includes(a.b)));
console.log('mandala-chart: ok');
