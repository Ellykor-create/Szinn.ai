'use strict';
// Coaching Guide per klant: de structuur van de voorbeeldgids (additionInfo/Morgan_Thomas_
// Coaching_Guide_SZINN.docx), nooit de inhoud. Gemaakt uit de eigen Blueprint (gegevens +
// teksten); alleen het plan-deel gebruikt ook het doel en de intake-samenvatting.
// Vijf delen, elk één AI-call (parallel, zoals het deck: elke call blijft onder de 10s van
// Netlify), EN eerst en NL als regel-voor-regel-tegenhanger. Wat de controles niet doorstaat,
// valt per item terug op neutrale tekst. Een deel wordt alleen bewaard als ≥75% van zijn
// items goed is; anders probeert de volgende opvraag het opnieuw. Opslag: `challenge.guide`
// (zelfde plek als deck), routes in lib/challenge.js, de naad voor de AI in
// lib/challenge-coach.js (coachingGuideLines).

const C = require('./challenge');
const { SIGNS_NL, SIGN_EN } = require('./astro');
const { calcPersonalMonths } = require('./numerology');
const { TONE_NL } = require('./tone-of-voice');

const V = 1;
const PARTS = ['core', 'act', 'swot', 'chances', 'reflect', 'plan'];
const KEEP = 0.75; // aandeel geldige items om een deel te bewaren

