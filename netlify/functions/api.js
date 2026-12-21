'use strict';
// ── SZINN Netlify Function — alle API routes ───────────────────────────────────
// Database: Netlify Blobs (ingebouwd, geen extern account)
// Auth:     JWT in httpOnly cookie (geen server-side sessions nodig)

const express    = require('express');
const serverless = require('serverless-http');
const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');
const cookieLib  = require('cookie');
const crypto     = require('crypto');
const { blueprintStore, loadDB, saveDB, updateDB } = require('../../lib/db');
const { upgradeNav } = require('../../lib/blueprint-nav');
const { sendAccountEmail, sendDraftEmail, sendNewOrderEmail, sendGiftEmail, sendGiftConfirmationEmail, sendPasswordResetEmail, sendFeedbackAlert } = require('../../lib/email');
const { addBuyerToEnormail } = require('../../lib/enormail');
const giftLib = require('../../lib/gift');
const photoStore = () => require('@netlify/blobs').getStore({ name: 'szinn-photos' });

const app = express();
app.use(express.json());

// Wrap álle route-handlers automatisch: een rejection in een async handler
// (bijv. een DB-fout) wordt zo doorgestuurd naar de foutafhandelaar onderaan
// i.p.v. een hangende request. Express 4 doet dit niet uit zichzelf.
// Handlers met arity 4 (foutafhandelaars) laten we ongemoeid.
for (const method of ['get', 'post', 'put', 'delete', 'use']) {
  const orig = app[method].bind(app);
  app[method] = (...args) => orig(...args.map(a =>
    (typeof a === 'function' && a.length < 4)
      ? (req, res, next) => Promise.resolve(a(req, res, next)).catch(next)
      : a
  ));
}

const JWT_SECRET      = process.env.JWT_SECRET      || 'szinn-jwt-2026-change-me';
// trim(): een meegekopieerd regeleinde/spatie in de Netlify env var zou anders
// elke login laten mislukken.
const ADMIN_PASSWORD  = (process.env.ADMIN_PASSWORD  || 'szinn-admin').trim();
const ADMIN_EMAIL     = (process.env.ADMIN_EMAIL || 'admin@szinn.ai').trim().toLowerCase();
const DEMO_EMAIL      = (process.env.DEMO_EMAIL || 'demo@szinn.ai').trim().toLowerCase();
const DEMO_PASSWORD   = process.env.DEMO_PASSWORD || 'szinn-demo';
const DEMO_ORDER_ID   = 'ORD-DEMO-0001';
const SALES_EMAIL     = (process.env.SALES_ACCOUNT_EMAIL || 'morgan@szinn.ai').trim().toLowerCase();
const SALES_PASSWORD  = process.env.SALES_ACCOUNT_PASSWORD || 'SzinnSales2026';
const SALES_ORDER_ID  = 'ORD-SALES-MORGAN';
// Permanente super-accounts (demo/verkoop): gratis dashboard, onbeperkte Companion
// én dagelijkse reminder. E-mail/wachtwoord per account via env, sensible defaults.
const SUPER_ACCOUNTS = [
  { email: SALES_EMAIL, password: SALES_PASSWORD, name: 'Morgan', orderId: SALES_ORDER_ID },
  { email: (process.env.ELLY_ACCOUNT_EMAIL || 'elly@szinn.ai').trim().toLowerCase(),
    password: process.env.ELLY_ACCOUNT_PASSWORD || 'SzinnElly2026', name: 'Elly', orderId: 'ORD-SALES-ELLY' },
  { email: (process.env.DANILLO_ACCOUNT_EMAIL || 'danillo@udefine.nl').trim().toLowerCase(),
    password: process.env.DANILLO_ACCOUNT_PASSWORD || 'SzinnDanillo2026', name: 'Danillo', orderId: 'ORD-SALES-DANILLO' },
];
// Wie onbeperkte Companion + permanente toegang krijgt. Default = de super-accounts;
// override met SUPER_EMAILS (comma-separated) zonder de code aan te raken.
// EXTRA_SUPER_EMAILS: bestaande echte accounts (eigen blueprint) die alleen super-rechten krijgen, geen seeding.
const EXTRA_SUPER_EMAILS = ['morgan@rebalance.energy'];
const SUPER_EMAILS = (process.env.SUPER_EMAILS || SUPER_ACCOUNTS.map(a => a.email).concat(EXTRA_SUPER_EMAILS).join(','))
  .split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
const isSuperEmail = (email) => !!email && SUPER_EMAILS.includes(email.trim().toLowerCase());
const TRIGGER_SECRET  = process.env.INTERNAL_TRIGGER_SECRET || JWT_SECRET;

// Zorgt dat er een admin-account in de database staat (idempotent).
// Retourneert true als de database is gewijzigd (dan moet-ie opgeslagen worden).
function ensureAdminUser(db) {
  if (db.users.some(u => u.is_admin)) return false;
  const existing = db.users.find(u => u.email.toLowerCase() === ADMIN_EMAIL);
  if (existing) {
    existing.is_admin = true;
  } else {
    db.users.push({
      id: db.nextUserId++, email: ADMIN_EMAIL,
      password: bcrypt.hashSync(ADMIN_PASSWORD, 10),
      name: 'Admin', is_admin: true,
      created_at: new Date().toISOString(),
    });
  }
  return true;
}

// Zorgt dat er een demo-gebruiker met een compleet voorbeeld-blueprint bestaat,
// zodat het gebruikers-dashboard en de blueprint-viewer getest kunnen worden
// zonder AI-call. Idempotent: rendert en slaat één keer op.
async function ensureDemoData(db) {
  let user = db.users.find(u => u.email.toLowerCase() === DEMO_EMAIL);
  const orderExists = user && db.orders.some(o => o.id === DEMO_ORDER_ID);
  if (orderExists) return false;

  if (!user) {
    user = {
      id: db.nextUserId++, email: DEMO_EMAIL,
      password: bcrypt.hashSync(DEMO_PASSWORD, 10),
      name: 'Barry', created_at: new Date().toISOString(),
    };
    db.users.push(user);
  }

  const demo = require('../../lib/demo-blueprint');
  const now = new Date().toISOString();
  const order = {
    id: DEMO_ORDER_ID, user_id: user.id, type: 'personal', status: 'completed',
    view_token: crypto.randomBytes(16).toString('hex'),
    client_name: demo.intake.clientName, birth_date: demo.intake.birthDate,
    birth_time: demo.intake.birthTime,
    birth_location: `${demo.intake.birthCity}, ${demo.intake.birthCountry}`,
    birth_lat: demo.intake.lat, birth_lng: demo.intake.lng, birth_tz: demo.intake.tz,
    full_birth_name: demo.intake.birthName,
    blueprint_language: 'nl',
    intake_data: JSON.stringify(demo.intake.raw || {}),
    created_at: now, completed_at: now,
    blueprint_url: `/szinn-portal/blueprints/${DEMO_ORDER_ID}.html`,
    blueprint_languages: ['nl'], pdf_available: false,
    alignment_score: null, astro_score: null, numerology_score: null,
    soul_direction_score: null, personal_year_score: null,
  };
  db.orders.push(order);

  // Blueprint renderen en opslaan (zelfde weg als de echte pipeline)
  const { buildContext } = require('../../lib/pipeline');
  const { renderBlueprint } = require('../../lib/template');
  const ctx = buildContext(order);
  const html = renderBlueprint({ ...ctx, ai: demo.texts, lang: 'nl' });
  const store = blueprintStore();
  await store.set(`${DEMO_ORDER_ID}.nl.html`, html);
  await store.setJSON(`${DEMO_ORDER_ID}.texts.json`, { orderId: DEMO_ORDER_ID, demo: true, nl: demo.texts, en: demo.texts });
  console.log(`Demo-blueprint aangemaakt voor ${DEMO_EMAIL}`);
  return true;
}

// Sales-showcase-account (Morgan): permanent gratis, volledig gevuld dashboard om
// SZINN te demonstreren en te verkopen. dashboard_access='on' omzeilt trial/abonnement.
// Idempotent, lui geseed bij eerste login (zoals het demo-account).
async function ensureSalesData(db) {
  let changed = false;
  for (const acc of SUPER_ACCOUNTS) {
    let user = db.users.find(u => u.email.toLowerCase() === acc.email);
    let orderExists = user && db.orders.some(o => o.id === acc.orderId);
    // Heeft het account een eigen voltooide blueprint, dan hoort er geen demo-order (Barry)
    // naast: die werd bij het inloggen als nieuwste aangemaakt en verdrong de echte.
    const own = user && db.orders.some(o => o.user_id === user.id && o.id !== acc.orderId && o.status === 'completed');
    if (own && orderExists) { db.orders.splice(db.orders.findIndex(o => o.id === acc.orderId), 1); changed = true; }
    if (own) orderExists = true;
    const hasChannel = user && (user.notify_channel === 'email' || user.notify_channel === 'whatsapp');
    if (orderExists && user.dashboard_access === 'on' && hasChannel) continue;
    changed = true;

    if (!user) {
      user = {
        id: db.nextUserId++, email: acc.email,
        password: bcrypt.hashSync(acc.password, 10),
        name: acc.name, created_at: new Date().toISOString(),
      };
      db.users.push(user);
    }
    user.dashboard_access = 'on';   // permanente toegang, geen betaling nodig
    // Dagelijkse reading-reminder aan; een bewuste 'whatsapp'-keuze laten we staan.
    if (user.notify_channel !== 'email' && user.notify_channel !== 'whatsapp') user.notify_channel = 'email';

    if (!orderExists) {
      const demo = require('../../lib/demo-blueprint');
      const now = new Date().toISOString();
      const order = {
        id: acc.orderId, user_id: user.id, type: 'personal', status: 'completed',
        view_token: crypto.randomBytes(16).toString('hex'),
        client_name: demo.intake.clientName, birth_date: demo.intake.birthDate,
        birth_time: demo.intake.birthTime,
        birth_location: `${demo.intake.birthCity}, ${demo.intake.birthCountry}`,
        birth_lat: demo.intake.lat, birth_lng: demo.intake.lng, birth_tz: demo.intake.tz,
        full_birth_name: demo.intake.birthName,
        blueprint_language: 'nl',
        intake_data: JSON.stringify(demo.intake.raw || {}),
        created_at: now, completed_at: now,
        blueprint_url: `/szinn-portal/blueprints/${acc.orderId}.html`,
        blueprint_languages: ['nl'], pdf_available: false,
        alignment_score: null, astro_score: null, numerology_score: null,
        soul_direction_score: null, personal_year_score: null,
      };
      db.orders.push(order);

      const { buildContext } = require('../../lib/pipeline');
      const { renderBlueprint } = require('../../lib/template');
      const ctx = buildContext(order);
      const html = renderBlueprint({ ...ctx, ai: demo.texts, lang: 'nl' });
      const store = blueprintStore();
      await store.set(`${acc.orderId}.nl.html`, html);
      await store.setJSON(`${acc.orderId}.texts.json`, { orderId: acc.orderId, demo: true, nl: demo.texts, en: demo.texts });
      console.log(`Sales-blueprint aangemaakt voor ${acc.email}`);
    }
  }
  return changed;
}

// Start de blueprint-generatie als background function (15 min limiet).
// Fire-and-forget: de intake-response wacht alleen op de 202-acceptatie.
// De order gaat mee in de payload: Blobs is eventually consistent, dus de
// background function ziet de zojuist opgeslagen order mogelijk nog niet.
async function triggerGeneration(orderId, order) {
  const base = process.env.URL || process.env.DEPLOY_URL;
  if (!base) {
    console.log(`Generatie-trigger overgeslagen (geen site-URL bekend, lokaal?): ${orderId}`);
    return false;
  }
  const res = await fetch(`${base}/.netlify/functions/generate-blueprint-background`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, order: order || null, secret: TRIGGER_SECRET }),
  });
  console.log(`Generatie getriggerd voor ${orderId}: HTTP ${res.status}`);
  return res.status >= 200 && res.status < 300;
}

// Boekproduct: Print&Bind-order plaatsen als background function (zie print-book-background.js).
async function triggerGuide(orderId) {
  const base = process.env.URL || process.env.DEPLOY_URL;
  if (!base) return false;
  const res = await fetch(`${base}/.netlify/functions/guide-background`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, secret: TRIGGER_SECRET }),
  });
  console.log(`Coaching Guide getriggerd voor ${orderId}: HTTP ${res.status}`);
  return res.ok;
}

// print: een losse drukopdracht uit order.book_prints (bestaande Blueprint opnieuw laten drukken).
async function triggerBookPrint(order, email, print = null) {
  const base = process.env.URL || process.env.DEPLOY_URL;
  if (!base || !require('../../lib/printenbind').configured()) {
    console.log(`Boek-trigger overgeslagen (geen site-URL of PRINTENBIND_TOKEN): ${order.id}`);
    return false;
  }
  const res = await fetch(`${base}/.netlify/functions/print-book-background`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId: order.id, printId: print?.id || null, book: print || order.book, kitFiles: order.kit_files, email, name: order.client_name, secret: TRIGGER_SECRET }),
  });
  console.log(`Boek naar Print&Bind getriggerd voor ${print?.id || order.id}: HTTP ${res.status}`);
  return res.status >= 200 && res.status < 300;
}

// ── JWT auth middleware ────────────────────────────────────────────────────────
app.use((req, res, next) => {
  const cookies = cookieLib.parse(req.headers.cookie || '');
  req.auth = null;
  if (cookies.szinn_token) {
    try { req.auth = jwt.verify(cookies.szinn_token, JWT_SECRET); } catch {}
  }
  next();
});

function setAuthCookie(res, payload) {
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
  res.setHeader('Set-Cookie', cookieLib.serialize('szinn_token', token, {
    httpOnly: true, sameSite: 'lax', secure: true,
    maxAge: 7 * 86400, path: '/'
  }));
}
function clearAuthCookie(res) {
  res.setHeader('Set-Cookie', cookieLib.serialize('szinn_token', '', {
    httpOnly: true, sameSite: 'lax', secure: true,
    maxAge: 0, path: '/'
  }));
}

// ── Herkenning-journey: klantdata + kaartbeeld per gebruiker ─────────────────
// De redirects in netlify.toml sturen /portaal/journey/client*.json en
// chart.svg hierheen; de rest van de journey-map blijft statisch. Zonder
// voltooide blueprint komt de vergrendelde variant terug (alleen welkom).
async function journeyContext(req) {
  if (!req.auth) return null;
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user) return null;
  const order = db.orders
    .filter(o => o.user_id === user.id && o.status === 'completed')
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0] || null;
  return { user, order };
}
app.get(['/portaal/journey/client.json', '/portaal/journey/client-nl.json', '/portaal/journey/client-en.json'], async (req, res) => {
  const ctx = await journeyContext(req);
  if (!ctx) return res.status(401).json({ error: 'Niet ingelogd' });
  const { buildJourneyJSON } = require('../../lib/journey-data');
  const { user, order } = ctx;
  let lang = req.path.endsWith('client-en.json') ? 'en' : req.path.endsWith('client-nl.json') ? 'nl' : null;
  if (!lang) lang = (order && order.blueprint_language === 'en') ? 'en' : 'nl';
  res.set('Cache-Control', 'no-store');
  if (!order) {
    return res.json(buildJourneyJSON({ lang, ready: false, userName: user.name || '' }));
  }
  try {
    const { buildContext } = require('../../lib/pipeline');
    const { chart, numerology } = buildContext(order);
    const textsAll = await blueprintStore().get(`${order.id}.texts.json`, { type: 'json' }).catch(() => null);
    res.json(buildJourneyJSON({
      lang, order, chart, numerology,
      texts: textsAll ? (textsAll[lang] || textsAll.nl) : null,
      ready: true, userName: user.name || '',
    }));
  } catch (err) {
    console.error('journey-data mislukt:', err.message);
    res.json(buildJourneyJSON({ lang, ready: false, userName: user.name || '' }));
  }
});
app.get('/portaal/journey/chart.svg', async (req, res) => {
  const ctx = await journeyContext(req);
  if (!ctx || !ctx.order) return res.status(404).end();
  try {
    const { buildContext } = require('../../lib/pipeline');
    const { generateBirthChartSVG } = require('../../lib/generate-blueprint');
    const { chart } = buildContext(ctx.order);
    res.set('Content-Type', 'image/svg+xml');
    res.set('Cache-Control', 'no-store');
    res.send(generateBirthChartSVG(chart));
  } catch (err) {
    console.error('chart.svg mislukt:', err.message);
    res.status(500).end();
  }
});

// ── Auth ──────────────────────────────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const en = req.body?.lang === 'en';
  if (!email || !password) return res.status(400).json({ error: en ? 'Email and password are required' : 'Email en wachtwoord zijn verplicht' });
  const db   = await loadDB();
  // Demo-account + voorbeeld-blueprint aanmaken zodra iemand ermee inlogt.
  if (email.trim().toLowerCase() === DEMO_EMAIL) {
    if (await ensureDemoData(db)) await saveDB(db);
  } else if (isSuperEmail(email)) {
    if (await ensureSalesData(db)) await saveDB(db);
  }
  const user = db.users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: en ? 'Incorrect email address or password' : 'Onjuist e-mailadres of wachtwoord' });
  // Expliciet gekozen taal (knop op login/dashboard) = voorkeur voor reminders.
  const pref = req.body?.langPref;
  if ((pref === 'en' || pref === 'nl') && user.lang !== pref) { user.lang = pref; await saveDB(db); }
  setAuthCookie(res, { userId: user.id, email: user.email, name: user.name, isAdmin: !!user.is_admin });
  res.json({ id: user.id, email: user.email, name: user.name, initials: user.name.substring(0,2).toUpperCase(), isAdmin: !!user.is_admin });
});

