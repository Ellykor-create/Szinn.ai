'use strict';
// Drukopdracht naar Print&Bind met meerdere boeken en aantallen (Elly 09), volledig nagebootst:
// geen enkele echte aanroep (fetch, db, mail en Print&Bind zijn gestubd).
// Draai: node lib/book-print.test.js
const assert = require('assert');

process.env.PRINTENBIND_TOKEN = 'test-token';
const calls = [];
global.fetch = async (url, o = {}) => {
  const u = String(url);
  calls.push({ url: u, method: o.method || 'GET', body: o.body });
  if (u.startsWith('https://pdf.test/')) return { ok: true, arrayBuffer: async () => Buffer.from('<< /Type /Pages /Kids [1 0 R] /Count 120 >>') };
  if (u.endsWith('/api/rest/documents')) return { ok: true, json: async () => ({ data: { name: `doc${calls.length}.pdf` } }) };
  if (u.endsWith('/api/rest/orders')) return { ok: true, json: async () => ({ data: { id: 77, status: 'new', amount: '1.00', delivery_at: '2027-01-05' } }) };
  throw new Error(`onverwachte aanroep: ${u}`);
};

(async () => {
  // 1. placeBookOrder: één artikel per regel, aantal → number, eigen referentie.
  const pb = require('./printenbind');
  const address = { contact: 'Test Persoon', street: 'Teststraat', number: '1', number_ext: null, postalcode: '1234AB', city: 'Teststad', country: 'NL' };
  const r = await pb.placeBookOrder({ orderId: 'ORD-T-1-B1', address, email: 'x@y.z', name: 'Test', items: [
    { fileUrl: 'https://pdf.test/a4', size: 'a4', qty: 2 }, { fileUrl: 'https://pdf.test/a5', size: 'a5', qty: 3 }] });
  assert.strictEqual(r.id, 77);
  const order = JSON.parse(calls.find(c => c.url.endsWith('/orders')).body);
  assert.strictEqual(order.reference, 'ORD-T-1-B1');
  assert.deepStrictEqual(order.articles.map(a => [a.size, a.number, a.copies, a.reference]), [['a4', 2, 120, 'ORD-T-1-B1'], ['a5', 3, 120, 'ORD-T-1-B1']]);

  // 2. print-book-background met printId: juiste bestanden en aantallen, status op de drukopdracht.
  const db = { users: [], orders: [{ id: 'ORD-T-1', status: 'completed', kit_files: ['digitaal', 'a5boek', 'a4boek'], book: { status: 'placed', file_attached: true, pb_order_id: 1 },
    book_prints: [{ id: 'ORD-T-1-B1', books: ['a4-soft:2', 'a5-soft:1'], address, status: 'waiting' }] }] };
  const dbMod = require('./db');
  dbMod.loadDB = async () => db;
  dbMod.updateDB = async fn => fn(db);
  const placed = [];
  pb.placeBookOrder = async args => { placed.push(args); return { id: 88, status: 'new', amount: '1', delivery_at: 'x' }; };
  const alerts = [];
  require('./email').sendAdminAlert = async a => { alerts.push(a); };
  const { handler } = require('../netlify/functions/print-book-background');
  const secret = process.env.INTERNAL_TRIGGER_SECRET || process.env.JWT_SECRET || 'szinn-jwt-2026-change-me';
  const run = (print) => handler({ body: JSON.stringify({ orderId: 'ORD-T-1', printId: print.id, book: print, kitFiles: db.orders[0].kit_files, email: 'x@y.z', name: 'Test', secret }) });
  await run(db.orders[0].book_prints[0]);
  assert.strictEqual(placed.length, 1, 'ondanks een al geplaatst eerste boek');
  assert.strictEqual(placed[0].orderId, 'ORD-T-1-B1', 'eigen Print&Bind-referentie');
  assert.deepStrictEqual(placed[0].items.map(i => [i.size, i.qty, /\/a4boek\?|\/a5boek\?/.exec(i.fileUrl)[0]]), [['a4', 2, '/a4boek?'], ['a5', 1, '/a5boek?']]);
  assert.deepStrictEqual([db.orders[0].book_prints[0].status, db.orders[0].book_prints[0].pb_order_id, db.orders[0].book.pb_order_id], ['placed', 88, 1]);
  await run(db.orders[0].book_prints[0]);
  assert.strictEqual(placed.length, 1, 'al geplaatst: niet opnieuw');

  // Hardcover: niet automatisch, admin-alert met aantallen en adres.
  db.orders[0].book_prints.push({ id: 'ORD-T-1-B2', books: ['a4-hard:3'], address, status: 'waiting' });
  await run(db.orders[0].book_prints[1]);
  assert.strictEqual(placed.length, 1);
  assert.match(alerts[0].error, /handmatig bestellen.*3× a4-hard.*Teststraat/);
  assert.strictEqual(db.orders[0].book_prints[1].status, 'failed');

  // Oude opslag zonder aantal ('a5-soft') blijft werken (aantal 1).
  db.orders[0].book_prints.push({ id: 'ORD-T-1-B3', books: ['a5-soft'], address, status: 'waiting' });
  await run(db.orders[0].book_prints[2]);
  assert.deepStrictEqual(placed[1].items.map(i => [i.size, i.qty]), [['a5', 1]]);

  // Onleesbare keuze: niet het standaardboek plaatsen maar een admin-alert.
  db.orders[0].book_prints.push({ id: 'ORD-T-1-B4', books: ['a3-soft:1'], address, status: 'waiting' });
  await run(db.orders[0].book_prints[3]);
  assert.strictEqual(placed.length, 2, 'onleesbaar: niets geplaatst');
  assert.match(alerts[1].error, /onleesbare boekkeuze/);
  assert.strictEqual(db.orders[0].book_prints[3].status, 'failed');

  // Eerste boek zonder keuze (oude order, geen books): standaardboek zoals voorheen.
  db.orders[0].book = { pages: 300, address, status: 'waiting' };
  await handler({ body: JSON.stringify({ orderId: 'ORD-T-1', book: db.orders[0].book, kitFiles: db.orders[0].kit_files, email: 'x@y.z', name: 'Test', secret }) });
  assert.strictEqual(placed.length, 3, 'ontbrekende keuze: standaardboek');
  assert.deepStrictEqual([placed[2].orderId, placed[2].items.length, /\/a5boek\?/.test(placed[2].items[0].fileUrl)], ['ORD-T-1', 1, true]);
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
