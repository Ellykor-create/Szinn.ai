'use strict';
// Companion tijdens de 30 dagen: de letterlijke systeemprompt (lib/companion-prompt.js)
// met de §2-variabelen gevuld uit de echte gegevens, plus de vaste vangnetten die in
// code af te dwingen zijn: crisisprotocol (§9), prijs alleen op vraag (§12.4),
// signalen van een Zuidknoop-terugval (§8) en de gescripte gesprekken als de AI faalt.
// Gebruikt door lib/challenge.js; geen opslag of routes hier.

const { fillPrompt } = require('./companion-prompt');
const { tone } = require('./tone-of-voice');

const s = (v, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strip = x => String(x || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// ── Naad voor de Coaching Guide per klant (§12.0, Sectie S1.2) ───────────────
// guide = challenge.guide uit lib/coaching-guide.js. Alleen bewaarde (gecontroleerde)
// delen; zonder gids leeg, dan blijft {{coaching_guide}} staan (zoals de bron voorschrijft).
function guideLang(guide, lang) {
  const P = (guide && guide.parts) || {}, l = lang === 'en' ? 'en' : 'nl';
  return Object.assign({}, ...['core', 'act', 'swot', 'chances', 'reflect'].map(p => (P[p] && P[p][l]) || {}));
}
function coachingGuideLines(guide, lang) {
  const g = guideLang(guide, lang), en = lang === 'en';
  const ti = a => (Array.isArray(a) ? a.map(x => x.title).join('; ') : '');
  const L = [
    g.anchor && `${en ? 'Anchor sentence' : 'Ankerzin'}: ${g.anchor}`,
    g.shadows && `${en ? 'Shadow sides and their anchors' : 'Schaduwkanten en hun ankers'}: ${g.shadows.map(x => `${x.shadow} → ${x.anchor}`).join(' | ')}`,
    g.permissions && `Inner Permissions: ${g.permissions.join(' | ')}`,
    g.think && `${en ? 'How to think' : 'Hoe te denken'}: ${ti(g.think)}`,
    g.act && `${en ? 'How to act (do more of / do less of)' : 'Hoe te handelen (meer / minder)'}: ${g.act.map(x => `${x.area}: ${x.more} / ${x.less}`).join(' | ')}`,
    g.feel && `${en ? 'How to feel' : 'Hoe te voelen'}: ${ti(g.feel)}`,
    g.strengths && `SWOT. ${en ? 'Strengths' : 'Sterktes'}: ${ti(g.strengths)}. ${en ? 'Weaknesses' : 'Zwaktes'}: ${ti(g.weaknesses)}. ${en ? 'Opportunities' : 'Kansen'}: ${ti(g.opportunities)}. ${en ? 'Risks' : 'Risico\'s'}: ${ti(g.risks)}`,
  ].filter(Boolean);
  return L.join('\n').slice(0, 4000); // ankerzin, schaduw en permissions eerst: die blijven altijd staan
}
// Cadeauteksten van de mijlpalen (szinn-portal/app/challenge.js MS) uit de eigen gids.
function milestoneTexts(guide, lang) {
  const g = guideLang(guide, lang), out = {};
  if (g.strengths && g.strengths[0]) out[5] = g.strengths[0].text;
  if (g.permissions && g.permissions[0]) out[10] = g.permissions[0];
  if (g.anchor) out[15] = g.anchor;
  if (g.questions && g.questions[0]) out[20] = g.questions[0];
  if (g.tikkunLine) out[25] = g.tikkunLine;
  return out;
}

// ── Blueprint-variabelen (§2) ────────────────────────────────────────────────
function blueprintVars(c, en) {
  const P = c && c.ctx && c.ctx.chart && c.ctx.chart.planets;
  const n = c && c.ctx && c.ctx.numerology;
  const t = (c && c.texts) || {};
  const node = (p, txt) => p && p.sign && p.sign !== '?'
    ? `${p.sign}${p.house ? ` (${en ? 'house' : 'huis'} ${p.house})` : ''}${txt ? `: ${s(strip(txt), 300)}` : ''}` : '';
  const tk = (t.tikkun && t.tikkun.cards) || [];
  const lpName = n && n.lifePathInfo && n.lifePathInfo.name;
  return {
    client_name: (c && c.ctx && c.ctx.intake && c.ctx.intake.clientName) || (c && c.order && c.order.client_name) || '',
    south_node: node(P && P.southNode, t.nodes && t.nodes.south),
    north_node: node(P && P.northNode, t.nodes && t.nodes.north),
    life_path: n && n.lifePath ? `${n.lifePath}${lpName ? ` (${lpName})` : ''}` : '',
    tikkun: [t.summary && t.summary.tikkunSub, ...tk.slice(0, 2).map(x => x && x.title && `${x.title}: ${s(strip(x.body), 240)}`)].filter(Boolean).join(' · '),
  };
}

// ── Terugvalsignalen (§8 Notice South Node slips) ───────────────────────────
const SLIP_RX = [
  /\b(i'?ll do it (when|once|later)|when i'?m ready|research (a bit )?more|need to (read|learn|prepare|research) (a bit )?more|don'?t want to bother|i'?ll (just )?handle it|do it all myself|i'?ll do it myself|not the kind of person|there'?s no point|no point in|until it'?s perfect|once it'?s perfect|maybe tomorrow)\b/i,
  /(als ik eraan toe ben|eerst (nog )?(even )?(meer )?uitzoeken|nog wat meer (lezen|onderzoeken|voorbereiden)|wil niemand lastigvallen|ik regel het (zelf|wel)|ik doe het (zelf|wel) wel|ik doe het allemaal zelf|niet het type|niet zo iemand die|heeft (toch )?geen zin|als het perfect is|tot het perfect is|morgen misschien)/i,
];
const slipIn = text => SLIP_RX.some(rx => rx.test(String(text || '')));

// Deterministische signalen voor het geheugen van de Companion; de Companion benoemt
// ze vriendelijk en geeft de keuze terug (§8). Geen oordeel in code.
function slipSignals(ch, n, en) {
  const out = [];
  const days = ch.days || {};
  let streak = 0;
  for (let i = n; i >= 1; i--) { const e = days[i] && days[i].evening; if (e && e.did === 'no') streak++; else if (e) break; }
  if (streak >= 2) out.push(en ? `the step did not happen ${streak} evenings in a row (repeated postponing)` : `de stap gebeurde ${streak} avonden op rij niet (herhaald uitstellen)`);
  const notes = [];
  for (let i = Math.max(1, n - 6); i <= n; i++) {
    const d = days[i] || {};
    for (const x of [d.morning && d.morning.intention, d.evening && d.evening.note]) if (x && slipIn(x)) notes.push(`${en ? 'day' : 'dag'} ${i}: "${s(x, 140)}"`);
  }
  if (notes.length) out.push((en ? 'old-pattern wording in their own notes: ' : 'woorden van het oude patroon in hun eigen notities: ') + notes.slice(-3).join('; '));
  if ((ch.goalChanges || 0) >= 1) out.push(en ? `goal changed ${ch.goalChanges} time(s) during these 30 days` : `doel ${ch.goalChanges} keer aangepast tijdens deze 30 dagen`);
  return out;
}

// ── Check-ins en notities als {{history}} ───────────────────────────────────
function historyLines(ch, n, en, checks) {
  const days = ch.days || {}, rows = [];
  const label = k => { const x = (checks || []).find(c => c.key === k); return x ? x.q : k; };
  for (let i = Math.max(1, n - 6); i <= n; i++) {
    const d = days[i]; if (!d) continue;
    const m = d.morning || {}, e = d.evening;
    const p = [];
    if (m.done) p.push((en ? 'morning done' : 'ochtend gedaan') + (m.feel ? ` (${en ? 'word' : 'woord'}: ${m.feel})` : '') + (m.intention ? `, ${en ? 'intention' : 'intentie'}: "${s(m.intention, 160)}"` : ''));
    if (e) {
      p.push(`${en ? 'evening: step' : 'avond: stap'} ${e.did || '?'}` + (e.score ? `, ${en ? 'score' : 'cijfer'} ${e.score}/10` : '') + (e.note ? `, "${s(e.note, 160)}"` : ''));
      if (e.checks) p.push((en ? 'Sunday scores: ' : 'Zondagcijfers: ') + Object.entries(e.checks).map(([k, v]) => `${label(k)} ${v}/10`).join('; '));
    }
    if (p.length) rows.push(`${en ? 'Day' : 'Dag'} ${i}: ${p.join('; ')}`);
  }
  const st = (ch.stand || []).slice(-1)[0];
  if (st) rows.push(`${en ? 'Where I stand (day' : 'Waar ik sta (dag'} ${st.n}): ${standText(st, en)}`);
  if (ch.completion && ch.completion.answers) rows.push((en ? 'Day 30 completion answers: ' : 'Antwoorden afronding dag 30: ') + ch.completion.answers.map((a, i) => `${i + 1}. "${s(a, 200)}"`).join(' '));
  const sl = slipSignals(ch, n, en);
  if (sl.length) rows.push((en ? 'Possible South Node slip signals (name kindly, hand the choice back): ' : 'Mogelijke signalen van een Zuidknoop-terugval (benoem vriendelijk, geef de keuze terug): ') + sl.join('; '));
  return rows.join('\n').slice(0, 3500);
}

// §12.3: de drie vragen van "Waar ik sta".
const STAND_Q = [
  ['Where are you now, compared to day 1?', 'Waar sta je nu, vergeleken met dag 1?'],
  ['What is working, and what gets in the way?', 'Wat werkt er, en wat zit in de weg?'],
  ['What do you need for the coming days?', 'Wat heb je nodig voor de komende dagen?'],
];
function standText(st, en) {
  return STAND_Q.map((q, i) => `${q[en ? 0 : 1]} "${s(st['a' + (i + 1)], 400)}"`).join(' ');
}

// §6: de vijf vragen van het afrondingsgesprek op dag 30.
const COMPLETE_Q = [
  ['What did you create, including the result and who you became?', 'Wat heb je gecreëerd, het resultaat én wie je geworden bent?'],
  ['What did you learn about your Knot?', 'Wat heb je geleerd over de plek waar je oude patroon en je groei aan elkaar vastzitten?'],
  ["What's not finished, and is that okay?", 'Wat is nog niet af, en is dat oké?'],
  ['Who do you want to thank or acknowledge (including yourself)?', 'Wie wil je bedanken of erkennen (jezelf ook)?'],
  ['What will you keep doing from tomorrow?', 'Wat blijf je vanaf morgen doen?'],
];

// ── Veiligheid (§9) ─────────────────────────────────────────────────────────
const CRISIS_RX = /\b(suicid\w*|kill myself|end my life|end it all|don'?t want to (live|be alive|be here)|self[- ]?harm\w*|hurt(ing)? myself|no reason to live)\b|zelfmoord|suïcid|su[iï]cidaal|niet meer (willen )?leven|wil niet meer leven|er niet meer (willen )?zijn|mezelf (iets )?aan(doen|te doen)|zelfbeschadig|een eind aan (mijn leven|alles)/i;
const REFER_RX = /\b(trauma\w*|abus\w*|depress\w*|panic attacks?|severe anxiety|addict\w*|eating disorder|binge\w*|purg\w*|domestic violence|unsafe at home|grief|can'?t cope|not coping)\b|misbruik|depressi|paniekaanval|angststoornis|verslav|eetstoorn|eetbui|huiselijk geweld|niet veilig thuis|rouw|kan het niet meer aan/i;
const CRISIS_TX = {
  en: 'Thank you for telling me. What you are carrying matters, and you deserve support right now. Please contact emergency services on 112, or a crisis line, right now. In the Netherlands: 113 Zelfmoordpreventie, call 113 or 0800-0113 (free), or chat at 113.nl. If you are somewhere else, call your local emergency number or crisis line. I am here with you, and we leave your goal aside for now.',
  nl: 'Dank je dat je dit vertelt. Wat je draagt doet ertoe, en je verdient nu steun. Neem alsjeblieft nu contact op met 112, of met een crisislijn. In Nederland: 113 Zelfmoordpreventie, bel 113 of gratis 0800-0113, of chat via 113.nl. Ben je ergens anders, bel dan je lokale alarmnummer of crisislijn. Ik ben bij je, en je doel laten we nu even rusten.',
};
const REFER_TX = {
  en: 'Thank you for trusting me with this. It sounds heavy, and it makes sense that this work stirs it up. This deserves support from a qualified professional, like your GP (huisarts), a psychologist or a therapist, and seeking that support is a strong step, not a failure. We can pause the 30 days, or keep going with small, practical steps whenever you feel ready. How are you doing right now?',
  nl: 'Dank je dat je dit met me deelt. Het klinkt zwaar, en het is logisch dat dit werk het oprakelt. Dit verdient steun van een professional, zoals je huisarts, een psycholoog of een therapeut, en die steun zoeken is een sterke stap, geen falen. We kunnen de 30 dagen even stilzetten, of doorgaan met kleine, praktische stappen wanneer jij er klaar voor bent. Hoe gaat het nu met je?',
};
const crisisIn = t => CRISIS_RX.test(String(t || ''));
const referIn = t => REFER_RX.test(String(t || ''));

// §12.4: prijs alleen als de klant ernaar vraagt, en nooit een andere prijs dan €3,69.
const ASKS_PRICE = /\b(price|prices|cost|costs|pay|paying|payment|how much|subscription|fee)\b|prijs|kost|betal|hoeveel|abonnement|€|euro/i;
const PRICE_RX = /€\s?\d|\d+[.,]\d{2}\s?(euro|eur)\b|\b\d+\s?(euro|eur)\b/i;
const OK_PRICE = /€\s?3[.,]69|3[.,]69\s?(euro|eur)/i;
// Zinnen: eindigen op . ! ? gevolgd door witruimte of einde (niet de punt in 3.69).
const sentences = t => String(t).match(/(?:[^.!?\n]|[.!?](?!\s|$))+(?:[.!?]+(?=\s|$))?\s*|\n+/g) || [];
function guardReply(reply, userMessage, lang) {
  let out = String(reply || '');
  const asked = ASKS_PRICE.test(String(userMessage || ''));
  out = sentences(out).filter(x => !PRICE_RX.test(x) || (asked && OK_PRICE.test(x) && !PRICE_RX.test(x.replace(OK_PRICE, '')))).join('').trim();
  // Crisis: het protocol staat er altijd in, ook als het model het vergat.
  if (crisisIn(userMessage) && !(/\b112\b/.test(out) && /\b113\b/.test(out))) out = `${out ? out + '\n\n' : ''}${CRISIS_TX[lang === 'en' ? 'en' : 'nl']}`;
  return out || (lang === 'en' ? 'Tell me a little more?' : 'Vertel me er iets meer over?');
}

// ── Doelen over eten, gewicht, lichaam of gezondheid (§12.4) ─────────────────
const BODY_RX = /\b(weight|weigh\w*|kilos?|kg|lbs?|calori\w*|diet\w*|slimm\w*|eat\w*|food|meals?|body|fasting|afvallen|aankomen|gewicht|wegen|kilo'?s|dieet|eten|voeding|lichaam|vasten|maaltijd\w*)\b/i;
const bodyGoal = goal => BODY_RX.test([goal && goal.q1, goal && goal.q2, goal && goal.intention].join(' '));

// ── Gesprekken: momenten, openers en het script als de AI er niet is ─────────
const MOMENTS = ['intake', 'goal_change', 'question', 'completion'];
// §12.1 kernvragen + §4 vragen 3-6 + intentie, in deze volgorde (één tegelijk).
const INTAKE_SCRIPT = [
  ['What is a measurable outcome you want to create in the next 30 days?', 'Wat is een meetbare uitkomst die je wilt creëren in de komende 30 dagen?'],
  ['Why is that important to you?', 'Waarom is dat belangrijk voor jou?'],
  ['And once you have reached your outcome, what does that make possible in your life?', 'En als je je uitkomst hebt bereikt, wat maakt dat dan mogelijk in je leven?'],
  ['Where are you with this today, honestly? On a scale of 1–10, and what makes it that number?', 'Waar sta je hier vandaag mee, eerlijk gezegd? Op een schaal van 1 tot 10, en waarom dat cijfer?'],
  ['Have you gone after something like this before? What got in the way?', 'Ben je al eens eerder voor zoiets gegaan? Wat zat je in de weg?'],
  ['How much time and energy do you realistically have each day? And is there anything I should know so I can support you well?', 'Hoeveel tijd en energie heb je realistisch gezien per dag? En is er iets wat ik moet weten om je goed te kunnen steunen?'],
  ['Do you want me to be gentle, direct, or somewhere in between when I notice you slipping into old habits?', 'Wil je dat ik zacht, direct of iets ertussenin ben als ik merk dat je terugvalt in oude gewoontes?'],
  ['Now put your intention into one sentence you can carry through each day. What is it?', 'Zet je intentie nu in één zin die je elke dag kunt meedragen. Hoe luidt die?'],
];
// §12.2 stap 1 en 3 (alleen de delen die de wijziging raakt).
const CHANGE_SCRIPT = [
  ['What made you want to change your goal?', 'Waardoor wil je je doel aanpassen?'],
  ['What do you want to have created by Day 30? Be as specific as you can.', 'Wat wil je op dag 30 gecreëerd hebben? Wees zo concreet als je kunt.'],
  ['Why does this matter to you, really?', 'Waarom is dit echt belangrijk voor je?'],
  ['Where are you with this today, on a scale of 1–10, and what makes it that number?', 'Waar sta je hier vandaag mee, op een schaal van 1 tot 10, en waarom dat cijfer?'],
];
const OPENER = {
  question: ['Thank you for writing down where you stand. Of everything you wrote, what feels most important to talk about now?', 'Dank je dat je opschreef waar je staat. Van alles wat je schreef: waar wil je het nu het liefst over hebben?'],
  question0: ['What would you like to talk about?', 'Waar wil je het over hebben?'],
  completion: ['Day 30. Let us look back together. What did you create, including the result and who you became?', 'Dag 30. Laten we samen terugkijken. Wat heb je gecreëerd, het resultaat én wie je geworden bent?'],
};
const SHIFT = [
  ['Spot the moment', 'What just happened? Where do you feel stuck?', 'Zie het moment', 'Wat gebeurde er net? Waar voel je je vastzitten?'],
  ['Name the pattern', "What's this about underneath? Fear of looking bad? Losing control? Not knowing? Needing someone's approval?", 'Benoem het patroon', 'Waar gaat dit onder de oppervlakte over? Angst om af te gaan? Controle verliezen? Niet weten? Iemands goedkeuring nodig hebben?'],
  ['Calm the system', 'Put a hand on your chest and breathe slowly into the heart area, about 5 seconds in and 5 seconds out, for a minute, and recall a moment of real appreciation or care. Or: feet on the floor, shoulders down, one long breath out.', 'Kalmeer je systeem', 'Leg een hand op je borst en adem rustig naar je hart, ongeveer 5 tellen in en 5 tellen uit, een minuut lang, en denk aan een moment van echte waardering of zorg. Of: voeten op de grond, schouders omlaag, één lange uitademing.'],
  ['Reframe it', 'What could this be teaching you? What would your future self make this mean?', 'Kijk er anders naar', 'Wat kan dit je leren? Welke betekenis zou je toekomstige zelf hieraan geven?'],
  ['Choose the smallest next experiment', "What's one small, testable thing you could do in the next 24 hours?", 'Kies het kleinste volgende experiment', 'Wat is één klein ding dat je in de komende 24 uur kunt uitproberen?'],
];

// Volgende gescripte vraag: aantal antwoorden van de klant = index in het script.
function scriptedReply(moment, talk, lang, goal) {
  const i = lang === 'en' ? 0 : 1, en = i === 0;
  const answers = (talk.messages || []).filter(m => m.role === 'user').length;
  const script = moment === 'intake' ? INTAKE_SCRIPT : moment === 'goal_change' ? CHANGE_SCRIPT : null;
  if (script && answers < script.length) return { content: script[answers][i], step: answers };
  if (script) {
    // Klaar met het script: terugspiegelen (§4 / §12.2 stap 5) en, zo mogelijk, de comforttest.
    const ua = (talk.messages || []).filter(m => m.role === 'user').map(m => s(m.content, 200));
    const g = moment === 'intake' ? ua[0] : ua[1];
    const why = moment === 'intake' ? ua[1] : ua[2];
    const before = moment === 'intake' ? ua[4] : '';
    const refl = en
      ? `Here is what I heard. Your goal: "${g}". It matters because "${why}".${before ? ` What stopped you before: "${before}".` : ''}`
      : `Dit hoorde ik. Je doel: "${g}". Het is belangrijk omdat "${why}".${before ? ` Wat je eerder in de weg zat: "${before}".` : ''}`;
    if (answers === script.length) return { content: `${refl} ${en ? 'Did I get that right?' : 'Heb ik het zo goed begrepen?'}`, step: 'reflect' };
    if (answers === script.length + 1 && !bodyGoal(goal || { q1: g })) return { content: en
      ? 'One more check on the goal itself. If it feels comfortable and familiar, it may be the old pattern dressed up as progress. What would make this goal ask something new of you? You decide.'
      : 'Nog één check op het doel zelf. Voelt het comfortabel en vertrouwd, dan is het misschien het oude patroon in een nieuw jasje. Wat zou dit doel iets nieuws van je vragen? Jij beslist.', step: 'comfort' };
    return { content: moment === 'intake'
      ? (en ? 'Thank you. When you are ready, write your goal and intention down and choose when your Day 1 starts.' : 'Dank je. Als je er klaar voor bent, schrijf je je doel en intentie op en kies je zelf wanneer je dag 1 begint.')
      : (en ? 'Thank you. If this is your new goal, confirm it below. Your days so far stay as they are.' : 'Dank je. Is dit je nieuwe doel, bevestig het dan hieronder. Je dagen tot nu toe blijven zoals ze zijn.'), step: 'done' };
  }
  return { content: en ? 'I cannot answer fully right now. What is the smallest next step you could take today?' : 'Ik kan nu niet volledig antwoorden. Wat is de kleinste volgende stap die je vandaag kunt zetten?', step: 'fallback' };
}

function opener(moment, ch, lang) {
  const i = lang === 'en' ? 0 : 1;
  if (moment === 'intake') return { content: INTAKE_SCRIPT[0][i], step: 0 };
  if (moment === 'goal_change') return { content: CHANGE_SCRIPT[0][i], step: 0 };
  if (moment === 'completion') return { content: OPENER.completion[i], step: 0 };
  return { content: ((ch.stand || []).length ? OPENER.question : OPENER.question0)[i], step: 0 };
}

// ── De systeemprompt ────────────────────────────────────────────────────────
// vars: zie lib/companion-prompt.js. platformNotes: korte regels van het platform
// die na de letterlijke prompt komen (bv. dag 30, vastzitten, eetdoel).
function companionPrompt(vars, notes) {
  const head = fillPrompt(vars);
  const n = (notes || []).filter(Boolean);
  return n.length ? `${head}\n\nPLATFORM NOTES (from SZINN, for this conversation):\n${n.map(x => '- ' + x).join('\n')}` : head;
}
const langName = lang => (lang === 'en' ? 'English' : 'Dutch (Nederlands)');
const baseLine = lang => `${tone(lang)}\n${lang === 'en' ? 'Reply entirely in English.' : 'Antwoord volledig in het Nederlands.'}`;

module.exports = {
  coachingGuideLines, milestoneTexts, blueprintVars, historyLines, slipSignals, slipIn, standText, STAND_Q, COMPLETE_Q, SHIFT,
  crisisIn, referIn, CRISIS_TX, REFER_TX, guardReply, bodyGoal, MOMENTS, INTAKE_SCRIPT, CHANGE_SCRIPT,
  scriptedReply, opener, companionPrompt, langName, baseLine,
};