app.post('/api/auth/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

// Wachtwoord vergeten: genereer een nieuw wachtwoord, sla het gehasht op en
// mail het naar de gebruiker. Het antwoord is bewust altijd generiek (ok:true),
// zodat we niet lekken welke e-mailadressen een account hebben. Het admin-account
// is uitgesloten (dat wordt via ADMIN_PASSWORD beheerd).
app.post('/api/auth/forgot-password', async (req, res) => {
  const { email, lang } = req.body || {};
  if (!email || !String(email).includes('@'))
    return res.status(400).json({ error: 'Vul een geldig e-mailadres in' });

  const normalized = String(email).trim().toLowerCase();
  const db   = await loadDB();
  const user = db.users.find(u => u.email.toLowerCase() === normalized);

  if (user && !user.is_admin) {
    const newPassword = crypto.randomBytes(5).toString('hex'); // 10 hex-tekens
    user.password = bcrypt.hashSync(newPassword, 10);
    await saveDB(db);
    try {
      await sendPasswordResetEmail({ to: user.email, name: user.name, newPassword, lang: lang === 'en' ? 'en' : 'nl' });
    } catch (e) {
      console.error('wachtwoord-reset mail mislukt:', e.message);
      return res.status(500).json({ error: 'Kon de e-mail niet versturen. Probeer het later opnieuw.' });
    }
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db   = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  // Na een intake-reset (grant + geen afgeronde blueprint) hoort de gebruiker
  // niet in het dashboard maar direct op /intake; heractivering met behouden
  // blueprint valt hier buiten.
  const hasBlueprint = db.orders.some(o => o.user_id === user.id && o.status === 'completed');
  const photo = user.photo_v ? await photoStore().get(String(user.id)).catch(() => null) : null;
  res.json({
    id: user.id, email: user.email, name: user.name,
    initials: user.name.substring(0, 2).toUpperCase(),
    mustIntake: !!user.intake_grant && !hasBlueprint,
    photo,
    // Boekprijzen (centen) voor dit account: met afgeronde Blueprint de lage prijs (Elly 09).
    book: { own: hasBlueprint, prices: bookPrices(hasBlueprint), maxQty: BOOK_MAX_QTY },
  });
});

// ── Orders ────────────────────────────────────────────────────────────────────
// Kent elke order zonder view_token een onraadbaar token toe. Zo staat het
// volgnummer (ORD-…) nooit in een URL en kan niemand door te raden andermans
// blueprint openen. Retourneert of er iets is gewijzigd (dan saveDB nodig).
function ensureTokens(db) {
  let changed = false;
  for (const o of db.orders || []) {
    if (!o.view_token) { o.view_token = crypto.randomBytes(16).toString('hex'); changed = true; }
  }
  return changed;
}

// Bezig zonder lopende worker-run (dispatch mislukt, callback kwijt, status teruggezet) bleef
// eeuwig op "generating" staan. Na 10 min zonder run op GitHub: herstellen als de teksten er
// zijn, anders failed + admin-mail, zodat de admin opnieuw kan starten.
const BUSY = ['processing', 'generating'];
async function failStuckOrders(orders) {
  const kit = require('../../lib/kit-worker');
  // Alleen recente kit-v4-orders: oudere hangers (aug 2026, oude pipeline) laten we aan de admin, anders krijgen
  // die klanten alsnog een klaar-mail met nieuw wachtwoord.
  const age = o => Date.now() - Date.parse(o.generation_started_at || o.created_at);
  const stuck = orders.filter(o => BUSY.includes(o.status) && o.pipeline === 'kit-v4' && age(o) > 10 * 60 * 1000 && age(o) < 2 * 86400 * 1000);
  if (!stuck.length || !kit.kitEnabledFor()) return;
  let active;
  try { active = await kit.activeRunOrders(); } catch (e) { return console.error('run-check mislukt:', e.message); }
  const ids = new Set();
  for (const o of stuck.filter(o => !active.has(o.id))) {
    // Netlify Blobs dwingt onlyIfMatch niet af (getest 26 okt 2026): een gelijktijdige schrijver kan de
    // 'completed' van de callback wegpoetsen. De teksten staan dan wel in de eigen blob van de order.
    const t = await blueprintStore().get(`${o.id}.texts.json`, { type: 'json' }).catch(() => null);
    const at = Date.parse(t?.generatedAt);
    if (!(at > Date.parse(o.generation_started_at || o.created_at))) { ids.add(o.id); continue; }
    if (Date.now() - at < 5 * 60 * 1000) continue; // net klaar: de db-lezing kan nog achterlopen (tot 60 s)
    console.error(`${o.id}: completed ging verloren, hersteld uit texts.json`);
    await completeKitOrder({ orderId: o.id, lang: t.en ? 'en' : 'nl', mail: t.mail, pages: t.pages, files: t.files }, { print: false });
    o.status = 'completed';
  }
  if (!ids.size) return;
  const error = 'Vastgelopen: de order stond op bezig, maar er loopt geen generatie op de worker. Start opnieuw.';
  const failed = await updateDB(db => db.orders
    .filter(o => ids.has(o.id) && BUSY.includes(o.status))
    .map(o => { o.status = 'failed'; o.generation_error = error; return o.id; }));
  for (const o of orders) if (failed.includes(o.id)) { o.status = 'failed'; o.generation_error = error; }
  const { sendAdminAlert } = require('../../lib/email');
  for (const orderId of failed) {
    console.error(`${orderId}: vastgelopen, op failed gezet`);
    await sendAdminAlert({ orderId, error, attempts: 'geen lopende worker-run' }).catch(e => console.error('admin-alert mislukt:', e.message));
  }
}

function toOrder(o) {
  return {
    id: o.id, type: o.type, status: o.status,
    viewToken: o.view_token,
    clientName: o.client_name, birthDate: o.birth_date,
    birthTime: o.birth_time, birthLocation: o.birth_location,
    createdAt: o.created_at, completedAt: o.completed_at,
    blueprintUrl: o.blueprint_url,
    blueprintLanguages: o.blueprint_languages || null,
    pdfAvailable: !!o.pdf_available,
    editions: require('../../lib/kit-worker').editionsOf(o),
    pipeline: o.pipeline || null,
    generationError: o.status === 'failed' ? (o.generation_error || 'onbekende fout') : null,
    scores: (o.alignment_score != null) ? {
      alignment: o.alignment_score, astro: o.astro_score,
      numerology: o.numerology_score, soulDirection: o.soul_direction_score,
      personalYear: o.personal_year_score
    } : null
  };
}

app.get('/api/orders', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db = await loadDB();
  if (ensureTokens(db)) await saveDB(db);
  const orders = db.orders.filter(o => o.user_id === req.auth.userId);
  await failStuckOrders(orders);
  orders.sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
  res.json(orders.map(toOrder));
});

app.get('/api/orders/:id', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  // Zelfde regel als de blueprint- en PDF-route: eigenaar óf admin (anders bleef de
  // viewer voor een ingelogde admin op "Laden…" en daarna "niet gevonden" staan).
  const order = await authorizedOrder(req, req.params.id);
  if (!order) return res.status(404).json({ error: 'Aanvraag niet gevonden' });
  res.json(toOrder(order));
});

// ── Gift codes ────────────────────────────────────────────────────────────────
app.get('/api/gift/codes', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db    = await loadDB();
  const codes = db.giftCodes.filter(c => c.owner_user_id === req.auth.userId);
  res.json(codes);
});

// ── Cadeaubonnen voor de winkel (lib/card-codes.js): partij voorbetaalde codes ──
// Alleen admin: een code is een betaalde Blueprint. (De oude /api/gift/generate gaf
// elk ingelogd account gratis codes en is daarom vervallen.)
const cardCodes = require('../../lib/card-codes');
app.get('/api/admin/card-batches', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  // Nieuwe partijen staan in de eigen opslag; partijen van vóór 14 dec nog in de db.
  const all = [...await cardCodes.storedBatches(), ...cardCodes.batches((await loadDB()).giftCodes)];
  res.json({ site: SITE_URL, batches: all.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) });
});
app.post('/api/admin/card-batches', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  let made;
  try { made = await cardCodes.createBatch(req.body?.count, req.body?.batch); }
  catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
  console.log(`cadeaubonnen: partij "${made[0].batch}" met ${made.length} codes aangemaakt`);
  res.json({ ok: true, batch: made[0].batch, count: made.length });
});
// ?batch=<naam>&format=csv|qr — csv voor de drukker, qr = drukklaar vel met alle QR's.
app.get('/api/admin/card-batch', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const batch = String(req.query.batch || '');
  const legacy = cardCodes.ofBatch((await loadDB()).giftCodes, batch);
  const codes = legacy.length ? legacy : ((await cardCodes.storedBatch(batch))?.codes || []);
  if (!codes.length) return res.status(404).json({ error: 'Partij niet gevonden' });
  if (req.query.format === 'qr') return res.type('html').send(await cardCodes.sheet(codes, SITE_URL, batch));
  res.type('text/csv').set('Content-Disposition', `attachment; filename="szinn-codes-${batch.replace(/[^\w-]+/g, '_')}.csv"`).send(cardCodes.csv(codes, SITE_URL));
});

// ── Cadeau-flow: betaling (mock) → ontvanger + datum → (ingeplande) mail ──────
const GIFT_PRICE_EUR = process.env.GIFT_PRICE_EUR || '29,90';
const GIFT_PRICE_CENTS = parseInt(process.env.GIFT_PRICE_CENTS || '2990', 10);
// Route 3: met gedrukt boek. Is GIFT_BOOK_PAY_LINK gezet (Stripe-betaallink uit het
// dashboard, met "Na de betaling" → /nl/cadeau?gift_session={CHECKOUT_SESSION_ID}&route=3
// en verzendadres aan), dan gaat de koper daarheen; anders een checkout-sessie via de API.
const GIFT_BOOK_PRICE_CENTS = parseInt(process.env.GIFT_BOOK_PRICE_CENTS || '4490', 10);
const GIFT_BOOK_PAY_LINK = process.env.GIFT_BOOK_PAY_LINK || '';

// Heeft dit account een afgeronde Blueprint? Bepaalt de boekprijs; komt nooit uit de browser.
const ownsBlueprint = (db, userId) => !!userId && db.orders.some(o => o.user_id === userId && o.status === 'completed');

// Wat er afgerekend wordt, alleen uit de keuze + de db (een meegestuurde prijs of 'own' telt niet).
// body: route (2 digitaal, 3 met boek), self (boek voor jezelf), books ("a5-soft:2,a4-hard:1";
// bij een cadeau hooguit één boek, aantal 1). → { error } of { book, self, books, own, priceCents }.
function bookCheckoutPlan(db, userId, body) {
  const book = String(body?.route) === '3';
  const self = book && body?.self === true;
  const books = book ? parseBooks(body?.books) : [];
  if (!books) return { error: `Ongeldige boekkeuze (A5/A4, softcover/hardcover, aantal 1 t/m ${BOOK_MAX_QTY}).` };
  if (self && !books.length) return { error: 'Kies minstens één boek.' };
  if (!self && (books.length > 1 || books[0]?.qty > 1)) return { error: 'Bij een cadeau hoort één boek.' };
  if (!self && books.some(b => !b.book.endsWith('-soft'))) return { error: 'Een cadeau is altijd een softcover.' };
  const own = self && ownsBlueprint(db, userId);
  const priceCents = self ? books.reduce((t, b) => t + bookPrice(b.book, own) * b.qty, 0)
    : !book ? GIFT_PRICE_CENTS : books.length ? bookPrice(books[0].book, false) : GIFT_BOOK_PRICE_CENTS;
  return { book, self, books, own, priceCents };
}

// Zonder login: de gever hoeft geen account te hebben (naam/e-mail komen uit Stripe).
app.post('/api/gift/checkout', async (req, res) => {
  const lang = req.body?.lang === 'en' ? 'en' : 'nl';
  const db = stripeConfigured() ? await loadDB() : { users: [], orders: [] };
  const plan = bookCheckoutPlan(db, req.auth?.userId, req.body);
  if (plan.error) return res.status(400).json({ error: plan.error });
  const { book, self, books, own, priceCents } = plan;
  if (stripeConfigured()) {
    const user = req.auth && db.users.find(u => u.id === req.auth.userId);
    // Boek voor jezelf: eigen checkout. Met afgeronde Blueprint de lage prijs en alleen een
    // bezorgadres (via Stripe); anders boek + nieuwe Blueprint via de intake. Bij een fout een
    // melding, nooit een terugval op een vaste betaallink met een ander bedrag.
    if (self) {
      try { return res.json({ url: (await createBookCheckout({ email: user?.email, baseUrl: SITE_URL, books, lang, own, userId: user?.id })).url }); }
      catch (e) {
        console.error('boek-checkout mislukt:', e.message);
        return res.status(500).json({ error: lang === 'en' ? 'The payment page could not be opened. Please try again later.' : 'Kon de betaalpagina niet openen. Probeer het later opnieuw.' });
      }
    }
    // Cadeau met gekozen editie: altijd een eigen sessie (de vaste betaallink kent maar één prijs).
    if (book && GIFT_BOOK_PAY_LINK && !books.length) {
      const u = new URL(GIFT_BOOK_PAY_LINK);
      if (req.auth) u.searchParams.set('client_reference_id', String(req.auth.userId));
      if (user?.email) u.searchParams.set('prefilled_email', user.email);
      if (lang === 'en') u.searchParams.set('locale', 'en');
      return res.json({ url: u.toString() });
    }
    try {
      const session = await createGiftCheckout({ email: user?.email, userId: req.auth?.userId, baseUrl: SITE_URL, priceCents, book, lang, books });
      return res.json({ url: session.url });
    } catch (e) {
      console.error('cadeau-checkout mislukt:', e.message);
      return res.status(500).json({ error: 'Kon de betaalpagina niet openen. Probeer het later opnieuw.' });
    }
  }
  // Fail-closed in productie: zonder Stripe-sleutel mag niemand gratis langs de
  // betaalstap. Mock (doorlopen zonder betalen) alleen lokaal, niet op Netlify.
  if (process.env.NETLIFY) return res.status(503).json({ error: 'Betalen is tijdelijk niet beschikbaar. Stel STRIPE_SECRET_KEY in en probeer opnieuw.' });
  res.json({ mock: true, price: GIFT_PRICE_EUR, paidToken: 'mock-' + crypto.randomBytes(6).toString('hex') });
});

// De homepage-boekknop gebruikt de cadeau-boeklink met client_reference_id=self (één
// betaallink, één terugkeer-URL). Dan is het geen cadeau: de cadeaupagina stuurt door
// naar de intake in boekmodus (paidSession herkent 'self').
app.get('/api/gift/self-book', async (req, res) => {
  if (!stripeConfigured() || !req.query.session_id) return res.json({ self: false });
  try {
    const s = await stripeReq('GET', `/checkout/sessions/${encodeURIComponent(req.query.session_id)}`);
    res.json({ self: s.client_reference_id === 'self' });
  } catch (e) { res.json({ self: false }); }
});

// Stripe shipping_details.address → Print&Bind-adres (straat en huisnummer splitsen).
function giftShippingToBookAddress(s) {
  const m = String(s.line1 || '').trim().match(/^(.*?)\s+(\d+[a-zA-Z]?)(?:[\s-]*(\S.*))?$/);
  return require('../../lib/printenbind').parseAddress({
    bezorg_naam: s.name, bezorg_straat: m ? m[1] : s.line1, bezorg_huisnummer: m ? m[2] : '',
    bezorg_toevoeging: [m?.[3], s.line2].filter(Boolean).join(' '), bezorg_postcode: s.postal_code, bezorg_plaats: s.city, bezorg_land: s.country,
  });
}

// Boek van de bestaande Blueprint (Stripe → /app?book_session=…): betaling en eigendom
// controleren, Stripe-bezorgadres overnemen en een losse drukopdracht maken. Geen intake.
// Idempotent: dezelfde sessie levert één drukopdracht. Muteert db; → { error, alert? } of { order, user, print, again? }.
function addBookPrint(db, userId, s) {
  const paid = s.status === 'complete' && (s.payment_status === 'paid' || s.payment_status === 'no_payment_required');
  if (!paid || s.metadata?.own !== '1' || String(s.client_reference_id) !== String(userId))
    return { error: 'Deze betaling hoort niet bij een boekbestelling van dit account.' };
  const books = parseBooks(s.metadata?.books);
  const user = db.users.find(u => u.id === userId);
  const order = [...db.orders].reverse().find(o => o.user_id === userId && o.status === 'completed');
  if (!user || !order || !books?.length) return { error: 'Geen Blueprint om te drukken.', alert: true };
  const prints = order.book_prints = order.book_prints || [];
  const known = prints.find(p => p.session === s.id);
  if (known) return { order: { ...order }, user: { ...user }, print: known, again: true };
  db.usedCheckoutSessions = db.usedCheckoutSessions || [];
  if (db.usedCheckoutSessions.includes(s.id)) return { error: 'Deze betaling is al gebruikt.' };
  const sd = s.shipping_details || s.collected_information?.shipping_details || null;
  const address = sd?.address ? giftShippingToBookAddress({ name: sd.name || null, ...sd.address }) : null;
  if (!address) return { error: 'Het bezorgadres is niet bruikbaar.', alert: true };
  db.usedCheckoutSessions.push(s.id);
  // Eigen Print&Bind-referentie per drukopdracht (orderId is daar het eerste boek), afgeleid van
  // de Stripe-sessie: een herhaalde bevestiging op een verouderde db geeft dezelfde referentie
  // (Print&Bind weigert de dubbele), twee betalingen nooit dezelfde (ook niet na een verloren update).
  const print = { id: `${order.id}-B${s.id.slice(-8)}`, session: s.id, address, books: bookKeys(books), pages: order.book?.pages || null, status: 'waiting', created_at: new Date().toISOString() };
  prints.push(print);
  return { order: { ...order }, user: { ...user }, print };
}
app.post('/api/book/confirm', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const sid = String(req.body?.session_id || '').trim();
  if (!sid || !stripeConfigured()) return res.status(400).json({ error: 'Geen betaling om te bevestigen.' });
  let s;
  try { s = await stripeReq('GET', `/checkout/sessions/${encodeURIComponent(sid)}`); }
  catch (e) { console.error('boeksessie ophalen mislukt:', e.message); return res.status(502).json({ error: 'Kon de betaling niet controleren. Probeer het later opnieuw.' }); }
  const made = await updateDB(db => addBookPrint(db, req.auth.userId, s));
  if (made.error) {
    console.error(`boekbestelling ${sid}: ${made.error}`);
    // Betaald maar niet automatisch te drukken: Elly bestelt met de hand (adres staat in Stripe).
    if (made.alert) await require('../../lib/email').sendAdminAlert({ orderId: sid, error: `Boek van bestaande Blueprint betaald, maar: ${made.error}`, attempts: 'handmatig bestellen bij Print&Bind (adres in Stripe)' }).catch(() => {});
    return res.status(400).json({ error: made.error });
  }
  if (!made.again) await triggerBookPrint(made.order, made.user.email, made.print).catch(e => console.error('boek-trigger mislukt:', e.message));
  res.json({ ok: true, books: made.print.books, total: s.amount_total ?? null });
});

function giftIsDue(sendDate) {
  if (!sendDate) return true;
  return sendDate <= new Date().toISOString().slice(0, 10);
}

// Echte betaling verifiëren: betaald en nog niet gebruikt. Het sessie-id staat alleen
// in de terugkeer-URL van Stripe en is onraadbaar (zelfde model als de intake-betaallink).
async function verifyGiftPayment(db, sid) {
  if (!sid) return false;
  if ((db.usedCheckoutSessions || []).includes(sid)) return false;
  try {
    const s = await stripeReq('GET', `/checkout/sessions/${encodeURIComponent(sid)}`);
    // 100%-kortingscode → Stripe zet no_payment_required i.p.v. paid; ook geldig (zoals intakeAccess).
    const paid = s.status === 'complete' && (s.payment_status === 'paid' || s.payment_status === 'no_payment_required') && s.metadata?.own !== '1';
    // Geeft de sessie terug (truthy) zodat het verzendadres van het boek bewaard kan worden.
    return paid ? s : false;
  } catch (e) { console.error('cadeaubetaling verifiëren mislukt:', e.message); return false; }
}