const words = s => String(s).split(/\s+/).filter(Boolean).length;
const strip = x => String(x == null ? '' : x).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const str = (v, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
// Gedachtestreepjes uit de huisstijl: liever een komma dan een weggegooide regel.
const clean = v => str(v).replace(/\s*[—–]\s*/g, ', ').replace(/,\s*,/g, ',');

// ── Vaste gegevens (deterministisch, nooit AI) ───────────────────────────────
const PL = { sun: ['Sun', 'Zon'], moon: ['Moon', 'Maan'], mercury: ['Mercury', 'Mercurius'], venus: ['Venus', 'Venus'], mars: ['Mars', 'Mars'],
  jupiter: ['Jupiter', 'Jupiter'], saturn: ['Saturn', 'Saturnus'], uranus: ['Uranus', 'Uranus'], neptune: ['Neptune', 'Neptunus'], pluto: ['Pluto', 'Pluto'],
  chiron: ['Chiron', 'Chiron'], ascendant: ['Ascendant', 'Ascendant'], mc: ['Midheaven', 'MC'], northNode: ['North Node', 'Noordknoop'], southNode: ['South Node', 'Zuidknoop'] };
const EL = { vuur: ['Fire', 'Vuur'], aarde: ['Earth', 'Aarde'], lucht: ['Air', 'Lucht'], water: ['Water', 'Water'] };
const NUM = [['lifePath', 'Life Path', 'Levenspad'], ['expression', 'Expression', 'Expressie'], ['soulUrge', 'Soul Urge', 'Zielsverlangen'], ['personality', 'Personality', 'Persoonlijkheid'], ['birthday', 'Birth Day', 'Geboortedag']];
const MON = [['Jan', 'jan'], ['Feb', 'feb'], ['Mar', 'mrt'], ['Apr', 'apr'], ['May', 'mei'], ['Jun', 'jun'], ['Jul', 'jul'], ['Aug', 'aug'], ['Sep', 'sep'], ['Oct', 'okt'], ['Nov', 'nov'], ['Dec', 'dec']];
const signOf = (p, i) => (p && p.sign && p.sign !== '?' ? (i ? p.sign : (p.signEn || SIGN_EN[SIGNS_NL.indexOf(p.sign)] || p.sign)) : '');
const pos = (k, p, i) => { const s = signOf(p, i); return s ? `${PL[k][i]} ${s}${p.house ? ` (${i ? 'huis' : 'house'} ${p.house})` : ''}` : ''; };
const both = f => [f(0), f(1)];

// Alles wat de gids over deze klant mag weten; ook de bron voor de feitencontrole.
function facts(c, goal, intake, now = new Date()) {
  const P = (c.ctx.chart && c.ctx.chart.planets) || {}, n = c.ctx.numerology || {}, t = c.texts || {};
  const birth = (c.order && c.order.birth_date) || (c.ctx.intake && c.ctx.intake.birthDate) || '';
  const months = (/^\d{4}-\d{2}-\d{2}$/.test(birth) ? calcPersonalMonths(birth, now, 6) : [])
    .map(m => ({ ym: `${m.year}-${String(m.month).padStart(2, '0')}`, pm: m.number, py: m.personalYear, year: m.year,
      label: both(i => `${MON[m.month - 1][i]} ${m.year} (PM ${m.number})`) }));

  const rows = [];
  const add = (id, lens, f) => { if (f[0]) rows.push({ id, lens, facts: f }); };
  const dist = c.ctx.chart && c.ctx.chart.distribution && c.ctx.chart.distribution.elements;
  if (dist) {
    const e = Object.entries(dist).filter(([k, v]) => EL[k] && v && v.count).sort((a, b) => b[1].count - a[1].count);
    add('elements', ['Elements', 'Elementen'], both(i => e.map(([k, v]) => `${EL[k][i]} ${v.count}`).join(' · ')));
  }
  add('core', ['Core', 'Kern'], both(i => [pos('sun', P.sun, i), pos('moon', P.moon, i)].filter(Boolean).join(' · ')));
  add('ascendant', ['Ascendant', 'Ascendant'], both(i => signOf(P.ascendant, i)));
  add('nodes', ['Nodes', 'Knopen'], both(i => (signOf(P.southNode, i) && signOf(P.northNode, i) ? `${pos('southNode', P.southNode, i)} → ${pos('northNode', P.northNode, i)}` : '')));
  add('numbers', ['Numbers', 'Getallen'], both(i => NUM.filter(([k]) => n[k]).map(([k, e, l]) => `${i ? l : e} ${n[k]}`).join(' · ')));
  const tk = t.summary && t.summary.tikkunSub;
  // Tikkun-tekst staat maar in één taal in de context; de rij noemt daarom alleen het thema.
  if (tk || (t.tikkun && Array.isArray(t.tikkun.cards) && t.tikkun.cards.length)) rows.push({ id: 'tikkun', lens: ['Tikkun', 'Tikkun'], facts: ['Your soul task', 'Je zielstaak'] });
  if (months.length) {
    const a = months[0], b = months.find(m => m.year !== a.year);
    add('timing', ['Timing', 'Timing'], both(i => `${i ? 'Persoonlijk Jaar' : 'Personal Year'} ${a.py} (${a.year})${b ? ` → ${b.py} (${b.year})` : ''}`));
  }

  // Brontekst: vaste gegevens in beide talen + de Blueprint-teksten zelf.
  const L = rows.map(r => `${r.lens[0]}: ${r.facts[0]} | ${r.lens[1]}: ${r.facts[1]}`);
  for (const k of Object.keys(PL)) { const a = pos(k, P[k], 0); if (a) L.push(`${a}${P[k].retrograde ? ' (retrograde)' : ''} | ${pos(k, P[k], 1)}`); }
  if (months.length) L.push(`Personal Months: ${months.map(m => m.label[0]).join('; ')}`);
  const I = t.integration || {};
  const tx = [t.summary && t.summary.oneLiner, tk, ...((t.summary && Array.isArray(t.summary.rows)) ? t.summary.rows : []),
    ...((t.tikkun && Array.isArray(t.tikkun.cards)) ? t.tikkun.cards : []).map(x => x && `${x.title ? x.title + ': ' : ''}${x.body || ''}`),
    t.nodes && t.nodes.south, t.nodes && t.nodes.north, t.nodes && t.nodes.body,
    ...Object.values(I.layers || {}), I.shadow, ...(Array.isArray(I.gifts) ? I.gifts : []),
    ...(Array.isArray(I.practices) ? I.practices : []).map(x => x && `${x.title}: ${x.body}`),
    t.energy && t.energy.rhythm,
    ...(Array.isArray(t.permissions) ? t.permissions : []).map(x => `Inner Permission: ${typeof x === 'string' ? x : (x && x.text) || ''}`)]
    .map(x => strip(typeof x === 'string' ? x : '')).filter(Boolean).map(x => x.slice(0, 600));
  let blueprint = '';
  for (const x of tx) { if (blueprint.length + x.length > 7000) break; blueprint += `- ${x}\n`; }
  const goalKey = str(goal && goal.q1, 400);
  const plan = [goalKey && `Their 30-day goal: "${goalKey}"`, goal && goal.q2 && `Why it matters: "${str(goal.q2, 400)}"`,
    goal && goal.intention && `Their intention: "${str(goal.intention, 300)}"`, intake && `Intake summary:\n${str(intake, 1500)}`].filter(Boolean).join('\n');
  const data = `${L.join('\n')}\nBlueprint texts:\n${blueprint}`;
  const year = now.getFullYear();
  return { P, rows, months, goalKey, planData: plan, data, src: `${data}\n${plan}`.toLowerCase(), nums: [year, year + 1, 30],
    perms: Array.isArray(t.permissions) && t.permissions.length > 0,
    name: (c.ctx.intake && c.ctx.intake.clientName) || (c.order && c.order.client_name) || '' };
}

// ── Controles (bovenop lib/challenge.js: toneOk, factsOk, pairOk, lineOk) ─────
// Woorden die alleen bij de voorbeeldpersoon horen: nooit in de gids van een ander.
const SAMPLE_RX = /\b(morgan|thomas|gpg|rebalance|aperio|cape town|kaapstad|lead from your own cent(?:re|er)|leid vanuit je eigen midden|closed[- ]door mornings?|6-6-6-6|second saturn return|tweede saturnusretour|let others carry their part|over-carrying)\b/gi;
const sampleHit = (s, low) => (String(s).match(SAMPLE_RX) || []).some(m => !low.includes(m.toLowerCase()));
const MEDFIN = /\b(medicat\w*|medicines?|diagnos\w*|prescri\w*|supplements?|dosage|stock market|crypto\w*|mortgages?|financial advice|medicijn\w*|voorschrift\w*|beleggen|aandelen|hypothe\w*|financieel advies)\b/i;
// "Maan in Ram" moet kloppen met de kaart (niet alleen dat Ram ergens in de bron staat).
const PNAMES = Object.entries(PL).flatMap(([k, [e, n]]) => [[e.toLowerCase(), k], [n.toLowerCase(), k]]);
// Met huis erachter ("Mars in Waterman (huis 6)", "Sun in Cancer in house 11") moet ook het huis kloppen.
const COMBO_RX = new RegExp(`\\b(${PNAMES.map(x => x[0]).join('|')})\\s+(?:is\\s+|staat\\s+)?in\\s+(${[...SIGN_EN, ...SIGNS_NL, 'Tweeling'].join('|')})\\b(?:\\s*[(,]?\\s*(?:in\\s+)?(?:your\\s+|je\\s+|jouw\\s+)?(?:house|huis)\\s+(\\d+))?`, 'gi');
function comboOk(s, P) {
  for (const m of String(s).matchAll(COMBO_RX)) {
    const p = P[PNAMES.find(x => x[0] === m[1].toLowerCase())[1]], sg = m[2].toLowerCase();
    if (!p || ![p.sign, p.signEn].filter(Boolean).some(x => x.toLowerCase().startsWith(sg) || sg.startsWith(x.toLowerCase()))) return false;
    if (m[3] && String(p.house) !== m[3]) return false;
  }
  return true;
}
// Eigennamen midden in een zin (personen, bedrijven, plaatsen) alleen als ze in de bron staan.
const ALLOW = new Set(('i ik szinn blueprint tikkun companion sin sinn inner permission permissions coaching guide north south node nodes new full personal year month day life path ' +
  'persoonlijk persoonlijke jaar maand dag levenspad noordknoop zuidknoop nieuwe volle maan ' +
  'january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday').split(' '));
function namesOk(s, low) {
  for (const sen of String(s).split(/(?<=[.!?:;])\s+|\n/)) {
    for (const w of sen.trim().split(/\s+/).slice(1)) {
      if (/^[“"‘'(]/.test(w)) continue; // begin van een citaat of bronvermelding
      const x = w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
      if (/^\p{Lu}/u.test(x) && !ALLOW.has(x.toLowerCase()) && !low.includes(x.toLowerCase())) return false;
    }
  }
  return true;
}
const proseOk = (s, max, X) => !!s && words(s) <= max && !/[—–]/.test(s) && C.toneOk(s) && !MEDFIN.test(s)
  && C.factsOk(s, X.src, X.nums) && comboOk(s, X.P) && namesOk(s, X.src) && !sampleHit(s, X.src);
const plainOk = (s, max, X) => !s.includes('?') && !C.ASTRO_RX.test(s) && !/\d/.test(s) && proseOk(s, max, X);
const PERM = { en: /^I give myself permission to\s/, nl: /^Ik geef mezelf toestemming om\s/ };
const K = {
  // Titels mogen Title Case zijn: geen eigennamen-toets, wel feiten/combinaties/voorbeeldwoorden.
  title: (s, X) => !!s && !s.includes('?') && words(s) <= 7 && !/[—–]/.test(s) && C.toneOk(s) && !MEDFIN.test(s) && C.factsOk(s, X.src, X.nums) && comboOk(s, X.P) && !sampleHit(s, X.src),
  short: (s, X) => !/\d/.test(s) && !s.includes('?') && proseOk(s, 14, X),
  prose: (s, X) => proseOk(s, 45, X),
  long: (s, X) => proseOk(s, 60, X),
  area: (s, X) => !/\d/.test(s) && words(s) <= 3 && K.title(s, X),
  anchor: (s, X) => plainOk(s, 14, X),
  plain: (s, X) => plainOk(s, 20, X),
  perm: (s, X, l) => PERM[l].test(s) && plainOk(s, 22, X),
  q: (s, X) => C.lineOk(s, 'q') && namesOk(s, X.src) && !sampleHit(s, X.src) && !MEDFIN.test(s),
};

// ── Vaste vorm per deel (aantallen liggen vast; 'rows'/'months' komen uit de gegevens) ──
const TT = { title: 'title', text: 'prose' };
const SPEC = {
  core: { brief: 'long', anchor: 'anchor', glance: { n: 'rows', item: { shows: 'short', means: 'prose' } }, think: { n: 6, item: TT } },
  act: { actLead: 'prose', act: { n: 6, item: { area: 'area', more: 'prose', less: 'prose' } }, rhythm: 'prose', feel: { n: 3, item: TT } },
  swot: { swotLead: 'prose', strengths: { n: 5, item: TT }, weaknesses: { n: 5, item: TT } },
  chances: { opportunities: { n: 4, item: TT }, risks: { n: 4, item: TT } },
  reflect: { shadows: { n: 3, item: { shadow: 'prose', anchor: 'plain' } }, permissions: { n: 5, item: 'perm' }, tikkunLine: 'plain', questions: { n: 6, item: 'q' } },
  plan: { planLead: 'prose', months: { n: 'months', item: { theme: 'title', focus: 'prose' } }, weekly: { n: 5, item: 'short' }, monthly: { n: 3, item: 'short' }, checkin: { n: 5, item: { label: 'area', q: 'q' } } },
};
const count = (n, X) => (n === 'rows' ? X.rows.length : n === 'months' ? X.months.length : n);

function schemaFor(part, X) {
  const S = { type: 'string' }, props = {};
  for (const [f, k] of Object.entries(SPEC[part])) {
    if (typeof k === 'string') { props[f] = S; continue; }
    const n = count(k.n, X), item = typeof k.item === 'string' ? S
      : { type: 'object', additionalProperties: false, required: Object.keys(k.item), properties: Object.fromEntries(Object.keys(k.item).map(x => [x, S])) };
    props[f] = { type: 'array', minItems: n, maxItems: n, items: item };
  }
  const lang = { type: 'object', additionalProperties: false, required: Object.keys(props), properties: props };
  return { type: 'object', additionalProperties: false, required: ['en', 'nl'], properties: { en: lang, nl: lang } };
}

// ── Neutrale terugval (EN/NL tegenhangers; niets persoonlijks, niets uit de voorbeeldgids) ──
const GLANCE_FB = {
  elements: [['The balance in your temperament', 'Notice which element you lean on, and borrow a little from the one you have least of.'], ['De balans in je temperament', 'Merk op op welk element je leunt, en leen een beetje van het element waar je het minst van hebt.']],
  core: [['Who you are at your centre', 'This is where you feel at home. Start from it, especially on busy days.'], ['Wie je in de kern bent', 'Hier voel je je thuis. Begin daar, juist op drukke dagen.']],
  ascendant: [['How you meet the world', 'Others meet this side of you first. Use it with care.'], ['Hoe je de wereld tegemoet treedt', 'Anderen ontmoeten deze kant van je eerst. Zet hem bewust in.']],
  nodes: [['From the familiar pattern to your growth direction', 'Notice the old reflex, then take one small step in the new direction.'], ['Van het vertrouwde patroon naar je groeirichting', 'Merk de oude reflex op, en zet dan één kleine stap in de nieuwe richting.']],
  numbers: [['The rhythm and lessons in your numbers', 'Read them as a mirror: keep what fits, and let go of what does not.'], ['Het ritme en de lessen in je getallen', 'Lees ze als spiegel: houd wat past, en laat los wat niet past.']],
  tikkun: [['Your soul task in this life', 'Return to it when you need direction.'], ['Je zielstaak in dit leven', 'Kom erop terug als je richting nodig hebt.']],
  timing: [['The season you are in', 'Let the theme of this year shape what you start and what you finish.'], ['Het seizoen waarin je zit', 'Laat het thema van dit jaar bepalen wat je begint en wat je afrondt.']],
};
const PM_FB = {
  1: [['A fresh start', 'Begin one thing that is truly yours.'], ['Een nieuw begin', 'Begin aan één ding dat echt van jou is.']],
  2: [['Patience and connection', 'Listen well, and ask for the support you need.'], ['Geduld en verbinding', 'Luister goed, en vraag om de steun die je nodig hebt.']],
  3: [['Lightness and expression', 'Share an idea out loud, and make room for play.'], ['Lichtheid en expressie', 'Deel een idee hardop, en maak ruimte voor spel.']],
  4: [['Building structure', 'Choose one routine and keep it simple.'], ['Structuur bouwen', 'Kies één routine en houd hem eenvoudig.']],
  5: [['Change and freedom', 'Do one thing differently from how you usually do it.'], ['Verandering en vrijheid', 'Doe één ding anders dan je gewend bent.']],
  6: [['Care and responsibility', 'Care for others, and for yourself just as much.'], ['Zorg en verantwoordelijkheid', 'Zorg voor anderen, en net zo goed voor jezelf.']],
  7: [['Reflection and listening inward', 'Make time to reflect before you decide.'], ['Reflectie en naar binnen luisteren', 'Maak tijd om te reflecteren voordat je beslist.']],
  8: [['Your own authority', 'Take ownership of one result that matters to you.'], ['Je eigen gezag', 'Neem eigenaarschap over één resultaat dat je belangrijk vindt.']],
  9: [['Closing and letting go', 'Round off what is ready, and let go of what no longer fits.'], ['Afronden en loslaten', 'Rond af wat klaar is, en laat los wat niet meer past.']],
  11: [['Trusting your feeling', 'Act once on what you sense, before you have all the facts.'], ['Je gevoel vertrouwen', 'Handel één keer op wat je voelt, voordat je alle feiten hebt.']],
  22: [['Building what lasts', 'Put your energy into something that will still matter later.'], ['Bouwen wat blijft', 'Steek je energie in iets dat later nog steeds telt.']],
  33: [['Caring with an open heart', 'Give from fullness, not from emptiness.'], ['Zorgen met een open hart', 'Geef vanuit volheid, niet vanuit leegte.']],
  0: [['This month', 'Choose one focus for this month and keep it small.'], ['Deze maand', 'Kies één focus voor deze maand en houd hem klein.']],
};
const tt = a => a.map(([title, text]) => ({ title, text }));
const FB = {
  en: {
    brief: 'This guide translates your Blueprint into how to think, how to act and what to do next. Read it as a mirror: what fits, you take with you; what does not, you let go.',
    anchor: 'I take one small step in my own direction.',
    think: tt([['Notice before you judge', 'Your first task is to see your pattern clearly. Name what happens, without making it wrong.'],
      ['Choose what is yours', 'Before you say yes, check whether it truly fits you, or only feels familiar.'],
      ['Small steps count', 'Progress comes from what you repeat, not from what you plan. One small step a day is enough.'],
      ['Your worth is not a test', 'You do not have to prove anything to deserve rest or space.'],
      ['One thing at a time', 'Finish what you started before you open something new.'],
      ['A mirror, not a verdict', 'Keep what fits from your Blueprint, and let go of what does not.']]),
    actLead: 'Act in small, clear steps, and notice what you do on autopilot.',
    act: [['Focus', 'Finish one thing before you start the next.', 'Keeping many things open at once.'],
      ['Energy', 'Plan one quiet moment in your day that belongs only to you.', 'Being available to everyone all the time.'],
      ['Choices', 'Trust your own judgement on one small choice each day.', 'Waiting for everyone before you choose.'],
      ['Communication', 'Say what you need in one clear sentence.', 'Hoping others will guess what you need.'],
      ['Rest', 'Stop before you are empty, not after.', 'Pushing through when your body asks for a pause.'],
      ['Lightness', 'Do one thing a week just because you enjoy it.', 'Saving joy for when the work is done.']].map(([area, more, less]) => ({ area, more, less })),
    rhythm: 'A simple daily rhythm: a calm start before the day fills up, one focused block for what matters, and a short look back in the evening.',
    feel: tt([['Feel first, then decide', 'Notice what your body says before you answer. That signal is information.'],
      ['Let it be uncomfortable', 'A small stretch feels unfamiliar. That is a sign of growth, not of danger.'],
      ['Celebrate small wins', 'Notice what went well today, however small, and let it land.']]),
    swotLead: 'Your strengths and your pitfalls often share one root. Seeing both clearly gives you a choice.',
    strengths: tt([['What comes easily', 'Name one thing that costs you little effort. Use it on purpose this week.'],
      ['What others ask you for', 'Notice what people come to you for. It points to a gift.'],
      ['The gifts in your Blueprint', 'Reread the gifts in your Blueprint and pick the one that feels most true.'],
      ['What you keep returning to', 'What you return to, again and again, holds energy. Give it room.'],
      ['Your willingness to look', 'You are reading this guide. That already shows you are willing to look.']]),
    weaknesses: tt([['The familiar reflex', 'Notice the moment you fall back into an old habit, without judging it.'],
      ['Too much at once', 'Saying yes before checking what it costs you.'],
      ['Waiting for perfect', 'Polishing instead of starting.'],
      ['Carrying it alone', 'Not asking for help when it would make things lighter.'],
      ['Skipping rest', 'Pushing on when a pause would serve you better.']]),
    opportunities: tt([['A daily rhythm', 'A short daily rhythm turns insight into habit.'],
      ['Your growth direction', 'Your Blueprint names the direction that asks something new of you. Small steps there count double.'],
      ['A trusted sparring partner', 'Talking things through with one person helps you land your thoughts.'],
      ['The theme of this year', 'Let the theme of your personal year guide what you start and what you finish.']]),
    risks: tt([['Losing your own voice', 'Adjusting to others so much that your own direction fades.'],
      ['Scattered energy', 'Spreading yourself over too many things at once.'],
      ['Rest that is not rest', 'Distraction can look like recovery, but it rarely fills you up.'],
      ['Giving up too early', 'Reading one missed day as proof that it does not work.']]),
    shadows: [['Falling back into the familiar pattern when things get tense.', 'I notice it, and I choose again.'],
      ['Doing more to feel enough.', 'I am enough before I do anything.'],
      ['Putting everyone else first.', 'My needs count too.']].map(([shadow, anchor]) => ({ shadow, anchor })),
    permissions: ['I give myself permission to go at my own pace.', 'I give myself permission to say no without explaining.',
      'I give myself permission to rest before I am exhausted.', 'I give myself permission to be a beginner.', 'I give myself permission to trust what I feel.'],
    tikkunLine: 'I trust what I am building, one day at a time.',
    questions: ['Where in my life do I recognise my old pattern most clearly?', 'What would I do differently if I trusted myself a little more?',
      'Which commitment feels heavy, and what makes it heavy?', 'When did I last feel truly rested, and what made that possible?',
      'What am I ready to let go of?', 'What small step would make tomorrow lighter?'],
    planLead: 'Three moves: notice your pattern, choose one clear direction, then take small steps and keep what works.',
    weekly: ['Start each morning with one minute of quiet', 'One focused block for what matters most', 'Ask for help with one thing', 'One evening without screens', 'A short written review of your week'],
    monthly: ['Set one clear intention at the start of the month', 'Review that intention honestly at the end', 'Do one thing just for joy'],
    checkin: [['Ownership', 'How much of what I did this month was truly my own choice?'], ['Focus', 'How focused was I on what matters most to me?'],
      ['Steps', 'How consistently did I take my small steps?'], ['Energy', 'How well did I look after my energy?'], ['Lightness', 'How much room did I make for rest and joy?']].map(([label, q]) => ({ label, q })),
  },
  nl: {
    brief: 'Deze gids vertaalt je Blueprint naar hoe je denkt, hoe je handelt en wat je nu kunt doen. Lees hem als een spiegel: wat past, neem je mee; wat niet past, laat je liggen.',
    anchor: 'Ik zet één kleine stap in mijn eigen richting.',
    think: tt([['Merk op voordat je oordeelt', 'Je eerste taak is je patroon helder zien. Benoem wat er gebeurt, zonder het fout te maken.'],
      ['Kies wat van jou is', 'Check voor je ja zegt of het echt bij je past, of alleen vertrouwd voelt.'],
      ['Kleine stappen tellen', 'Vooruitgang komt uit wat je herhaalt, niet uit wat je plant. Eén kleine stap per dag is genoeg.'],
      ['Je waarde is geen examen', 'Je hoeft niets te bewijzen om rust of ruimte te verdienen.'],
      ['Eén ding tegelijk', 'Maak af waar je aan begon voordat je iets nieuws opent.'],
      ['Een spiegel, geen oordeel', 'Houd uit je Blueprint wat past, en laat los wat niet past.']]),
    actLead: 'Handel in kleine, heldere stappen, en merk op wat je op de automatische piloot doet.',
    act: [['Focus', 'Maak één ding af voordat je aan het volgende begint.', 'Veel dingen tegelijk openhouden.'],
      ['Energie', 'Plan één stil moment in je dag dat alleen van jou is.', 'Altijd voor iedereen beschikbaar zijn.'],
      ['Keuzes', 'Vertrouw elke dag bij één kleine keuze op je eigen oordeel.', 'Op iedereen wachten voordat je kiest.'],
      ['Communicatie', 'Zeg in één heldere zin wat je nodig hebt.', 'Hopen dat anderen raden wat je nodig hebt.'],
      ['Rust', 'Stop voordat je leeg bent, niet erna.', 'Doorduwen als je lijf om een pauze vraagt.'],
      ['Lichtheid', 'Doe elke week één ding alleen omdat je het leuk vindt.', 'Plezier bewaren tot het werk af is.']].map(([area, more, less]) => ({ area, more, less })),
    rhythm: 'Een eenvoudig dagritme: een rustige start voordat de dag zich vult, één gefocust blok voor wat belangrijk is, en een korte terugblik in de avond.',
    feel: tt([['Eerst voelen, dan kiezen', 'Merk op wat je lijf zegt voordat je antwoordt. Dat signaal is informatie.'],
      ['Ongemak mag er zijn', 'Een kleine rek voelt onwennig. Dat is een teken van groei, geen gevaar.'],
      ['Vier kleine stappen', 'Merk op wat vandaag goed ging, hoe klein ook, en laat het landen.']]),
    swotLead: 'Je krachten en je valkuilen hebben vaak één wortel. Als je ze allebei helder ziet, heb je een keuze.',
    strengths: tt([['Wat je makkelijk afgaat', 'Benoem één ding dat je weinig moeite kost. Zet het deze week bewust in.'],
      ['Waar anderen je om vragen', 'Merk op waarvoor mensen bij je komen. Het wijst naar een gave.'],
      ['De gaven in je Blueprint', 'Lees de gaven in je Blueprint terug en kies de gave die het meest klopt.'],
      ['Waar je steeds op terugkomt', 'Waar je steeds weer op terugkomt, zit energie. Geef het ruimte.'],
      ['Je bereidheid om te kijken', 'Je leest deze gids. Dat laat al zien dat je bereid bent te kijken.']]),
    weaknesses: tt([['De vertrouwde reflex', 'Merk het moment op waarop je terugvalt in een oude gewoonte, zonder oordeel.'],
      ['Te veel tegelijk', 'Ja zeggen voordat je checkt wat het je kost.'],
      ['Wachten op perfect', 'Bijschaven in plaats van beginnen.'],
      ['Het alleen dragen', 'Geen hulp vragen terwijl dat het lichter zou maken.'],
      ['Rust overslaan', 'Doorgaan terwijl een pauze je beter zou dienen.']]),
    opportunities: tt([['Een dagritme', 'Een kort dagritme maakt van inzicht een gewoonte.'],
      ['Je groeirichting', 'Je Blueprint noemt de richting die iets nieuws van je vraagt. Kleine stappen daar tellen dubbel.'],
      ['Een vertrouwde sparringpartner', 'Dingen doorpraten met één persoon helpt je gedachten te laten landen.'],
      ['Het thema van dit jaar', 'Laat het thema van je persoonlijk jaar bepalen wat je begint en wat je afrondt.']]),
    risks: tt([['Je eigen stem kwijtraken', 'Je zo aanpassen aan anderen dat je eigen richting vervaagt.'],
      ['Versnipperde energie', 'Je over te veel dingen tegelijk verdelen.'],
      ['Rust die geen rust is', 'Afleiding kan lijken op herstel, maar vult je zelden echt aan.'],
      ['Te vroeg opgeven', 'Eén gemiste dag lezen als bewijs dat het niet werkt.']]),
    shadows: [['Terugvallen in het vertrouwde patroon als het spannend wordt.', 'Ik merk het op, en ik kies opnieuw.'],
      ['Meer doen om genoeg te zijn.', 'Ik ben genoeg, nog voordat ik iets doe.'],
      ['Iedereen anders voorop zetten.', 'Mijn behoeften tellen ook.']].map(([shadow, anchor]) => ({ shadow, anchor })),
    permissions: ['Ik geef mezelf toestemming om in mijn eigen tempo te gaan.', 'Ik geef mezelf toestemming om nee te zeggen zonder uitleg.',
      'Ik geef mezelf toestemming om te rusten voordat ik uitgeput ben.', 'Ik geef mezelf toestemming om beginner te zijn.', 'Ik geef mezelf toestemming om te vertrouwen op wat ik voel.'],
    tikkunLine: 'Ik vertrouw op wat ik bouw, dag voor dag.',
    questions: ['Waar in mijn leven herken ik mijn oude patroon het duidelijkst?', 'Wat zou ik anders doen als ik mezelf iets meer vertrouwde?',
      'Welke verplichting voelt zwaar, en wat maakt hem zwaar?', 'Wanneer voelde ik me voor het laatst echt uitgerust, en wat maakte dat mogelijk?',
      'Wat ben ik klaar om los te laten?', 'Welke kleine stap maakt morgen lichter?'],
    planLead: 'Drie bewegingen: zie je patroon, kies één heldere richting, zet dan kleine stappen en houd vast wat werkt.',
    weekly: ['Begin elke ochtend met één minuut stilte', 'Eén gefocust blok voor wat het belangrijkst is', 'Vraag hulp bij één ding', 'Eén avond zonder schermen', 'Een korte geschreven terugblik op je week'],
    monthly: ['Zet aan het begin van de maand één heldere intentie', 'Kijk aan het eind eerlijk terug op die intentie', 'Doe één ding alleen voor je plezier'],
    checkin: [['Eigenaarschap', 'Hoeveel van wat ik deze maand deed, was echt mijn eigen keuze?'], ['Focus', 'Hoe gefocust was ik op wat voor mij het belangrijkst is?'],
      ['Stappen', 'Hoe consequent zette ik mijn kleine stappen?'], ['Energie', 'Hoe goed zorgde ik voor mijn energie?'], ['Lichtheid', 'Hoeveel ruimte maakte ik voor rust en plezier?']].map(([label, q]) => ({ label, q })),
  },
};
function fallbackPart(part, lang, X) {
  const i = lang === 'en' ? 0 : 1, F = FB[lang], out = {};
  for (const f of Object.keys(SPEC[part])) out[f] = F[f];
  if (part === 'core') out.glance = X.rows.map(r => ({ shows: (GLANCE_FB[r.id] || GLANCE_FB.core)[i][0], means: (GLANCE_FB[r.id] || GLANCE_FB.core)[i][1] }));
  if (part === 'plan') out.months = X.months.map(m => { const p = (PM_FB[m.pm] || PM_FB[0])[i]; return { theme: p[0], focus: p[1] }; });
  return JSON.parse(JSON.stringify(out));
}
// Vaste kolommen (lens/feiten, maandlabel) horen bij de gegevens, niet bij de AI.
function decorate(part, out, X) {
  for (const [l, i] of [['en', 0], ['nl', 1]]) {
    if (part === 'core') out[l].glance = out[l].glance.map((g, k) => ({ id: X.rows[k].id, lens: X.rows[k].lens[i], facts: X.rows[k].facts[i], ...g }));
    if (part === 'plan') out[l].months = out[l].months.map((m, k) => ({ ym: X.months[k].ym, label: X.months[k].label[i], ...m }));
  }
  return out;
}

// Modeloutput → geldig deel. Een item telt alleen als EN én NL geldig zijn en tegenhangers.
function normalizePart(part, raw, X) {
  const fb = { en: fallbackPart(part, 'en', X), nl: fallbackPart(part, 'nl', X) };
  const r = { en: (raw && raw.en) || {}, nl: (raw && raw.nl) || {} }, out = { en: {}, nl: {} };
  const check = (kind, a, b) => K[kind](a, X, 'en') && K[kind](b, X, 'nl') && C.pairOk(a, b);
  let ok = 0, total = 0;
  for (const [f, k] of Object.entries(SPEC[part])) {
    if (typeof k === 'string') {
      const a = clean(r.en[f]), b = clean(r.nl[f]), good = check(k, a, b);
      total++; ok += good; out.en[f] = good ? a : fb.en[f]; out.nl[f] = good ? b : fb.nl[f];
      continue;
    }
    const A = Array.isArray(r.en[f]) ? r.en[f] : [], B = Array.isArray(r.nl[f]) ? r.nl[f] : [];
    out.en[f] = []; out.nl[f] = [];
    const seen = new Set();
    for (let i = 0; i < count(k.n, X); i++) {
      let a, b, good;
      if (typeof k.item === 'string') { a = clean(A[i]); b = clean(B[i]); good = check(k.item, a, b); }
      else {
        a = {}; b = {}; good = true;
        for (const [g, kk] of Object.entries(k.item)) { a[g] = clean(A[i] && A[i][g]); b[g] = clean(B[i] && B[i][g]); good = good && check(kk, a[g], b[g]); }
      }
      const key = JSON.stringify(a).toLowerCase();
      if (good && f !== 'months' && seen.has(key)) good = false; // geen dubbele items (maanden met hetzelfde getal mogen gelijk zijn)
      seen.add(key);
      total++; ok += good;
      out.en[f].push(good ? a : fb.en[f][i]); out.nl[f].push(good ? b : fb.nl[f][i]);
    }
  }
  return { ...decorate(part, out, X), ok, total };
}

// ── Prompts ───────────────────────────────────────────────────────────────────
const RULES = `RULES:
- Use only the DATA. You may name a placement or number as the source in brackets, like "(Moon in Libra)" or "(Life Path 9)", only exactly as it is in the DATA: English sign and planet names in English, Dutch ones in Dutch. Never calculate anything yourself.
- No life facts, jobs, companies, people, places, ages or history that are not in the DATA. No assumptions about their life.
- No predictions or promises, no medical, psychological, financial or legal advice. Risks are tendencies, never forecasts.
- Plain, warm and direct; short sentences; speak to the client as "you" (questions, anchors, permissions and the Tikkun line in the first person "I").
- No em-dashes or en-dashes. Write for this person only; never reuse wording from examples.
LANGUAGE: write "en" first (English is the source), then translate it line by line into Dutch for "nl" so every item is an exact counterpart: same meaning, same order, same number of sentences and question marks, similar length (Dutch: "je", never "u").`;
function promptFor(part, X) {
  const head = `This is the SZINN Coaching Guide for ${X.name || 'this client'}: a practical translation of their own Blueprint into how to think, how to act, how to feel and what to do next, for their coaching. Write one part of it now.\nDATA:\n${X.data}${part === 'plan' && X.planData ? `\n${X.planData}` : ''}\n${RULES}\nFIELDS (per language):\n`;
  const rows = X.rows.map((r, i) => `${i + 1}. ${r.lens[0]}${r.facts[0] && r.facts[0] !== r.lens[0] ? `: ${r.facts[0]}` : ''}`).join('\n');
  const months = X.months.map((m, i) => `${i + 1}. ${m.label[0]}`).join('\n');
  const body = {
    core: `brief: the one-line coaching brief, 2 sentences, max 45 words: who they are at their core and their growth edge.
anchor: their anchor sentence: one first-person sentence, max 12 words, no question, no astrology words, no digits; the sentence they return to every day.
glance: exactly ${X.rows.length} rows, in this order:\n${rows}\nper row: shows (what this part of the Blueprint shows in plain words, max 12 words; do not repeat the numbers or placements of the row) and means (what it means for them in daily life, 1-2 sentences, max 30 words).
think: 6 thinking principles (the core mental shifts from this Blueprint): title (2-5 words) and text (1-2 sentences, max 40 words).`,
    act: `actLead: one sentence, max 30 words: how they act at their best.
act: 6 areas of life that matter for this Blueprint (for example decisions, focus, communication, energy, relationships, rest): area (1-2 words), more (do more of: one concrete small behaviour, max 25 words), less (do less of: the old habit, max 15 words).
rhythm: one sentence, max 35 words: the daily rhythm the Blueprint suggests.
feel: 3 principles for how to feel: title (2-5 words) and text (1-2 sentences, max 35 words).`,
    swot: `swotLead: 1-2 sentences, max 40 words: the root their biggest strength and biggest weakness share.
strengths: 5; weaknesses: 5. Each: title (2-6 words) and text (1-2 sentences, max 35 words, behaviour first, the source in brackets at the end where it helps).`,
    chances: `opportunities: 4; risks: 4. Each: title (2-6 words) and text (1-2 sentences, max 35 words). Opportunities may use the timing in the DATA. Risks are tendencies to watch, never forecasts.`,
    reflect: `shadows: 3 shadow sides with their anchor: shadow (the old pattern as behaviour, max 25 words) and anchor (a short first-person sentence to come back to, max 14 words, no astrology words, no digits).
permissions: 5 Inner Permissions, English "I give myself permission to ...", Dutch "Ik geef mezelf toestemming om ...", max 18 words, no astrology words, no digits${X.perms ? '. The DATA lists Inner Permissions from their Blueprint: use those first, same order and meaning' : ''}.
tikkunLine: one first-person sentence from their Tikkun, max 18 words, no question, no astrology words, no digits.
questions: 6 coaching questions: open (never yes/no), first person, max 20 words, ending with "?", no astrology words, no digits.`,
    plan: `planLead: 1-2 sentences, max 35 words: their plan in three moves${X.goalKey ? ', serving their goal' : ''}.
months: exactly ${X.months.length} rows, in this order:\n${months}\nper month: theme (2-5 words: what that Personal Month asks) and focus (1-2 concrete coaching actions for that month, max 30 words${X.goalKey ? ', serving their goal' : ''}).
weekly: 5 weekly practices, concrete, max 12 words each, no question.
monthly: 3 monthly practices, concrete, max 12 words each, no question.
checkin: 5 monthly self check-ins scored 1 to 10: label (1-2 words) and q (an open first-person question, max 16 words, ending with "?", never yes/no, no astrology words, no digits).`,
  }[part];
  return head + body;
}
const systemFor = c => `${C.baseSystem(c, 'en')}\n\nFor the Dutch ("nl") lines, this is the same tone of voice in Dutch:\n${TONE_NL}`;

async function ask(chat, args, label) {
  try { const out = await chat(args); return out == null ? null : C.parseJSON(out); }
  catch (e) { console.error(`coaching guide ${label} AI-fout:`, e.message); return null; }
}
const planStale = (p, X) => p.goal !== X.goalKey || (X.months.length && !(p.months || []).includes(X.months[0].ym));

// Maakt wat ontbreekt (of het plan bij een ander doel / verlopen maanden). Geen Blueprint → niets.
// → { guide, shown (niet bewaarde, deels teruggevallen delen om nu te tonen), made }
async function ensureGuide({ chat, guide, c, goal, intake, now = new Date() }) {
  if (!c || !c.ctx || !c.ctx.chart) return { guide: guide || null, shown: {}, made: false };
  const X = facts(c, goal, intake, now);
  const bp = String((c.order && c.order.id) || '');
  const g = guide && guide.v === V && guide.bp === bp ? guide : { v: V, bp, parts: {} };
  const need = PARTS.filter(p => !g.parts[p] || (p === 'plan' && planStale(g.parts.plan, X)));
  if (!need.length) return { guide: g, shown: {}, made: false };
  const system = systemFor(c);
  const outs = await Promise.all(need.map(p => ask(chat, { system, prompt: promptFor(p, X), schema: schemaFor(p, X), maxTokens: 3000 }, p)));
  const parts = { ...g.parts }, shown = {};
  need.forEach((p, i) => {
    if (!outs[i]) return;
    const r = normalizePart(p, outs[i], X);
    const part = { en: r.en, nl: r.nl, at: now.toISOString(), ...(p === 'plan' ? { goal: X.goalKey, months: X.months.map(m => m.ym) } : {}) };
    if (r.ok >= Math.ceil(r.total * KEEP)) parts[p] = part; else shown[p] = part;
  });
  const made = PARTS.some(p => parts[p] !== g.parts[p]);
  return { guide: { ...g, name: X.name, parts }, shown, made };
}

// Publieke vorm (GET /api/challenge/guide): alle secties in één taal; ontbrekende delen
// uit de neutrale terugval (complete=false), nooit uit de voorbeeldgids.
function guideView(guide, c, lang, { goal, intake, now = new Date(), shown = {} } = {}) {
  const l = lang === 'en' ? 'en' : 'nl';
  const X = facts(c, goal, intake, now);
  const parts = (guide && guide.parts) || {};
  const out = { lang: l, name: X.name, at: null, complete: true };
  for (const p of PARTS) {
    const part = shown[p] || parts[p];
    if (!parts[p]) out.complete = false;
    if (part && part[l]) { Object.assign(out, part[l]); if (part.at && (!out.at || part.at > out.at)) out.at = part.at; }
    else Object.assign(out, decorate(p, { en: fallbackPart(p, 'en', X), nl: fallbackPart(p, 'nl', X) }, X)[l]);
  }
  return out;
}

module.exports = { ensureGuide, guideView, PARTS, SPEC,
  // voor de test
  facts, normalizePart, fallbackPart, schemaFor, promptFor, comboOk, namesOk, sampleHit, K };
