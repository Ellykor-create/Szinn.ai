'use strict';
// Transactionele e-mail via Resend (https://resend.com) — geen SDK nodig,
// de REST-API is één fetch. Afzender: noreply@szinn.ai (domein in Resend
// geverifieerd via DNS). Zonder RESEND_API_KEY wordt mail overgeslagen en
// gelogd, zodat lokaal testen en de rest van de pipeline gewoon doorwerken.
//
// Huisstijl: gebaseerd op de SZINN e-mail stijlgids — smalle banner, gouden
// lijn, Cormorant-serif koppen, crème kaders, gouden knop, donkere voettekst
// met de vaste signatuurregel. E-mail-client-proof: tabel-layout + inline CSS.

const FROM = () => process.env.EMAIL_FROM || 'SZINN <noreply@szinn.ai>';
const SITE = () => (process.env.URL || 'https://szinn.ai').replace(/\/$/, '');
// Waar admin-notificaties (nieuwe aanvraag, mislukte generatie) heen gaan.
// Bewust los van ADMIN_EMAIL: dat is het inlog-account van het admin-paneel.
const ALERT_TO = () => process.env.ADMIN_ALERT_EMAIL || 'danillo@udefine.nl';

async function sendEmail({ to, subject, html, headers }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email overgeslagen — geen RESEND_API_KEY] aan: ${to} | ${subject}`);
    return { skipped: true };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM(), to: [to], subject, html, ...(headers && { headers }) }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Resend ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json();
}

// ── Huisstijl ────────────────────────────────────────────────────────────────
const FONTS = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Jost:wght@300;400;500&display=swap";
const SERIF = "'Cormorant Garamond',Georgia,'Times New Roman',serif";
const SANS = "'Jost',Helvetica,Arial,sans-serif";

const COPY = {
  nl: { signature: 'Remember who you are.', warmth: 'Met warme groet,', facilitator: 'SZINN · szinn.ai', rights: 'Alle rechten voorbehouden', remember: 'Herinner je wie je bent.' },
  en: { signature: 'Remember who you are.', warmth: 'With warmth,', facilitator: 'SZINN · szinn.ai', rights: 'All rights reserved', remember: 'Remember who you are.' },
};
const t = (lang) => COPY[lang === 'en' ? 'en' : 'nl'];

// Volledige mail rond de body-inhoud (inner). preheader = verborgen previewtekst.
function layout(inner, { preheader = '', lang = 'nl', footNote = '' } = {}) {
  const c = t(lang);
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="${lang === 'en' ? 'en' : 'nl'}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<link href="${FONTS}" rel="stylesheet">
<!--[if mso]><style>* {font-family: Georgia, 'Times New Roman', serif !important;}</style><![endif]-->
</head>
<body style="margin:0;padding:0;background:#E7E1D6;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#E7E1D6;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E7E1D6;">
<tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#FFFFFF;border:1px solid rgba(166,124,58,0.18);border-radius:4px;overflow:hidden;">
    <!-- BANNER -->
    <tr><td style="background:#F0EBE2;padding:34px 44px 26px;text-align:center;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
        <tr>
          <td style="padding-right:16px;vertical-align:middle;"><img src="${SITE()}/assets/email-logo.png" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border:0;"></td>
          <td style="vertical-align:middle;font-family:${SERIF};font-size:34px;font-weight:600;letter-spacing:0.2em;color:#A67C3A;line-height:1;">SZINN</td>
        </tr>
      </table>
      <div style="width:44px;height:1px;background:#C9A96E;line-height:1px;font-size:0;margin:14px auto 12px;">&nbsp;</div>
      <div style="font-family:${SANS};font-size:10px;font-weight:500;letter-spacing:0.32em;text-transform:uppercase;color:#8a7860;">Alignment Blueprint</div>
    </td></tr>
    <tr><td style="height:3px;background:#C9A96E;line-height:3px;font-size:0;">&nbsp;</td></tr>
    <!-- BODY -->
    <tr><td style="padding:38px 44px 30px;font-family:${SANS};font-size:15px;line-height:1.85;font-weight:300;color:#2c2622;">
${inner}
    </td></tr>
    <!-- FOOTER -->
    <tr><td style="background:#0D0A07;padding:26px 44px;text-align:center;">
      <div style="font-family:${SERIF};font-style:italic;font-size:15px;color:rgba(244,236,221,0.6);margin-bottom:12px;">${c.remember}</div>
      <div style="font-family:${SANS};font-size:11px;letter-spacing:0.04em;color:rgba(201,169,110,0.75);line-height:1.7;">
        Elly Elizabeth Korving &middot; SZINN &middot; <a href="https://szinn.ai" style="color:rgba(201,169,110,0.85);text-decoration:none;">szinn.ai</a>
      </div>
      <div style="font-family:${SANS};font-size:9px;letter-spacing:0.03em;color:rgba(201,169,110,0.4);margin-top:14px;">&copy; ${year} Alterego BV &middot; ${c.rights}</div>
    </td></tr>
  </table>
  ${footNote ? `<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;"><tr><td style="padding:14px 8px;text-align:center;font-family:${SANS};font-size:12px;line-height:1.6;color:#5b5046;">${footNote}</td></tr></table>` : ''}