// Nieuwe flow (zonder recipientEmail): betaling → datum + bericht → de koper vult
// stap 1 van de intake in voor de ontvanger (/intake?code=…). De blueprint wordt
// direct gemaakt; de klaar-mail met inloggegevens gaat pas op de datum (lib/gift.js).
// Met recipientEmail: oude code-flow (ontvanger vult zelf de intake in).
app.post('/api/gift/create', async (req, res) => {
  const { recipientEmail, recipientName, message, sendDate, lang, paidToken, route } = req.body || {};
  if (recipientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail))
    return res.status(400).json({ error: 'Vul een geldig e-mailadres van de ontvanger in.' });
  if (sendDate && !/^\d{4}-\d{2}-\d{2}$/.test(sendDate))
    return res.status(400).json({ error: 'Ongeldige verzenddatum.' });

  const language = lang === 'en' ? 'en' : 'nl';
  const db = await loadDB();
  // Formaat: 'book' = met gedrukt boek (route 3). Verzendadres komt uit de Stripe-sessie.
  let format = String(route) === '3' ? 'book' : 'digital';
  let shipping = null;
  let giftBooks = [];
  let buyer = null;
  if (stripeConfigured()) {
    const s = await verifyGiftPayment(db, paidToken);
    if (!s) return res.status(402).json({ error: 'Betaling niet bevestigd.' });
    buyer = s.customer_details || null;
    const sd = s.shipping_details || s.collected_information?.shipping_details || null;
    if (sd?.address) { format = 'book'; shipping = { name: sd.name || null, ...sd.address }; }
    giftBooks = parseBooks(s.metadata?.books) || []; // gekozen editie (A5/A4) voor de drukker
  } else if (!String(paidToken || '').startsWith('mock-')) {
    return res.status(402).json({ error: 'Betaling niet bevestigd.' });
  }
  const sender = req.auth ? db.users.find(u => u.id === req.auth.userId) : null;
  const part = crypto.randomBytes(3).toString('hex').toUpperCase();
  const code = `SZINN-${part.slice(0, 4)}-${part.slice(4)}`;
  const due = giftIsDue(sendDate);
  const entry = {
    code, owner_user_id: req.auth?.userId || null,
    sender_name: sender ? null : buyer?.name || null, sender_email: sender ? null : buyer?.email || null,
    recipient_email: (recipientEmail || '').trim() || null,
    recipient_name: (recipientName || '').trim() || null, message: (message || '').trim() || null,
    send_date: sendDate || null, lang: language, status: !recipientEmail ? 'awaiting_intake' : due ? 'sending' : 'pending',
    format, shipping, ...(giftBooks.length ? { books: bookKeys(giftBooks) } : {}),
    paid: true, created_at: new Date().toISOString(), sent_at: null,
  };
  db.giftCodes.push(entry);
  // Ook wie een cadeau koopt is koper: in Enormail (de ontvanger niet, die koos hier niet voor).
  { const b = giftLib.giftSender(db, entry);
    if (b.email) await addBuyerToEnormail({ name: b.name, email: b.email }).catch(err => console.error('enormail-cadeaukoper mislukt:', err.message)); }
  // Echte betaalsessie eenmalig markeren zodat dezelfde betaling geen tweede cadeau oplevert.
  if (stripeConfigured() && paidToken) {
    db.usedCheckoutSessions = db.usedCheckoutSessions || [];
    if (!db.usedCheckoutSessions.includes(paidToken)) db.usedCheckoutSessions.push(paidToken);
  }

  if (!recipientEmail) {
    await saveDB(db);
    // Koper vult stap 1 in; de code in de URL geeft toegang en koppelt de order (intakeAccess).
    return res.json({ ok: true, code, next: `${language === 'en' ? '/intake-en' : '/intake'}?code=${encodeURIComponent(code)}` });
  }

  if (due) {
    try {
      await sendGiftEmail({ to: entry.recipient_email, recipientName, senderName: giftLib.giftSender(db, entry).name, giftCode: code, personalMessage: message, lang: language });
      entry.status = 'sent'; entry.sent_at = new Date().toISOString();
    } catch (err) { console.error('cadeau-mail mislukt:', err.message); entry.status = 'pending'; }
  }
  await saveDB(db);

  if (sender?.email) {
    sendGiftConfirmationEmail({ to: sender.email, senderName: sender.name, recipientEmail: entry.recipient_email, sendDate: due ? 'now' : sendDate, giftCode: code, lang: language })
      .catch(e => console.error('cadeau-bevestiging mislukt:', e.message));
  }
  res.json({ ok: true, code, scheduled: !due, sendDate: due ? null : sendDate });
});

// Verwerkt ingeplande cadeaus waarvan de datum bereikt is (zelfde als process-gifts).
app.post('/api/gift/process', async (req, res) => {
  const db = await loadDB();
  const sent = await require('../../lib/gift').processDueGifts(db);
  if (sent) await saveDB(db);
  res.json({ ok: true, sent });
});

// ── AI Companion & dashboard-data ────────────────────────────────────────────
const { companionChat, companionConfigured, companionTurn, emptyCompanionState } = require('../../lib/companion-llm');
const { tone } = require('../../lib/tone-of-voice');
const { signT, PY_INFO_EN, LP_INFO_EN, dayContext, companionSystem, todaysReading } = require('../../lib/daily-reading');

// Verzamelt alles wat het dashboard en de companion nodig hebben voor deze
// gebruiker: laatste order, berekende kaart/getallen (laag 1) en de
// blueprint-teksten uit de database (laag 2).
async function companionContext(userId, langOverride) {
  const db = await loadDB();
  if (ensureTokens(db)) await saveDB(db);
  const orders = db.orders.filter(o => o.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const order = orders.find(o => o.status === 'completed') || orders[0] || null;
  if (!order || order.status !== 'completed') return { order };

  const textsAll = await blueprintStore().get(`${order.id}.texts.json`, { type: 'json' });
  return dayContext(order, textsAll, langOverride);
}

function fmtPos(p) {
  return p && p.sign !== '?'
    ? { sign: p.sign, signEn: p.signEn, deg: p.deg, min: p.min, house: p.house || null, retro: !!p.retrograde }
    : null;
}

// Alle blueprint-data voor de dashboardblokken
app.get('/api/companion/blueprint', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const c = await companionContext(req.auth.userId, req.query.lang);
  if (!c.order) {
    // Geen aanvraag: wél een opgeslagen concept? Dan 'draft' zodat het
    // dashboard "maak je vragenlijst af" kan tonen i.p.v. "geen aanvraag".
    const db = await loadDB();
    const user = db.users.find(u => u.id === req.auth.userId);
    return res.json({ status: (user && user.intake_draft) ? 'draft' : 'none' });
  }
  if (!c.ctx) return res.json({ status: c.order.status, orderId: c.order.id, clientName: c.order.client_name });

  const { generateMiniMandalaSVG } = require('../../lib/mandala');
  const P = c.ctx.chart.planets;
  const n = c.ctx.numerology;

  // De dagelijks veranderende duiding hoort bij dashboard-toegang (proef of
  // abonnement); de blueprint zelf (eenmalig gekocht) blijft altijd zichtbaar.
  const db = await loadDB();
  const acc = await accessState(db, req);
  const subscribed = acc.dashboardOpen;
  // Dagduiding van vandaag (transits op de eigen kaart), per dag gecachet en
  // dezelfde als in het 12:00-appje.
  const day = subscribed ? await todaysReading(acc.user, c) : null;
  if (day && day.fresh) await saveDB(db);

  res.json({
    subscribed,
    paid: acc.paid,
    trial: acc.trial,
    trialDaysLeft: acc.trialDaysLeft,
    trialAvailable: acc.trialAvailable,
    companionLimit: Number.isFinite(acc.companionLimit) ? acc.companionLimit : null,
    companionLeft: Number.isFinite(acc.companionLeft) ? acc.companionLeft : null,
    status: 'completed',
    orderId: c.order.id,
    viewToken: c.order.view_token,
    lang: c.lang,
    clientName: c.ctx.intake.clientName,
    firstName: (c.ctx.intake.clientName || '').trim().split(/\s+/)[0],
    birthDate: c.order.birth_date,
    birthTime: c.order.birth_time,
    birthLocation: c.order.birth_location,
    chart: {
      sun: fmtPos(P.sun), moon: fmtPos(P.moon), ascendant: fmtPos(P.ascendant),
      northNode: fmtPos(P.northNode), southNode: fmtPos(P.southNode), chiron: fmtPos(P.chiron),
    },
    numerology: (() => {
      const en = c.lang === 'en';
      const lp = en ? (LP_INFO_EN[n.lifePath] || n.lifePathInfo) : n.lifePathInfo;
      const py = en ? (PY_INFO_EN[n.personalYear] || n.personalYearInfo) : n.personalYearInfo;
      return {
        lifePath: n.lifePath, lifePathName: lp.name, lifePathShadow: lp.challenge,
        personalYear: n.personalYear, personalYearTheme: py.theme, personalYearEnergy: py.energy,
        personalMonth: c.pm.number, personalDay: c.pd,
        expression: n.expression, soulUrge: n.soulUrge, personality: n.personality,
      };
    })(),
    sky: {
      moonSign: signT(c.lang, c.sky.moon.sign), waxing: c.sky.waxing,
      nextNewMoon: c.sky.nextNewMoon ? { date: c.sky.nextNewMoon.date, sign: signT(c.lang, c.sky.nextNewMoon.sign) } : null,
      nextFullMoon: c.sky.nextFullMoon ? { date: c.sky.nextFullMoon.date, sign: signT(c.lang, c.sky.nextFullMoon.sign) } : null,
      solarReturn: { date: c.solar, sign: signT(c.lang, P.sun.sign) },
    },
    day: day && day.reading,
    texts: c.texts,
    mandala: generateMiniMandalaSVG(c.ctx.chart),
    mandalaChart: require('../../lib/mandala-chart').mandalaChart(c.ctx.chart, c.order.birth_time),
    blueprintUrl: c.order.blueprint_url,
    blueprintLanguages: c.order.blueprint_languages || ['nl'],
    pdfAvailable: !!c.order.pdf_available,
    editions: require('../../lib/kit-worker').editionsOf(c.order),
  });
});

// Dagduiding van vandaag (zelfde cache als /api/companion/blueprint en het 12:00-appje)
app.post('/api/companion/day', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  // Dagelijkse duiding hoort bij dashboard-toegang (proef of abonnement).
  const dayLang = (req.body?.lang === 'en' || req.query.lang === 'en') ? 'en' : 'nl';
  const dayAcc = await accessState(await loadDB(), req);
  if (!dayAcc.dashboardOpen) return res.status(402).json(lockedPayload(dayAcc, dayLang, 'day'));

  const c = await companionContext(req.auth.userId, req.body?.lang || req.query.lang);
  if (!c.ctx) return res.status(400).json({ error: 'Nog geen voltooide blueprint' });

  const db = await loadDB();
  const { reading, source, fresh } = await todaysReading(db.users.find(u => u.id === req.auth.userId), c);
  if (fresh) await saveDB(db);
  res.json({ source, ...reading });
});

// AI-geschreven Guidance-kaarten (astrologie, numerologie, kabbalah/tikkun, maan)
// plus week/maand-vooruitblik en paradigma-check voor het dashboard. Eén keer per
// dag berekend en gecachet op user.dayPillars ({ date, data }); zonder AI-sleutel
// (of bij een AI-fout) geeft het endpoint een leeg object terug — de UI toont dan
// haar eigen statische teksten.
app.get('/api/companion/day-pillars', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const lang = req.query.lang === 'en' ? 'en' : 'nl';
  const db  = await loadDB();
  const acc = await accessState(db, req);
  if (!acc.dashboardOpen) return res.status(402).json(lockedPayload(acc, lang, 'day'));

  const c = await companionContext(req.auth.userId, req.query.lang);
  if (!c.ctx) return res.status(400).json({ error: 'Nog geen voltooide blueprint' });

  // Dagsleutel als benadering van Europe/Amsterdam (zelfde conventie als de
  // daily-whatsapp): de UTC-datum volstaat voor "één keer per dag".
  const today = new Date().toISOString().slice(0, 10);
  const user = acc.user;
  const cached = user && user.dayPillars;
  if (cached && cached.date === today && cached.lang === lang) return res.json(cached.data);

  if (!companionConfigured()) return res.json({});

  try {
    const str = { type: 'string' };
    const schema = {
      type: 'object', additionalProperties: false,
      properties: {
        astroTitel: str, astroTekst: str, astroTekst2: str,
        numTitel: str, numTekst: str, numMaand: str,
        kabTitel: str, kabTekst: str,
        maanTitel: str, maanTekst: str, maanVooruit: str,
        weekTekst: str, maandTekst: str,
        paradigmaVraag: str, paraHerken: str, paraToets: str, paraKies: str,
      },
      required: ['astroTitel', 'astroTekst', 'astroTekst2', 'numTitel', 'numTekst', 'numMaand',
        'kabTitel', 'kabTekst', 'maanTitel', 'maanTekst', 'maanVooruit', 'weekTekst', 'maandTekst',
        'paradigmaVraag', 'paraHerken', 'paraToets', 'paraKies'],
    };

    // Extra vaste gegevens die niet in de system-prompt zitten: het tikkun-kernthema
    // en de eerstvolgende nieuwe/volle maan (net als /api/companion/blueprint opgebouwd).
    const tikkun = (c.texts && c.texts.tikkun && c.texts.tikkun.cards && c.texts.tikkun.cards[0]) || {};
    const tikkunSub = (c.texts && c.texts.summary && c.texts.summary.tikkunSub) || '';
    const fmtMoon = (m) => m
      ? `${new Date(m.date).toLocaleDateString(c.lang === 'en' ? 'en-GB' : 'nl-NL', { day: 'numeric', month: 'long' })} in ${signT(c.lang, m.sign)}`
      : (c.lang === 'en' ? 'unknown' : 'onbekend');
    const nn = fmtMoon(c.sky.nextNewMoon), fm = fmtMoon(c.sky.nextFullMoon);
    const py = c.ctx.numerology.personalYear;

    const userPrompt = c.lang === 'en'
      ? `Generate today's texts for the four Guidance cards of the dashboard, fully grounded in the fixed verified data in the system prompt. NEVER calculate positions or transits yourself and invent nothing; use only the natal chart, the numbers and today's given moon phase.
Fixed extra data to use verbatim:
- Tikkun core theme: "${tikkun.title || ''}" — ${tikkun.body || ''}
- Tikkun in one line: ${tikkunSub}
- Next new moon: ${nn}. Next full moon: ${fm}.
Fields:
- astroTitel (short heading), astroTekst (2-3 sentences: what the natal chart means today, linked to the moon phase), astroTekst2 (1-2 sentences of depth/balance).
- numTitel (heading for Personal Day ${c.pd}), numTekst (2-3 sentences about Personal Day ${c.pd} and Personal Year ${py}), numMaand (1 sentence about Personal Month ${c.pm.number}).
- kabTitel (heading for the tikkun core theme), kabTekst (2-3 sentences about the core theme today).
- maanTitel (short heading, ${c.sky.waxing ? 'waxing' : 'waning'}), maanTekst (2-3 sentences), maanVooruit (1 sentence about the next new and full moon, using only the given dates/signs).
- weekTekst (2 sentences: this week around the chart), maandTekst (2 sentences: this month).
- paradigmaVraag (one reflection question about beliefs), paraHerken/paraToets/paraKies (each one short sentence for the Recognise/Test/Choose steps of the paradigm check).`
      : `Genereer de dagteksten voor de vier Guidance-kaarten van het dashboard, volledig gegrond in de vaste geverifieerde gegevens uit het systeem-prompt. Bereken NOOIT zelf standen of transits en verzin niets; gebruik alleen de geboortekaart, de getallen en de meegegeven maanstand van vandaag.
Vaste extra gegevens om letterlijk te gebruiken:
- Tikkun-kernthema: "${tikkun.title || ''}" — ${tikkun.body || ''}
- Tikkun in één zin: ${tikkunSub}
- Eerstvolgende nieuwe maan: ${nn}. Eerstvolgende volle maan: ${fm}.
Velden:
- astroTitel (korte kop), astroTekst (2-3 zinnen: wat de geboortekaart vandaag betekent, gekoppeld aan de maanstand), astroTekst2 (1-2 zinnen verdieping/balans).
- numTitel (kop bij de Persoonlijke Dag ${c.pd}), numTekst (2-3 zinnen over Persoonlijke Dag ${c.pd} en Persoonlijk Jaar ${py}), numMaand (1 zin over de Persoonlijke Maand ${c.pm.number}).
- kabTitel (kop bij het tikkun-kernthema), kabTekst (2-3 zinnen over het kernthema vandaag).
- maanTitel (korte kop, ${c.sky.waxing ? 'wassend' : 'afnemend'}), maanTekst (2-3 zinnen), maanVooruit (1 zin over de eerstvolgende nieuwe én volle maan, alleen met de gegeven datums/tekens).
- weekTekst (2 zinnen: deze week rond de kaart), maandTekst (2 zinnen: deze maand).
- paradigmaVraag (één reflectievraag over overtuigingen), paraHerken/paraToets/paraKies (elk één korte zin voor de stappen Herken/Toets/Kies van de paradigma-check).`;

    const reading = await companionChat({
      system: companionSystem(c),
      messages: [{ role: 'user', content: userPrompt }],
      maxTokens: 1200,
      jsonSchema: schema,
    });
    if (user) { user.dayPillars = { date: today, lang, data: reading }; await saveDB(db); }
    res.json(reading);
  } catch (err) {
    console.error('companion/day-pillars AI-fout:', err.message);
    res.json({});
  }
});

// Gesprek met de Companion (kent de kaart en blueprint van de gebruiker).
// De geschiedenis en het samengevatte geheugen leven per account op de server
// (user.companion), zodat een nieuwe sessie naadloos verdergaat waar de vorige
// ophield — de client stuurt alleen het nieuwste bericht.
app.post('/api/companion/chat', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  if (!companionConfigured()) return res.json({ content: 'De Companion is nog niet geactiveerd. Stel COMPANION_API_KEY (Gemini) in via Netlify → Site settings → Environment variables.' });

  const lang = (req.body?.lang === 'en') ? 'en' : 'nl';
  // Nieuw formaat: { message }. Oude clients sturen { messages: [...] } — pak daaruit de laatste gebruikersbeurt.
  const userMessage = String(req.body?.message
    || (Array.isArray(req.body?.messages) ? [...req.body.messages].reverse().find(m => m.role === 'user')?.content : '')
    || '').trim().slice(0, 4000);
  if (!userMessage) return res.status(400).json({ error: 'Geen bericht' });

  // Companion hoort bij dashboard-toegang (proef of abonnement), met een
  // vragenlimiet per account: 5 (TRIAL_COMPANION_LIMIT) tijdens de proef, 10 per maand met abonnement.
  const db  = await loadDB();
  const acc = await accessState(db, req);
  if (!acc.dashboardOpen) return res.status(402).json(lockedPayload(acc, lang, 'chat'));
  if (acc.companionLeft <= 0)
    return res.status(429).json({ error: acc.paid
      ? (lang === 'en' ? `You've used your ${SUB_COMPANION_LIMIT} Companion questions for this month. Buy 5 extra questions for €3.69 or wait until next month.`
                       : `Je hebt je ${SUB_COMPANION_LIMIT} Companion-vragen voor deze maand gebruikt. Koop 5 extra vragen voor €3,69 of wacht tot volgende maand.`)
      : (lang === 'en' ? `You've used your ${TRIAL_COMPANION_LIMIT} free questions. Buy 5 extra questions for €3.69, or subscribe (€3.69/month) for ${SUB_COMPANION_LIMIT} questions a month.`
                       : `Je ${TRIAL_COMPANION_LIMIT} gratis vragen zijn op. Koop 5 extra vragen voor €3,69, of neem het abonnement (€3,69/mnd) voor ${SUB_COMPANION_LIMIT} vragen per maand.`),
      subscribe: !acc.paid, topup: true, limitReached: true });

  let system = lang === 'en'
    ? 'You are the SZINN AI Companion — warm, clear, practical. No bullet points. Write flowing sentences in English.'
    : 'Je bent de SZINN AI Companion — warm, helder, praktisch. Spreek de gebruiker aan met jij/jouw. Geen bullet points. Schrijf vloeiende zinnen.';
  let intakeRaw = null, name = null, cc = null;
  try {
    const c = await companionContext(req.auth.userId, lang);
    if (c.ctx) { cc = c; system = companionSystem(c); intakeRaw = c.ctx.intake.raw; name = c.ctx.intake.clientName; }
  } catch (e) { /* generieke system prompt volstaat */ }

  const user = acc.user; // al geladen bij de toegangscheck hierboven
  if (!user) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  user.companion = user.companion || emptyCompanionState();
  // Tijdens de 30 dagen: de letterlijke Companion-systeemprompt met de gegevens van de klant (lib/challenge.js).
  const chl = require('../../lib/challenge');
  const coach = chl.coachContext(user.challenge, lang, new Date(), cc);
  if (coach) system += '\n\n' + coach;

  try {
    let content = await companionTurn({ state: user.companion, userMessage, baseSystem: system, name, intakeRaw, lang });
    if (coach) content = chl.guardTurn(user.companion, userMessage, content, lang); // prijs alleen op vraag, crisisprotocol
    bumpCompanionUsage(user, acc.paid); // teller +1 na een gelukte beurt
    await saveDB(db);
    res.json({ content, companionLeft: Number.isFinite(acc.companionLeft) ? acc.companionLeft - 1 : null });
  } catch (err) {
    console.error('companion/chat fout:', err.message);
    res.status(500).json({ error: 'AI Companion tijdelijk niet beschikbaar.' });
  }
});

