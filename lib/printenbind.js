'use strict';
// Boekproduct: zodra de Blueprint klaar is plaatst de worker-callback (api.js) hier
// automatisch een order bij Print&Bind (https://www.printenbind.nl/api/docs). Het
// boek is de digitale 3delen-PDF als één bestand, zoals Elly hem tot nu toe met
// de hand bestelde; Print&Bind haalt hem op via een lang geldige getekende link.
// Er is geen sandbox: dit token plaatst echte orders op Elly's account.

const zlib = require('zlib');

const API = 'https://www.printenbind.nl/api/rest';

// Instellingen zoals Elly het boek op printenbind.nl bestelt (screenshots 18 okt 2026):
// A4, dubbelzijdig kleur, titelpagina enkelzijdig, randloos, rustiek 120 g, garenloos,
// linnen omslag 300 g glanzend gelamineerd, achterkant omslag onbedrukt, bedrukte rug
// via de bindrug-editor (tekst per klant, zie spineText). PRINTENBIND_ARTICLE (JSON) overschrijft.
const ARTICLE = {
  product: 'boek', number: 1, color: 'all', size: 'a4', printside: 'double', printside_front: 'single',
  borderless: true, check_doc: false, add_inserts: false, papertype: 'rustic_120', finishing_extra: 'none',
  finishing: 'garenloos inbinden', spine: 'custom', spine_edge: false,
  spine_editor_font: 'Merriweather-Regular', spine_editor_text_align: 'center',
  spine_editor_text_color: '#FFFFFF', spine_editor_bg_color: '#0D0A07',
  papertype_cover: 'linen_300', finishing_cover: 'laminating_glossy', printside_back: false,
};

// Rugtekst, bv. "Szinn Alignment Blueprint | Jaymie Pieplenbosch | 2026".
const spineText = (name, year = new Date().getFullYear()) => `Szinn Alignment Blueprint | ${String(name || '').trim()} | ${year}`.slice(0, 1000);

const COUNTRIES = ['NL', 'BE', 'DE', 'LU', 'FR', 'AT', 'GB'];

const configured = () => !!process.env.PRINTENBIND_TOKEN;

// Bezorgadres uit de intake (stap 2 in boekmodus) → null als iets ontbreekt.
function parseAddress(d) {
  const a = {
    contact: String(d.bezorg_naam || '').trim().slice(0, 35),
    street: String(d.bezorg_straat || '').trim(),
    number: String(d.bezorg_huisnummer || '').trim(),
    number_ext: String(d.bezorg_toevoeging || '').trim() || null,
    postalcode: String(d.bezorg_postcode || '').trim().toUpperCase(),
    city: String(d.bezorg_plaats || '').trim(),
    country: String(d.bezorg_land || 'NL').trim().toUpperCase(),
  };
  if (!a.contact || !a.street || !a.number || !a.postalcode || !a.city || !COUNTRIES.includes(a.country)) return null;
  return a;
}

async function pb(method, path, body) {
  const form = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${process.env.PRINTENBIND_TOKEN}`, Accept: 'application/json', ...(form ? {} : { 'Content-Type': 'application/json' }) },
    body: form ? body : body ? JSON.stringify(body) : undefined,
    // Zonder timeout breekt Netlify de background function na 15 min stil af (geen fout, geen alert).
    signal: AbortSignal.timeout(10 * 60 * 1000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Print&Bind HTTP ${res.status}: ${json.message || ''} ${JSON.stringify(json.errors || '')}`.slice(0, 1500));
  return json.data;
}

