'use strict';
// Stripe via de kale REST-API — één fetch, net als lib/whatsapp.js en lib/email.js.
// Geen SDK nodig: de API is form-encoded. Gedeeld door server.js (lokaal/Railway)
// en de Netlify-functie. Zonder STRIPE_SECRET_KEY gooien aanroepen een duidelijke
// fout, zodat endpoints netjes kunnen terugvallen.

const API = 'https://api.stripe.com/v1';

function stripeConfigured() { return !!process.env.STRIPE_SECRET_KEY; }

// params → x-www-form-urlencoded met Stripe's bracket-notatie
// ({ a: { b: 1 }, c: [x] } → a[b]=1&c[0]=x). Arrays werken vanzelf via indices.
function encodeForm(params, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') encodeForm(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function stripeReq(method, path, params) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY niet ingesteld');
  const qs = method === 'GET' && params ? `?${encodeForm(params)}` : '';
  const res = await fetch(`${API}${path}${qs}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(method !== 'GET' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: method !== 'GET' && params ? encodeForm(params).toString() : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${(data.error && data.error.message) || 'onbekende fout'}`);
  return data;
}

// ── Abonnement (€3,69/mnd, incl. 10 Companion-vragen p/mnd) ──────────────────
const SUB_PRICE_CENTS = parseInt(process.env.SUB_PRICE_CENTS || '369', 10);
const SUB_PRODUCT_NAME = 'SZINN Daily Dashboard & Companion';

// Checkout-sessie voor het abonnement. price_data + product_data: Stripe maakt
// het product/de prijs zelf aan — niets vooraf klaarzetten in het dashboard.
// returnPath: waar Stripe na betalen naartoe stuurt (alleen vaste paden, geen open redirect).
function createSubscriptionCheckout({ email, userId, baseUrl, returnPath }) {
  const back = '/app'; // het oude /portaal-dashboard is dicht; returnPath blijft voor bestaande aanroepen
  return stripeReq('POST', '/checkout/sessions', {
    mode: 'subscription',
    customer_email: email,
    client_reference_id: String(userId),
    // Zonder dit toont Stripe geen kortingscode-veld — nodig om te kunnen testen
    // en om acties te draaien zonder de prijs in de code te wijzigen.
    allow_promotion_codes: true,
    // Geen vaste payment_method_types: Stripe toont wat in het dashboard aanstaat.
    // ['card','ideal'] gaf een 400 zolang SEPA Direct Debit uit stond (iDEAL bij een
    // abonnement vereist dat), waardoor niemand kon abonneren (okt 2026).
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'eur',
        unit_amount: SUB_PRICE_CENTS,
        recurring: { interval: 'month' },
        product_data: { name: SUB_PRODUCT_NAME },
      },
    }],
    success_url: `${baseUrl}${back}?sub_session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}${back}`,
  });
}

// ── Cadeau (eenmalig): een Alignment Blueprint cadeau geven ───────────────────
// Eenmalige betaling (mode: payment) i.p.v. een abonnement. success_url komt
// terug op /cadeau met de sessie-id, die de server verifieert voordat het
// cadeau echt wordt aangemaakt.
// Cadeau: digitaal (route 2) of met gedrukt boek (route 3, verzendadres in Stripe).
// Terugkeer-URL per taal; de pagina leest ?route= en ?gift_session=.
function createGiftCheckout({ email, userId, baseUrl, priceCents, book = false, lang = 'nl', ref = null }) {
  const page = lang === 'en' ? '/gift' : '/nl/cadeau';
  return stripeReq('POST', '/checkout/sessions', {
    mode: 'payment',
    customer_email: email,
    client_reference_id: ref || (userId ? String(userId) : null), // zonder login: geen account; ref 'self' = boek voor jezelf
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'eur',
        unit_amount: priceCents,
        product_data: { name: book ? 'SZINN Alignment Blueprint (cadeau, met gedrukt boek)' : 'SZINN Alignment Blueprint (cadeau)' },
      },
    }],
    shipping_address_collection: book ? { allowed_countries: ['NL', 'BE', 'DE'] } : null,
    // Stripe maakt en mailt een factuur voor deze eenmalige betaling
    // (mits "Email finalized invoices" aanstaat in het Stripe-dashboard).
    invoice_creation: { enabled: true },
    // Kortingscodes (bv. de 100%-testcoupon) net als bij de gewone intake-betaallink.
    allow_promotion_codes: true,
    success_url: `${baseUrl}${page}?gift_session={CHECKOUT_SESSION_ID}&route=${book ? 3 : 2}`,
    cancel_url: `${baseUrl}${page}?route=${book ? 3 : 2}`,
  });
}

// ── Boek voor jezelf: keuze A5/A4 en hardcover/softcover (homepage + /app) ────
// Prijs per boek incl. de digitale Blueprint; meerdere boeken tellen op. Hardcover en
// softcover kosten hetzelfde. De keuze reist mee als metadata.books; de intake
// (boekmodus via client_reference_id 'self') vraagt daarna het bezorgadres.
const BOOK_PRICES = { 'a5-hard': 4490, 'a5-soft': 4490, 'a4-hard': 4990, 'a4-soft': 4990 };
// "a5-hard,a4-soft" → geldige, unieke lijst (onbekende waarden vallen weg).
const parseBooks = v => [...new Set(String(v || '').split(',').map(x => x.trim()).filter(x => BOOK_PRICES[x]))];
const bookLabel = b => `${b.slice(0, 2).toUpperCase()} ${b.endsWith('hard') ? 'hardcover' : 'softcover'}`;
function createBookCheckout({ email, baseUrl, books, lang = 'nl' }) {
  return stripeReq('POST', '/checkout/sessions', {
    mode: 'payment',
    customer_email: email,
    client_reference_id: 'self',
    metadata: { books: books.join(',') },
    line_items: books.map(b => ({
      quantity: 1,
      price_data: { currency: 'eur', unit_amount: BOOK_PRICES[b], product_data: { name: `SZINN Alignment Blueprint + ${lang === 'en' ? 'book' : 'boek'} ${bookLabel(b)}` } },
    })),
    locale: lang === 'en' ? 'en' : 'nl',
    invoice_creation: { enabled: true },
    allow_promotion_codes: true,
    success_url: `${baseUrl}/intake?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}${lang === 'en' ? '/' : '/nl/'}`,
  });
}

