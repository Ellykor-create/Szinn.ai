'use strict';
// Datalaag van de 30 dagen (Coaching Guide v2.1, Sectie S2): per datum precies één
// timing, deterministisch berekend uit de geboortekaart, de getallen en de lucht.
// Node-tegenhanger van dertig_dagen.py: de AI krijgt alleen de uitkomst en rekent niets.

const A = require('astronomy-engine');
const { SIGNS_NL, SIGN_EN, dailyTransits } = require('./astro');
const { calcPersonalMonths, calcPersonalDay } = require('./numerology');

const DAY = 864e5;
const PD_HIGH = [1, 3, 4, 7, 8, 9, 11, 22, 33];
const PD_LOW = [2, 5, 6];
// Alle timing-sleutels in de volgorde van S2 (plus 'gen' als er niets te rekenen valt).
const KEYS = ['day30', 'newmoon', 'fullmoon', 'station', 'chiron', ...PD_HIGH.map(n => 'pd' + n), 'nn', 'sn', ...PD_LOW.map(n => 'pd' + n), 'gen'];

// Tijdzone van de klant (IANA, bv. 'Asia/Tokyo'); onbekend of ongeldig → Europe/Amsterdam.
const TZ0 = 'Europe/Amsterdam';
function validTz(tz) {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return TZ0;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return TZ0; }
}
const ymdIn = (d, tz = TZ0) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
const hmIn = (d, tz = TZ0) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
const addDays = (ymd, k) => new Date(Date.parse(ymd + 'T00:00:00Z') + k * DAY).toISOString().slice(0, 10);
const isSunday = ymd => new Date(ymd + 'T12:00:00Z').getUTCDay() === 0;

// 12:00 lokale tijd (tz) op die datum.
function noonIn(ymd, tz = TZ0) {
  const g = new Date(ymd + 'T12:00:00Z');
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(g);
  const v = k => p.find(x => x.type === k).value;
  // Verschil (in uren) tussen 12:00 UTC en de lokale klok op dat moment, ook over de datumgrens.
  const local = Date.UTC(+v('year'), +v('month') - 1, +v('day'), +v('hour'));
  return new Date(g.getTime() - (local - g.getTime()));
}
const noonAms = ymd => noonIn(ymd, TZ0);
const lonOf = (body, t) => ((A.Ecliptic(A.GeoVector(A.Body[body], t, false)).elon % 360) + 360) % 360;
const w180 = x => ((x % 360) + 540) % 360 - 180;
const pos = lon => ({ idx: Math.floor(lon / 30) % 12, deg: Math.floor(lon % 30), min: Math.floor(((lon % 30) % 1) * 60) });

function moonPhaseOn(ymd, angle, tz) {
  const r = A.SearchMoonPhase(angle, new Date(noonIn(ymd, tz).getTime() - 13 * 3600000), 1.2);
  return r && ymdIn(r.date, tz) === ymd ? r.date : null;
}
// ponytail: dag = 12:00 ± 12 uur; op een zomertijd-wisseldag scheelt dat een uur.
const dayEnds = (ymd, tz) => { const n = noonIn(ymd, tz).getTime(); return [new Date(n - DAY / 2), new Date(n + DAY / 2)]; };

// Mercurius of Venus wordt deze dag direct (snelheid gaat van negatief naar positief).
function stationDirect(ymd, tz) {
  const [s, e] = dayEnds(ymd, tz);
  const speed = (b, t) => w180(lonOf(b, new Date(t.getTime() + 3600000)) - lonOf(b, new Date(t.getTime() - 3600000)));
  return ['Mercury', 'Venus'].find(b => speed(b, s) < 0 && speed(b, e) >= 0) || null;
}

// Een planeet (niet de Maan) maakt deze dag een exact conjunct, vierkant of oppositie met geboorte-Chiron.
const CH_BODIES = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const CH_ASP = [[0, 'conjunct', 'conjunct'], [90, 'square', 'vierkant'], [-90, 'square', 'vierkant'], [180, 'opposite', 'oppositie']];
function chironHit(ymd, chironLon, tz) {
  if (typeof chironLon !== 'number') return null;
  const [s, e] = dayEnds(ymd, tz);
  for (const b of CH_BODIES) {
    const ls = lonOf(b, s), le = lonOf(b, e);
    for (const [a, en, nl] of CH_ASP) {
      const gs = w180(ls - chironLon - a), ge = w180(le - chironLon - a);
      if (Math.sign(gs) !== Math.sign(ge) && Math.abs(gs) < 20 && Math.abs(ge) < 20) return { body: b, en, nl };
    }
  }
  return null;
}