// Gespreksgeschiedenis voor het dashboard: zo gaat een nieuwe sessie verder
// waar de vorige ophield i.p.v. met een leeg venster.
app.get('/api/companion/history', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  // Quota mee zodat de drawer tijdens de proef "nog X van 5 vragen" kan tonen,
  // en startTrial zodat hij bij een nooit gestarte proef meteen de startknop toont.
  const acc = await accessState(db, req);
  res.json({
    startTrial: !acc.dashboardOpen && !!lockedPayload(acc, 'nl', 'chat').startTrial,
    messages: (user?.companion?.messages || []).slice(-30),
    trial: acc.trial, paid: acc.paid,
    companionLeft: Number.isFinite(acc.companionLeft) ? acc.companionLeft : null,
    companionLimit: Number.isFinite(acc.companionLimit) ? acc.companionLimit : null,
    extra: acc.companionExtra || 0, topup: acc.dashboardOpen && !acc.unlimited,
  });
});

// ── Companion-bijkoop: 5 extra vragen (€3,69 eenmalig), alleen voor abonnees ──
app.post('/api/companion/topup/checkout', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  if (!stripeConfigured()) return res.status(501).json({ error: 'Stripe nog niet ingesteld (STRIPE_SECRET_KEY).' });
  const db = await loadDB();
  const acc = await accessState(db, req);
  if (!acc.user) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  if (!acc.dashboardOpen) return res.status(400).json({ error: 'Je proefperiode is voorbij; neem het abonnement om verder te praten.', subscribe: true });
  // Terug naar de pagina waar gekocht werd (alleen de eigen blueprint-lezer), anders /app.
  const back = String(req.body?.back || '');
  const returnPath = /^\/portaal\/blueprint\?t=[\w-]+(&lang=(nl|en))?$/.test(back) ? back : null;
  const session = await createCompanionTopupCheckout({ email: acc.user.email, userId: acc.user.id, baseUrl: SITE_URL, returnPath });
  res.json({ url: session.url });
});

// Terug van Stripe (?topup_session=…): betaling verifiëren en de extra vragen
// bijschrijven — idempotent per sessie-id (herladen telt niet dubbel).
app.post('/api/companion/topup/confirm', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const sid = String(req.body?.session_id || '').trim();
  if (!sid) return res.status(400).json({ error: 'session_id verplicht' });
  const s = await stripeReq('GET', `/checkout/sessions/${encodeURIComponent(sid)}`);
  if (s.mode !== 'payment' || s.payment_status !== 'paid' || String(s.client_reference_id) !== String(req.auth.userId) || s.metadata?.own === '1')
    return res.status(400).json({ error: 'Deze betaalsessie hoort niet bij dit account.' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  if (addCompanionTopup(user, sid, TOPUP_QUESTIONS)) await saveDB(db);
  const acc = await accessState(db, req);
  res.json({ ok: true, extra: user.companion_usage.extra,
    companionLeft: Number.isFinite(acc.companionLeft) ? acc.companionLeft : null });
});

// ── Meldingsvoorkeur (WhatsApp / e-mail / uit) voor de dagelijkse reminder ────
// Het nummer wordt voorgevuld met wat al bij het account staat (users.phone).
app.get('/api/settings/notifications', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db = await loadDB();
  const u = db.users.find(u => u.id === req.auth.userId);
  if (!u) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  res.json({ channel: u.notify_channel || 'off', phone: u.phone || '', email: u.email });
});

app.post('/api/settings/notifications', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const channel = String(req.body?.channel || '').trim();
  if (!['whatsapp', 'email', 'off'].includes(channel))
    return res.status(400).json({ error: 'Ongeldige keuze' });
  const phone = normalizePhone(req.body?.phone);
  if (channel === 'whatsapp' && (!phone || phone.replace(/\D/g, '').length < 8))
    return res.status(400).json({ error: 'Vul een geldig telefoonnummer in (met landcode, bijv. 316…)' });
  const db = await loadDB();
  const u = db.users.find(u => u.id === req.auth.userId);
  if (!u) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  u.notify_channel = channel;
  if (phone) u.phone = phone;
  await saveDB(db);
  res.json({ ok: true, channel, phone: u.phone || '' });
});

// Taalwissel in het dashboard: bepaalt de taal van de dagelijkse reminder.
app.post('/api/settings/lang', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const lang = req.body?.lang;
  if (lang !== 'en' && lang !== 'nl') return res.status(400).json({ error: 'Ongeldige taal' });
  const db = await loadDB();
  const u = db.users.find(u => u.id === req.auth.userId);
  if (!u) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  if (u.lang !== lang) { u.lang = lang; await saveDB(db); }
  res.json({ ok: true, lang });
});

// ── Profielfoto ───────────────────────────────────────────────────────────────
// De app verkleint de foto zelf tot een kleine JPEG (data-URL). Apart opgeslagen,
// zodat de gedeelde DB niet groeit; de user krijgt alleen een versie-stempel.
app.post('/api/settings/photo', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const photo = req.body?.photo;
  if (photo !== null && !(typeof photo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) && photo.length < 90000))
    return res.status(400).json({ error: 'Ongeldige foto' });
  const db = await loadDB();
  const u = db.users.find(u => u.id === req.auth.userId);
  if (!u) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  if (photo) await photoStore().set(String(u.id), photo); else await photoStore().delete(String(u.id));
  u.photo_v = photo ? Date.now() : null;
  await saveDB(db);
  res.json({ ok: true, photo });
});

// ── Zelf je wachtwoord wijzigen (vanuit het dashboard) ────────────────────────
app.post('/api/settings/password', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 8)
    return res.status(400).json({ error: 'Kies een wachtwoord van minstens 8 tekens' });
  const db = await loadDB();
  const u = db.users.find(u => u.id === req.auth.userId);
  if (!u || !bcrypt.compareSync(currentPassword, u.password))
    return res.status(400).json({ error: 'Huidig wachtwoord is onjuist' });
  u.password = bcrypt.hashSync(newPassword, 10);
  await saveDB(db);
  res.json({ ok: true });
});

// ── Intake-toegang: alleen na betaling (of met cadeaucode) ───────────────────
// De betaallink (buy.stripe.com) stuurt na betaling door naar
// /intake?session_id={CHECKOUT_SESSION_ID}; die sessie verifiëren we bij Stripe.
// Toegang wordt daarna 24 uur vastgehouden in een eigen JWT-cookie, zodat de
// gebruiker rustig kan invullen (en een concept later kan afmaken).
const {
  stripeReq, stripeConfigured,
  createSubscriptionCheckout, createGiftCheckout, createBookCheckout, parseBooks, bookKeys, bookPrice, bookPrices, BOOK_MAX_QTY, createCompanionTopupCheckout, TOPUP_QUESTIONS,
  summarizeSub, subIsActive, trialStartedAt, refreshSubIfStale, cancelSubscription,
} = require('../../lib/stripe');
const INTAKE_PAY_LINK = process.env.INTAKE_PAY_LINK || 'https://buy.stripe.com/fZu9AL8g20KT5xgdpO0kE00';
// Engelse betaallink (eigen redirect naar /intake-en); zolang die er nog niet
// is valt de Engelse intake terug op de Nederlandse link.
const INTAKE_PAY_LINK_EN = process.env.INTAKE_PAY_LINK_EN || INTAKE_PAY_LINK;
// Boekproduct: eigen betaallink (redirect naar /intake?session_id=…); een sessie van
// deze link (plink_…) zet de intake in boekmodus (stap 1 + bezorgadres, lib/printenbind.js).
const BOOK_PAYMENT_LINK_IDS = (process.env.BOOK_PAYMENT_LINK_IDS || '').split(',').map(s => s.trim()).filter(Boolean);

function setIntakeCookie(res, payload) {
  const token = jwt.sign({ intake: true, ...payload }, JWT_SECRET, { expiresIn: '24h' });
  // Naast het auth-cookie: intake-toegang staat los van ingelogd zijn.
  const prev = res.getHeader('Set-Cookie');
  const cookie = cookieLib.serialize('szinn_intake', token, { httpOnly: true, sameSite: 'lax', secure: true, maxAge: 86400, path: '/' });
  res.setHeader('Set-Cookie', prev ? [].concat(prev, cookie) : cookie);
}

// Stripe-sessie betaald (100%-kortingscode → no_payment_required, ook geldig)?
// Geeft { ok, sid, fresh, book } of null.
async function paidSession(db, sessionId) {
  if (!sessionId || !stripeConfigured() || (db.usedCheckoutSessions || []).includes(sessionId)) return null;
  try {
    const s = await stripeReq('GET', `/checkout/sessions/${encodeURIComponent(sessionId)}`);
    // client_reference_id 'self' = boek voor jezelf via de cadeau-boeklink (homepage-knop).
    // Boek van een bestaande Blueprint (metadata.own) geeft geen recht op een nieuwe intake.
    if (s.status === 'complete' && (s.payment_status === 'paid' || s.payment_status === 'no_payment_required') && s.metadata?.own !== '1')
      return { ok: true, sid: sessionId, fresh: true, buyer: s.customer_details || null, book: BOOK_PAYMENT_LINK_IDS.includes(s.payment_link) || s.client_reference_id === 'self' };
  } catch (e) { console.error('checkout-sessie verifiëren mislukt:', e.message); }
  return null;
}

// Wie mag de intake in? { ok, sid?, code?, book? } — sid/code gaan mee zodat de
// submit ze als 'gebruikt' kan markeren (één intake per betaling/cadeau).
// Is deze cadeaucode al verzilverd? Db-codes (online cadeau, oude bonpartijen) of de bon-opslag.
async function codeUsed(db, code) {
  const g = (db.giftCodes || []).find(c => c.code === code);
  return g ? !!g.redeemed_at : !!await cardCodes.usedCard(code);
}
async function intakeAccess(req, db, { sessionId, code } = {}) {
  // Cadeaucode eerst: ook een ingelogde koper (met eigen concept/admin) moet de
  // order aan het cadeau gekoppeld krijgen. gift = nieuwe flow (koper vult stap 1 in).
  if (code) {
    const find = d => (d.giftCodes || []).find(c => cardCodes.sameCode(c.code, code));
    let g = find(db);
    // Cadeaubon uit de eigen opslag (lib/card-codes.js): alleen als de code niet in de db staat.
    if (!g) {
      const card = await cardCodes.findCard(code).catch(e => { console.error('cadeaubon opzoeken:', e.message); return null; });
      if (card && !await cardCodes.usedCard(card.code)) return { ok: true, code: card.code, fresh: true, card: true, gift: { card: true, sendDate: null, lang: null, format: 'digital' } };
    }
    // Direct na /api/gift/create opent de koper de intake; Blobs is eventually consistent,
    // dus het verse cadeau kan nog ontbreken. Even opnieuw lezen i.p.v. naar de betaallink sturen.
    for (let i = 0; !g && i < 4; i++) { await new Promise(r => setTimeout(r, 750)); g = find(await loadDB()); }
    // card = cadeaubon uit de winkel: de ontvanger vult zelf alleen stap 1 in.
    if (g && !g.redeemed_at) return { ok: true, code: g.code, fresh: true, gift: g.status === 'awaiting_intake' ? { sendDate: g.send_date, lang: g.lang, format: g.format || 'digital' }
      : g.status === 'card' ? { card: true, sendDate: null, lang: null, format: 'digital' } : null };
    // Een meegegeven code die niet (meer) geldig is, geeft nooit toegang: ook niet via een
    // eerder cookie of concept. (Was: na één geldige code werd in die browser elke code geaccepteerd.)
    return { ok: false };
  }
  // Boekbetaling ook vóór admin/concept: anders verliest een ingelogde koper de boekmodus.
  const paid = await paidSession(db, sessionId);
  if (paid?.book) return paid;
  if (req.auth?.isAdmin) return { ok: true };
  if (req.auth) {
    const u = db.users.find(u => u.id === req.auth.userId);
    // Heractivering door admin: eenmalig een nieuwe intake zonder betaling;
    // de submit verbruikt de toekenning via grantUserId.
    if (u?.intake_grant) return { ok: true, grantUserId: u.id };
    // Concept: opslaan kan alleen mét toegang (/api/intake/draft), en de betaling/code
    // waarmee dat gebeurde wordt bij insturen verzilverd. Concept zonder access =
    // admin-toekenning of van vóór deze poort.
    const d = u?.intake_draft, a = d?.access;
    if (d && !(a && (a.sid || a.code))) return { ok: true };
    if (d) {
      const used = (a.sid && (db.usedCheckoutSessions || []).includes(a.sid)) || (a.code && await codeUsed(db, a.code));
      if (!used) return { ok: true, sid: a.sid || null, code: a.code || null, book: !!a.book };
    }
  }
  const cookies = cookieLib.parse(req.headers.cookie || '');
  if (cookies.szinn_intake) {
    try {
      const t = jwt.verify(cookies.szinn_intake, JWT_SECRET);
      const sidUsed = t.sid && (db.usedCheckoutSessions || []).includes(t.sid);
      const codeIsUsed = t.code && await codeUsed(db, t.code);
      if (t.intake && !sidUsed && !codeIsUsed)
        return { ok: true, sid: t.sid || null, code: t.code || null, book: !!t.book };
    } catch {}
  }
  if (paid) return paid;
  if (sessionId && stripeConfigured()) return { ok: false };
  // Zonder Stripe-sleutel (lokaal ontwikkelen) niet blokkeren.
  if (!stripeConfigured()) return { ok: true };
  return { ok: false };
}

// Poortwachter voor de intake-pagina: verifieert betaling/cadeaucode en zet
// bij succes het toegangscookie. De pagina zelf roept dit aan vóór hij toont.
app.post('/api/intake/access', async (req, res) => {
  const db = await loadDB();
  const access = await intakeAccess(req, db, {
    sessionId: req.body?.session_id || null,
    code: req.body?.code || null,
  });
  if (!access.ok) return res.status(402).json({ ok: false, payLink: INTAKE_PAY_LINK, payLinkEn: INTAKE_PAY_LINK_EN });
  if (access.fresh) setIntakeCookie(res, { sid: access.sid || null, code: access.code || null, book: !!access.book });
  // Terug van Stripe: de betaler meteen in Enormail, ook als de intake nooit wordt afgemaakt.
  if (access.buyer?.email) await addBuyerToEnormail({ name: access.buyer.name, email: access.buyer.email }).catch(err => console.error('enormail-betaler mislukt:', err.message));
  // gift: de pagina toont dan alleen stap 1 (koper vult in voor de ontvanger).
  // book: stap 1 + bezorgadres/akkoord (enterBookMode).
  res.json({ ok: true, gift: access.gift ? { ...access.gift, code: access.code } : null, book: !!access.book });
});

// ── Dagboek: dagstart & dagafsluiting (kalender + popup in het dashboard) ─────
// Eén entry per gebruiker per dag in user.journal ('YYYY-MM-DD' → entry);
// merge/validatie in lib/journal.js (gedeeld met server.js).
const { DATE_RE, mergeJournalEntry } = require('../../lib/journal');

app.get('/api/journal', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  res.json({ entries: (user && user.journal) || {} });
});

app.post('/api/journal', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const date = String(req.body?.date || '');
  if (!DATE_RE.test(date)) return res.status(400).json({ error: 'Ongeldige datum' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  user.journal = user.journal || {};
  user.journal[date] = mergeJournalEntry(user.journal[date], req.body);
  // Cap: bewaar de laatste 200 dagen (het dashboard kijkt hooguit maanden terug).
  const keys = Object.keys(user.journal).sort();
  while (keys.length > 200) delete user.journal[keys.shift()];
  await saveDB(db);
  res.json({ ok: true, date, entry: user.journal[date] });
});

// ── Feedback (publiek formulier op /feedback en /en/feedback) ─────────────────
const { validateFeedback } = require('../../lib/feedback');

app.post('/api/feedback', async (req, res) => {
  const fb = validateFeedback(req.body);
  if (fb.error) return res.status(400).json({ error: fb.error });
  const db = await loadDB();
  db.feedback = db.feedback || [];
  db.nextFeedbackId = db.nextFeedbackId || 1;
  db.feedback.push({ id: db.nextFeedbackId++, created_at: new Date().toISOString(), ...fb });
  await saveDB(db);
  await sendFeedbackAlert(fb).catch(err => console.error('feedback-melding mislukt:', err.message));
  res.json({ ok: true });
});

// Korte AI-samenvatting van het dagboek (ochtend + avond) van de gebruiker, plus
// tellingen voor het ritme-overzicht op het dashboard. Valt zonder AI-sleutel
// terug op een simpele telling. ponytail: alleen op de Netlify-api toegevoegd;
// server.js (lokaal) heeft geen companionChat — daar degradeert de UI naar de telling.
app.get('/api/companion/journal-summary', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const lang = req.query.lang === 'en' ? 'en' : 'nl';
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  const journal = (user && user.journal) || {};
  const dates = Object.keys(journal).sort().slice(-21);
  if (!dates.length) return res.json({ summary: null, morningCount: 0, eveningCount: 0, days: 0 });

  let morningCount = 0, eveningCount = 0;
  const lines = dates.map(d => {
    const e = journal[d] || {};
    if (e.morning) morningCount++;
    if (e.evening) eveningCount++;
    const m = e.morning ? `ochtend — intentie: ${e.morning.intention || '-'}; gevoel: ${e.morning.feeling || '-'}; dankbaar: ${(e.morning.gratitude || []).join(', ') || '-'}` : '';
    const ev = e.evening ? `avond — helderheid: ${e.evening.clarity ?? '-'}/10; dankbaar: ${(e.evening.gratitude || []).join(', ') || '-'}; notitie: ${e.evening.note || '-'}` : '';
    return `${d}: ${[m, ev].filter(Boolean).join(' | ')}`;
  }).join('\n');
  const counts = { morningCount, eveningCount, days: dates.length };

  if (!companionConfigured()) {
    return res.json({
      summary: lang === 'en'
        ? `You checked in on ${morningCount} mornings and ${eveningCount} evenings across your last ${dates.length} logged days.`
        : `Je checkte de afgelopen ${dates.length} genoteerde dagen ${morningCount} ochtenden en ${eveningCount} avonden in.`,
      ...counts,
    });
  }
  try {
    const system = lang === 'en'
      ? 'You are the SZINN AI Companion. Given a journal, write ONE short paragraph (max 3 sentences) reflecting the pattern and tone across the days. No bullet points.\n\n' + tone('en')
      : 'Je bent de SZINN AI Companion. Schrijf op basis van het dagboek ÉÉN korte alinea (max 3 zinnen) die het patroon en de toon over de dagen weerspiegelt. Geen bullet points.\n\n' + tone('nl');
    const out = await companionChat({
      system,
      messages: [{ role: 'user', content: (lang === 'en' ? 'My recent journal:\n' : 'Mijn recente dagboek:\n') + lines }],
      maxTokens: 300,
      jsonSchema: { type: 'object', additionalProperties: false, properties: { summary: { type: 'string' } }, required: ['summary'] },
    });
    res.json({ summary: out.summary, ...counts });
  } catch (err) {
    console.error('journal-summary AI-fout:', err.message);
    res.json({ summary: null, ...counts });
  }
});

