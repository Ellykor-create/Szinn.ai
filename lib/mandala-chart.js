'use strict';
// Compacte kaartdata voor de 3D-mandala (/portaal/mandala), gedeeld door
// server.js en netlify/functions/api.js (veld `mandalaChart` op
// /api/companion/blueprint). Rekent niets nieuws: alles komt uit
// calcBirthChart (lib/astro.js) en wordt alleen afgeslankt.
// Zonder geboortetijd geen ASC/MC/huizen: die zouden voor 12:00 berekend zijn.
const { SIGN_EN } = require('./astro');

const POINTS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn',
  'uranus', 'neptune', 'pluto', 'chiron', 'northNode', 'southNode'];
const AXES = ['ascendant', 'mc'];

const r3 = n => Math.round(n * 1000) / 1000;
const ok = p => p && p.sign !== '?';
const pos = p => ({ lon: r3(p.lon), sign: SIGN_EN.indexOf(p.signEn), deg: p.deg, min: p.min });

function mandalaChart(chart, birthTime) {
  const P = chart.planets;
  const hasTime = !!birthTime && Array.isArray(chart.houseCusps) && ok(P.ascendant) && ok(P.mc);
  return {
    hasTime,
    asc: hasTime ? pos(P.ascendant) : null,
    mc: hasTime ? pos(P.mc) : null,
    cusps: hasTime ? chart.houseCusps.map(r3) : null,
    points: POINTS.filter(k => ok(P[k])).map(k => ({
      k, ...pos(P[k]), house: hasTime ? (P[k].house || null) : null, retro: !!P[k].retrograde,
    })),
    // dezelfde aspecten als in de blueprint (strakste eerst); zonder tijd niets met ASC/MC
    aspects: (chart.aspects || [])
      .filter(a => hasTime || (!AXES.includes(a.a) && !AXES.includes(a.b)))
      .map(a => ({ a: a.a, b: a.b, angle: a.angle, orb: a.orb })),
  };
}

module.exports = { mandalaChart };