</td></tr>
</table>
</body></html>`;
}

// ── Bouwstenen (retourneren HTML voor in de body) ─────────────────────────────
const heading = (text) =>
  `<div style="font-family:${SERIF};font-size:27px;font-weight:600;line-height:1.25;color:#1f1a14;margin:0 0 18px;">${text}</div>`;

const p = (html, style = '') =>
  `<p style="margin:0 0 16px;${style}">${html}</p>`;

const infoBox = (html) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;"><tr><td style="background:#FBF8F3;border:1px solid rgba(166,124,58,0.18);border-radius:6px;padding:16px 18px;font-family:${SANS};font-size:13px;line-height:1.7;font-weight:300;color:#5b5046;">${html}</td></tr></table>`;

const credsBox = (rows) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;"><tr><td style="background:#F6F1E8;border:1px solid rgba(166,124,58,0.18);border-radius:6px;padding:16px 20px;font-family:${SANS};font-size:14px;line-height:1.9;color:#2c2622;">${rows}</td></tr></table>`;

const code = (text) =>
  `<code style="background:rgba(201,169,110,0.15);padding:2px 8px;border-radius:3px;font-family:'Courier New',monospace;">${esc(text)}</code>`;

const divider = () =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="width:70px;border-top:1px solid rgba(166,124,58,0.3);font-size:0;line-height:0;">&nbsp;</td><td style="padding:0 10px;color:#C9A96E;font-size:9px;">&#9670;</td><td style="width:70px;border-top:1px solid rgba(166,124,58,0.3);font-size:0;line-height:0;">&nbsp;</td></tr></table>`;

const quote = (text) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;"><tr><td style="background:#F6F1E8;border-left:3px solid #C9A96E;padding:16px 20px;font-family:${SERIF};font-style:italic;font-size:17px;line-height:1.6;color:#1f1a14;">&ldquo;${text}&rdquo;</td></tr></table>`;

const softLine = (text) =>
  `<div style="font-family:${SERIF};font-style:italic;font-size:19px;color:#A67C3A;margin:26px 0 22px;line-height:1.5;">${text}</div>`;

const button = (href, label) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 22px;"><tr><td style="background:#8A6B2E;border-radius:4px;"><a href="${href}" style="display:inline-block;padding:13px 30px;font-family:${SANS};font-size:12px;font-weight:500;letter-spacing:0.12em;text-transform:uppercase;color:#FFFFFF;text-decoration:none;">${esc(label)}</a></td></tr></table>`;

const signature = (lang) => {
  const c = t(lang);
  return `<p style="margin:0 0 2px;">${c.warmth}</p>
<p style="margin:0;font-family:${SERIF};font-size:22px;font-weight:500;color:#1f1a14;">Elly Elizabeth Korving</p>
<p style="margin:2px 0 0;font-size:12px;letter-spacing:0.04em;color:#8a7860;">${c.facilitator}</p>`;
};