// ── Abonnement €3,69/mnd: daily dashboard + WhatsApp-reminders + companion ───
// Afsluiten vanuit het dashboard: wij maken een Stripe Checkout-sessie
// (mode=subscription) aan; Stripe maakt product/prijs/klant zelf aan.
const SITE_URL = (process.env.URL || 'https://szinn.ai').replace(/\/+$/, '');

// Actuele status voor deze gebruiker; ververst hooguit één keer per dag bij
// Stripe (geen webhook nodig) en slaat het resultaat terug op.
async function userSubscription(db, user) {
  if (!user?.subscription?.id) return null;
  try {
    const fresh = await refreshSubIfStale(user.subscription);
    if (fresh !== user.subscription) { user.subscription = fresh; await saveDB(db); }
  } catch (e) { console.error('abonnement verversen mislukt:', e.message); }
  return user.subscription;
}

// Wie mag de betaalde companion-/daily-functies gebruiken?
// Admin en demo-accounts altijd; zonder Stripe-sleutel (lokaal) niet blokkeren.
async function hasSubscriptionAccess(db, req) {
  if (!stripeConfigured()) return true;
  if (req.auth?.isAdmin) return true;
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user) return false;
  // Admin-override per account gaat vóór demo/abonnement.
  if (user.dashboard_access === 'off') return false;
  if (user.dashboard_access === 'on') return true;
  if (user.email.toLowerCase() === DEMO_EMAIL || user.email.toLowerCase() === 'demo-plus@szinn.ai') return true;
  if (isSuperEmail(user.email)) return true;
  return subIsActive(await userSubscription(db, user));
}

// ── Proefperiode (11 dagen) + Companion-quota ────────────────────────────────
// Nieuw account → 11 dagen gratis dashboard-toegang; daarna alleen met een
// abonnement (€3,69/mnd). Companion: 5 vragen in de proef (totaal), 10 per
// maand met abonnement; daarna (proef én abonnement) 5 extra vragen bijkopen.
// Alles per account bijgehouden in user.companion_usage.
const TRIAL_DAYS             = parseInt(process.env.TRIAL_DAYS || '11', 10);
const TRIAL_COMPANION_LIMIT  = parseInt(process.env.TRIAL_COMPANION_LIMIT || '5', 10);
const SUB_COMPANION_LIMIT    = parseInt(process.env.SUB_COMPANION_LIMIT || '10', 10);

function trialDaysLeft(user) {
  const start = trialStartedAt(user);
  if (!start) return 0;
  const elapsedDays = (Date.now() - new Date(start).getTime()) / 86400000;
  return Math.max(0, Math.ceil(TRIAL_DAYS - elapsedDays));
}
function currentMonthKey(d = new Date()) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
// Lees-only: hoeveel Companion-vragen zijn al gebruikt in het lopende venster.
function companionUsedAndLimit(user, paid) {
  const u = user.companion_usage || {};
  if (paid) {
    const used = (u.month === currentMonthKey()) ? (u.monthCount || 0) : 0; // maandwissel = reset
    return { used, limit: SUB_COMPANION_LIMIT };
  }
  return { used: u.trial || 0, limit: TRIAL_COMPANION_LIMIT };
}
// Muteert de teller na een gelukte Companion-beurt (caller doet saveDB).
function bumpCompanionUsage(user, paid) {
  const u = user.companion_usage || (user.companion_usage = { trial: 0, month: null, monthCount: 0 });
  if (paid) {
    const mk = currentMonthKey();
    if (u.month !== mk) { u.month = mk; u.monthCount = 0; }
    // Maandlimiet op → een bijgekochte vraag gaat af (u.extra vervalt niet per maand).
    if (u.monthCount >= SUB_COMPANION_LIMIT && u.extra > 0) u.extra -= 1;
    else u.monthCount = (u.monthCount || 0) + 1;
  } else if (u.trial >= TRIAL_COMPANION_LIMIT && u.extra > 0) {
    u.extra -= 1; // proefvragen op → bijgekochte vraag
  } else {
    u.trial = (u.trial || 0) + 1;
  }
}

// Bijkoop boeken; true als deze sessie nieuw was (caller doet saveDB).
function addCompanionTopup(user, sessionId, n) {
  const u = user.companion_usage || (user.companion_usage = { trial: 0, month: null, monthCount: 0 });
  u.topups = u.topups || [];
  if (u.topups.includes(sessionId)) return false;
  u.topups.push(sessionId);
  u.extra = (u.extra || 0) + n;
  return true;
}

// Centrale toegangsstatus voor dashboard + Companion.
//   unlimited → admin/demo of geen Stripe-sleutel (lokaal): alles open
//   paid      → lopend abonnement (10 vragen/maand)
//   trial     → binnen de 11-daagse proef (5 vragen totaal, dashboard open)
//   anders    → dashboard op slot, companion uit tot er wordt geabonneerd
async function accessState(db, req) {
  const user = req.auth ? db.users.find(u => u.id === req.auth.userId) : null;
  const unlimited = !stripeConfigured() || !!req.auth?.isAdmin ||
    (!!user && (user.email.toLowerCase() === DEMO_EMAIL || user.email.toLowerCase() === 'demo-plus@szinn.ai' || isSuperEmail(user.email)));
  if (!user) {
    return { user: null, paid: false, trial: false, unlimited, dashboardOpen: unlimited,
      trialDaysLeft: 0, companionUsed: 0, companionLimit: unlimited ? Infinity : 0, companionLeft: unlimited ? Infinity : 0 };
  }
  // Admin-override per account: 'on' = altijd toegang (telt als abonnement voor
  // het companion-quotum), 'off' = dashboard dicht ondanks proef/abonnement.
  const override = user.dashboard_access || null;
  const paid  = override === 'on' || subIsActive(await userSubscription(db, user));
  const left  = trialDaysLeft(user);
  const trial = !paid && left > 0;
  const dashboardOpen = override === 'off' ? false : (unlimited || paid || trial);
  const { used, limit } = companionUsedAndLimit(user, paid);
  const companionLimit = unlimited ? Infinity : (dashboardOpen ? limit : 0);
  // Bijgekochte vragen tellen zolang het dashboard open is (proef of abonnement).
  const companionExtra = dashboardOpen ? (user.companion_usage?.extra || 0) : 0;
  const companionLeft  = unlimited ? Infinity : Math.max(0, companionLimit - used) + companionExtra;
  return { user, paid, trial, unlimited, dashboardOpen, trialDaysLeft: left,
    trialAvailable: !paid && !trialStartedAt(user),
    companionUsed: used, companionLimit, companionLeft, companionExtra };
}

// 402-melding als het dashboard dicht is. Proef nog nooit gestart (accounts vanaf
// 28-09-2026 starten hem zelf) → startknop i.p.v. "proef voorbij"; anders abonnement.
// kind: 'day' (dagduiding) of 'chat' (Companion).
function lockedPayload(acc, lang, kind) {
  const en = lang === 'en', chat = kind === 'chat';
  if (acc.trialAvailable && acc.user && acc.user.dashboard_access !== 'off')
    return { startTrial: true, error: en
      ? `Your free ${TRIAL_DAYS}-day trial hasn't started yet. Start it now ${chat ? 'to talk with your Companion' : 'for your daily reading'}.`
      : `Je gratis proefperiode van ${TRIAL_DAYS} dagen is nog niet gestart. Start hem nu ${chat ? 'om met je Companion te praten' : 'voor je dagelijkse duiding'}.` };
  return { subscribe: true, error: chat
    ? (en ? 'Your 11-day trial has ended. Subscribe (€3.69/month) to keep talking with your Companion.'
          : 'Je proefperiode van 11 dagen is voorbij. Neem het abonnement (€3,69/mnd) om verder te praten met je Companion.')
    : (en ? 'Your 11-day trial has ended. Subscribe (€3.69/month) for your daily reading.'
          : 'Je proefperiode van 11 dagen is voorbij. Neem het abonnement (€3,69/mnd) voor je dagelijkse duiding.') };
}

// "Start je elf dagen": zet de startdatum van de proef, één keer per account.
app.post('/api/trial/start', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  if (!trialStartedAt(user)) { user.trial_started_at = new Date().toISOString(); await saveDB(db); }
  res.json({ ok: true, trialDaysLeft: trialDaysLeft(user) });
});

app.post('/api/subscription/checkout', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  if (!stripeConfigured()) return res.status(501).json({ error: 'Stripe nog niet ingesteld (STRIPE_SECRET_KEY).' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  if (subIsActive(await userSubscription(db, user)))
    return res.status(400).json({ error: 'Je hebt al een lopend abonnement.' });
  const session = await createSubscriptionCheckout({ email: user.email, userId: user.id, baseUrl: SITE_URL, returnPath: req.body?.return });
  // Sessie bewaren: sluit de klant het tabblad vóór de terugkeer, dan kan
  // lib/followup.js de betaling alsnog bij Stripe terugvinden (geen webhook).
  user.sub_checkout = session.id;
  await saveDB(db);
  res.json({ url: session.url });
});

// Terug van Stripe (success_url bevat ?sub_session=…): sessie verifiëren en
// het abonnement aan het account koppelen.
app.post('/api/subscription/confirm', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const sid = String(req.body?.session_id || '').trim();
  if (!sid) return res.status(400).json({ error: 'session_id verplicht' });
  const s = await stripeReq('GET', `/checkout/sessions/${encodeURIComponent(sid)}`);
  if (s.mode !== 'subscription' || !s.subscription || String(s.client_reference_id) !== String(req.auth.userId))
    return res.status(400).json({ error: 'Deze betaalsessie hoort niet bij dit account.' });
  const sub = await stripeReq('GET', `/subscriptions/${s.subscription}`);
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user) return res.status(401).json({ error: 'Gebruiker niet gevonden' });
  user.subscription = summarizeSub(sub);
  user.sub_checkout = null;
  await saveDB(db);
  res.json({ ok: true, active: subIsActive(user.subscription) });
});

app.get('/api/subscription/status', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  const sub = user ? await userSubscription(db, user) : null;
  const acc = await accessState(db, req);
  res.json({
    active: subIsActive(sub) || await hasSubscriptionAccess(db, req),
    status: sub?.status || null,
    cancelAtPeriodEnd: !!sub?.cancel_at_period_end,
    currentPeriodEnd: sub?.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null,
    configured: stripeConfigured(),
    trial: acc.trial,
    trialDaysLeft: acc.trialDaysLeft,
    trialAvailable: acc.trialAvailable,
    paid: acc.paid,
  });
});

app.post('/api/subscription/cancel', async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Niet ingelogd' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user?.subscription?.id) return res.status(400).json({ error: 'Geen lopend abonnement' });
  const sub = await cancelSubscription(user.subscription.id);
  user.subscription = summarizeSub(sub);
  await saveDB(db);
  res.json({ ok: true, cancelAtPeriodEnd: true, currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null });
});

// ── Intake concept (tussentijds opslaan) ─────────────────────────────────────
// Slaat een half ingevulde vragenlijst op in het account. Zonder account wordt
// er één aangemaakt (met mail + inloggegevens). Een bestaand e-mailadres van
// iemand die níét is ingelogd wordt geweigerd: anders zou je andermans account
// kunnen vullen of overnemen.
// Telefoon → kaal internationaal formaat voor WhatsApp (Meta wil geen + of spaties).
// NL-centrisch: leidende 0 wordt 31. ponytail: enkel NL/E.164, uitbreiden zodra nodig.
function normalizePhone(raw) {
  if (!raw) return null;
  // 06…, +31 6…, 0031 6… en +31 06… worden allemaal 316…; ander land via +/00.
  let d = String(raw).replace(/[^\d]/g, '').replace(/^00/, '');
  if (d.startsWith('0')) d = '31' + d.slice(1);
  d = d.replace(/^310/, '31');
  return d.length >= 10 ? d : null;
}

app.post('/api/intake/draft', async (req, res) => {
  const data = req.body || {};
  const db   = await loadDB();
  const mailLang = (data.language === 'en' || data.blueprint_taal === 'en') ? 'en' : 'nl';

  // Zelfde poort als insturen: zonder betaling/code geen concept (en dus geen account).
  const access = await intakeAccess(req, db, { sessionId: data.stripe_session_id || null, code: data.gift_code || null });
  if (!access.ok) return res.status(402).json({ error: 'payment_required', payLink: INTAKE_PAY_LINK });

  let user = req.auth ? db.users.find(u => u.id === req.auth.userId) : null;
  let tempPassword = null;
  if (!user) {
    const email = (data.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ error: 'invalid_email' });
    const existing = db.users.find(u => u.email.toLowerCase() === email);
    if (existing) return res.status(409).json({ error: 'account_exists' });
    tempPassword = crypto.randomBytes(4).toString('hex');
    const clientName = `${data.voornaam || ''} ${data.achternaam || ''}`.trim();
    user = {
      id: db.nextUserId++, email,
      password: bcrypt.hashSync(tempPassword, 10),
      name: clientName || email, created_at: new Date().toISOString(),
    };
    db.users.push(user);
    console.log(`Nieuw account via concept-opslag: ${user.email}`);
  }

  const draftPhone = normalizePhone(data.telefoon || data.phone);
  if (draftPhone) user.phone = draftPhone;
  // access: waarmee dit concept is betaald; blijft staan als een latere opslag er geen meer meestuurt.
  const paidBy = (access.sid || access.code) ? { sid: access.sid || null, code: access.code || null, book: !!access.book } : user.intake_draft?.access;
  user.intake_draft = { data, updated_at: new Date().toISOString(), ...(paidBy ? { access: paidBy } : {}) };
  await saveDB(db);

  if (tempPassword) {
    await sendDraftEmail({ to: user.email, name: user.name, tempPassword, lang: mailLang })
      .catch(err => console.error('concept-mail mislukt:', err.message));
    setAuthCookie(res, { userId: user.id, email: user.email, name: user.name });
  }
  res.json({ ok: true, newAccount: !!tempPassword });
});

// Opgeslagen concept ophalen (alleen je eigen account)
app.get('/api/intake/draft', async (req, res) => {
  if (!req.auth) return res.json({ exists: false });
  const db   = await loadDB();
  const user = db.users.find(u => u.id === req.auth.userId);
  if (!user || !user.intake_draft) return res.json({ exists: false });
  res.json({ exists: true, data: user.intake_draft.data, updatedAt: user.intake_draft.updated_at });
});

