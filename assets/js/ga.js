// Google Analytics voor de publieke site (account SZINN, property szinn.ai,
// Google-tag GTM-MR5SCPVH). De privacyverklaring belooft: geen analysecookies
// zonder toestemming. Daarom wordt de tag pas geladen na "Akkoord"; tot die tijd
// gaat er niets naar Google. Keuze wijzigen: link op /privacy#cookies.
//
// Bewust alleen op publieke pagina's opgenomen: portaal, intake en admin hebben
// tokens en sessie-id's in de URL en die horen niet bij Google.
(function () {
  var ID = 'GTM-MR5SCPVH', KEY = 'szinn_ga';
  // Alleen op het echte domein meten; ?ga_test=1 laat de melding ook elders zien (testen).
  var live = /(^|\.)szinn\.ai$/.test(location.hostname);
  if (!live && location.search.indexOf('ga_test') < 0) return;

  function load() {
    if (!live) { console.log('[ga] toestemming gegeven; tag niet geladen buiten szinn.ai'); return; }
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
  }
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  // Link "cookiekeuze wijzigen" op de privacypagina: keuze wissen en opnieuw vragen.
  window.szinnCookieReset = function () { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };

  var choice = get();
  if (choice === 'yes') return load();
  if (choice === 'no') return;

  function show() {
    var nl = (document.documentElement.lang || 'en').slice(0, 2) === 'nl';
    var bar = document.createElement('div');
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', nl ? 'Cookiemelding' : 'Cookie notice');
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9999;' +
      'max-width:620px;margin:0 auto;background:#0D0A07;color:#F4ECDD;border:1px solid rgba(201,169,110,.45);border-radius:8px;' +
      'padding:16px 18px;font:300 14px/1.6 Jost,Helvetica,Arial,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';
    var btn = 'font:500 12px/1 Jost,Helvetica,Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;border-radius:4px;' +
      'padding:12px 18px;min-height:44px;cursor:pointer;margin:12px 8px 0 0;';
    bar.innerHTML =
      '<div>' + (nl
        ? 'Mogen wij meten hoe de site wordt gebruikt (Google Analytics)? Zonder jouw akkoord meten wij niets. '
        : 'May we measure how this site is used (Google Analytics)? Without your consent we measure nothing. ') +
      '<a href="' + (nl ? '/privacy#cookies' : '/privacy-en#cookies') + '" style="color:#C9A96E">' + (nl ? 'Meer lezen' : 'Read more') + '</a></div>' +
      '<button type="button" data-v="yes" style="' + btn + 'background:#8A6B2E;color:#fff;border:1px solid #8A6B2E">' + (nl ? 'Akkoord' : 'Accept') + '</button>' +
      '<button type="button" data-v="no" style="' + btn + 'background:transparent;color:#F4ECDD;border:1px solid rgba(244,236,221,.5)">' + (nl ? 'Liever niet' : 'No thanks') + '</button>';
    bar.addEventListener('click', function (e) {
      var v = e.target && e.target.getAttribute && e.target.getAttribute('data-v');
      if (!v) return;
      set(v); bar.remove();
      if (v === 'yes') load();
    });
    document.body.appendChild(bar);
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