// ── Mail 1 — direct na insturen van de vragenlijst ────────────────────────────
async function sendAccountEmail({ to, name, lang = 'nl', card = false }) {
  const en = lang === 'en';
  // Cadeaubon uit de winkel: niets besteld en de (korte) intake is al af.
  if (card) {
    const inner = heading(en ? `Welcome, ${esc(name)}. Your gift is activated.` : `Welkom, ${esc(name)}. Je cadeau is geactiveerd.`) +
      p(en
        ? 'Your personal <b style="font-weight:500;">SZINN Alignment Blueprint</b> is now being made from your birth details. You will receive an email with your login details the moment it is ready.'
        : 'Jouw persoonlijke <b style="font-weight:500;">SZINN Alignment Blueprint</b> wordt nu gemaakt op basis van je geboortegegevens. Je ontvangt een e-mail met je inloggegevens zodra hij klaarstaat.') +
      softLine('Remember who you are.') + signature(lang);
    return sendEmail({
      to, subject: en ? 'Your SZINN gift is activated' : 'Je SZINN-cadeau is geactiveerd',
      html: layout(inner, { lang, preheader: en ? 'Your Blueprint is being made.' : 'Je Blueprint wordt gemaakt.' }),
    });
  }
  // Persoonlijke intakelink — de vragenlijst laadt opgeslagen antwoorden vanzelf
  // zodra je ingelogd bent, dus geen token in de URL nodig.
  const intakeUrl = `${SITE()}${en ? '/intake-en' : '/intake'}`;
  // Geen inloggegevens hier: die komen pas in de klaar-mail (sendReadyEmail).
  const inner = en
    ? heading(`Thank you for your order, ${esc(name)}.`) +
      p('If you have <b style="font-weight:500;">already completed the intake questionnaire</b>, your personal SZINN Alignment Blueprint is on its way — this can take a few hours and you will receive an email the moment it is ready.') +
      p("Haven't filled it in yet? Complete your personal intake questionnaire here and we'll get started for you.") +
      button(intakeUrl, 'Complete your intake questionnaire') +
      softLine('Remember who you are.') +
      signature(lang)
    : heading(`Bedankt voor je bestelling, ${esc(name)}.`) +
      p('Als je het <b style="font-weight:500;">intakeformulier al hebt ingevuld</b>, is jouw persoonlijke SZINN Alignment Blueprint onderweg — dit kan een aantal uur duren en je ontvangt een e-mail zodra hij klaarstaat.') +
      p('Nog niet ingevuld? Vul hier je persoonlijke intakeformulier in, dan gaan we voor je aan de slag.') +
      button(intakeUrl, 'Vul je intakeformulier in') +
      softLine('Remember who you are.') +
      signature(lang);
  return sendEmail({
    to,
    subject: en ? 'Your SZINN Blueprint is being composed' : 'Je SZINN Blueprint wordt samengesteld',
    html: layout(inner, { lang, preheader: en ? 'Your personal Blueprint is being composed.' : 'Je persoonlijke Blueprint wordt samengesteld.' }),
  });
}

// ── Mail — wachtwoord opnieuw ingesteld (aangevraagd via "wachtwoord vergeten") ─
async function sendPasswordResetEmail({ to, name, newPassword, lang = 'nl' }) {
  const en = lang === 'en';
  const loginUrl = `${SITE()}/app#acc`;
  const creds = credsBox(
    en
      ? `<b style="font-weight:500;">Your new password.</b><br>Email: ${code(to)}<br>Password: ${code(newPassword)}<br><span style="font-size:12px;color:#8a7860;">Log in with this password — you can change it later in your profile.</span>`
      : `<b style="font-weight:500;">Je nieuwe wachtwoord.</b><br>E-mail: ${code(to)}<br>Wachtwoord: ${code(newPassword)}<br><span style="font-size:12px;color:#8a7860;">Log hiermee in — je kunt het daarna wijzigen in je profiel.</span>`
  );
  const inner = en
    ? heading(`Your new password, ${esc(name)}.`) +
      p('You requested a new password for your SZINN portal. Use the password below to log in. Your previous password no longer works.') +
      creds +
      button(loginUrl, 'Go to the portal') +
      infoBox("Didn't request this? Someone may have entered your email address. Your account is safe as long as no one can read your email — simply reset again or contact us if in doubt.") +
      softLine('Remember who you are.') +
      signature(lang)
    : heading(`Je nieuwe wachtwoord, ${esc(name)}.`) +
      p('Je hebt een nieuw wachtwoord aangevraagd voor je SZINN-portaal. Log in met het onderstaande wachtwoord. Je vorige wachtwoord werkt niet meer.') +
      creds +
      button(loginUrl, 'Naar het portaal') +
      infoBox('Heb je dit niet aangevraagd? Dan heeft iemand mogelijk je e-mailadres ingevuld. Zolang niemand bij je e-mail kan is je account veilig — vraag gerust opnieuw een herstel aan of neem contact op bij twijfel.') +
      softLine('Remember who you are.') +
      signature(lang);
  return sendEmail({
    to,
    subject: en ? 'Your new SZINN password' : 'Je nieuwe SZINN-wachtwoord',
    html: layout(inner, { lang, preheader: en ? 'Your new password is inside.' : 'Je nieuwe wachtwoord staat hierin.' }),
  });
}