// ── Intake submit ─────────────────────────────────────────────────────────────
app.post('/api/intake/submit', async (req, res) => {
  const data = req.body;
  if (!data.email || !data.geboortedatum) return res.status(400).json({ error: 'Email en geboortedatum zijn verplicht' });

  const db         = await loadDB();

  // Betaalpoort: alleen met geverifieerde betaling of cadeaucode (zie intakeAccess).
  const access = await intakeAccess(req, db, { sessionId: data.stripe_session_id || null, code: data.gift_code || null });
  if (!access.ok) return res.status(402).json({ error: 'Deze aanvraag vereist eerst een betaling.', payLink: INTAKE_PAY_LINK });
  const bookAddress = access.book ? require('../../lib/printenbind').parseAddress(data) : null;
  if (access.book && !bookAddress) return res.status(400).json({ error: 'Vul het volledige bezorgadres in.' });
  const clientName = `${data.voornaam || ''} ${data.achternaam || ''}`.trim();
  let user         = db.users.find(u => u.email.toLowerCase() === data.email.trim().toLowerCase());
  let tempPassword = null;

  if (!user) {
    tempPassword = crypto.randomBytes(4).toString('hex');
    user = {
      id: db.nextUserId++, email: data.email.trim().toLowerCase(),
      password: bcrypt.hashSync(tempPassword, 10), name: clientName || data.email,
      created_at: new Date().toISOString()
    };
    db.users.push(user);
    console.log(`Nieuw account: ${user.email}`);
  }

  const submitPhone = normalizePhone(data.telefoon || data.phone);
  if (submitPhone) user.phone = submitPhone;

  const orderId = `ORD-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const order = {
    id: orderId, user_id: user.id, type: 'personal', status: 'processing',
    view_token: crypto.randomBytes(16).toString('hex'),
    client_name: clientName, birth_date: data.geboortedatum,
    birth_time: data.geboortetijd || null,
    birth_location: data.geboorteplaats_volledig || data.geboorteplaats || null,
    birth_lat: parseFloat(data.geboorte_lat) || null, birth_lng: parseFloat(data.geboorte_lng) || null,
    birth_tz: data.geboorte_tz || null,
    full_birth_name: data.geboortenaam || clientName,
    blueprint_language: data.blueprint_taal || 'nl',
    intake_data: JSON.stringify(data), created_at: new Date().toISOString(),
    completed_at: null, blueprint_url: null,
    alignment_score: null, astro_score: null, numerology_score: null,
    soul_direction_score: null, personal_year_score: null
  };
  // Boek: na de generatie gaat de order automatisch naar Print&Bind (worker-callback).
  if (bookAddress) {
    order.book = { address: bookAddress, status: 'waiting' };
    // Gekozen boeken (A5/A4, hard/soft) staan in de metadata van de Stripe-sessie waarmee is betaald.
    const books = access.sid && stripeConfigured()
      ? parseBooks((await stripeReq('GET', `/checkout/sessions/${encodeURIComponent(access.sid)}`).catch(() => null))?.metadata?.books) || [] : [];
    if (books.length) order.book.books = bookKeys(books);
  }
  db.orders.push(order);
  // Concept opruimen: het formulier is nu definitief ingestuurd
  if (user.intake_draft) user.intake_draft = null;
  // Heractivering verbruiken: één nieuwe intake per toekenning.
  if (access.grantUserId) {
    const gu = db.users.find(u => u.id === access.grantUserId);
    if (gu) gu.intake_grant = false;
  }
  // Betaling/cadeaucode verzilveren: één intake per betaling.
  if (access.sid) {
    db.usedCheckoutSessions = db.usedCheckoutSessions || [];
    db.usedCheckoutSessions.push(access.sid);
  }
  // Cadeau (nieuwe flow): order aan het cadeau koppelen; de ontvanger hoort pas
  // op de verzenddatum iets (lib/gift.js), dus hier geen mail/login/Enormail voor hem.
  let gift = null;
  if (access.code) {
    const g = (db.giftCodes || []).find(c => c.code === access.code);
    if (!g) { await cardCodes.redeemCard(access.code, orderId); order.card_code = access.code; } // bon uit de eigen opslag
    if (g) {
      g.redeemed_at = new Date().toISOString(); g.redeemed_order = orderId;
      if (g.status === 'card') order.card_code = g.code; // cadeaubon uit de winkel
      if (g.status === 'awaiting_intake') {
        gift = g;
        g.order_id = orderId; g.recipient_email = user.email; g.recipient_name = data.voornaam || clientName || null;
        g.status = 'pending';
        order.gift_code = g.code;
        // Cadeau met boek: Stripe-verzendadres → Print&Bind-adres; boek gaat na generatie automatisch in bestelling.
        if (g.format === 'book' && g.shipping) {
          const addr = giftShippingToBookAddress(g.shipping);
          if (addr) order.book = { address: addr, status: 'waiting', ...(g.books ? { books: g.books } : {}) };
          else console.error(`cadeau ${g.code}: verzendadres niet bruikbaar voor Print&Bind`, g.shipping);
        }
      }
    }
  }
  await saveDB(db);

  const mailLang = (order.blueprint_language === 'en') ? 'en' : 'nl';
  if (gift) {
    const sender = giftLib.giftSender(db, gift);
    if (sender.email) {
      await sendGiftConfirmationEmail({ to: sender.email, senderName: sender.name, recipientEmail: user.email, sendDate: giftIsDue(gift.send_date) ? 'now' : gift.send_date, book: !!order.book, lang: gift.lang || mailLang })
        .catch(e => console.error('cadeau-bevestiging mislukt:', e.message));
    }
  } else {
    // Koper in Enormail zetten. Met await: een losse call bevriest in een Netlify-
    // function zodra de response weg is. Een fout mag de intake niet breken.
    await addBuyerToEnormail({ name: user.name, email: user.email, birthday: order.birth_date })
      .catch(err => console.error('enormail-koper mislukt:', err.message));

    // Mail 1: bevestiging; inloggegevens volgen pas in de klaar-mail
    await sendAccountEmail({ to: user.email, name: clientName || user.name, lang: mailLang, card: !!order.card_code }).catch(err => console.error('account-mail mislukt:', err.message));
  }

  // Admin-notificatie: nieuwe aanvraag binnengekomen
  await sendNewOrderEmail({
    orderId, clientName, email: user.email,
    birthDate: order.birth_date, birthLocation: order.birth_location,
    language: order.blueprint_language,
  }).catch(err => console.error('nieuwe-aanvraag-mail mislukt:', err.message));

  // Automatisch de generatie starten (background function, kan uren-melding tonen)
  await triggerGeneration(orderId, order).catch(err => console.error('generatie-trigger mislukt:', err.message));

  // Auto-login (niet bij een cadeau: de koper blijft zichzelf, niet de ontvanger)
  if (!gift) setAuthCookie(res, { userId: user.id, email: user.email, name: user.name });

  res.json({
    success: true, orderId, gift: !!gift, book: !!bookAddress,
    message: 'Blueprint wordt samengesteld — inloggegevens volgen in de klaar-mail'
  });
});

// ── Blueprint serve (via Netlify Blobs) ───────────────────────────────────────
// Alleen de eigenaar (of admin) mag de blueprint zien.
async function authorizedOrder(req, idOrToken) {
  if (!req.auth) return null;
  const db = await loadDB();
  // Resolve op onraadbaar view_token (nieuw) óf op het volgnummer (oude links).
  const order = db.orders.find(o => o.view_token === idOrToken || o.id === idOrToken);
  if (!order) return null;
  if (!req.auth.isAdmin && order.user_id !== req.auth.userId) return null;
  return order;
}

app.get('/szinn-portal/blueprints/:filename', async (req, res) => {
  const orderId = req.params.filename.replace(/\.html$/, '');
  const order = await authorizedOrder(req, orderId);
  if (!order) return res.status(403).send('<h1>Geen toegang</h1><p>Log in op je dashboard om je blueprint te bekijken.</p>');
  // Kit v4: de opgeleverde Blueprint is de PDF zelf (masterprompt 7.3/10), die op de worker staat.
  if (order.pipeline === 'kit-v4' && order.status === 'completed') {
    return res.redirect(302, require('../../lib/kit-worker').signedFileUrl(order.id, 'digitaal'));
  }

  const lang = req.query.lang === 'en' ? 'en' : 'nl';
  const store = blueprintStore();
  // Nieuwe pipeline: taalvarianten; oude admin-workflow: kale orderId-key
  const html = (await store.get(`${orderId}.${lang}.html`))
            || (lang === 'en' ? await store.get(`${orderId}.nl.html`) : null)
            || (await store.get(orderId));
  if (html) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Oudere blueprints zijn gerenderd vóór het burgermenu bestond; upgradeNav
    // zet het er alsnog in zodat de navigatie op mobiel niet buiten beeld loopt.
    return res.send(upgradeNav(html));
  }
  res.status(404).send('<h1>Blueprint niet gevonden</h1>');
});

// Een blueprint renderen duurt ruim langer dan de 10 seconden die een gewone
// Netlify-function krijgt. Daarom doet de background function het werk en
// serveert deze route alleen de klaargezette PDF; ontbreekt die, dan zet hij de
// job in gang en antwoordt 202 zodat de viewer kan blijven pollen.
async function triggerPdf(orderId, lang) {
  const base = process.env.URL || process.env.DEPLOY_URL;
  if (!base) return false;
  const res = await fetch(`${base}/.netlify/functions/blueprint-pdf-background`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, lang, secret: TRIGGER_SECRET }),
  });
  console.log(`PDF-generatie getriggerd voor ${orderId} (${lang}): HTTP ${res.status}`);
  return res.status >= 200 && res.status < 300;
}

app.get('/api/orders/:id/pdf', async (req, res) => {
  const order = await authorizedOrder(req, req.params.id);
  if (!order) return res.status(403).json({ error: 'Geen toegang' });
  if (order.pipeline === 'kit-v4' && order.status === 'completed') {
    // ?soort= kiest een v7-editie; alleen wat de order heeft, anders de A4 Digitaal.
    const kit = require('../../lib/kit-worker');
    const soort = kit.editionsOf(order).includes(req.query.soort) ? req.query.soort : 'digitaal';
    return res.redirect(302, kit.signedFileUrl(order.id, soort));
  }
  const lang  = req.query.lang === 'en' ? 'en' : 'nl';
  const store = blueprintStore();
  const name  = (order.client_name || order.id).replace(/[^\w\-]+/g, '-');

  // ?refresh=1 gooit een verouderde PDF weg (bijv. na een nieuwe render van de
  // blueprint) zodat de achtergrondjob hem opnieuw maakt.
  if (req.query.refresh) {
    await store.delete(`${order.id}.${lang}.pdf`).catch(() => {});
    await store.delete(`${order.id}.${lang}.pdf.job`).catch(() => {});
  }

  // 1) Klaargezette PDF (pipeline of een eerdere achtergrondjob)
  const pregen = await store.get(`${order.id}.${lang}.pdf`, { type: 'arrayBuffer' });
  if (pregen) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="SZINN-Blueprint-${name}.pdf"`);
    return res.send(Buffer.from(pregen));
  }

  const html = (await store.get(`${order.id}.${lang}.html`))
            || (lang === 'en' ? await store.get(`${order.id}.nl.html`) : null)
            || (await store.get(order.id));
  if (!html) return res.status(404).json({ error: 'Blueprint nog niet beschikbaar' });

  // 2) Lokaal (netlify dev, geen site-URL): gewoon direct renderen.
  const jobKey = `${order.id}.${lang}.pdf.job`;
  if (!process.env.URL && !process.env.DEPLOY_URL) {
    try {
      const { generatePDF } = require('../../lib/pdf');
      const pdf = await generatePDF(upgradeNav(html));
      try { await store.set(`${order.id}.${lang}.pdf`, pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength)); } catch {}
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="SZINN-Blueprint-${name}.pdf"`);
      return res.send(pdf);
    } catch (err) {
      console.error('Directe PDF mislukt:', err.message);
      return res.status(500).json({ error: `De PDF kon niet worden gemaakt: ${err.message}` });
    }
  }

  // 3) Achtergrondjob: lopend, mislukt of nog te starten
  const job = await store.get(jobKey, { type: 'json' }).catch(() => null);
  if (job && job.error) {
    await store.delete(jobKey).catch(() => {});
    return res.status(500).json({ error: `De PDF kon niet worden gemaakt: ${job.error}` });
  }
  // Een job die er 5 minuten over doet is vastgelopen; dan opnieuw starten.
  const running = job && (Date.now() - Date.parse(job.started)) < 5 * 60 * 1000;
  if (!running) {
    await store.setJSON(jobKey, { started: new Date().toISOString() }).catch(() => {});
    try { await triggerPdf(order.id, lang); } catch (err) { console.error('PDF-trigger mislukt:', err.message); }
  }
  res.status(202).json({ status: 'generating' });
});

// Het overzichtsblad (A4/A3/A2) uit de journey. Zelfde opzet als de PDF hierboven:
// klaarstaande blob serveren, anders de achtergrondjob starten. De knop opent
// een nieuw tabblad, dus terwijl hij rendert krijgt de klant een wachtpagina die
// zichzelf ververst tot de PDF er is.
app.get('/api/orders/:id/overview', async (req, res) => {
  const order = await authorizedOrder(req, req.params.id);
  if (!order) return res.status(403).send('<h1>Geen toegang</h1><p>Log in op je dashboard om je overzicht te openen.</p>');
  const { overviewHTML, overviewKey, SIZES } = require('../../lib/overview');
  const size = SIZES[req.query.size] ? req.query.size : 'A4';
  const lang = req.query.lang === 'en' ? 'en' : 'nl';
  const en = lang === 'en';
  const store = blueprintStore();
  const textsAll = await store.get(`${order.id}.texts.json`, { type: 'json' }).catch(() => null);
  // format=html: het blad zelf, voor het voorbeeldvel in de journey (geen PDF nodig)
  if (req.query.format === 'html') {
    const { buildContext } = require('../../lib/pipeline');
    return res.type('html').send(overviewHTML(buildContext(order), textsAll ? (textsAll[lang] || textsAll.nl) : null, { lang, size }));
  }
  const key = overviewKey(order.id, lang, size, textsAll);
  const file = `SZINN-${en ? 'overview' : 'overzicht'}-${size}-${lang}.pdf`;
  const sendPdf = buf => {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${file}"`);
    res.send(Buffer.from(buf));
  };
  const page = (titel, tekst, refresh) => res.status(refresh ? 202 : 500).send(
    `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    (refresh ? '<meta http-equiv="refresh" content="4">' : '') +
    `<title>SZINN</title><style>body{font-family:Georgia,serif;background:#16120E;color:#F3EAD8;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px}p{color:#B9AC97;font-size:17px}</style></head>` +
    `<body><div><h1 style="font-weight:400">${titel}</h1><p>${tekst}</p></div></body></html>`);

  const pregen = await store.get(key, { type: 'arrayBuffer' });
  if (pregen) return sendPdf(pregen);

  // Lokaal (netlify dev, geen site-URL): direct renderen.
  if (!process.env.URL && !process.env.DEPLOY_URL) {
    try {
      const { buildContext } = require('../../lib/pipeline');
      const { generatePDF } = require('../../lib/pdf');
      const texts = textsAll ? (textsAll[lang] || textsAll.nl) : null;
      const pdf = await generatePDF(overviewHTML(buildContext(order), texts, { lang, size }), { cssPage: true });
      try { await store.set(key, pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength)); } catch {}
      return sendPdf(pdf);
    } catch (err) {
      console.error('Overzichtsblad mislukt:', err.message);
      return page(en ? 'Something went wrong' : 'Er ging iets mis', String(err.message).replace(/[<>&]/g, ''), false);
    }
  }

  const jobKey = `${key}.job`;
  const job = await store.get(jobKey, { type: 'json' }).catch(() => null);
  if (job && job.error) {
    await store.delete(jobKey).catch(() => {});
    return page(en ? 'Something went wrong' : 'Er ging iets mis',
      en ? 'Your overview could not be made. Try again in a moment or let us know via szinn.ai.'
         : 'Je overzicht kon niet worden gemaakt. Probeer het zo nog eens of laat het weten via szinn.ai.', false);
  }
  const running = job && (Date.now() - Date.parse(job.started)) < 5 * 60 * 1000;
  if (!running) {
    await store.setJSON(jobKey, { started: new Date().toISOString() }).catch(() => {});
    try {
      const base = process.env.URL || process.env.DEPLOY_URL;
      const r = await fetch(`${base}/.netlify/functions/blueprint-pdf-background`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, lang, overview: size, secret: TRIGGER_SECRET }),
      });
      console.log(`Overzichtsblad getriggerd voor ${order.id} (${lang} ${size}): HTTP ${r.status}`);
    } catch (err) { console.error('Overzichtsblad-trigger mislukt:', err.message); }
  }
  page(en ? 'Your overview is being made' : 'Je overzicht wordt gemaakt',
    en ? `Your ${size} sheet opens here by itself in a few seconds.` : `Je ${size}-blad opent hier vanzelf, over een paar tellen.`, true);
});

// ── Admin ─────────────────────────────────────────────────────────────────────
app.post('/api/admin/login', async (req, res) => {
  const { email, password } = req.body || {};
  const db = await loadDB();
  if (ensureAdminUser(db)) await saveDB(db);

  // De env var ADMIN_PASSWORD is leidend: als die is ingesteld en afwijkt van
  // de opgeslagen hash (bijv. account eerder aangemaakt met het standaard-
  // wachtwoord), wordt de hash bijgewerkt en vervalt het oude wachtwoord.
  if (process.env.ADMIN_PASSWORD) {
    const adminUser = db.users.find(u => u.is_admin && u.email.toLowerCase() === ADMIN_EMAIL);
    if (adminUser && !bcrypt.compareSync(ADMIN_PASSWORD, adminUser.password)) {
      adminUser.password = bcrypt.hashSync(ADMIN_PASSWORD, 10);
      await saveDB(db);
      console.log('Admin-wachtwoord gesynchroniseerd met ADMIN_PASSWORD env var');
    }
  }

  // Inloggen met e-mailadres + wachtwoord tegen het admin-account in de database.
  if (email) {
    const admin = db.users.find(u => u.is_admin && u.email.toLowerCase() === String(email).trim().toLowerCase());
    if (admin && bcrypt.compareSync(password || '', admin.password)) {
      setAuthCookie(res, { isAdmin: true, userId: admin.id, email: admin.email, name: admin.name });
      return res.json({ ok: true });
    }
    return res.status(401).json({ error: 'Onjuist e-mailadres of wachtwoord' });
  }

  // Achterwaarts compatibel: alleen het gedeelde wachtwoord (env ADMIN_PASSWORD).
  if (password === ADMIN_PASSWORD) {
    setAuthCookie(res, { isAdmin: true, userId: 0, email: ADMIN_EMAIL, name: 'Admin' });
    return res.json({ ok: true });
  }
  res.status(401).json({ error: 'Onjuist wachtwoord' });
});

app.post('/api/admin/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

app.get('/api/admin/orders', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  await failStuckOrders(db.orders);
  const orders = db.orders.map(o => {
    const user = db.users.find(u => u.id === o.user_id);
    const g = giftLib.giftFor(db, o);
    return { ...o, email: user?.email, user_name: user?.name, gift_format: g?.format || null, gift_shipping: g?.shipping || null, gift_send_date: g?.send_date || null };
  }).sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
  res.json(orders);
});

// Feedback-inzendingen (nieuwste eerst) voor het admin-dashboard.
app.get('/api/admin/feedback', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  res.json((db.feedback || []).slice().sort((a, b) => b.id - a.id).slice(0, 500));
});

// Generatie (opnieuw) starten voor een order — bijv. na een 'failed'
// ── Prompt-instellingen: aanscherping voor alle volgende generaties ─────────
app.get('/api/admin/prompt-settings', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  const { SYSTEM } = require('../../lib/ai-texts');
  res.json({
    addendum: (db.settings && db.settings.promptAddendum) || '',
    updatedAt: (db.settings && db.settings.promptAddendumUpdatedAt) || null,
    basePrompt: SYSTEM,
  });
});

app.post('/api/admin/prompt-settings', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const addendum = String(req.body?.addendum || '').slice(0, 8000);
  const db = await loadDB();
  db.settings = {
    ...(db.settings || {}),
    promptAddendum: addendum,
    promptAddendumUpdatedAt: new Date().toISOString(),
  };
  await saveDB(db);
  res.json({ ok: true, length: addendum.length });
});

app.post('/api/admin/regenerate/:orderId', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  const order = db.orders.find(o => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Aanvraag niet gevonden' });
  order.status = 'processing';
  order.generation_started_at = new Date().toISOString();
  order.generation_error = null;
  await saveDB(db);
  const ok = await triggerGeneration(order.id, order);
  res.json({ ok, orderId: order.id });
});

// ── Blueprint-worker (kit v4) ────────────────────────────────────────────────
// De worker meldt hier het resultaat van een generatie. Bij succes staan de
// PDF's op de worker; hier worden alleen de dashboard-teksten en de status bewaard.
app.post('/api/internal/blueprint-result', async (req, res) => {
  const kit = require('../../lib/kit-worker');
  const { orderId, ok, error, hold, texts, mail, rondes, pages, files, secret } = req.body || {};
  // Geldig met het gedeelde geheim óf met het order-token uit de callback-URL (alleen voor díe order).
  if (!kit.validCallbackSecret(secret) && !(req.query.o === orderId && kit.validCallbackToken(orderId, req.query.t)))
    return res.status(403).json({ error: 'forbidden' });
  const lang = req.body?.lang === 'en' ? 'en' : 'nl';
  if (ok) {
    // Eigen blob per order: gaat de statuswijziging hieronder toch verloren, dan herstelt failStuckOrders hieruit.
    await blueprintStore().setJSON(`${orderId}.texts.json`, {
      orderId, generatedAt: new Date().toISOString(), model: 'kit-v4', [lang]: texts, mail: mail || '', pages: pages || null, files: files || null,
    });
    if (!await completeKitOrder({ orderId, lang, mail, pages, files })) return res.status(404).json({ error: 'order niet gevonden' });
    console.log(`${orderId}: kit-v4 opgeleverd (${rondes} ronde(s), 3× audit OK)`);
    return res.json({ ok: true });
  }
  const found = await updateDB(db => {
    const order = db.orders.find(o => o.id === orderId);
    if (!order) return null;
    order.status = 'failed';
    order.generation_error = String(error || 'onbekende fout').slice(0, 2000);
    return { ...order };
  });
  if (!found) return res.status(404).json({ error: 'order niet gevonden' });
  const { sendAdminAlert } = require('../../lib/email');
  await sendAdminAlert({ orderId, error: found.generation_error, attempts: hold ? 'tegengehouden vóór generatie' : 'kit v4, 4 rondes' })
    .catch(e => console.error('admin-alert mislukt:', e.message));
  res.json({ ok: true });
});

