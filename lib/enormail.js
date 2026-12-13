'use strict';

// Voegt een koper als contact toe aan Enormail, server-side, zodra er betaald is
// of een intake binnenkomt (zie netlify/functions/api.js en server.js).
//
// Lijst: "Kopers Alignment Blueprint" (aangemaakt 10 dec 2026). Override via env
// ENORMAIL_BUYERS_LIST. Rechtstreeks op de lijst (contacts-API) en niet via een
// formulier: de oude default "form 87998" bestond niet (formulier-id's zijn hashes),
// Enormail gaf "Form not found" en er kwam dus nooit een koper aan.
// Een adres dat al op de lijst staat geeft gewoon 201 terug: geen dubbelen.
// Zonder ENORMAIL_API_KEY wordt toevoegen overgeslagen (fails open, net als lib/email.js).

const BUYERS_LIST = () =>
  process.env.ENORMAIL_BUYERS_LIST || '7ff29641b2f98980931fca21238f02d1';

async function addBuyerToEnormail({ name, email, birthday } = {}) {
  const key = process.env.ENORMAIL_API_KEY;
  if (!key) {
    console.log(`[enormail overgeslagen — geen ENORMAIL_API_KEY] koper: ${email || '?'}`);
    return { skipped: true };
  }
  if (!email) return { skipped: true };

  const form = new URLSearchParams();
  form.append('name', String(name || '').slice(0, 120));
  form.append('email', String(email).trim().slice(0, 200));
  if (birthday) form.append('fields[birthday]', String(birthday)); // JJJJ-MM-DD

  const auth = Buffer.from(`${key}:x`).toString('base64');
  const res = await fetch(`https://api.enormail.eu/api/1.0/contacts/${BUYERS_LIST()}.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
    // Staat ge-await in de betaalpoort: een trage Enormail mag de intake niet ophouden.
    signal: AbortSignal.timeout(4000),
  });
  if (res.status === 200 || res.status === 201) return { ok: true };
  const body = await res.text().catch(() => '');
  throw new Error(`enormail ${res.status}: ${body.slice(0, 200)}`);
}

module.exports = { addBuyerToEnormail };

// ponytail: één self-check — zonder key → skip, en de default is een echt lijst-id (hash).
if (require.main === module) {
  const assert = require('assert');
  delete process.env.ENORMAIL_API_KEY;
  addBuyerToEnormail({ email: 'test@voorbeeld.nl' }).then(r => {
    assert.strictEqual(r.skipped, true);
    assert.match(BUYERS_LIST(), /^[0-9a-f]{32}$/);
    console.log('lib/enormail.js zelfcheck OK');
  });
}
