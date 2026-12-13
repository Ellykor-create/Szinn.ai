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

module.exports = { MAX_BATCH, sameCode, newCode, makeBatch, batches, ofBatch, urlFor, csv, sheet };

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
