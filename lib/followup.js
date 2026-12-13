'use strict';
// Opvolgmails na aankoop: uitnodiging voor de 30 dagen (abonnement).
//   mail 1: 2 dagen na aankoop
//   mail 2: 5 dagen na mail 1, alleen als er dan nog geen abonnement is
// Draait dagelijks mee in het 12:xx-venster van netlify/functions/daily-whatsapp.js
// en handmatig via POST /api/admin/run-followups. Stand per account in
// user.followup = { m1, m2, off } (ISO-tijden); elk account krijgt de reeks één keer.
//
// "Aankoop" = created_at van de order (de intake volgt direct op de betaling).
// Cadeau: de ontvanger weet pas van de blueprint op de verzenddatum, dus daar telt
// gift.sent_at. Alleen bij een voltooide blueprint: geen aanbod bij een mislukte generatie.

const crypto = require('crypto');
const { subIsActive, SUB_PRICE_CENTS, stripeConfigured, stripeReq, summarizeSub } = require('./stripe');
const { sendFollowupEmail } = require('./email');

const DAY = 86400000;
const FIRST_AFTER = 2;   // dagen na aankoop
// Bovengrens voor mail 1: wie al langer klant is krijgt hem niet meer. Zonder dit
// zou de eerste run na livegang alle bestaande klanten tegelijk mailen.
const FIRST_UNTIL = 9;
const SECOND_AFTER = 5;  // dagen na mail 1
// Bovengrens voor mail 2: wie na mail 1 abonneerde en maanden later opzegt, krijgt
// niet alsnog een "laatste herinnering".
const SECOND_UNTIL = 12;

const SITE = () => (process.env.URL || 'https://szinn.ai').replace(/\/+$/, '');
// Zelfde geheim (en dezelfde fallback) als de JWT's in netlify/functions/api.js.
const SECRET = () => process.env.JWT_SECRET || 'szinn-jwt-2026-change-me';
const stopToken = (userId) => crypto.createHmac('sha256', SECRET()).update(`followup:${userId}`).digest('hex').slice(0, 32);
const stopUrl = (userId) => `${SITE()}/api/followup/stop?u=${encodeURIComponent(userId)}&t=${stopToken(userId)}`;

// Demo- en super-accounts hebben al volledige toegang: geen aanbod.
function exempt(user) {
  const email = (user.email || '').trim().toLowerCase();
  const skip = [(process.env.DEMO_EMAIL || 'demo@szinn.ai').trim().toLowerCase(), 'demo-plus@szinn.ai']
    .concat((process.env.SUPER_EMAILS || 'morgan@szinn.ai,elly@szinn.ai,danillo@udefine.nl,morgan@rebalance.energy').split(',').map(e => e.trim().toLowerCase()));
  return !email || user.is_admin || user.dashboard_access === 'on' || skip.includes(email);
}

// Heeft (of had net) een abonnement: ook bij een haperende betaling (past_due)
// geen aanbod sturen, dat zou tot een tweede abonnement kunnen leiden.
function hasSub(sub) {
  return subIsActive(sub) || (!!sub && !!sub.id && !['canceled', 'incomplete_expired'].includes(sub.status));
}

// Betaald bij Stripe maar het tabblad gesloten vóór de terugkeer: dan staat het
// abonnement nog niet op het account. Vlak voor verzending nakijken via de bij
// de checkout bewaarde sessie (user.sub_checkout) en het account bijwerken.
async function healSubscription(user) {
  if (!user.sub_checkout || hasSub(user.subscription) || !stripeConfigured()) return false;
  const s = await stripeReq('GET', `/checkout/sessions/${encodeURIComponent(user.sub_checkout)}`);
  // Verlopen zonder betaling: niet bij elk bezoek opnieuw bij Stripe navragen.
  if (s.status === 'expired') { user.sub_checkout = null; return true; }
  if (!s.subscription) return false;
  user.subscription = summarizeSub(await stripeReq('GET', `/subscriptions/${s.subscription}`));
  return true;
}