// Order op 'completed' + boek naar Print&Bind + klaar-mail (met vers wachtwoord).
// print=false bij herstel: de oorspronkelijke callback heeft het boek al geplaatst.
async function completeKitOrder({ orderId, lang, mail, pages, files }, { print = true } = {}) {
  const found = await updateDB(db => {
    const order = db.orders.find(o => o.id === orderId);
    if (!order) return null;
    order.status = 'completed';
    order.completed_at = new Date().toISOString();
    order.blueprint_url = `/szinn-portal/blueprints/${orderId}.html`;
    order.blueprint_languages = [lang];
    order.pdf_available = true;
    order.generation_error = null;
    order.pipeline = 'kit-v4';
    order.ready_mail_personal = mail || '';
    // Welke bestanden de worker opleverde (v7: vier edities). Zonder lijst blijft de oude stand staan.
    if (Array.isArray(files)) order.kit_files = files.filter(f => require('../../lib/kit-worker').SOORTEN.includes(f));
    if (order.book && pages) order.book.pages = pages;
    const u = db.users.find(u => u.id === order.user_id);
    // Cadeau: klaar-mail (met inloggegevens) pas op de verzenddatum (process-gifts).
    const g = giftLib.giftFor(db, order);
    const giftWait = !!(g && !giftLib.isDue(g.send_date));
    // Vers wachtwoord in de klaar-mail (zelfde als "wachtwoord vergeten"); admin via ADMIN_PASSWORD.
    const password = giftWait ? '' : giftLib.freshPassword(u);
    if (g && !giftWait) { g.status = 'sent'; g.sent_at = new Date().toISOString(); }
    return { order: { ...order }, user: u, password, giftWait, giftDate: g?.send_date, gift: giftLib.giftInfo(db, g) };
  });
  if (!found) return false;
  const { order, user, password, giftWait, giftDate, gift } = found;
  // Boek: eenmalig naar Print&Bind; een her-generatie drukt niet opnieuw (file_attached).
  if (print && order.book && !order.book.file_attached) {
    await triggerBookPrint(order, user?.email).catch(e => console.error('boek-trigger mislukt:', e.message));
  }
  // Coaching Guide alvast maken uit de verse Blueprint (background function, zie guide-background.js).
  await triggerGuide(orderId).catch(e => console.error('gids-trigger mislukt:', e.message));
  if (giftWait) console.log(`${orderId}: cadeau, klaar-mail wacht tot ${giftDate}`);
  else if (user) {
    const { sendReadyEmail } = require('../../lib/email');
    await sendReadyEmail({ to: user.email, name: order.client_name || user.name, orderId, lang, personal: mail, password, gift, editions: require('../../lib/kit-worker').editionsOf(order) })
      .catch(e => console.error('klaar-mail mislukt:', e.message));
  }
  return true;
}

// Klaar-mail opnieuw sturen (bv. nadat Resend faalde). Zet een vers wachtwoord,
// want het vorige stond alleen in de mail die niet aankwam. Fout gaat terug naar admin.
// Coaching Guide (opnieuw) laten maken voor een klare order, bv. voor klanten van vóór de automatische gids.
app.post('/api/admin/order/:id/guide', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const order = (await loadDB()).orders.find(o => o.id === req.params.id);
  if (!order || order.status !== 'completed') return res.status(400).json({ error: 'Geen klare Blueprint' });
  res.json({ ok: await triggerGuide(order.id) });
});

// Boek opnieuw naar Print&Bind (na een fout, bv. adres afgekeurd: eerst in de db corrigeren).
app.post('/api/admin/order/:id/print', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order?.book || order.status !== 'completed') return res.status(400).json({ error: 'Geen klaar boek' });
  if (order.book.file_attached) return res.status(409).json({ error: `Al geplaatst met PDF (Print&Bind #${order.book.pb_order_id})` });
  const u = db.users.find(u => u.id === order.user_id);
  res.json({ ok: await triggerBookPrint(order, u?.email) });
});

app.post('/api/admin/order/:id/resend-ready', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const { sendReadyEmail } = require('../../lib/email');
  const found = await updateDB(db => {
    const order = db.orders.find(o => o.id === req.params.id);
    const u = order && db.users.find(u => u.id === order.user_id);
    if (!order || order.status !== 'completed' || !u) return null;
    let password = '';
    if (!u.is_admin) {
      password = crypto.randomBytes(5).toString('hex');
      u.password = bcrypt.hashSync(password, 10);
    }
    return { order: { ...order }, user: u, password };
  });
  if (!found) return res.status(404).json({ error: 'Geen voltooide order met account' });
  const { order, user, password } = found;
  try {
    const r = await sendReadyEmail({
      to: user.email, name: order.client_name || user.name, orderId: order.id,
      lang: order.blueprint_language === 'en' ? 'en' : 'nl', personal: order.ready_mail_personal || '', password,
      editions: require('../../lib/kit-worker').editionsOf(order),
    });
    if (r?.skipped) return res.status(500).json({ error: 'Geen RESEND_API_KEY ingesteld' });
    res.json({ ok: true, to: user.email, id: r?.id });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

// Drukbestanden en auditrapport (Print&Bind) — alleen admin.
app.get('/api/admin/order/:id/file/:soort', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  if (!require('../../lib/kit-worker').SOORTEN.includes(req.params.soort)) return res.status(400).json({ error: 'Onbekend bestand' });
  const db = await loadDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order || order.pipeline !== 'kit-v4') return res.status(404).json({ error: 'Geen kit-Blueprint voor deze order' });
  res.redirect(302, require('../../lib/kit-worker').signedFileUrl(order.id, req.params.soort, 600));
});

// Omslag opnieuw bouwen met de echte rugbreedte die Print&Bind bij het uploaden toont.
app.post('/api/admin/order/:id/spine', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const mm = parseFloat(String(req.body?.mm || '').replace(',', '.'));
  if (!(mm >= 1 && mm <= 60)) return res.status(400).json({ error: 'Rugbreedte in mm (1–60)' });
  try {
    await require('../../lib/kit-worker').setSpine(req.params.id, mm);
    res.json({ ok: true, mm });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/admin/prompt/:orderId', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db    = await loadDB();
  const order = db.orders.find(o => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Aanvraag niet gevonden' });
  if (!order.intake_data) return res.status(400).json({ error: 'Geen intake-data voor deze aanvraag' });

  try {
    const intake = JSON.parse(order.intake_data);
    const lat    = order.birth_lat || parseFloat(intake.geboorte_lat) || 52.37;
    const lng    = order.birth_lng || parseFloat(intake.geboorte_lng) || 4.9;
    let tzOffset = 1;
    if (order.birth_tz) {
      try {
        const fmt   = new Intl.DateTimeFormat('nl', { timeZone: order.birth_tz, timeZoneName: 'shortOffset' });
        const parts = fmt.formatToParts(new Date(`${order.birth_date}T12:00:00`));
        const off   = parts.find(p => p.type === 'timeZoneName')?.value || 'GMT+1';
        const m     = off.match(/GMT([+-]\d+)/);
        if (m) tzOffset = parseInt(m[1]);
      } catch {}
    }

    const { calcBirthChart }             = require('../../lib/astro');
    const { calcAll }                    = require('../../lib/numerology');
    const { buildFullPromptForClaudeAI, generateBirthChartSVG } = require('../../lib/generate-blueprint');

    const chart      = calcBirthChart(order.birth_date, order.birth_time, lat, lng, tzOffset);
    const numData    = calcAll(order.full_birth_name || order.client_name, order.birth_date);
    const svgContent = generateBirthChartSVG(chart);
    const fullPrompt = buildFullPromptForClaudeAI(intake, chart, numData);

    res.json({ prompt: fullPrompt, svg: svgContent, orderId: order.id, clientName: order.client_name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/save-blueprint', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const { orderId, html } = req.body;
  if (!orderId || !html) return res.status(400).json({ error: 'orderId en html verplicht' });

  const db    = await loadDB();
  const order = db.orders.find(o => o.id === orderId);
  if (!order) return res.status(404).json({ error: 'Aanvraag niet gevonden' });

  let cleanHtml = html.replace(/^```(?:html)?\n?/i, '').replace(/\n?```\s*$/, '').trim();

  const scoresMatch = cleanHtml.match(/<!--\s*SZINN_SCORES:\s*(\{[^}]+\})\s*-->/);
  let scores = { alignment: 72, astro: 72, numerology: 72, soulDirection: 72, personalYear: 72 };
  if (scoresMatch) { try { scores = JSON.parse(scoresMatch[1]); } catch {} }

  // Inject SVG if placeholder present
  if (cleanHtml.includes('{{MANDALA_SVG}}')) {
    try {
      const intake = JSON.parse(order.intake_data || '{}');
      const lat    = order.birth_lat || parseFloat(intake.geboorte_lat) || 52.37;
      const lng    = order.birth_lng || parseFloat(intake.geboorte_lng) || 4.9;
      const { calcBirthChart }      = require('../../lib/astro');
      const { generateBirthChartSVG } = require('../../lib/generate-blueprint');
      const chart  = calcBirthChart(order.birth_date, order.birth_time, lat, lng, 1);
      cleanHtml    = cleanHtml.replace('{{MANDALA_SVG}}', `<div class="mandala-svg">${generateBirthChartSVG(chart)}</div>`);
    } catch {}
  }

  // Save HTML to Netlify Blobs
  await blueprintStore().set(orderId, cleanHtml);

  // Update order in DB
  order.status               = 'completed';
  order.completed_at         = new Date().toISOString();
  order.blueprint_url        = `/szinn-portal/blueprints/${orderId}.html`;
  order.alignment_score      = scores.alignment;
  order.astro_score          = scores.astro;
  order.numerology_score     = scores.numerology;
  order.soul_direction_score = scores.soulDirection;
  order.personal_year_score  = scores.personalYear;
  await saveDB(db);

  console.log(`Blueprint opgeslagen via admin: ${orderId}`);
  res.json({ ok: true, blueprintUrl: `/szinn-portal/blueprints/${orderId}.html` });
});

// ── Status van een aanvraag handmatig wijzigen ─────────────────────────────────
// Zo kan de beheerder een blueprint die klaar is maar nog op "In behandeling"
// staat, op "Klaar" zetten zodat de klant hem kan inzien.
app.post('/api/admin/order/:orderId/status', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const status = String(req.body?.status || '').trim();
  const ALLOWED = ['questionnaire', 'processing', 'completed', 'failed'];
  if (!ALLOWED.includes(status)) return res.status(400).json({ error: 'Onbekende status' });

  const db    = await loadDB();
  const order = db.orders.find(o => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Aanvraag niet gevonden' });

  // Op "Klaar" zetten mag alleen als er echt een blueprint klaarstaat.
  if (status === 'completed' && !order.blueprint_url) {
    return res.status(400).json({ error: 'Er staat nog geen blueprint klaar voor deze aanvraag — op "Klaar" zetten zou de klant een lege pagina tonen. Sla eerst een blueprint op.' });
  }

  order.status = status;
  if (status === 'completed' && !order.completed_at) order.completed_at = new Date().toISOString();
  if (status !== 'failed') order.generation_error = null;
  await saveDB(db);

  console.log(`Status gewijzigd via admin: ${order.id} → ${status}`);
  res.json({ ok: true, status });
});

// ── Gebruikersbeheer: dashboard-toegang + blueprint-heractivering ──────────────
app.get('/api/admin/users', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  const { hasReminderAccess } = require('./daily-whatsapp');
  const reminderGoes = (u) => {
    const ch = u.notify_channel || (u.phone ? 'whatsapp' : 'off');
    return hasReminderAccess(u) && (ch === 'email' || (ch === 'whatsapp' && !!u.phone))
      && db.orders.some(o => o.user_id === u.id && o.status === 'completed');
  };
  const users = db.users.filter(u => !u.is_admin).map(u => ({
    id: u.id, email: u.email, name: u.name, created_at: u.created_at,
    dashboard_access: u.dashboard_access || 'auto',
    intake_grant: !!u.intake_grant,
    subActive: subIsActive(u.subscription),
    trialDaysLeft: trialDaysLeft(u),
    blueprints: db.orders.filter(o => o.user_id === u.id && o.status === 'completed').length,
    // Dagelijkse reminder: kanaal zoals de 12:00-job het kiest, en of hij vandaag gaat.
    notify: u.notify_channel || (u.phone ? 'whatsapp' : 'off'), hasPhone: !!u.phone, lang: u.lang || null,
    reminder: reminderGoes(u),
    lastReminder: u.last_reminder || null,
  })).sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  res.json(users);
});

// Zet per gebruiker de dashboard-toegang ('on'/'off'/'auto') en/of de eenmalige
// gratis nieuwe intake (blueprint-heractivering) aan of uit.
app.post('/api/admin/user/:userId/access', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === Number(req.params.userId));
  if (!user) return res.status(404).json({ error: 'Gebruiker niet gevonden' });
  const { dashboard, intakeGrant } = req.body || {};
  if (dashboard !== undefined) {
    if (!['on', 'off', 'auto'].includes(dashboard))
      return res.status(400).json({ error: 'dashboard moet on, off of auto zijn' });
    user.dashboard_access = dashboard === 'auto' ? null : dashboard;
  }
  if (intakeGrant !== undefined) user.intake_grant = !!intakeGrant;
  await saveDB(db);
  res.json({ ok: true, dashboard_access: user.dashboard_access || 'auto', intake_grant: !!user.intake_grant });
});

// Wis de volledige dagboek-dag (ochtend + avond) van een gebruiker, zodat die
// de dag opnieuw kan invullen. Onomkeerbaar; daarom admin-only + exacte datum.
app.post('/api/admin/user/:userId/journal-reset', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === Number(req.params.userId));
  if (!user) return res.status(404).json({ error: 'Gebruiker niet gevonden' });
  const date = String(req.body?.date || '');
  if (!DATE_RE.test(date)) return res.status(400).json({ error: 'Ongeldige datum' });
  const removed = !!(user.journal && user.journal[date]);
  if (removed) { delete user.journal[date]; await saveDB(db); }
  res.json({ ok: true, date, removed });
});

// Volledige herstart: wis de blueprint(s) van deze gebruiker, geef een nieuwe
// gratis intake én laat de 11-daagse proef opnieuw beginnen (created_at = nu).
// Onomkeerbaar; admin-only. Blob-artefacten blijven staan maar zijn na het
// wissen van de order onbereikbaar; een nieuwe intake krijgt een nieuw order-id.
app.post('/api/admin/user/:userId/reset-intake', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const db = await loadDB();
  const user = db.users.find(u => u.id === Number(req.params.userId));
  if (!user) return res.status(404).json({ error: 'Gebruiker niet gevonden' });
  const removed = db.orders.filter(o => o.user_id === user.id).length;
  db.orders = db.orders.filter(o => o.user_id !== user.id);
  delete user.intake_draft;                     // eventueel opgeslagen concept weg
  user.intake_grant = true;                     // nieuwe intake zonder betaling
  delete user.trial_started_at;                 // proef van 11 dagen mag opnieuw starten
  user.created_at = new Date().toISOString();
  await saveDB(db);
  res.json({ ok: true, removed });
});

