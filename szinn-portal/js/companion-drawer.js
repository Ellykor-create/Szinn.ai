/* SZINN Companion — side drawer (coming soon).
   Zelfstandige component: injecteert eigen stijl, een zwevende launcher en een
   uitschuivend paneel. De chat staat bewust op "binnenkort beschikbaar" — de
   gebruiker kan het paneel openen en warm worden gemaakt, maar nog niet chatten.
   Insluiten met: <script src="../js/companion-drawer.js"></script> */
(function () {
  if (window.__szinnCompanionDrawer) return;
  window.__szinnCompanionDrawer = true;

  var lang = (window.SZINN_LANG ||
    (document.documentElement.getAttribute('lang') || 'nl')).toLowerCase().indexOf('en') === 0 ? 'en' : 'nl';

  // Docked-modus: op pagina's die window.SZINN_COMPANION_DOCK = true zetten
  // (zoals de blueprint-viewer) schuift het paneel niet als overlay óver de
  // pagina, maar naast de inhoud — blueprint links, gesprek rechts.
  var DOCKED = !!window.SZINN_COMPANION_DOCK;

  // Live-modus: de Companion voert nu echte gesprekken via /api/companion/*.
  // Zet window.SZINN_COMPANION_LIVE = false om terug te vallen op de
  // "binnenkort beschikbaar"-weergave — de coming-soon-code blijft bewaard.
  var LIVE = window.SZINN_COMPANION_LIVE !== false;

  var T = {
    nl: {
      launch: 'Companion',
      title: 'SZINN Companion',
      subtitle: 'Een rustige plek voor je vragen over je Blueprint',
      welcomeFirst: 'Leuk je te ontmoeten. Ik ben je Companion. Straks kun je me hier van alles vragen over je Blueprint: waar je jezelf in herkent, wat een stuk voor jou betekent, of welke kleine stap bij vandaag past. Ik denk rustig met je mee, zonder oordeel.',
      welcomeReturn: 'Fijn je weer te spreken. Ik ben er zo weer voor je vragen over je Blueprint: waar je jezelf in herkent, wat een stuk voor jou betekent, of welke stap bij vandaag past. We pakken het rustig op, in jouw tempo.',
      soonBadge: 'Binnenkort beschikbaar',
      soonBody: 'De Companion wordt nu met zorg voorbereid. Heel binnenkort kun je hier een echt gesprek voeren over je Blueprint.',
      placeholder: 'Binnenkort kun je hier je vraag stellen…',
      liveWelcome: 'Fijn dat je er bent. Ik ben je Companion. Stel me gerust je vragen over je Blueprint — waar je jezelf in herkent, wat een stuk voor jou betekent, of welke kleine stap bij vandaag past. Ik denk rustig met je mee, zonder oordeel.',
      askPlaceholder: 'Stel je vraag over je Blueprint…',
      errMsg: 'De Companion is even niet bereikbaar. Probeer het zo weer.',
      send: 'Stuur',
      close: 'Sluiten',
      hint: 'Je gesprekken blijven altijd van jou.',
      trialNote: 'Nog {n} van {limit} gratis vragen.',
      trialNoteDone: 'Je {limit} gratis vragen zijn op. Koop 5 extra vragen om verder te praten, of neem het abonnement (€3,69/mnd) voor 10 vragen per maand.',
      paidNote: 'Nog {n} van {limit} vragen deze maand',
      paidExtra: ' (+ {extra} extra)',
      topupNote: 'Je Companion-vragen voor deze maand zijn op. Koop 5 extra vragen of wacht tot volgende maand.',
      topupBtn: '5 extra vragen voor €3,69',
      startTrialNote: 'Je gratis proefperiode van 11 dagen is nog niet gestart. Start hem nu om met je Companion te praten.',
      startTrialBtn: 'Start mijn 11 gratis dagen',
    },
    en: {
      launch: 'Companion',
      title: 'SZINN Companion',
      subtitle: 'A calm place for your questions about your Blueprint',
      welcomeFirst: 'Lovely to meet you. I am your Companion. Soon you can ask me anything about your Blueprint here: where you recognise yourself, what a part means for you, or which small step fits today. I think along with you, gently and without judgement.',
      welcomeReturn: 'Good to talk again. Soon I will be here for your questions about your Blueprint: where you recognise yourself, what a part means for you, or which step fits today. We take it gently, at your pace.',
      soonBadge: 'Coming soon',
      soonBody: 'The Companion is being prepared with care. Very soon you will be able to have a real conversation about your Blueprint here.',
      placeholder: 'Soon you can ask your question here…',
      liveWelcome: 'Good to have you here. I am your Companion. Feel free to ask me anything about your Blueprint — where you recognise yourself, what a part means for you, or which small step fits today. I think along with you, gently and without judgement.',
      askPlaceholder: 'Ask your question about your Blueprint…',
      errMsg: 'The Companion is briefly unavailable. Please try again shortly.',
      send: 'Send',
      close: 'Close',
      hint: 'Your conversations always remain yours.',
      trialNote: '{n} of {limit} free questions left.',
      trialNoteDone: 'Your {limit} free questions are used up. Buy 5 extra questions to keep talking, or subscribe (€3.69/month) for 10 questions a month.',
      paidNote: '{n} of {limit} questions left this month',
      paidExtra: ' (+ {extra} extra)',
      topupNote: 'Your Companion questions for this month are used up. Buy 5 extra questions or wait until next month.',
      topupBtn: '5 extra questions for €3.69',
      startTrialNote: "Your free 11-day trial hasn't started yet. Start it now to talk with your Companion.",
      startTrialBtn: 'Start my 11 free days',
    },
  }[lang];

  var css = '' +
  '.szc-launch{position:fixed;right:22px;bottom:22px;z-index:9998;display:inline-flex;align-items:center;gap:9px;' +
    'background:linear-gradient(135deg,#C9A96E,#A67C3A);color:#FFFDF8;border:none;border-radius:999px;' +
    'padding:12px 20px;font-family:"Jost",sans-serif;font-size:14px;letter-spacing:.04em;cursor:pointer;' +
    'box-shadow:0 10px 30px rgba(120,86,32,.35);transition:transform .18s ease,box-shadow .18s ease}' +
  '.szc-launch:hover{transform:translateY(-2px);box-shadow:0 14px 36px rgba(120,86,32,.42)}' +
  '.szc-launch .szc-spark{font-size:15px;line-height:1}' +
  '.szc-overlay{position:fixed;inset:0;z-index:9998;background:rgba(28,24,16,.38);backdrop-filter:blur(2px);' +
    'opacity:0;visibility:hidden;transition:opacity .28s ease}' +
  '.szc-overlay.open{opacity:1;visibility:visible}' +
  '.szc-drawer{position:fixed;top:0;right:0;bottom:0;z-index:9999;width:390px;max-width:92vw;' +
    'background:linear-gradient(180deg,#FFFEFC 0%,#FBF6EC 100%);box-shadow:-18px 0 50px rgba(28,24,16,.22);' +
    'transform:translateX(100%);transition:transform .32s cubic-bezier(.22,.61,.36,1);display:flex;flex-direction:column;' +
    'font-family:"Jost",sans-serif;color:#2c2622}' +
  '.szc-drawer.open{transform:translateX(0)}' +
  '.szc-head{padding:22px 22px 16px;border-bottom:1px solid rgba(166,124,58,.18);position:relative}' +
  '.szc-eyebrow{font-size:9px;letter-spacing:.32em;text-transform:uppercase;color:#A67C3A;margin-bottom:6px}' +
  '.szc-title{font-family:"Cormorant Garamond",serif;font-size:26px;font-weight:600;color:#1f1a14;line-height:1.1}' +
  '.szc-sub{font-size:12.5px;color:#8a7860;margin-top:5px;line-height:1.5}' +
  '.szc-close{position:absolute;top:16px;right:16px;width:30px;height:30px;border:none;background:rgba(166,124,58,.1);' +
    'color:#6b5a3e;border-radius:50%;font-size:17px;line-height:1;cursor:pointer;transition:.15s}' +
  '.szc-close:hover{background:rgba(166,124,58,.2)}' +
  '.szc-body{flex:1;overflow-y:auto;padding:18px 22px}' +
  '.szc-trialnote{margin:10px 0 4px;padding:9px 13px;border:1px solid rgba(166,124,58,.28);border-radius:12px;' +
    'background:rgba(201,169,110,.12);font-size:11.5px;line-height:1.5;color:#7a6533}' +
  '.szc-trialnote.szc-paywall{padding:14px 15px;font-size:13px;color:#4a3d24;background:#FBF3E2}' +
  '.szc-topup{display:block;width:100%;margin-top:10px;padding:11px 16px;border:none;border-radius:999px;cursor:pointer;' +
    'background:linear-gradient(135deg,#C9A96E,#A67C3A);color:#FFFDF8;font-family:"Jost",sans-serif;font-size:12px;letter-spacing:.03em}' +
  '.szc-bubble{background:#F6F0E6;border:1px solid rgba(166,124,58,.16);border-radius:16px 16px 16px 4px;' +
    'padding:14px 16px;font-size:13.5px;line-height:1.7;color:#3a332a;max-width:92%}' +
  '.szc-soon{margin-top:18px;text-align:center;padding:18px 16px;border:1px dashed rgba(166,124,58,.4);' +
    'border-radius:14px;background:rgba(201,169,110,.06)}' +
  '.szc-soon-badge{display:inline-block;font-size:9px;letter-spacing:.22em;text-transform:uppercase;color:#A67C3A;' +
    'background:#F0E6CE;border:1px solid rgba(166,124,58,.35);border-radius:999px;padding:5px 14px;margin-bottom:10px}' +
  '.szc-soon-body{font-size:12.5px;line-height:1.65;color:#6b5a3e}' +
  '.szc-foot{border-top:1px solid rgba(166,124,58,.18);padding:14px 22px 18px}' +
  '.szc-inrow{display:flex;gap:8px;align-items:center;opacity:.6}' +
  '.szc-inrow input{flex:1;background:#F6F0E6;border:1px solid rgba(166,124,58,.2);border-radius:12px;' +
    'padding:11px 14px;font-family:"Jost",sans-serif;font-size:13px;color:#2c2622}' +
  '.szc-inrow input::placeholder{color:#a99b82}' +
  '.szc-inrow button{background:linear-gradient(180deg,#C9A96E,#A67C3A);color:#FFFDF8;border:none;border-radius:12px;' +
    'padding:0 18px;height:42px;font-family:"Jost",sans-serif;font-size:13px;cursor:not-allowed}' +
  '.szc-inrow.szc-live{opacity:1}' +
  '.szc-inrow.szc-live input{color:#2c2622}' +
  '.szc-inrow.szc-live button{cursor:pointer}' +
  '.szc-inrow.szc-live button:hover{filter:brightness(1.06)}' +
  '.szc-msgs{display:flex;flex-direction:column;gap:12px;margin-top:16px}' +
  '.szc-bubble.szc-me{margin-left:auto;background:linear-gradient(135deg,#C9A96E,#A67C3A);color:#FFFDF8;' +
    'border-color:transparent;border-radius:16px 16px 4px 16px}' +
  '.szc-lock{display:flex;align-items:center;gap:6px;justify-content:center;font-size:11px;color:#a08a63;margin-top:10px}' +
  '@media(max-width:600px){.szc-launch{right:14px;bottom:14px}.szc-drawer{width:100vw;max-width:100vw}}';

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var launch = document.createElement('button');
  launch.className = 'szc-launch';
  launch.setAttribute('aria-label', T.launch);
  launch.innerHTML = '<span class="szc-spark">✦</span><span>' + T.launch + '</span>';

  var overlay = document.createElement('div');
  overlay.className = 'szc-overlay';

  var drawer = document.createElement('aside');
  drawer.className = 'szc-drawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-label', T.title);
  // Body & voet verschillen per modus. Coming-soon (below) blijft bewaard zodat
  // de Companion later met één vlag weer op "binnenkort" gezet kan worden.
  var bodyInner = LIVE
    ? '<div class="szc-bubble" id="szc-greeting"></div>' +
      '<div class="szc-trialnote" id="szc-trialnote" style="display:none"></div>' +
      '<div class="szc-msgs" id="szc-msgs"></div>'
    : '<div class="szc-bubble" id="szc-greeting"></div>' +
      '<div class="szc-soon">' +
        '<span class="szc-soon-badge">' + T.soonBadge + '</span>' +
        '<div class="szc-soon-body">' + T.soonBody + '</div>' +
      '</div>';

  var footInner = LIVE
    ? '<div class="szc-inrow szc-live">' +
        '<input type="text" id="szc-input" placeholder="' + T.askPlaceholder + '">' +
        '<button type="button" id="szc-send">' + T.send + '</button>' +
      '</div>'
    : '<div class="szc-inrow">' +
        '<input type="text" placeholder="' + T.placeholder + '" disabled>' +
        '<button type="button" disabled>' + T.send + '</button>' +
      '</div>';

  drawer.innerHTML = '' +
    '<div class="szc-head">' +
      '<button class="szc-close" aria-label="' + T.close + '">×</button>' +
      '<div class="szc-eyebrow">SZINN</div>' +
      '<div class="szc-title">' + T.title + '</div>' +
      '<div class="szc-sub">' + T.subtitle + '</div>' +
    '</div>' +
    '<div class="szc-body">' + bodyInner + '</div>' +
    '<div class="szc-foot">' +
      footInner +
      '<div class="szc-lock">🔒 ' + T.hint + '</div>' +
    '</div>';

  document.body.appendChild(launch);
  document.body.appendChild(overlay);
  document.body.appendChild(drawer);

  var greeting = drawer.querySelector('#szc-greeting');
  var afterOpen = function () {}; // in LIVE-modus: geschiedenis laden
  function open() {
    // Eerste keer: kennismaken. Daarna: fijn je weer te spreken.
    var seen = false;
    try { seen = localStorage.getItem('szinn_companion_seen') === '1'; } catch (e) {}
    greeting.textContent = LIVE ? T.liveWelcome : (seen ? T.welcomeReturn : T.welcomeFirst);
    try { localStorage.setItem('szinn_companion_seen', '1'); } catch (e) {}
    afterOpen();
    // Docken kan alleen als er ruimte naast de inhoud is; op smalle schermen
    // valt het paneel terug op de overlay-weergave.
    var dock = DOCKED && window.innerWidth > 820;
    if (dock) {
      document.documentElement.classList.add('szc-docked-open');
    } else {
      overlay.classList.add('open');
    }
    drawer.classList.add('open');
  }
  function close() {
    overlay.classList.remove('open');
    drawer.classList.remove('open');
    document.documentElement.classList.remove('szc-docked-open');
  }

  launch.addEventListener('click', open);
  overlay.addEventListener('click', close);
  drawer.querySelector('.szc-close').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  // Zodat andere knoppen (bv. bestaande "Praat met je Companion") het paneel kunnen openen.
  window.SzinnCompanion = { open: open, close: close };

  // ── Live gesprek: hergebruikt de bestaande /api/companion/*-endpoints ────────
  if (LIVE) {
    var body = drawer.querySelector('.szc-body');
    var msgs = drawer.querySelector('#szc-msgs');
    var input = drawer.querySelector('#szc-input');
    var sendBtn = drawer.querySelector('#szc-send');
    var historyLoaded = false;

    var bubble = function (role, text) {
      var b = document.createElement('div');
      b.className = 'szc-bubble' + (role === 'user' ? ' szc-me' : '');
      b.textContent = text;
      msgs.appendChild(b);
      body.scrollTop = body.scrollHeight;
      return b;
    };

    // Typt het antwoord teken voor teken, alsof de Companion het intikt.
    var typeInto = function (el, text) {
      el.textContent = '';
      var i = 0;
      (function step() {
        if (i >= text.length) return;
        el.textContent += text.charAt(i++);
        body.scrollTop = body.scrollHeight;
        setTimeout(step, 18);
      })();
    };

    // Quotummelding: proef "nog X van 5 gratis vragen"; abonnee "nog X van 10
    // deze maand (+ extra)" en bij 0 een knop om 5 extra vragen te kopen.
    var trialActive = false, trialLimit = null, paidActive = false, topupOffered = false, extraLeft = 0;
    var buyTopup = function (btn, el) {
      btn.disabled = true;
      fetch('/api/companion/topup/checkout', { method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ back: window.SZINN_TOPUP_BACK || '' }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (j.url) { window.location.href = j.url; return; }
          btn.disabled = false; el.firstChild.textContent = j.error || T.errMsg;
        })
        .catch(function () { btn.disabled = false; el.firstChild.textContent = T.errMsg; });
    };
    var renderTrialNote = function (left) {
      var el = drawer.querySelector('#szc-trialnote');
      if (!el) return;
      if (left == null || !(trialActive || paidActive)) { el.style.display = 'none'; return; }
      el.textContent = '';
      el.classList.remove('szc-paywall');
      var txt = document.createElement('span');
      el.appendChild(txt);
      if (trialActive && left > 0) {
        txt.textContent = T.trialNote.replace('{n}', left).replace('{limit}', trialLimit);
      } else if (!trialActive && left > 0) {
        extraLeft = Math.min(extraLeft, left); // extra gaat pas op na de maandvragen
        txt.textContent = T.paidNote.replace('{n}', left - extraLeft).replace('{limit}', trialLimit) +
          (extraLeft ? T.paidExtra.replace('{extra}', extraLeft) : '');
      } else {
        // Paywall: proef- of maandvragen op → 5 extra vragen bijkopen.
        txt.textContent = trialActive ? T.trialNoteDone.replace('{limit}', trialLimit) : T.topupNote;
        el.classList.add('szc-paywall');
        if (topupOffered) {
          var btn = document.createElement('button');
          btn.type = 'button'; btn.className = 'szc-topup'; btn.textContent = T.topupBtn;
          btn.addEventListener('click', function () { buyTopup(btn, el); });
          el.appendChild(btn);
        }
      }
      el.style.display = 'block';
    };

    // Proef nog nooit gestart: melding + knop die de 11 dagen start (POST /api/trial/start);
    // daarna de quota opnieuw ophalen, zodat de Companion meteen werkt zonder herladen.
    var renderStartTrial = function (msg) {
      var el = drawer.querySelector('#szc-trialnote');
      el.textContent = '';
      el.classList.add('szc-paywall');
      var txt = document.createElement('span');
      txt.textContent = msg || T.startTrialNote;
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'szc-topup'; btn.textContent = T.startTrialBtn;
      btn.addEventListener('click', function () {
        btn.disabled = true;
        fetch('/api/trial/start', { method: 'POST', credentials: 'same-origin' })
          .then(function (r) { if (!r.ok) throw r; return loadState(false); })
          .then(function () { if (input) input.focus(); })
          .catch(function () { btn.disabled = false; txt.textContent = T.errMsg; });
      });
      el.appendChild(txt); el.appendChild(btn);
      el.style.display = 'block';
    };

    // Geschiedenis leeft server-side per account: een nieuwe sessie gaat verder
    // waar de vorige ophield. withMessages=false ververst alleen de quota.
    var loadState = function (withMessages) {
      return fetch('/api/companion/history', { credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (withMessages) (j.messages || []).forEach(function (m) { bubble(m.role === 'user' ? 'user' : 'assistant', m.content); });
          trialActive = !!j.trial; trialLimit = j.companionLimit;
          paidActive = !!j.paid; topupOffered = !!j.topup; extraLeft = j.extra || 0;
          if (j.startTrial) renderStartTrial(); else renderTrialNote(j.companionLeft);
        });
    };
    afterOpen = function () {
      if (historyLoaded) return;
      historyLoaded = true;
      loadState(true).catch(function () { /* geen geschiedenis is geen ramp */ });
    };

    var send = function () {
      var q = (input.value || '').trim();
      if (!q) return;
      input.value = '';
      bubble('user', q);
      var ph = bubble('assistant', '…');
      fetch('/api/companion/chat', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, lang: lang }),
      })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          typeInto(ph, j.content || j.error || T.errMsg);
          // Teller bijwerken na een gelukte beurt (server telt af).
          if (typeof j.companionLeft === 'number') renderTrialNote(j.companionLeft);
          // Maandlimiet op (429 met topup): naast de foutbubbel ook de koopknop tonen.
          if (j.topup) { topupOffered = true; if (!trialActive) paidActive = true; renderTrialNote(0); }
          if (j.startTrial) renderStartTrial(j.error);
        })
        .catch(function () { typeInto(ph, T.errMsg); });
    };

    sendBtn.addEventListener('click', send);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
  }
})();
