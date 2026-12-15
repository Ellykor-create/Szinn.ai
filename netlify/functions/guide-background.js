'use strict';
// Netlify Background Function (15 min): maakt de Coaching Guide zodra de Blueprint
// klaar is, zodat hij er al staat voor de klant en voor de coach in admin. Apart van
// de worker-callback: zes AI-delen passen niet in de 10 seconden van een gewone function.
//
// Aanroep (alleen intern, vanuit api.js na oplevering):
//   POST /.netlify/functions/guide-background   body: { orderId, secret }

const { connectLambda } = require('@netlify/blobs');
const { loadDB, blueprintStore } = require('../../lib/db');
const { dayContext } = require('../../lib/daily-reading');
const ch = require('../../lib/challenge');

const SECRET = () => process.env.INTERNAL_TRIGGER_SECRET || process.env.JWT_SECRET || 'szinn-jwt-2026-change-me';
const wait = ms => new Promise(r => setTimeout(r, ms));

exports.handler = async (event) => {
  try { connectLambda(event); } catch (e) { console.error('connectLambda:', e.message); }
  let payload = {};
  try { payload = JSON.parse(event.body || '{}'); } catch {}
  const { orderId, secret } = payload;
  if (secret !== SECRET()) { console.error(`guide: ongeldige trigger voor ${orderId}`); return { statusCode: 403, body: 'forbidden' }; }
  try {
    // Blobs is eventually consistent: de zojuist opgeleverde order/teksten kunnen even ontbreken.
    let order = null, texts = null;
    for (let i = 0; i < 5 && !(order && texts); i++) {
      if (i) await wait(2000);
      order = (await loadDB()).orders.find(o => o.id === orderId) || null;
      texts = await blueprintStore().get(`${orderId}.texts.json`, { type: 'json' }).catch(() => null);
    }
    if (!order || !texts) { console.error(`${orderId}: coaching guide overgeslagen (order of teksten ontbreken)`); return { statusCode: 404, body: 'niet gevonden' }; }
    const c = dayContext(order, texts), store = ch.blobsStore();
    // Eerst het Alignment Deck (dertig kaarten uit deze Blueprint): dat ziet de klant als eerste.
    const d = await ch.buildDeck({ uid: order.user_id, c, store }).catch(e => { console.error(`${orderId}: deck mislukt:`, e.message); return { ok: false, cards: 0 }; });
    console.log(`${orderId}: alignment deck ${d.ok ? 'compleet' : `deels (${d.cards}/30)`}`);
    const r = await ch.buildGuide({ uid: order.user_id, c, store });
    console.log(`${orderId}: coaching guide ${r.ok ? 'compleet' : 'deels, ontbreekt: ' + r.missing.join(', ')}`);
  } catch (e) { console.error(`${orderId}: coaching guide mislukt:`, e.message); }
  return { statusCode: 200, body: 'ok' };
};