// ── Companion-bijkoop (eenmalig): 5 extra vragen voor abonnees ────────────────
// Extra vragen worden pas gebruikt als de 10 van de maand op zijn en vervallen
// niet bij de maandwissel (ze zijn gekocht).
const TOPUP_QUESTIONS = parseInt(process.env.TOPUP_QUESTIONS || '5', 10);
// returnPath: al gevalideerd door de caller (bv. /portaal/blueprint?t=…), anders /app.
function createCompanionTopupCheckout({ email, userId, baseUrl, returnPath }) {
  const back = returnPath || '/app';
  const sep = back.includes('?') ? '&' : '?';
  return stripeReq('POST', '/checkout/sessions', {
    mode: 'payment',
    customer_email: email,
    client_reference_id: String(userId),
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'eur',
        unit_amount: parseInt(process.env.TOPUP_PRICE_CENTS || '369', 10),
        product_data: { name: 'SZINN Companion — 5 extra vragen' },
      },
    }],
    invoice_creation: { enabled: true },
    success_url: `${baseUrl}${back}${sep}topup_session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}${back}`,
  });
}

// Compacte samenvatting die we per gebruiker opslaan (Blobs of SQLite-JSON).
function summarizeSub(s) {
  return {
    id: s.id,
    customer: s.customer,
    status: s.status,
    current_period_end: s.current_period_end || null, // unix-seconden
    cancel_at_period_end: !!s.cancel_at_period_end,
    checked_at: Date.now(),
  };
}

function subIsActive(sub) {
  return !!sub && (sub.status === 'active' || sub.status === 'trialing');
}

// De 11-daagse proef start pas als de klant zelf op "Start je elf dagen"
// klikt (user.trial_started_at). Accounts van vóór die regel liepen al vanaf
// created_at en houden dat, anders gaat hun lopende proef ineens op slot.
const TRIAL_ON_CLICK_SINCE = '2026-09-28';
function trialStartedAt(user) {
  if (user?.trial_started_at) return user.trial_started_at;
  return user?.created_at && user.created_at < TRIAL_ON_CLICK_SINCE ? user.created_at : null;
}

// Verse status uit Stripe, hooguit één keer per dag (de rest komt uit opslag).
// Muteert niets: geeft de (eventueel ververste) samenvatting terug.
async function refreshSubIfStale(sub) {
  if (!sub || !sub.id) return sub;
  if (sub.checked_at && Date.now() - sub.checked_at < 86400000) return sub;
  return summarizeSub(await stripeReq('GET', `/subscriptions/${sub.id}`));
}

function cancelSubscription(id) {
  // Netjes aan het einde van de betaalde periode, niet abrupt.
  return stripeReq('POST', `/subscriptions/${id}`, { cancel_at_period_end: true });
}

module.exports = {
  stripeReq, stripeConfigured, encodeForm, SUB_PRICE_CENTS,
  createSubscriptionCheckout, createGiftCheckout, createBookCheckout, parseBooks, BOOK_PRICES, createCompanionTopupCheckout, TOPUP_QUESTIONS, summarizeSub, subIsActive, trialStartedAt, refreshSubIfStale, cancelSubscription,
};

// Zelf-check (zonder netwerk): node lib/stripe.js
if (require.main === module) {
  const assert = require('node:assert');
  const s = encodeForm({ mode: 'subscription', line_items: [{ price_data: { currency: 'eur', unit_amount: 2000 } }] }).toString();
  assert.strictEqual(decodeURIComponent(s), 'mode=subscription&line_items[0][price_data][currency]=eur&line_items[0][price_data][unit_amount]=2000');
  assert.strictEqual(encodeForm({ a: null, b: 1 }).toString(), 'b=1', 'null-waarden overslaan');
  assert.strictEqual(subIsActive({ status: 'active' }), true);
  assert.strictEqual(subIsActive({ status: 'canceled' }), false);
  assert.strictEqual(subIsActive(null), false);
  assert.strictEqual(trialStartedAt({ created_at: '2026-10-01T00:00:00Z' }), null, 'nieuw account: proef nog niet gestart');
  assert.strictEqual(trialStartedAt({ created_at: '2026-09-01T00:00:00Z' }), '2026-09-01T00:00:00Z', 'oud account: loopt vanaf created_at');
  assert.strictEqual(trialStartedAt({ created_at: '2026-10-01', trial_started_at: '2026-10-02' }), '2026-10-02');
  assert.deepStrictEqual(parseBooks('a5-hard, a4-soft,a5-hard,x'), ['a5-hard', 'a4-soft'], 'boekkeuze: uniek en alleen bekende');
  assert.strictEqual(parseBooks('a5-hard,a4-soft').reduce((t, b) => t + BOOK_PRICES[b], 0), 9480, 'A5 + A4 = €94,80');
  console.log('ok');
}
