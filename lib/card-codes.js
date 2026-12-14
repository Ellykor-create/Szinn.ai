'use strict';
// Voorbetaalde cadeaubonnen voor de winkel (bv. Primera): een partij unieke codes,
// elk met een QR naar /activeer?code=… De codes staan in db.giftCodes met
// status 'card'; verzilveren loopt via de bestaande intake-poort (intakeAccess).
const crypto = require('crypto');

// Zonder 0/O en 1/I: de code wordt ook overgetypt van een gedrukte bon. 32^8 ≈ 10^12.
const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_BATCH = 2000;

// Vergelijken zonder streepjes/spaties/hoofdletters; 'SZINN' vooraan mag ontbreken.
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function sameCode(stored, typed) {
  const a = norm(stored), b = norm(typed);
  return !!b && (a === b || a === 'SZINN' + b);
}

function newCode() {
  const b = crypto.randomBytes(8);
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHA[b[i] & 31];
  return `SZINN-${s.slice(0, 4)}-${s.slice(4)}`;
}

// Nieuwe partij; botst nooit met bestaande codes. Muteert niets.
function makeBatch(existing, count, label) {
  const n = Math.floor(Number(count));
  const batch = String(label || '').trim().slice(0, 60);
  if (!(n >= 1 && n <= MAX_BATCH)) throw new Error(`Aantal moet tussen 1 en ${MAX_BATCH} liggen.`);
  if (!batch) throw new Error('Geef de partij een naam.');
  const taken = new Set((existing || []).map(c => norm(c.code)));
  const now = new Date().toISOString(), out = [];
  while (out.length < n) {
    const code = newCode();
    if (taken.has(norm(code))) continue;
    taken.add(norm(code));
    out.push({ code, status: 'card', batch, owner_user_id: null, created_at: now });
  }
  return out;
}

