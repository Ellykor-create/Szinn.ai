// Kit v4-bestanden (PDF's, auditrapport) uit de release "order-<id>" van de private
// blueprint-runner-repo. Een edge function omdat de PDF's ± 24 MB zijn: een gewone
// function mag maar 6 MB teruggeven, deze streamt door. De getekende link uit
// lib/kit-worker.js (signedFileUrl) is de autorisatie.

// Houd gelijk met SOORTEN in lib/kit-worker.js. digitaal: eerst v7, dan de oude …_3delen.pdf van vóór v7.
const SOORT = {
  digitaal: [/_v7_A4_Digita(a)?l(_EN)?\.pdf$/, /_3delen(_v[\d.]+)?\.pdf$/],
  a5digitaal: [/_v7_A5_Travel_Edition_Digita(a)?l(_EN)?\.pdf$/],
  a4boek: [/_v7_A4_Bo(e|o)k(_EN)?\.pdf$/],
  a5boek: [/_v7_A5_Travel_Edition_Bo(e|o)k(_EN)?\.pdf$/],
  binnenwerk: [/_BOEK_binnenwerk\.pdf$/], omslag: [/_BOEK_omslag\.pdf$/], audit: [/_auditrapport\.md$/],
};
const DOWNLOAD = ['binnenwerk', 'omslag', 'audit']; // de rest (de vier edities) opent inline

// De viewer opent deze route in een iframe: een klant krijgt een leesbare melding, geen kale JSON.
const fout = (status, error, req) => {
  if (status >= 500) console.error(`kit-files: ${error}`);
  if (!(req.headers.get('accept') || '').includes('text/html')) return Response.json({ error }, { status });
  const tekst = status === 403
    ? ['Deze link is verlopen. Herlaad je dashboard om je Blueprint opnieuw te openen.', 'This link has expired. Reload your dashboard to open your Blueprint again.']
    : ['Je Blueprint is even niet bereikbaar. We zijn ermee bezig, probeer het later opnieuw.', 'Your Blueprint is temporarily unavailable. We are on it, please try again later.'];
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SZINN</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f1ea;color:#2b2620;font:18px/1.6 Georgia,serif;text-align:center;padding:24px"><div><p>${tekst[0]}</p><p style="opacity:.6">${tekst[1]}</p></div></body>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
};

async function geldig(secret, data, sig) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
  const hex = [...mac].map(b => b.toString(16).padStart(2, '0')).join('');
  let verschil = hex.length ^ sig.length;
  for (let i = 0; i < hex.length; i++) verschil |= hex.charCodeAt(i) ^ (sig.charCodeAt(i) || 0);
  return verschil === 0;
}

export default async (req) => {
  const u = new URL(req.url);
  const m = u.pathname.match(/^\/kit-files\/([\w-]+)\/(\w+)$/);
  if (!m || !Object.hasOwn(SOORT, m[2])) return fout(404, 'niet gevonden', req);
  const [, oid, soort] = m;
  const secret = Netlify.env.get('WORKER_SECRET') || '';
  const exp = u.searchParams.get('exp') || '', sig = u.searchParams.get('sig') || '';
  if (!secret || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000 || !(await geldig(secret, `${oid}:${soort}:${exp}`, sig))) {
    return fout(403, 'link verlopen of ongeldig', req);
  }

  const repo = Netlify.env.get('BLUEPRINT_RUNNER_REPO') || 'UDefine1/szinn-blueprint-runner';
  const auth = { Authorization: `Bearer ${Netlify.env.get('GITHUB_RUNNER_TOKEN')}`, 'X-GitHub-Api-Version': '2022-11-28' };
  const rel = await fetch(`https://api.github.com/repos/${repo}/releases/tags/order-${oid}`, { headers: { ...auth, Accept: 'application/vnd.github+json' } });
  if (rel.status === 404) {
    // Vóór de overstap opgeleverd: staat nog op de Railway-worker (zelfde handtekening). Weg zodra Railway is opgezegd.
    const oud = (Netlify.env.get('BLUEPRINT_WORKER_URL') || '').replace(/\/$/, '');
    return oud ? Response.redirect(`${oud}/files/${oid}/${soort}${u.search}`, 302) : fout(404, 'nog geen Blueprint', req);
  }
  if (!rel.ok) return fout(502, `GitHub HTTP ${rel.status}`, req);
  const { assets } = await rel.json();
  const asset = SOORT[soort].map(p => assets.find(a => p.test(a.name))).find(Boolean);
  if (!asset) return fout(404, 'bestand ontbreekt', req);

  // GitHub antwoordt met een redirect naar kortlevende opslag; die zonder token volgen.
  const r = await fetch(asset.url, { headers: { ...auth, Accept: 'application/octet-stream' }, redirect: 'manual' });
  const file = r.headers.get('location') ? await fetch(r.headers.get('location')) : r;
  if (!file.ok) return fout(502, `bestand ophalen: HTTP ${file.status}`, req);
  return new Response(file.body, {
    headers: {
      'Content-Type': soort === 'audit' ? 'text/markdown; charset=utf-8' : 'application/pdf',
      'Content-Disposition': `${DOWNLOAD.includes(soort) ? 'attachment' : 'inline'}; filename="${asset.name}"`,
      'Content-Length': String(asset.size),
      'Cache-Control': 'private, no-store',
    },
  });
};

export const config = { path: '/kit-files/*' };
