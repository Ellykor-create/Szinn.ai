'use strict';
// Koppeling met de Python blueprint-worker (blueprint-worker/). Die draait als
// GitHub Actions-workflow in de private runner-repo (kit + workflow), één run per
// job, en meldt het resultaat terug op /api/internal/blueprint-result. Bestanden
// (PDF's, audit) staan in de release "order-<id>" van die repo en worden via
// kortlevende, HMAC-getekende links geserveerd door netlify/edge-functions/kit-files.js.

const crypto = require('crypto');

const REPO = () => process.env.BLUEPRINT_RUNNER_REPO || 'UDefine1/szinn-blueprint-runner';
const TOKEN = () => process.env.GITHUB_RUNNER_TOKEN || '';
const SECRET = () => process.env.WORKER_SECRET || '';

// NL én EN: de worker kiest de taal op order.blueprint_language (szinn_taal.py, szinn_vast_en.py).
function kitEnabledFor(order) {
  return !!(TOKEN() && SECRET());
}

function github(path, init = {}) {
  return fetch(`https://api.github.com/repos/${REPO()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN()}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  });
}

async function dispatch(inputs) {
  // Staging zet BLUEPRINT_APP_REF=Staging, zodat de runner blueprint-worker/ van die branch bouwt.
  // Alleen meesturen als gezet: GitHub weigert onbekende inputs.
  if (process.env.BLUEPRINT_APP_REF) inputs = { ...inputs, appRef: process.env.BLUEPRINT_APP_REF };
  const res = await github('/actions/workflows/blueprint.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs }) });
  if (res.status !== 204) throw new Error(`blueprint-runner weigerde de job: HTTP ${res.status} ${await res.text().catch(() => '')}`);
}

// ponytail: de order gaat als workflow-input mee (GitHub: max 65.535 tekens); een
// grotere intake geeft hier een 422 en de order komt als 'failed' in de admin.
async function queueKitJob(order) {
  const site = process.env.URL || process.env.DEPLOY_URL;
  await dispatch({ orderId: order.id, order: JSON.stringify(order), callbackUrl: `${site}/api/internal/blueprint-result?o=${encodeURIComponent(order.id)}&t=${callbackToken(order.id)}` });
}

// Order-id's met een run die nog wacht of bezig is (run-name eindigt op "· <orderId>", ook bij rugbreedte).
// ponytail: alleen de laatste 50 runs; een lopende run is altijd recent.
async function activeRunOrders() {
  const res = await github('/actions/workflows/blueprint.yml/runs?per_page=50');
  if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
  const { workflow_runs = [] } = await res.json();
  return new Set(workflow_runs.filter(r => r.status !== 'completed').map(r => String(r.display_title).split(' · ').pop()));
}

// Bestandssoorten in de release (afspraak met de worker, SZINN-standaard v7.1). EDITIES zijn de
// vier leesbare PDF's voor de klant; binnenwerk/omslag/audit zijn voor Print&Bind en de admin.
const EDITIES = ['digitaal', 'a5digitaal', 'a4boek', 'a5boek'];
const SOORTEN = [...EDITIES, 'binnenwerk', 'omslag', 'audit'];

// Welke edities een opgeleverde kit-order heeft. Orders van vóór v7 hebben geen kit_files:
// die hebben alleen de digitale PDF (…_3delen.pdf), dus één knop.
function editionsOf(order) {
  if (!order || order.pipeline !== 'kit-v4' || order.status !== 'completed') return [];
  const files = Array.isArray(order.kit_files) ? order.kit_files : ['digitaal'];
  return EDITIES.filter(e => files.includes(e));
}

function signedFileUrl(orderId, soort, ttlSeconds = 3600) {
  if (!SOORTEN.includes(soort)) throw new Error(`onbekende bestandssoort: ${soort}`);
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto.createHmac('sha256', SECRET()).update(`${orderId}:${soort}:${exp}`).digest('hex');
  return `/kit-files/${encodeURIComponent(orderId)}/${soort}?exp=${exp}&sig=${sig}`;
}

async function setSpine(orderId, mm) {
  const rel = await github(`/releases/tags/order-${encodeURIComponent(orderId)}`);
  if (rel.status === 404) throw new Error('nog geen Blueprint voor deze order');
  if (!rel.ok) throw new Error(`GitHub HTTP ${rel.status}`);
  await dispatch({ orderId, rug: String(mm) });
}

// Per order een eigen token in de callback-URL, getekend met het geheim van déze site.
// Zo hoeft WORKER_SECRET van de site niet gelijk te zijn aan dat in de runner-repo
// (staging en productie delen één runner; een ongelijk geheim gaf 403 na een geslaagde generatie).
const TOKEN_KEY = () => process.env.INTERNAL_TRIGGER_SECRET || process.env.JWT_SECRET || '';
const callbackToken = orderId => TOKEN_KEY() ? crypto.createHmac('sha256', TOKEN_KEY()).update('kit-callback:' + orderId).digest('hex') : '';
function validCallbackToken(orderId, token) {
  const a = Buffer.from(String(token || '')), b = Buffer.from(callbackToken(String(orderId || '')));
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

function validCallbackSecret(secret) {
  const a = Buffer.from(String(secret || '')), b = Buffer.from(SECRET());
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { kitEnabledFor, queueKitJob, activeRunOrders, signedFileUrl, setSpine, validCallbackSecret, callbackToken, validCallbackToken, EDITIES, SOORTEN, editionsOf };