// Testknop: stuurt de dagelijkse reminder nú naar één account, via dezelfde
// code als de 12:00-job, en geeft de respons van Meta/Resend terug.
// Body: { email, channel?: 'whatsapp'|'email', phone?, lang? } — phone/lang alleen voor deze test.
app.post('/api/admin/test-reminder', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const { email, channel, phone, lang } = req.body || {};
  const db = await loadDB();
  const user = db.users.find(u => (u.email || '').toLowerCase() === String(email || '').toLowerCase());
  if (!user) return res.status(404).json({ error: 'Gebruiker niet gevonden' });
  const order = [...db.orders].reverse().find(o => o.user_id === user.id && o.status === 'completed');
  if (!order) return res.status(400).json({ error: 'Geen voltooide blueprint' });
  try {
    const { sendReminder } = require('./daily-whatsapp');
    res.json(await sendReminder({ ...user, ...(phone && { phone }), ...(lang && { lang }) }, order, channel));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// De hele 12:00-run nu draaien (zelfde code als de ingeplande functie).
// Body: { dryRun?: true } — dryRun laat alleen zien wie wat zou krijgen.
app.post('/api/admin/run-daily', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  res.json(await require('./daily-whatsapp').runDaily({ dryRun: !!req.body?.dryRun }));
});

// ── Opvolgmails na aankoop (lib/followup.js) ─────────────────────────────────
// De dagelijkse run nu draaien. Body: { dryRun?: true, at?: ISO-tijd } — `at` doet
// alsof het dat moment is (testen van dag 2 / dag 7 zonder te wachten).
// { testTo, step?, lang? } stuurt alleen een voorbeeldmail, zonder iets op te slaan.
app.post('/api/admin/run-followups', async (req, res) => {
  if (!req.auth?.isAdmin) return res.status(401).json({ error: 'Geen toegang' });
  const { dryRun, at, testTo, step, lang } = req.body || {};
  const fu = require('../../lib/followup');
  try {
    if (testTo) {
      const { sendFollowupEmail } = require('../../lib/email');
      return res.json(await sendFollowupEmail({ to: testTo, name: 'Test', step: step === 2 ? 2 : 1, lang: lang === 'en' ? 'en' : 'nl',
        priceCents: require('../../lib/stripe').SUB_PRICE_CENTS, stopUrl: fu.stopUrl(0) }));
    }
    const now = at ? Date.parse(at) : Date.now();
    if (Number.isNaN(now)) return res.status(400).json({ error: 'Ongeldige datum in at' });
    const db = await loadDB();
    const r = await fu.processFollowups(db, { now, dryRun: !!dryRun });
    if (r.sent || r.changed) await saveDB(db);
    res.json(r);
  } catch (err) { res.status(502).json({ error: err.message }); }
});

// Afmeldlink onderaan de opvolgmail: geen login nodig, wel een ondertekend token.
// GET toont alleen een bevestigknop (mailscanners en link-previews openen elke
// link; die mogen niemand afmelden). POST meldt af: de knop, of de afmeldknop
// van de mailclient zelf (List-Unsubscribe-Post).
app.all('/api/followup/stop', async (req, res) => {
  const { stopToken } = require('../../lib/followup');
  const db = await loadDB();
  const user = db.users.find(u => String(u.id) === String(req.query.u || ''));
  const ok = !!user && String(req.query.t || '') === stopToken(user.id);
  const done = ok && req.method === 'POST';
  if (done && !user.followup?.off) { user.followup = { ...(user.followup || {}), off: new Date().toISOString() }; await saveDB(db); }
  const en = ok && user.lang === 'en';
  const body = !ok ? '<p>Deze link is niet (meer) geldig.<br>This link is not valid.</p>'
    : done ? `<p>${en ? 'Done. You will not get any more reminders about the 30 days.' : 'Gelukt. Je krijgt geen herinnering meer over de 30 dagen.'}</p>`
    : `<p>${en ? 'No more reminders about the 30 days?' : 'Geen herinnering meer over de 30 dagen?'}</p><form method="post" action="/api/followup/stop?u=${encodeURIComponent(user.id)}&t=${stopToken(user.id)}"><button style="font:500 13px Helvetica,Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;background:#8A6B2E;color:#fff;border:0;border-radius:4px;padding:14px 26px;min-height:44px;cursor:pointer">${en ? 'Yes, stop the reminders' : 'Ja, meld mij af'}</button></form>`;
  res.status(ok ? 200 : 400).type('html').send(`<!doctype html><html lang="${en ? 'en' : 'nl'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>SZINN</title><body style="margin:0;background:#F0EBE2;font:300 17px/1.7 Helvetica,Arial,sans-serif;color:#2c2622"><main style="max-width:460px;margin:18vh auto;padding:0 24px;text-align:center"><p style="font:600 28px Georgia,serif;letter-spacing:.2em;color:#A67C3A">SZINN</p>${body}<p><a href="/" style="color:#7a5a25">szinn.ai</a></p></main></body></html>`);
});

// ── 30 dagen-coaching (lib/challenge.js) ─────────────────────────────────────
{ const ch = require('../../lib/challenge');
  ch.registerChallengeRoutes(app, { userId: req => req.auth?.userId, paid: async req => {
      const db = await loadDB();
      // Betaald maar het tabblad gesloten vóór de terugkeer van Stripe: bij het openen
      // van de app alsnog koppelen via de bewaarde checkout-sessie (geen webhook).
      const u = db.users.find(u => u.id === req.auth?.userId);
      if (u?.sub_checkout && !subIsActive(u.subscription)) {
        try { if (await require('../../lib/followup').healSubscription(u)) await saveDB(db); }
        catch (e) { console.error('abonnement nakijken mislukt:', e.message); }
      }
      return hasSubscriptionAccess(db, req);
    },
    context: companionContext, store: ch.blobsStore(),
    isAdmin: req => !!req.auth?.isAdmin, participants: async () => (await loadDB()).users }); }

// ── Foutafhandelaar ─────────────────────────────────────────────────────────────
// Vangt alle doorgestuurde fouten op (arity 4 → Express herkent dit als error-handler).
app.use((err, req, res, next) => {
  console.error('API-fout:', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Er ging iets mis op de server. Probeer het later opnieuw.' });
});

// ── Export ────────────────────────────────────────────────────────────────────
// Klassieke Lambda-handlers krijgen de Netlify Blobs-configuratie niet
// automatisch; connectLambda(event) leest die uit de request en zet hem klaar.
const { connectLambda } = require('@netlify/blobs');
// Zonder `binary` geeft serverless-http de response als UTF-8-tekst terug; een
// PDF komt er dan onherstelbaar verminkt uit (alle streams onuitpakbaar).
const serverlessHandler = serverless(app, { binary: ['application/pdf'] });
module.exports.handler = async (event, context) => {
  try { connectLambda(event); } catch (e) { console.error('connectLambda:', e.message); }
  return serverlessHandler(event, context);
};
module.exports.app = app;   // t.b.v. lokale tests; Netlify gebruikt alleen .handler
module.exports._quota = { trialDaysLeft, currentMonthKey, companionUsedAndLimit, bumpCompanionUsage, addCompanionTopup,
  TRIAL_DAYS, TRIAL_COMPANION_LIMIT, SUB_COMPANION_LIMIT };

// Zelf-check (offline, geen Blobs/Stripe): node netlify/functions/api.js
if (require.main === module) {
  const assert = require('node:assert');
  const dayMs = 86400000;
  const iso = (ms) => new Date(Date.now() - ms).toISOString();
  // Proefperiode: vers account → volle TRIAL_DAYS; verlopen → 0.
  assert.strictEqual(trialDaysLeft({ created_at: iso(0) }), 0, 'proef start pas bij klik');
  assert.strictEqual(trialDaysLeft({ created_at: iso(0), trial_started_at: iso(0) }), TRIAL_DAYS);
  assert.strictEqual(trialDaysLeft({ created_at: iso((TRIAL_DAYS + 1) * dayMs) }), 0);
  assert.strictEqual(trialDaysLeft({}), 0);
  // Companion-quota lezen: proef telt totaal, abonnement per maand (stale = reset).
  assert.deepStrictEqual(companionUsedAndLimit({ companion_usage: { trial: 2 } }, false), { used: 2, limit: TRIAL_COMPANION_LIMIT });
  assert.deepStrictEqual(companionUsedAndLimit({ companion_usage: { month: currentMonthKey(), monthCount: 5 } }, true), { used: 5, limit: SUB_COMPANION_LIMIT });
  assert.deepStrictEqual(companionUsedAndLimit({ companion_usage: { month: '1999-01', monthCount: 9 } }, true), { used: 0, limit: SUB_COMPANION_LIMIT });
  // Ophogen: proef +1 op trial; abonnement start verse maand op 1.
  const t = { companion_usage: { trial: 0, month: null, monthCount: 0 } };
  bumpCompanionUsage(t, false); assert.strictEqual(t.companion_usage.trial, 1);
  // Proef op + bijgekocht: de extra vraag gaat af, de proefteller blijft staan.
  const te = { companion_usage: { trial: TRIAL_COMPANION_LIMIT, extra: 5 } };
  bumpCompanionUsage(te, false);
  assert.strictEqual(te.companion_usage.extra, 4);
  assert.strictEqual(te.companion_usage.trial, TRIAL_COMPANION_LIMIT);
  const p = {}; bumpCompanionUsage(p, true);
  assert.strictEqual(p.companion_usage.month, currentMonthKey());
  assert.strictEqual(p.companion_usage.monthCount, 1);
  // Bijkoop: idempotent per sessie; extra pas na de maandlimiet; niet weg bij maandwissel.
  assert.strictEqual(addCompanionTopup(p, 'cs_1', 5), true);
  assert.strictEqual(addCompanionTopup(p, 'cs_1', 5), false, 'zelfde sessie telt één keer');
  assert.strictEqual(p.companion_usage.extra, 5);
  bumpCompanionUsage(p, true);
  assert.strictEqual(p.companion_usage.extra, 5, 'onder de limiet: extra onaangeroerd');
  p.companion_usage.monthCount = SUB_COMPANION_LIMIT;
  bumpCompanionUsage(p, true);
  assert.strictEqual(p.companion_usage.extra, 4, 'na de limiet gaat er een extra vraag af');
  assert.strictEqual(p.companion_usage.monthCount, SUB_COMPANION_LIMIT);
  p.companion_usage.month = '1999-01';
  bumpCompanionUsage(p, true);
  assert.strictEqual(p.companion_usage.extra, 4, 'nieuwe maand: eerst de gratis vragen');
  assert.strictEqual(p.companion_usage.monthCount, 1);
  for (const raw of ['0637296448', '+31 6 37296448', '0031637296448', '+31 0637296448'])
    assert.strictEqual(normalizePhone(raw), '31637296448', raw);
  assert.strictEqual(normalizePhone('+32 470 12 34 56'), '32470123456');
  console.log('api quota self-check ok');

  // Boeken (Elly 09 + 16): prijs en recht alleen uit de keuze + de db.
  {
    const db = { users: [{ id: 1, email: 'a@b.c' }, { id: 2, email: 'd@e.f' }], orders: [{ id: 'ORD-T-1', user_id: 1, status: 'completed', book: { pages: 300 } }, { id: 'ORD-T-2', user_id: 2, status: 'processing' }] };
    const plan = (userId, body) => bookCheckoutPlan(db, userId, { route: 3, self: true, ...body });
    assert.deepStrictEqual([plan(1, { books: 'a4-soft' }).own, plan(1, { books: 'a4-soft' }).priceCents], [true, 2000], 'met Blueprint: A4 € 20');
    assert.strictEqual(plan(1, { books: 'a5-hard:2,a4-soft:3' }).priceCents, 2 * 1500 + 3 * 2000, 'meerdere boeken en aantallen');
    assert.deepStrictEqual([plan(2, { books: 'a5-soft' }).own, plan(2, { books: 'a5-soft' }).priceCents], [false, 4490], 'Blueprint nog niet af: gewone prijs');
    assert.strictEqual(plan(null, { books: 'a4-hard' }).priceCents, 4990, 'zonder login: gewone prijs');
    // Browser stuurt een prijs of "ik heb een Blueprint" mee: genegeerd.
    const fake = plan(2, { books: 'a5-soft', own: true, hasBlueprint: true, price: 1, priceCents: 1, amount: 0 });
    assert.deepStrictEqual([fake.own, fake.priceCents], [false, 4490], 'meegestuurde prijs/vlag telt niet');
    for (const bad of ['a5-soft:0', 'a5-soft:-1', 'a5-soft:1000', 'a5-soft:abc', 'a5-soft:1.5', 'a3-soft', 'a5-soft;drop'])
      assert.ok(plan(1, { books: bad }).error, `geweigerd: ${bad}`);
    assert.ok(plan(1, { books: '' }).error, 'geen boek gekozen');
    // Cadeau: A5 € 44,90, A4 € 49,90, digitaal € 29,90; nooit de lage prijs, hooguit één boek.
    const gift = body => bookCheckoutPlan(db, 1, body);
    assert.strictEqual(gift({ route: 3, books: 'a4-soft' }).priceCents, 4990);
    assert.strictEqual(gift({ route: 3, books: 'a5-soft' }).priceCents, 4490);
    assert.ok(gift({ route: 3, books: 'a4-hard' }).error && gift({ route: 3, books: 'a5-hard' }).error, 'cadeau: alleen softcover');
    assert.strictEqual(gift({ route: 2, books: 'a4-soft' }).priceCents, GIFT_PRICE_CENTS, 'digitaal: boekkeuze telt niet');
    assert.strictEqual(gift({ route: 3 }).priceCents, GIFT_BOOK_PRICE_CENTS, 'oude cadeaupagina zonder keuze');
    assert.strictEqual(gift({ route: 3, books: 'a4-soft', own: true }).own, false);
    assert.ok(gift({ route: 3, books: 'a4-soft:2' }).error && gift({ route: 3, books: 'a4-soft,a5-soft' }).error, 'cadeau: één boek');
    // Na betaling: drukopdracht op de bestaande Blueprint, geen intake; eenmalig per sessie.
    const ses = (extra) => ({ id: 'cs_test_aaaa0001', status: 'complete', payment_status: 'paid', client_reference_id: '1', metadata: { own: '1', books: 'a4-soft:2,a5-hard:1' },
      shipping_details: { name: 'Test Persoon', address: { line1: 'Teststraat 12a', line2: '', postal_code: '1234 AB', city: 'Teststad', country: 'NL' } }, ...extra });
    assert.ok(addBookPrint(db, 2, ses()).error, 'andere gebruiker');
    assert.ok(addBookPrint(db, 1, ses({ payment_status: 'unpaid' })).error, 'niet betaald');
    assert.ok(addBookPrint(db, 1, ses({ metadata: { books: 'a4-soft' } })).error, 'geen eigen-boeksessie');
    assert.ok(addBookPrint(db, 1, ses({ shipping_details: null })).alert, 'adres ontbreekt: admin-alert');
    const made = addBookPrint(db, 1, ses());
    assert.deepStrictEqual([made.print.id, made.print.books, made.print.pages, made.print.address.number, made.print.address.number_ext], ['ORD-T-1-Baaaa0001', ['a4-soft:2', 'a5-hard:1'], 300, '12a', null]);
    assert.deepStrictEqual(db.usedCheckoutSessions, ['cs_test_aaaa0001']);
    assert.strictEqual(addBookPrint(db, 1, ses()).again, true, 'herladen: zelfde drukopdracht, niet opnieuw');
    assert.strictEqual(db.orders[0].book_prints.length, 1);
    // Herhaalde bevestiging op een verouderde db (zonder de eerste drukopdracht): zelfde referentie.
    const stale = { users: db.users, orders: [{ ...db.orders[0], book_prints: [] }] };
    assert.strictEqual(addBookPrint(stale, 1, ses()).print.id, made.print.id, 'verouderde db: zelfde Print&Bind-referentie');
    // Tweede betaling krijgt een eigen referentie, ook als de eerste drukopdracht verloren ging.
    assert.strictEqual(addBookPrint(stale, 1, ses({ id: 'cs_test_bbbb0002' })).print.id, 'ORD-T-1-Bbbbb0002', 'tweede bestelling: eigen referentie');
    assert.strictEqual(addBookPrint(db, 1, ses({ id: 'cs_test_bbbb0002' })).print.id, 'ORD-T-1-Bbbbb0002');
    console.log('api book self-check ok');
  }

  // Admin-overrides: dashboard-toegang + intake-heractivering (geen Stripe/Blobs nodig).
  (async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_selfcheck_dummy'; // anders is lokaal alles 'unlimited'
    const req = { auth: { userId: 1 }, headers: {} };
    const expired = (extra) => ({ id: 1, email: 'x@y.z', created_at: iso((TRIAL_DAYS + 5) * dayMs), ...extra });
    // Proef voorbij, geen abonnement → dicht; override 'on' → open; 'off' wint van de proef.
    assert.strictEqual((await accessState({ users: [expired()] }, req)).dashboardOpen, false);
    assert.strictEqual((await accessState({ users: [expired({ dashboard_access: 'on' })] }, req)).dashboardOpen, true);
    // Abonnee met lege maand + 5 extra → 5 over; proefgebruiker met proefvragen op + 5 gekocht → 5 over.
    const full = { month: currentMonthKey(), monthCount: SUB_COMPANION_LIMIT, extra: 5 };
    assert.strictEqual((await accessState({ users: [expired({ dashboard_access: 'on', companion_usage: full })] }, req)).companionLeft, 5);
    assert.strictEqual((await accessState({ users: [{ ...expired({ companion_usage: { trial: TRIAL_COMPANION_LIMIT, extra: 5 } }), trial_started_at: iso(0) }] }, req)).companionLeft, 5);
    // Proef voorbij: gekochte vragen tellen niet (dashboard dicht).
    assert.strictEqual((await accessState({ users: [expired({ companion_usage: { trial: 0, extra: 5 } })] }, req)).companionLeft, 0);
    assert.strictEqual((await accessState({ users: [{ ...expired({ dashboard_access: 'off' }), trial_started_at: iso(0) }] }, req)).dashboardOpen, false);
    // Super-account (in SUPER_EMAILS): onbeperkte Companion (Infinity) + dashboard open,
    // óók zonder proef/abonnement. Gewoon verlopen account blijft eindig → regressiebewaking.
    assert.strictEqual(isSuperEmail('elly@szinn.ai'), true);
    assert.strictEqual(isSuperEmail('Morgan@rebalance.energy'), true);
    assert.strictEqual(isSuperEmail('x@y.z'), false);
    const superAcc = await accessState({ users: [expired({ email: 'elly@szinn.ai' })] }, req);
    assert.strictEqual(superAcc.unlimited, true);
    assert.strictEqual(superAcc.companionLimit, Infinity);
    assert.strictEqual(superAcc.dashboardOpen, true);
    assert.strictEqual((await accessState({ users: [expired()] }, req)).companionLimit === Infinity, false);
    // Proef-meldingen (Elly 11): nooit gestart ≠ voorbij.
    const fresh = (extra) => ({ id: 1, email: 'x@y.z', created_at: iso(30 * dayMs), ...extra });
    const neverAcc = await accessState({ users: [fresh()] }, req);
    assert.strictEqual(neverAcc.dashboardOpen, false, 'nooit gestart: dicht tot de klik');
    assert.strictEqual(neverAcc.trialAvailable, true);
    for (const kind of ['chat', 'day']) {
      const nl = lockedPayload(neverAcc, 'nl', kind), en = lockedPayload(neverAcc, 'en', kind);
      assert.strictEqual(nl.startTrial, true); assert.strictEqual(nl.subscribe, undefined);
      assert.match(nl.error, /nog niet gestart/); assert.match(en.error, /hasn't started yet/);
    }
    const runAcc = await accessState({ users: [fresh({ trial_started_at: iso(2 * dayMs) })] }, req);
    assert.strictEqual(runAcc.trial, true, 'loopt');
    assert.strictEqual(runAcc.dashboardOpen, true);
    assert.strictEqual(runAcc.trialAvailable, false);
    assert.strictEqual(runAcc.companionLeft, TRIAL_COMPANION_LIMIT);
    const overAcc = await accessState({ users: [fresh({ trial_started_at: iso((TRIAL_DAYS + 1) * dayMs) })] }, req);
    assert.strictEqual(overAcc.dashboardOpen, false, 'voorbij');
    const over = lockedPayload(overAcc, 'en', 'chat');
    assert.strictEqual(over.subscribe, true); assert.strictEqual(over.startTrial, undefined);
    assert.match(over.error, /^Your 11-day trial has ended\. Subscribe/);
    const sub = { id: 'sub_selfcheck', status: 'active', checked_at: Date.now() }; // vers: geen Stripe-aanroep
    const subAcc = await accessState({ users: [fresh({ subscription: sub })] }, req);
    assert.strictEqual(subAcc.paid, true, 'abonnement');
    assert.strictEqual(subAcc.dashboardOpen, true);
    assert.strictEqual(subAcc.trialAvailable, false, 'abonnee krijgt geen startknop');
    const superNever = await accessState({ users: [fresh({ email: 'elly@szinn.ai' })] }, req);
    assert.strictEqual(superNever.dashboardOpen, true, 'super-account: nooit een 402');
    assert.strictEqual(superNever.companionLeft, Infinity);
    // Admin zette 'off': geen startknop die niets opent.
    assert.strictEqual(lockedPayload(await accessState({ users: [fresh({ dashboard_access: 'off' })] }, req), 'nl', 'chat').subscribe, true);
    // Heractivering: intakeAccess geeft toegang mét grant-marker; zonder grant dicht.
    const a = await intakeAccess(req, { users: [expired({ intake_grant: true })] }, {});
    assert.strictEqual(a.ok, true);
    assert.strictEqual(a.grantUserId, 1);
    assert.strictEqual((await intakeAccess(req, { users: [expired()] }, {})).ok, false);
    // Concept met code: toegang loopt via die code, en een gebruikte code sluit hem.
    const now = new Date().toISOString(), card = { code: 'SZINN-AB2C-D3EF', status: 'card' };
    const withDraft = (draft, codes = []) => ({ users: [expired({ intake_draft: draft })], giftCodes: codes });
    const viaDraft = await intakeAccess(req, withDraft({ data: {}, updated_at: now, access: { code: card.code } }, [card]), {});
    assert.deepStrictEqual([viaDraft.ok, viaDraft.code], [true, card.code]);
    assert.strictEqual((await intakeAccess(req, withDraft({ data: {}, updated_at: now, access: { code: card.code } }, [{ ...card, redeemed_at: now }]), {})).ok, false);
    // Cadeaubon: overgetypt zonder streepjes werkt, geeft de korte intake; gebruikt = dicht.
    const typed = await intakeAccess({ headers: {} }, { users: [], giftCodes: [card] }, { code: 'ab2c d3ef' });
    assert.deepStrictEqual([typed.ok, typed.code, typed.gift.card], [true, card.code, true]);
    assert.strictEqual((await intakeAccess({ headers: {} }, { users: [], giftCodes: [{ ...card, redeemed_at: now }] }, { code: card.code })).ok, false);
    console.log('api access self-check ok');
  })().catch(e => { console.error(e); process.exit(1); });
}