// ── Mail 1b — tussentijds opgeslagen: account aangemaakt, hier ga je verder ────
async function sendDraftEmail({ to, name, tempPassword, lang = 'nl' }) {
  const en = lang === 'en';
  const continueUrl = `${SITE()}${en ? '/intake-en' : '/intake'}`;
  const creds = credsBox(
    en
      ? `<b style="font-weight:500;">An account has been created for you.</b><br>Email: ${code(to)}<br>Password: ${code(tempPassword)}`
      : `<b style="font-weight:500;">Er is een account voor je aangemaakt.</b><br>E-mail: ${code(to)}<br>Wachtwoord: ${code(tempPassword)}`
  );
  const inner = en
    ? heading(`Your answers are safe, ${esc(name)}.`) +
      p('You have <b style="font-weight:500;">saved</b> your questionnaire. Take all the time you need — you can continue whenever it suits you.') +
      creds +
      p('Open the questionnaire while logged in and your saved answers load automatically.') +
      button(continueUrl, 'Continue your questionnaire') +
      softLine('Remember who you are.') +
      signature(lang)
    : heading(`Je antwoorden zijn veilig, ${esc(name)}.`) +
      p('Je hebt je vragenlijst <b style="font-weight:500;">opgeslagen</b>. Neem gerust de tijd — je maakt hem af wanneer het jou uitkomt.') +
      creds +
      p('Open de vragenlijst terwijl je ingelogd bent en je opgeslagen antwoorden worden automatisch ingeladen.') +
      button(continueUrl, 'Ga verder met je vragenlijst') +
      softLine('Remember who you are.') +
      signature(lang);
  return sendEmail({
    to,
    subject: en ? 'Your SZINN questionnaire is saved — continue anytime' : 'Je SZINN vragenlijst is opgeslagen — ga verder wanneer je wilt',
    html: layout(inner, { lang, preheader: en ? 'Your questionnaire is saved.' : 'Je vragenlijst is opgeslagen.' }),
  });
}

