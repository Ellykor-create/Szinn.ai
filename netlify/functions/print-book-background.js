'use strict';
// Netlify Background Function (15 min): plaatst de boekorder bij Print&Bind zodra
// de Blueprint klaar is. Apart van de worker-callback omdat Print&Bind de PDF
// (± 24 MB) tijdens het plaatsen ophaalt; dat past niet in een gewone function.
//
// Aanroep (alleen intern, vanuit api.js: worker-callback en admin-knop):
//   POST /.netlify/functions/print-book-background   body: { orderId, secret, printId? }
// printId: losse drukopdracht uit order.book_prints (bestaande Blueprint opnieuw gedrukt);
// die krijgt bij Print&Bind zijn eigen referentie, het eerste boek gebruikt orderId.

const { connectLambda } = require('@netlify/blobs');
const { loadDB, updateDB } = require('../../lib/db');
const { signedFileUrl } = require('../../lib/kit-worker');
const { placeBookOrder, attachPdf } = require('../../lib/printenbind');
const { parseBooks } = require('../../lib/stripe');
const { sendAdminAlert } = require('../../lib/email');

const SECRET = () => process.env.INTERNAL_TRIGGER_SECRET || process.env.JWT_SECRET || 'szinn-jwt-2026-change-me';
const SITE = () => (process.env.URL || 'https://szinn.ai').replace(/\/+$/, '');

exports.handler = async (event) => {
  try { connectLambda(event); } catch (e) { console.error('connectLambda:', e.message); }
  let payload = {};
  try { payload = JSON.parse(event.body || '{}'); } catch {}
  const { orderId, printId, book, email, name, secret } = payload;
  if (secret !== SECRET()) { console.error(`print-book: ongeldige trigger voor ${orderId}`); return { statusCode: 403, body: 'forbidden' }; }
  console.log(`${printId || orderId}: boek naar Print&Bind (${book?.pages} pagina's, ${book?.address?.country})`);
  // book/email komen mee in de payload: Blobs is eventually consistent, de db hier kan
  // de zojuist opgeslagen paginatelling nog missen. Dubbel plaatsen weigert Print&Bind
  // zelf (reference = orderId is uniek), dus de pb_order_id-check is alleen een kortsluiting.
  const db = await loadDB();
  const own = db.orders.find(o => o.id === orderId);
  const placed = printId ? (own?.book_prints || []).find(p => p.id === printId) : own?.book;
  if (placed?.file_attached) return { statusCode: 200, body: 'al geplaatst' };

  let patch;
  try {
    // v7.1: het boek is de A5 Boek · Travel Edition (daar komt ook book.pages vandaan); oude orders: de digitale PDF.
    const kitFiles = payload.kitFiles || db.orders.find(o => o.id === orderId)?.kit_files || [];
    const fileUrl = SITE() + signedFileUrl(orderId, kitFiles.includes('a5boek') ? 'a5boek' : 'digitaal', 3600);
    if (placed?.pb_order_id && !printId) {
      // Al geplaatst maar zonder bestand (oude url-methode): PDF alsnog koppelen.
      const r = await attachPdf({ pbOrderId: placed.pb_order_id, orderId, fileUrl });
      patch = { file_attached: true, pb_status: r.status || placed.pb_status, error: null };
      console.log(`${orderId}: PDF gekoppeld aan Print&Bind #${placed.pb_order_id} (${r.attached ? r.status : 'wachtte niet op bestand'})`);
    } else {
      // Gekozen boeken (A5/A4 softcover) gaan elk als eigen artikel mee in één order, met de
      // bijbehorende boek-PDF. ponytail: hardcover kent de Print&Bind-API niet; zit dat in de
      // keuze, dan bestelt Elly de hele order met de hand (admin-alert). Automatiseren zodra
      // Print&Bind hardcover via de API aanbiedt.
      // Opslag 'a5-hard:2' (oude orders: 'a5-hard', aantal 1).
      // Ontbrekende keuze (oude orders) → [] en het standaardboek; onleesbare keuze → fout + admin-alert.
      const books = parseBooks(book?.books);
      if (!books) throw new Error(`onleesbare boekkeuze: ${JSON.stringify(book?.books)}`);
      const fileOf = b => kitFiles.includes(b.slice(0, 2) + 'boek') ? SITE() + signedFileUrl(orderId, b.slice(0, 2) + 'boek', 3600) : null;
      if (books.some(b => b.book.endsWith('-hard') || !fileOf(b.book))) {
        const a = book.address || {};
        throw new Error(`handmatig bestellen bij Print&Bind: ${books.map(b => `${b.qty}× ${b.book}`).join(', ')} voor ${a.contact}, ${a.street} ${a.number}${a.number_ext || ''}, ${a.postalcode} ${a.city} (${a.country})`);
      }
      if (!book?.address) throw new Error('bezorgadres ontbreekt');
      if (printId && !books.length) throw new Error('geen boeken in de drukopdracht');
      const items = books.length
        ? books.map(b => ({ fileUrl: fileOf(b.book), size: b.book.slice(0, 2), qty: b.qty, pages: b.book.startsWith('a5') ? book.pages : null }))
        : [{ fileUrl, pages: book.pages }];
      const r = await placeBookOrder({ orderId: printId || orderId, address: book.address, email, items, name });
      patch = { status: 'placed', file_attached: true, pb_order_id: r.id, pb_status: r.status, pb_amount: r.amount, delivery_at: r.delivery_at, placed_at: new Date().toISOString(), error: null };
      console.log(`${printId || orderId}: boek geplaatst bij Print&Bind (#${r.id}, ${r.status}, levering ${r.delivery_at})`);
    }
  } catch (e) {
    patch = { status: 'failed', error: e.message };
    console.error(`${printId || orderId}: Print&Bind mislukt:`, e.message);
    await sendAdminAlert({ orderId: printId || orderId, error: `Boek naar Print&Bind mislukt: ${e.message}`, attempts: 'Print&Bind-boekorder (admin: opnieuw naar drukker)' })
      .catch(err => console.error('admin-alert mislukt:', err.message));
  }
  await updateDB(db => {
    const o = db.orders.find(o => o.id === orderId);
    const p = printId && (o?.book_prints || []).find(p => p.id === printId);
    if (p) Object.assign(p, patch);
    else if (!printId && o?.book) o.book = { ...o.book, ...patch };
  });
  return { statusCode: 200, body: JSON.stringify(patch) };
};