function purchasedAt(db, order) {
  if (!order.gift_code) return order.created_at || null;
  const g = (db.giftCodes || []).find(c => c.code === order.gift_code);
  return (g && g.sent_at) || null;
}

// Wie krijgt nu welke mail? Geeft [{ user, order, step }]; verstuurt niets.
function plan(db, now = Date.now()) {
  const out = [];
  for (const user of db.users || []) {
    const f = user.followup || {};
    if (f.off || f.m2 || exempt(user) || hasSub(user.subscription)) continue;
    // Meest recente voltooide order van dit account met een bekende aankoopdatum.
    const order = (db.orders || [])
      .filter(o => o.user_id === user.id && o.status === 'completed' && purchasedAt(db, o))
      .sort((a, b) => new Date(purchasedAt(db, b)) - new Date(purchasedAt(db, a)))[0];
    if (!order) continue;
    if (!f.m1) {
      const age = (now - new Date(purchasedAt(db, order)).getTime()) / DAY;
      if (age >= FIRST_AFTER && age < FIRST_UNTIL) out.push({ user, order, step: 1 });
    } else if (Math.round((now - new Date(f.m1).getTime()) / DAY) >= SECOND_AFTER && (now - new Date(f.m1).getTime()) / DAY < SECOND_UNTIL) { // afgerond: de cron start niet elke dag op dezelfde seconde
      out.push({ user, order, step: 2 });
    }
  }
  return out;
}

// Verstuurt wat aan de beurt is en zet de stand op het account (caller doet saveDB
// als sent of changed > 0). dryRun: alleen het rapport. send: te vervangen in de zelfcheck.
async function processFollowups(db, { now = Date.now(), dryRun = false, send = sendFollowupEmail } = {}) {
  const report = [];
  let sent = 0, changed = 0;
  for (const { user, order, step } of plan(db, now)) {
    if (!dryRun) {
      try { if (await healSubscription(user)) changed++; } catch (e) { console.error(`abonnement nakijken voor ${user.email} mislukt:`, e.message); }
      if (hasSub(user.subscription)) { report.push({ email: user.email, step, skipped: 'heeft abonnement' }); continue; }
    }
    const lang = user.lang === 'en' || user.lang === 'nl' ? user.lang : (order.blueprint_language === 'en' ? 'en' : 'nl');
    const row = { email: user.email, step, lang };
    if (!dryRun) {
      try {
        const r = await send({ to: user.email, name: order.client_name || user.name, step, lang, priceCents: SUB_PRICE_CENTS, stopUrl: stopUrl(user.id) });
        // Zonder RESEND_API_KEY slaat sendEmail over: dan niet als verstuurd boeken.
        if (r && r.skipped) row.skipped = true;
        else {
          user.followup = { ...(user.followup || {}), [step === 1 ? 'm1' : 'm2']: new Date(now).toISOString() };
          row.ok = true; sent++;
        }
      } catch (err) {
        console.error(`opvolgmail ${step} voor ${user.email} mislukt:`, err.message);
        row.error = err.message.slice(0, 200);
      }
    }
    report.push(row);
  }
  console.log(`opvolgmails: ${sent}/${report.length} verstuurd${dryRun ? ' (dryRun)' : ''}.`, JSON.stringify(report));
  return { sent, changed, report };
}

module.exports = { plan, processFollowups, healSubscription, stopToken, stopUrl, FIRST_AFTER, FIRST_UNTIL, SECOND_AFTER };