// Overzicht per partij voor de admin.
function batches(giftCodes) {
  const map = new Map();
  for (const c of giftCodes || []) {
    if (c.status !== 'card') continue;
    const b = map.get(c.batch) || { batch: c.batch, count: 0, redeemed: 0, created_at: c.created_at };
    b.count++; if (c.redeemed_at) b.redeemed++;
    map.set(c.batch, b);
  }
  return [...map.values()].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

const ofBatch = (giftCodes, batch) => (giftCodes || []).filter(c => c.status === 'card' && c.batch === batch);
const urlFor = (site, code) => `${site}/activeer/?code=${encodeURIComponent(code)}`;

// Voor de drukker: InDesign (Data Merge) en de meeste drukkers maken zelf de QR uit de url-kolom.
function csv(codes, site) {
  return 'code,url,verzilverd\r\n' + codes.map(c => `${c.code},${urlFor(site, c.code)},${c.redeemed_at ? c.redeemed_at.slice(0, 10) : ''}`).join('\r\n') + '\r\n';
}

// Drukklaar vel: per bon een vector-QR + de code eronder. Printen → "Opslaan als PDF".
async function sheet(codes, site, batch) {
  const QR = require('qrcode');
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const cells = await Promise.all(codes.map(async c =>
    `<div class="c">${await QR.toString(urlFor(site, c.code), { type: 'svg', errorCorrectionLevel: 'M', margin: 2 })}<b>${esc(c.code)}</b></div>`));
  return `<!DOCTYPE html><html lang="nl"><meta charset="utf-8"><meta name="robots" content="noindex"><title>QR-codes · ${esc(batch)}</title>
<style>body{font-family:system-ui,sans-serif;margin:10mm}h1{font-size:14px;font-weight:600}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:6mm}
.c{break-inside:avoid;text-align:center;border:1px dashed #bbb;padding:3mm}.c svg{width:100%;height:auto;display:block}.c b{font:600 11px ui-monospace,monospace;letter-spacing:.08em}
@media print{h1{display:none}body{margin:6mm}}</style>
<h1>${esc(batch)} · ${codes.length} codes · ${esc(site)}</h1><div class="g">${cells.join('')}</div></html>`;
}

// ── Opslag ────────────────────────────────────────────────────────────────────
// Niet in de grote db-JSON: die wordt als geheel herschreven en Netlify Blobs dwingt
// onlyIfMatch niet af, dus een verouderde schrijfactie elders wiste een verse partij.
// Hier: één blob per partij en per code, één keer geschreven, en verzilveren is een
// eigen blob per code. Niemand anders schrijft naar deze sleutels.
// Lezen bij voorkeur 'strong' (gewone reads kunnen tot een minuut achterlopen); kan dat in
// deze omgeving niet (BlobsConsistencyError), dan de gewone store.
let strongOk = true;
const cardStore = () => {
  const { getStore } = require('@netlify/blobs');
  if (strongOk) { try { return getStore({ name: 'szinn-cards', consistency: 'strong' }); } catch (e) { strongOk = false; } }
  return getStore({ name: 'szinn-cards' });
};
async function rd(fn) {
  try { return await fn(cardStore()); }
  catch (e) { if (!strongOk || !/Consistency/i.test(e.name + e.message)) throw e; strongOk = false; return fn(cardStore()); }
}
const getJ = key => rd(st => st.get(key, { type: 'json' }));
const listKeys = prefix => rd(async st => (await st.list({ prefix })).blobs.map(b => b.key));
// Alle partij-blobs met deze naam (sleutel = naam + tijdstempel, dus nooit overschrijven).
const batchKeys = async label => (await listKeys(`batch/${slug(label)}~`)).sort();
const slug = b => norm(b).toLowerCase() || 'x';
const keys = typed => { const n = norm(typed); return n ? [...new Set([n, 'SZINN' + n])] : []; };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function createBatch(count, label) {
  const st = cardStore();
  const probe = makeBatch([], 1, label)[0].batch; // valideert naam; aantal hieronder
  if ((await batchKeys(probe)).length) { const e = new Error('Er bestaat al een partij met deze naam.'); e.status = 409; throw e; }
  const made = makeBatch([], count, label);
  // ponytail: botsing met een code uit een eerdere partij niet gecontroleerd (kans ~n²/10^12).
  for (let i = 0; i < made.length; i += 25)
    await Promise.all(made.slice(i, i + 25).map(c => st.setJSON(`code/${norm(c.code)}`, { code: c.code, batch: c.batch })));
  await st.setJSON(`batch/${slug(probe)}~${Date.now()}`, { batch: probe, created_at: made[0].created_at, codes: made.map(c => c.code) });
  return made;
}
// Code van een bon → { code, batch } of null. Typfouten-tolerant zoals sameCode.
async function findCard(typed) {
  for (const k of keys(typed)) { const c = await getJ(`code/${k}`); if (c) return c; }
  return null;
}
const usedCard = async code => (await getJ(`used/${norm(code)}`)) || null;
const redeemCard = (code, orderId) => cardStore().setJSON(`used/${norm(code)}`, { at: new Date().toISOString(), order: orderId });
async function storedBatches() {
  const [b, u] = await Promise.all([listKeys('batch/'), listKeys('used/')]);
  const used = new Set(u.map(k => k.slice(5)));
  const all = (await Promise.all(b.map(k => getJ(k)))).filter(Boolean);
  return all.map(x => ({ batch: x.batch, count: x.codes.length, redeemed: x.codes.filter(c => used.has(norm(c))).length, created_at: x.created_at }));
}
// Codes van één partij (met verzilverd-datum) of null. Net aangemaakt kan een lezing even achterlopen: kort opnieuw proberen.
async function storedBatch(batch, tries = 4) {
  let x = null;
  for (let i = 0; i < tries && !x; i++) { if (i) await wait(1500); const k = (await batchKeys(batch))[0]; x = k ? await getJ(k) : null; }
  if (!x) return null;
  const used = await Promise.all(x.codes.map(c => usedCard(c)));
  return { batch: x.batch, codes: x.codes.map((code, i) => ({ code, batch: x.batch, redeemed_at: used[i] ? used[i].at : null })) };
}

module.exports = { MAX_BATCH, sameCode, createBatch, findCard, usedCard, redeemCard, storedBatches, storedBatch, newCode, makeBatch, batches, ofBatch, urlFor, csv, sheet };

if (require.main === module) {
  const assert = require('assert');
  const b = makeBatch([], 300, 'Primera test');
  assert.strictEqual(new Set(b.map(c => c.code)).size, 300);
  assert.ok(b.every(c => /^SZINN-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(c.code)));
  assert.ok(sameCode('SZINN-AB2C-D3EF', ' szinn ab2c d3ef ') && sameCode('SZINN-AB2C-D3EF', 'ab2c-d3ef'));
  assert.ok(!sameCode('SZINN-AB2C-D3EF', '') && !sameCode('SZINN-AB2C-D3EF', 'SZINN-AB2C-D3EG'));
  assert.throws(() => makeBatch([], 0, 'x')); assert.throws(() => makeBatch([], 5, ' '));
  b[0].redeemed_at = '2026-12-13T10:00:00Z';
  assert.deepStrictEqual(batches(b).map(x => [x.batch, x.count, x.redeemed]), [['Primera test', 300, 1]]);
  assert.strictEqual(csv(b.slice(0, 2), 'https://x').split('\r\n').length, 4);
  sheet(b.slice(0, 3), 'https://szinn.ai', 'Primera test').then(h => {
    assert.strictEqual((h.match(/<svg/g) || []).length, 3);
    console.log('card-codes self-check ok');
  });
}