// ── Mail 2 — blueprint klaar (aflevering) ─────────────────────────────────────
// gift = { senderName, message }: cadeau-order → de mail vertelt van wie het komt (en
// is tegelijk de eerste mail die de ontvanger krijgt: inloggegevens zitten erin).
async function sendReadyEmail({ to, name, orderId, lang = 'nl', personal = '', password = '', gift = null, editions = [] }) {
  const en = lang === 'en';
  // v7: noem de edities die in het dashboard klaarstaan (geen directe links: die verlopen na een uur).
  const ED = en
    ? { digitaal: 'A4 · Digital (to read on screen)', a5digitaal: 'A5 · Travel Edition (for phone or tablet)', a4boek: 'A4 · Book (to print and write in)', a5boek: 'A5 · Book · Travel Edition' }
    : { digitaal: 'A4 · Digitaal (om op scherm te lezen)', a5digitaal: 'A5 · Travel Edition (voor telefoon of tablet)', a4boek: 'A4 · Boek (om te printen en in te schrijven)', a5boek: 'A5 · Boek · Travel Edition' };
  const edLine = editions.length > 1
    ? p((en ? 'You will find it there in these editions:<br>' : 'Je vindt hem daar in deze edities:<br>') + editions.map(e => esc(ED[e] || e)).join('<br>'))
    : '';
  const from = gift ? (gift.senderName ? esc(gift.senderName) : (en ? 'someone who cares about you' : 'iemand die om je geeft')) : '';
  const giftIntro = gift
    ? p(en
        ? `<b style="font-weight:500;">${from}</b> has given you a personal <b style="font-weight:500;">SZINN Alignment Blueprint</b> — a warm, in-depth mirror woven from astrology, numerology and Kabbalah, made uniquely for you.`
        : `<b style="font-weight:500;">${from}</b> heeft je een persoonlijke <b style="font-weight:500;">SZINN Alignment Blueprint</b> cadeau gedaan — een warme, diepgaande spiegel, geweven uit astrologie, numerologie en Kabbalah, speciaal voor jou.`)
      + (gift.message ? quote(esc(gift.message)) : '')
    : '';
  // Knop gaat naar het nieuwe dashboard (/app); daar staat ook de inlog.
  const viewUrl = `${SITE()}/app`;
  // Wachtwoorden staan gehasht; de aanroeper zet bij oplevering een vers wachtwoord
  // zodat e-mail + wachtwoord samen in deze mail staan. Zonder (admin) alleen het adres.
  const loginUrl = `${SITE()}/app#acc`;
  const creds = credsBox(
    password
      ? (en
        ? `<b style="font-weight:500;">Your login details.</b><br>Email: ${code(to)}<br>Password: ${code(password)}<br><span style="font-size:12px;color:#8a7860;">This password replaces any earlier one — you can change it later in your profile.</span>`
        : `<b style="font-weight:500;">Je inloggegevens.</b><br>E-mail: ${code(to)}<br>Wachtwoord: ${code(password)}<br><span style="font-size:12px;color:#8a7860;">Dit wachtwoord vervangt eerdere wachtwoorden — je kunt het later wijzigen in je profiel.</span>`)
      : (en
        ? `<b style="font-weight:500;">Log in with:</b> ${code(to)}<br><span style="font-size:12px;color:#8a7860;">Lost your password? Click “Forgot password?” on the <a href="${loginUrl}" style="color:#8a6a3a;">login page</a> and we'll email you a new one.</span>`
        : `<b style="font-weight:500;">Inloggen met:</b> ${code(to)}<br><span style="font-size:12px;color:#8a7860;">Wachtwoord kwijt? Klik op de <a href="${loginUrl}" style="color:#8a6a3a;">inlogpagina</a> op “Wachtwoord vergeten?” en je krijgt direct een nieuw wachtwoord gemaild.</span>`)
  );
  const inner = en
    ? heading(`Your Blueprint has arrived, ${esc(name)}.`) +
      giftIntro +
      p('It is ready for you today: a mirror, not a prediction. Not a truth about who you should be, but a reflection of what is already present in your chart.') +
      p('Read it slowly. One section at a time is enough. Let the words land where they resonate and leave the rest; you are always the only expert on yourself.') +
      divider() +
      p('When you are ready, your personal Alignment Blueprint is waiting in your dashboard — composed from your birth chart, your numbers and your soul task.') +
      edLine +
      button(viewUrl, 'Begin your journey') +
      creds +
      p('In your dashboard you can also start the 30-day journey: one goal of your own and five minutes a day to bring your Blueprint into your daily life.') +
      p('Reading it together with someone dear to you is welcome. Sometimes another voice reflects back what you could not yet put into words.') +
      softLine('Remember who you are.') +
      signature(lang)
    : heading(`Je Blueprint is er, ${esc(name)}.`) +
      giftIntro +
      p('Hij staat vandaag voor je klaar: een spiegel, geen voorspelling. Geen waarheid over wie je zou moeten zijn, maar een weerspiegeling van wat er al in je kaart aanwezig is.') +
      (personal ? p(esc(personal)) : '') +
      p('SZINN is het systeem dat ik heb gebouwd en samenbreng; het doet alle berekeningen zelf.') +
      p('Lees hem rustig. Eén sectie tegelijk is genoeg. Laat de woorden landen waar ze resoneren en laat de rest; jij bent en blijft de enige expert op jezelf.') +
      divider() +
      p('Wanneer je er klaar voor bent, wacht je persoonlijke Alignment Blueprint in je dashboard — samengesteld uit jouw geboortekaart, jouw getallen en jouw zielstaak.') +
      edLine +
      button(viewUrl, 'Begin je reis') +
      creds +
      p('In je dashboard kun je ook de 30 dagen reis starten: één eigen doel en vijf minuten per dag om je Blueprint in je dagelijks leven te brengen.') +
      p('Hem samen lezen met iemand die je dierbaar is, mag. Soms weerkaatst een andere stem wat je zelf nog niet in woorden had.') +
      softLine('Remember who you are.') +
      signature(lang);
  return sendEmail({
    to,
    subject: gift
      ? (en ? `${gift.senderName || 'Someone'} gave you a SZINN Alignment Blueprint ✦` : `${gift.senderName || 'Iemand'} gaf je een SZINN Alignment Blueprint ✦`)
      : (en ? 'Your SZINN Alignment Blueprint has arrived ✦' : 'Je SZINN Alignment Blueprint is er ✦'),
    html: layout(inner, { lang, preheader: en ? 'Your personal Alignment Blueprint is ready for you.' : 'Je persoonlijke Alignment Blueprint staat voor je klaar.' }),
  });
}