const NAME_NL = { Sun: 'Zon', Mercury: 'Mercurius', Venus: 'Venus', Mars: 'Mars', Jupiter: 'Jupiter', Saturn: 'Saturnus', Uranus: 'Uranus', Neptune: 'Neptunus', Pluto: 'Pluto' };
const ord = n => n + ([, 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const mm = m => String(m).padStart(2, '0');

function moonSrc(kind, date, chart, tz) {
  const p = pos(lonOf('Moon', date));
  let house = null;
  try { house = chart ? dailyTransits(chart, date).positions.moon.house : null; } catch (e) { /* zonder huizen */ }
  const t = hmIn(date, tz);
  return [
    `${kind === 'new' ? 'New Moon' : 'Full Moon'} ${p.deg}°${mm(p.min)}' ${SIGN_EN[p.idx]}${house ? `, your ${ord(house)} house` : ''}, ${t}`,
    `${kind === 'new' ? 'Nieuwe Maan' : 'Volle Maan'} ${p.deg}°${mm(p.min)}' ${SIGNS_NL[p.idx]}${house ? `, je ${house}e huis` : ''}, ${t}`,
  ];
}

// De timing van één datum volgens de volgorde van S2, zonder dag 30 (dat doet timingFor).
// info: { birthDate: 'YYYY-MM-DD', chart, tz } (allemaal optioneel; tz = IANA-tijdzone van de
// klant, anders Europe/Amsterdam). src = [en, nl].
function baseTiming(ymd, info = {}) {
  const chart = info.chart, tz = validTz(info.tz);
  let d;
  if ((d = moonPhaseOn(ymd, 0, tz))) return { key: 'newmoon', src: moonSrc('new', d, chart, tz) };
  if ((d = moonPhaseOn(ymd, 180, tz))) return { key: 'fullmoon', src: moonSrc('full', d, chart, tz) };
  const st = stationDirect(ymd, tz);
  if (st) return { key: 'station', src: [`${st} turns direct`, `${NAME_NL[st]} wordt direct`] };
  const P = chart && chart.planets;
  const ch = P && P.chiron && P.chiron.sign !== '?' ? chironHit(ymd, P.chiron.lon, tz) : null;
  if (ch) return { key: 'chiron', src: [`${ch.body} ${ch.en} your natal Chiron`, `${NAME_NL[ch.body]} ${ch.nl} je geboorte-Chiron`] };

  let pd = null, pm = null;
  if (info.birthDate) {
    pm = calcPersonalMonths(info.birthDate, new Date(ymd + 'T12:00:00Z'), 1)[0].number;
    pd = calcPersonalDay(pm, Number(ymd.slice(8, 10)));
  }
  const pdT = () => ({ key: 'pd' + pd, src: [`Personal Day ${pd} in Personal Month ${pm}`, `Persoonlijke Dag ${pd} in Persoonlijke Maand ${pm}`] });
  if (PD_HIGH.includes(pd)) return pdT();

  if (P && P.northNode && P.northNode.sign !== '?') {
    const mi = pos(lonOf('Moon', noonIn(ymd, tz))).idx;
    const ni = SIGNS_NL.indexOf(P.northNode.sign), si = (ni + 6) % 12;
    if (mi === ni) return { key: 'nn', src: [`Moon in ${SIGN_EN[mi]}, the sign of your North Node`, `Maan in ${SIGNS_NL[mi]}, het teken van je Noordknoop`] };
    if (mi === si) return { key: 'sn', src: [`Moon in ${SIGN_EN[mi]}, the sign of your South Node`, `Maan in ${SIGNS_NL[mi]}, het teken van je Zuidknoop`] };
  }
  if (PD_LOW.includes(pd)) return pdT();
  return { key: 'gen', src: ['', ''] };
}

// Timing voor dag n (1..30) die op ymd valt. Dag 30 wint altijd; de bron begint dan met "Day 30 of 30 · ".
function timingFor(ymd, n, info) {
  const b = baseTiming(ymd, info);
  if (n !== 30) return b;
  return { key: 'day30', src: [['Day 30 of 30', b.src[0]].filter(Boolean).join(' · '), ['Dag 30 van 30', b.src[1]].filter(Boolean).join(' · ')] };
}

// S6 qkeys/qsrc: de 30 dagen vanaf de startdatum.
function planKeys(startYmd, info) {
  return Array.from({ length: 30 }, (_, i) => {
    const date = addDays(startYmd, i);
    return { n: i + 1, date, sunday: isSunday(date), ...timingFor(date, i + 1, info) };
  });
}

// S5: per week maximaal drie sleutelmomenten, gekozen in S2-volgorde, daarna op datum.
const KEY_MOMENTS = ['newmoon', 'fullmoon', 'station', 'chiron', 'pd1', 'pd8', 'pd9', 'pd11', 'pd22', 'pd33', 'nn', 'sn'];
function keyMoments(keys, wi) {
  const [a, b] = [wi * 7 + 1, wi === 3 ? 30 : wi * 7 + 7];
  return keys.filter(k => k.n >= a && k.n <= b && KEY_MOMENTS.includes(k.key))
    .sort((x, y) => KEY_MOMENTS.indexOf(x.key) - KEY_MOMENTS.indexOf(y.key) || x.n - y.n)
    .slice(0, 3).sort((x, y) => x.n - y.n);
}

module.exports = { KEYS, timingFor, baseTiming, planKeys, keyMoments, addDays, isSunday, noonAms, noonIn, ymdIn, validTz };