// PDF zelf uploaden naar de documentenmap van het account. Met add_file_method 'url'
// bleef de order op "Wachten – Bestanden" staan: Print&Bind haalde onze getekende
// link (zonder .pdf in het pad) nooit op (ORD-2026-88C36C, 19 okt 2026).
async function uploadPdf(fileUrl, filename) {
  const r = await fetch(fileUrl, { signal: AbortSignal.timeout(5 * 60 * 1000) });
  if (!r.ok) throw new Error(`PDF ophalen voor Print&Bind: HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  const form = new FormData();
  form.append('file', new Blob([buf], { type: 'application/pdf' }), filename);
  return { name: (await pb('POST', '/documents', form)).name, pages: pdfPages(buf) };
}

// Paginatal uit de PDF zelf: de paginaboom (/Count N) staat bij de kit-PDF's
// gecomprimeerd in een object stream, dus streams uitpakken en het hoogste /Count nemen.
// Alleen dicts met /Kids (paginaboom), niet de /Count van de inhoudsopgave-outline.
function pdfPages(buf) {
  const s = buf.toString('latin1');
  let max = 0, pos = 0;
  const scan = t => {
    for (let k = t.indexOf('/Kids'); k >= 0; k = t.indexOf('/Kids', k + 5)) {
      const m = t.slice(t.lastIndexOf('<<', k), t.indexOf('>>', k)).match(/\/Count\s+(\d+)/);
      if (m) max = Math.max(max, +m[1]);
    }
  };
  scan(s);
  for (;;) {
    const i = s.indexOf('stream', pos);
    if (i < 0) break;
    if (s.startsWith('endstream', i - 3)) { pos = i + 6; continue; }
    let st = i + 6;
    if (s[st] === '\r') st++;
    if (s[st] === '\n') st++;
    const en = s.indexOf('endstream', st);
    if (en < 0) break;
    pos = en + 9;
    try { scan(zlib.inflateSync(buf.subarray(st, en)).toString('latin1')); } catch {}
  }
  return max;
}

const pdfName = (orderId, tag = '') => `SZINN_Alignment_Blueprint_${orderId}${tag}.pdf`;

// Uploadt de PDF en plaatst de order; geeft { id, status, amount, delivery_at }.
// fileUrl = ophaalbare link naar de PDF; pages = paginatal (Print&Bind: "copies").
// items = [{ fileUrl, size?, pages?, qty? }]: één artikel per gekozen boek (A5 en/of A4), qty
// exemplaren (Print&Bind: "number"). Het paginatal komt uit de PDF; pages (van de worker) is de terugval.
async function placeBookOrder({ orderId, address, email, items, name }) {
  const extra = process.env.PRINTENBIND_ARTICLE ? JSON.parse(process.env.PRINTENBIND_ARTICLE) : {};
  const articles = [];
  for (const it of items) {
    const up = await uploadPdf(it.fileUrl, pdfName(orderId, items.length > 1 ? '_' + it.size.toUpperCase() : ''));
    const pages = up.pages || it.pages;
    if (!pages) throw new Error(`paginatal onbekend voor ${it.size || 'boek'}`);
    articles.push({ ...ARTICLE, ...extra, ...(it.size ? { size: it.size } : {}), number: it.qty || 1, add_file_method: 'upload', filenames: up.name, copies: pages, spine_editor_text: spineText(name), reference: orderId });
  }
  const o = await pb('POST', '/orders', {
    ...address,
    delivery_method: address.country === 'NL' ? 'post' : 'international',
    production_method: 'standard',
    reference: orderId, // uniek bij Print&Bind: een tweede poging met dezelfde order wordt geweigerd
    email,
    articles,
  });
  return { id: o.id, status: o.status, amount: o.amount, delivery_at: o.delivery_at };
}

// Geplaatste order die nog op het bestand wacht: PDF uploaden en aan het artikel koppelen.
async function attachPdf({ pbOrderId, orderId, fileUrl }) {
  const art = (await pb('GET', `/orders/${pbOrderId}/articles`)).find(a => a.waiting_for_file);
  if (!art) return { attached: false };
  const { name: filename } = await uploadPdf(fileUrl, pdfName(orderId));
  await pb('POST', `/articles/${art.id}/documents`, { filenames: filename, file_overwrite: true });
  const o = await pb('GET', `/orders/${pbOrderId}`);
  return { attached: true, status: o.status };
}

module.exports = { configured, parseAddress, placeBookOrder, attachPdf, spineText, pdfPages, COUNTRIES };