// ── Cadeau — uitnodiging voor de ontvanger ────────────────────────────────────
// De ontvanger heeft nog geen geboortegegevens; de mail nodigt uit om de code
// te verzilveren: account maken → intake invullen → eigen blueprint.
async function sendGiftEmail({ to, recipientName, senderName, giftCode, personalMessage, lang = 'nl' }) {
  const en = lang === 'en';
  const redeemUrl = `${SITE()}/cadeau/verzilveren?code=${encodeURIComponent(giftCode)}`;
  const greeting = recipientName ? (en ? `Dear ${esc(recipientName)},` : `Lieve ${esc(recipientName)},`) : (en ? 'Hello,' : 'Hallo,');
  const from = senderName ? esc(senderName) : (en ? 'someone who cares about you' : 'iemand die om je geeft');
  const inner = en
    ? heading('A gift has been made for you.') +
      p(`${greeting}`) +
      p(`<b style="font-weight:500;">${from}</b> has given you a personal <b style="font-weight:500;">SZINN Alignment Blueprint</b> — a warm, in-depth mirror woven from astrology, numerology and Kabbalah, made uniquely for you.`) +
      (personalMessage ? quote(esc(personalMessage)) : '') +
      p('To receive it, open the link below, create your account and answer a few reflective questions. Your personal Blueprint is then composed for you.') +
      infoBox(`Your gift code: ${code(giftCode)}`) +
      button(redeemUrl, 'Redeem your gift') +
      softLine('Remember who you are.') +
      signature(lang)
    : heading('Er is een cadeau voor je gemaakt.') +
      p(`${greeting}`) +
      p(`<b style="font-weight:500;">${from}</b> heeft je een persoonlijke <b style="font-weight:500;">SZINN Alignment Blueprint</b> cadeau gedaan — een warme, diepgaande spiegel, geweven uit astrologie, numerologie en Kabbalah, speciaal voor jou.`) +
      (personalMessage ? quote(esc(personalMessage)) : '') +
      p('Om hem te ontvangen, open je de link hieronder, maak je een account aan en beantwoord je een paar reflectievragen. Daarna wordt jouw persoonlijke Blueprint voor je samengesteld.') +
      infoBox(`Jouw cadeaucode: ${code(giftCode)}`) +
      button(redeemUrl, 'Verzilver je cadeau') +
      softLine('Remember who you are.') +
      signature(lang);
  return sendEmail({
    to,
    subject: en ? `${senderName || 'Someone'} gave you a SZINN Alignment Blueprint ✦` : `${senderName || 'Iemand'} gaf je een SZINN Alignment Blueprint ✦`,
    html: layout(inner, { lang, preheader: en ? 'A personal SZINN Alignment Blueprint has been gifted to you.' : 'Een persoonlijke SZINN Alignment Blueprint is aan jou cadeau gedaan.' }),
  });
}