// Zelfcheck (zonder netwerk): node lib/followup.js
if (require.main === module) {
  const assert = require('node:assert');
  const now = Date.parse('2026-12-20T11:00:00Z');
  const ago = (d) => new Date(now - d * DAY).toISOString();
  const order = (id, user_id, days, extra) => ({ id, user_id, status: 'completed', created_at: ago(days), ...extra });
  const db = {
    users: [
      { id: 1, email: 'net@x.nl' },                                           // 1 dag: nog niets
      { id: 2, email: 'twee@x.nl' },                                          // 2 dagen: mail 1
      { id: 3, email: 'oud@x.nl' },                                           // 40 dagen: geen backfill
      { id: 4, email: 'abo@x.nl', subscription: { status: 'active' } },       // abonnee: niets
      { id: 5, email: 'm1@x.nl', followup: { m1: ago(4.99) } },                  // 5 dagen na mail 1: mail 2
      { id: 6, email: 'm1kort@x.nl', followup: { m1: ago(4.4) } },              // 4 dagen na mail 1: wachten
      { id: 7, email: 'uit@x.nl', followup: { off: ago(1) } },                // afgemeld
      { id: 8, email: 'klaar@x.nl', followup: { m1: ago(9), m2: ago(4) } },   // reeks af
      { id: 9, email: 'bezig@x.nl' },                                         // blueprint niet klaar
      { id: 10, email: 'cadeau@x.nl' },                                       // cadeau, 3 dagen geleden afgeleverd
      { id: 11, email: 'cadeauwacht@x.nl' },                                  // cadeau nog niet afgeleverd
      { id: 12, email: 'demo@szinn.ai' },
      { id: 13, email: 'abo-laat@x.nl', followup: { m1: ago(6) }, subscription: { status: 'active' } }, // kocht na mail 1
      { id: 14, email: 'en@x.com', lang: 'en' },
      { id: 16, email: 'laat@x.nl', followup: { m1: ago(60) } },                // mail 1 lang geleden: geen late herinnering
      { id: 15, email: 'hapert@x.nl', subscription: { id: 'sub_1', status: 'past_due' } }, // betaling hapert: geen aanbod
    ],
    orders: [
      order('A', 1, 1), order('B', 2, 2.1), order('C', 3, 40), order('D', 4, 3), order('E', 5, 7.2), order('F', 6, 6.2),
      order('G', 7, 3), order('H', 8, 12), order('I', 9, 3, { status: 'processing' }),
      order('J', 10, 20, { gift_code: 'G1' }), order('K', 11, 20, { gift_code: 'G2' }), order('L', 12, 3), order('M', 13, 8), order('N', 14, 3), order('O', 15, 3), order('Q', 16, 62),
    ],
    giftCodes: [{ code: 'G1', sent_at: ago(3) }, { code: 'G2', sent_at: null }],
  };
  const got = plan(db, now).map(x => `${x.user.email}:${x.step}`).sort();
  assert.deepStrictEqual(got, ['cadeau@x.nl:1', 'en@x.com:1', 'm1@x.nl:2', 'twee@x.nl:1']);

  (async () => {
    const mails = [];
    const r = await processFollowups(db, { now, send: async (m) => { mails.push(m); return { id: 'x' }; } });
    assert.strictEqual(r.sent, 4);
    assert.ok(db.users[1].followup.m1 && db.users[4].followup.m2, 'stand opgeslagen');
    assert.strictEqual(mails.find(m => m.to === 'en@x.com').lang, 'en');
    assert.ok(mails[0].stopUrl.includes('/api/followup/stop?u='));
    // Direct opnieuw draaien verstuurt niets dubbel.
    assert.strictEqual((await processFollowups(db, { now, send: async () => ({}) })).sent, 0);
    // Zonder mailsleutel (skipped) niet als verstuurd boeken.
    const db2 = { users: [{ id: 1, email: 'a@x.nl' }], orders: [order('Z', 1, 3)] };
    assert.strictEqual((await processFollowups(db2, { now, send: async () => ({ skipped: true }) })).sent, 0);
    assert.strictEqual(db2.users[0].followup, undefined);
    assert.notStrictEqual(stopToken(1), stopToken(2));
    console.log('lib/followup.js zelfcheck OK');
  })();
}