// Bevestiging aan de gever dat het cadeau is ingepland/verstuurd
async function sendGiftConfirmationEmail({ to, senderName, recipientEmail, sendDate, giftCode, book = false, lang = 'nl' }) {
  const en = lang === 'en';
  const scheduled = sendDate && sendDate !== 'now';
  // 2026-10-21 → 21 oktober 2026 / 21 October 2026
  const day = scheduled ? new Date(sendDate + 'T12:00:00Z').toLocaleDateString(en ? 'en-GB' : 'nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
  // Zonder giftCode (nieuwe flow): de ontvanger hoeft niets te verzilveren; de
  // Blueprint wordt nu gemaakt en de mail met inloggegevens gaat op de datum weg.
  const inner = en
    ? heading('Your gift is on its way.') +
      p(`Thank you, ${esc(senderName || 'you')}. ${scheduled ? `Your SZINN Blueprint gift will be delivered to <b style="font-weight:500;">${esc(recipientEmail)}</b> on <b style="font-weight:500;">${esc(day)}</b>.` : `Your SZINN Blueprint gift has just been sent to <b style="font-weight:500;">${esc(recipientEmail)}</b>.`}`) +
      (giftCode
        ? infoBox(`Gift code: ${code(giftCode)} — this is the code your recipient uses to redeem their Blueprint.`)
        : p(`${book ? 'The Blueprint and the printed book are being made now; the book is sent to the delivery address as soon as it is printed. ' : 'The Blueprint is being composed now. '}On that day, the recipient receives an email with their login details and a link to their dashboard — nothing more is needed from you.`)) +
      signature(lang)
    : heading('Je cadeau is onderweg.') +
      p(`Dank je, ${esc(senderName || '')}. ${scheduled ? `Je SZINN Blueprint-cadeau wordt bezorgd bij <b style="font-weight:500;">${esc(recipientEmail)}</b> op <b style="font-weight:500;">${esc(day)}</b>.` : `Je SZINN Blueprint-cadeau is zojuist verstuurd naar <b style="font-weight:500;">${esc(recipientEmail)}</b>.`}`) +
      (giftCode
        ? infoBox(`Cadeaucode: ${code(giftCode)} — dit is de code waarmee de ontvanger de Blueprint verzilvert.`)
        : p(`${book ? 'De Blueprint en het gedrukte boek worden nu gemaakt; het boek gaat naar het bezorgadres zodra het gedrukt is. ' : 'De Blueprint wordt nu samengesteld. '}Op die dag krijgt de ontvanger een e-mail met inloggegevens en een link naar het dashboard — jij hoeft verder niets te doen.`)) +
      signature(lang);
  return sendEmail({
    to,
    subject: en ? 'Thank you for your order: your SZINN gift is on its way ✦' : 'Bedankt voor je bestelling: je SZINN-cadeau is onderweg ✦',
    html: layout(inner, { lang }),
  });
}

// ── Admin-notificaties (intern, zelfde stijl) ─────────────────────────────────
async function sendAdminAlert({ orderId, error, attempts }) {
  const inner = heading('Blueprint-generatie mislukt') +
    infoBox(`Order: <b style="font-weight:500;">${esc(orderId)}</b><br>Pogingen: ${attempts}`) +
    `<pre style="background:#F6F1E8;border-radius:6px;padding:12px;font-size:12px;white-space:pre-wrap;font-family:'Courier New',monospace;color:#2c2622;">${esc(String(error).slice(0, 1500))}</pre>` +
    p('Herstart de generatie via het admin-paneel of onderzoek de fout in de Netlify function logs.');
  return sendEmail({ to: ALERT_TO(), subject: `⚠️ SZINN blueprint-generatie mislukt: ${orderId}`, html: layout(inner, { lang: 'nl' }) });
}

async function sendNewOrderEmail({ orderId, clientName, email, birthDate, birthLocation, language }) {
  const inner = heading('Nieuwe blueprint-aanvraag') +
    infoBox(`Order: <b style="font-weight:500;">${esc(orderId)}</b><br>Naam: <b style="font-weight:500;">${esc(clientName || '—')}</b><br>E-mail: ${esc(email)}<br>Geboortedatum: ${esc(birthDate || '—')}<br>Geboorteplaats: ${esc(birthLocation || '—')}<br>Taal: ${esc((language || 'nl').toUpperCase())}`) +
    p('De generatie is automatisch gestart. Je ontvangt alleen nog een mail als deze mislukt.');
  return sendEmail({ to: ALERT_TO(), subject: `Nieuwe SZINN aanvraag: ${clientName || email} (${orderId})`, html: layout(inner, { lang: 'nl' }) });
}

// Interne melding: er staat nieuwe feedback klaar in het admin-dashboard.
// Los van ALERT_TO: feedback gaat naar info@szinn.nl (env override mogelijk).
const FEEDBACK_TO = () => process.env.FEEDBACK_ALERT_EMAIL || 'info@szinn.nl';
async function sendFeedbackAlert({ name, email, rating, message, lang } = {}) {
  const stars = rating ? '★'.repeat(rating) + '☆'.repeat(5 - rating) : '—';
  const inner = heading('Nieuwe feedback ontvangen') +
    infoBox(`Van: <b style="font-weight:500;">${esc(name || 'Anoniem')}</b>${email ? ` &middot; ${esc(email)}` : ''}<br>Beoordeling: ${stars}<br>Taal: ${esc((lang || 'nl').toUpperCase())}`) +
    `<pre style="background:#F6F1E8;border-radius:6px;padding:12px;font-size:13px;white-space:pre-wrap;font-family:${SANS};color:#2c2622;">${esc(message)}</pre>` +
    p(`Bekijk alle feedback in het <a href="${SITE()}/admin" style="color:#A67C3A;">admin-dashboard</a>.`);
  return sendEmail({ to: FEEDBACK_TO(), subject: '💬 Nieuwe SZINN feedback', html: layout(inner, { lang: 'nl' }) });
}

function esc(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

// ── Dagelijkse reading (zelfde inhoud als de WhatsApp-variant, per e-mail) ─────
async function sendDailyReadingEmail({ to, name, theme, focus, lang = 'nl' }) {
  const en = lang === 'en';
  const firstName = (name || '').trim().split(/\s+/)[0] || (en ? 'there' : 'daar');
  const inner = en
    ? heading(`Your reading for today, ${esc(firstName)}.`) +
      infoBox(`Today's theme: <b style="font-weight:500;">${esc(theme)}</b><br>Focus: ${esc(focus)}`) +
      button(`${SITE()}/portaal`, 'Open your dashboard') +
      softLine('Remember who you are.')
    : heading(`Je reading voor vandaag, ${esc(firstName)}.`) +
      infoBox(`Thema van vandaag: <b style="font-weight:500;">${esc(theme)}</b><br>Focus: ${esc(focus)}`) +
      button(`${SITE()}/portaal`, 'Open je dashboard') +
      softLine('Remember who you are.');
  return sendEmail({
    to,
    subject: en ? 'Your SZINN reading for today 🌙' : 'Je SZINN reading van vandaag 🌙',
    html: layout(inner, { lang, preheader: en ? `Today: ${theme}` : `Vandaag: ${theme}` }),
  });
}

// ── Opvolgmails na aankoop: uitnodiging voor de 30 dagen (lib/followup.js) ────
// step 1 = twee dagen na aankoop, step 2 = laatste herinnering vijf dagen later.
async function sendFollowupEmail({ to, name, step = 1, lang = 'nl', priceCents = 369, stopUrl = '' }) {
  const en = lang === 'en';
  const first = esc((name || '').trim().split(/\s+/)[0] || (en ? 'there' : 'daar'));
  const price = '&euro;' + (priceCents / 100).toFixed(2).replace('.', en ? '.' : ',');
  // ?lang: de app kiest zijn taal uit de URL (anders Nederlands in een verse browser).
  const url = `${SITE()}/app?lang=${en ? 'en' : 'nl'}#start30`;
  const box = en
    ? `<b style="font-weight:500;">What you get</b><br>&bull; A personal goal and weekly themes based on your blueprint<br>&bull; A short morning and evening practice every day<br>&bull; Your daily reading and the Companion for your questions<br>&bull; ${price} per month, cancel anytime`
    : `<b style="font-weight:500;">Wat je krijgt</b><br>&bull; Een persoonlijk doel en weekthema's op basis van jouw blueprint<br>&bull; Elke dag een korte ochtend- en avondoefening<br>&bull; Je dagduiding en de Companion voor je vragen<br>&bull; ${price} per maand, per maand opzegbaar`;
  const intro = en
    ? (step === 1
      ? heading(`Your blueprint is here, ${first}. What now?`) +
        p('Your Alignment Blueprint shows who you are. The 30 days help you live by it, one small step a day, at your own pace.')
      : heading(`One more note about your 30 days, ${first}.`) +
        p('A few days ago I sent you an invitation for the 30 days. Maybe the moment was not right yet. This is the last reminder you will get about it.'))
    : (step === 1
      ? heading(`Je blueprint is er, ${first}. En nu?`) +
        p('Je Alignment Blueprint laat zien wie je bent. De 30 dagen helpen je om er ook naar te leven, elke dag een kleine stap, in je eigen tempo.')
      : heading(`Nog even over je 30 dagen, ${first}.`) +
        p('Een paar dagen geleden stuurde ik je een uitnodiging voor de 30 dagen. Misschien was het moment er nog niet. Dit is de laatste herinnering die je hierover krijgt.'));
  const inner = intro + infoBox(box) +
    button(url, en ? 'Start your 30 days' : 'Start je 30 dagen') +
    p(en ? 'Log in with your own details and start your 30 days there.' : 'Log in met je eigen gegevens en start daar je 30 dagen.', 'font-size:13px;color:#5b5046;') +
    softLine('Remember who you are.') + signature(lang);
  return sendEmail({
    to,
    // Afmeldknop van de mailclient zelf (Gmail e.d.); de route accepteert die POST.
    headers: stopUrl ? { 'List-Unsubscribe': `<${stopUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined,
    subject: en
      ? (step === 1 ? 'Your next step: 30 days with your blueprint' : 'Last reminder: your 30 days')
      : (step === 1 ? 'Je volgende stap: 30 dagen met je blueprint' : 'Laatste herinnering: je 30 dagen'),
    html: layout(inner, {
      lang,
      preheader: en ? `30 days of daily guidance for ${(priceCents / 100).toFixed(2)} euro per month` : `30 dagen dagelijkse begeleiding voor ${(priceCents / 100).toFixed(2).replace('.', ',')} euro per maand`,
      footNote: stopUrl ? (en
        ? `You receive this because you have an Alignment Blueprint. <a href="${stopUrl}" style="color:#5b5046;text-decoration:underline;">No more reminders about the 30 days</a>`
        : `Je krijgt deze mail omdat je een Alignment Blueprint hebt. <a href="${stopUrl}" style="color:#5b5046;text-decoration:underline;">Geen herinnering meer over de 30 dagen</a>`) : '',
    }),
  });
}

module.exports = {
  sendFollowupEmail,
  sendEmail, sendAccountEmail, sendDraftEmail, sendReadyEmail,
  sendGiftEmail, sendGiftConfirmationEmail, sendAdminAlert, sendNewOrderEmail,
  sendPasswordResetEmail, sendDailyReadingEmail, sendFeedbackAlert,
};
