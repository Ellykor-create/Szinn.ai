# -*- coding: utf-8 -*-
"""SZINN Blueprint-worker. Draait de kit volledig automatisch per order:
datalaag → schrijflaag (Claude: kern, dan groep A t/m E tegelijk) → vormcontrole → bouwen (eerst A4 Digitaal, bij OK alle
edities + binnenwerk + omslag) → audit.py 3× → bij ✗ alleen de afgekeurde velden herschrijven en opnieuw bouwen → oplevering via callback.

Draait als GitHub Actions-workflow in de private runner-repo (kit + .github/workflows/blueprint.yml), één run per job.
Opslag is de repo zelf: release "order-<id>" (PDF's, auditrapport, job.tar.gz voor de rugbreedte) en release
"corpus" (eerder opgeleverde Blueprints voor de overname-controle). netlify/edge-functions/kit-files.js serveert ze.
Omgeving: ORDER_ID, ORDER_JSON (job) of RUG (mm), CALLBACK_URL, WORKER_SECRET, ANTHROPIC_API_KEY, DATA_DIR,
BLUEPRINT_MODEL, GITHUB_REPOSITORY + GH_TOKEN (voor gh)."""
import glob, html, json, os, re, shutil, subprocess, sys, tempfile, time, traceback, urllib.parse, urllib.request
from datetime import datetime

# Taal van de Blueprint vóór de imports: szinn_taal leest BLUEPRINT_LANG bij het laden (ook in de subprocessen).
_oj = os.environ.get('ORDER_JSON')
if _oj:
    os.environ['BLUEPRINT_LANG'] = 'en' if json.loads(_oj).get('blueprint_language') == 'en' else 'nl'

import datalaag, writer  # noqa: E402
from szinn_vast import LP_NAAM  # noqa: E402  (na datalaag: die zet kit/scripts op sys.path)

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = datalaag.SCRIPTS
DATA = os.environ.get('DATA_DIR', os.path.join(HERE, 'data'))
CORPUS = os.path.join(DATA, 'opgeleverd')
SECRET = os.environ.get('WORKER_SECRET', '')
MAX_RONDES = 6   # ronde 1-2 mogen naar de B1-leesbaarheid gaan; de audit houdt er dan altijd 4 over
os.makedirs(CORPUS, exist_ok=True)


def log(order_id, msg):
    print(f'{datetime.now():%H:%M:%S} {order_id}: {msg}', flush=True)


class Tegenhouden(Exception):
    """Invoer die volgens masterprompt sectie 11 niet automatisch mag worden verwerkt (twijfel = niet opleveren)."""


# ---------- invoer ----------
LANDCODE = {'Nederland': 'NL', 'Netherlands': 'NL', 'België': 'BE', 'Belgium': 'BE', 'Duitsland': 'DE', 'Germany': 'DE',
            'Frankrijk': 'FR', 'France': 'FR', 'Verenigd Koninkrijk': 'GB', 'United Kingdom': 'GB', 'Spanje': 'ES', 'Spain': 'ES',
            'Italië': 'IT', 'Italy': 'IT', 'Zwitserland': 'CH', 'Switzerland': 'CH', 'Oostenrijk': 'AT', 'Austria': 'AT',
            'Verenigde Staten': 'US', 'United States': 'US', 'Canada': 'CA', 'Australië': 'AU', 'Australia': 'AU',
            'Zuid-Afrika': 'ZA', 'South Africa': 'ZA'}
LANDCODE.update({c: c for c in set(LANDCODE.values())})  # intake stuurt sinds dec 2026 de landcode; oude orders de naam


def naamgenoten(plaats, land=None):
    """Zelfde bron als het intakeformulier (Open-Meteo): alle plaatsen met de naam van de beste treffer in het geboorteland
    (zonder land: in het land van de beste treffer), beste treffer eerst. Loenen geeft er drie."""
    # Zowel Engels als Nederlands: met alleen language=en vond "Den Haag" (Engels: The Hague) een gehucht in Zuid-Afrika.
    # Bij meerdere treffers wint de grootste plaats.
    hits, gezien = [], set()
    for taal in ('en', 'nl'):
        url = (f'https://geocoding-api.open-meteo.com/v1/search?count=10&language={taal}&format=json&name=' + urllib.parse.quote(plaats)
               + (f'&countryCode={LANDCODE[land]}' if land in LANDCODE else ''))
        with urllib.request.urlopen(url, timeout=15) as r:
            for h in json.load(r).get('results') or []:
                if h.get('id') not in gezien:
                    gezien.add(h.get('id')); hits.append(h)
    hits.sort(key=lambda h: -(h.get('population') or 0))
    if not hits:
        return []
    return [h for h in hits if h['name'].lower() == hits[0]['name'].lower() and h.get('country_code') == hits[0].get('country_code')]


def geocode(plaats, land=None):
    """Coördinaten ontbreken alleen als de klant een plaats intypte zonder een suggestie te kiezen; dan zoeken we hem hier
    alsnog op. Bestaat de naam meer dan eens, dan de beste treffer (de "!" in het rapport noemt de andere)."""
    try:
        hits = naamgenoten(plaats, land)
    except Exception:  # noqa: BLE001
        hits = []
    if not hits:
        raise Tegenhouden(f'geboorteplaats "{plaats}" niet gevonden (masterprompt 3.1: altijd de werkelijke stad)')
    return hits[0]['latitude'], hits[0]['longitude'], [f"{h.get('admin1')}, {h.get('admin2')}" for h in hits]


def tijdzone(lat, lon):
    """IANA-tijdzone bij coördinaten (Open-Meteo, timezone=auto)."""
    with urllib.request.urlopen(f'https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&timezone=auto', timeout=15) as r:
        return json.load(r)['timezone']


def plaatsnaam(lat, lon):
    """Alleen coördinaten (klant koos een kaartpunt): stad erbij zoeken via Nominatim."""
    req = urllib.request.Request(f'https://nominatim.openstreetmap.org/reverse?lat={lat}&lon={lon}&format=json&zoom=10&accept-language=en',
                                 headers={'User-Agent': 'szinn-blueprint-worker'})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            a = json.load(r).get('address') or {}
    except Exception:  # noqa: BLE001
        a = {}
    stad = a.get('city') or a.get('town') or a.get('village') or a.get('municipality') or a.get('county')
    return stad or a.get('country') or f'{lat}, {lon}', a.get('country')


TUSSENVOEGSELS = {'van', 'de', 'der', 'den', 'het', 'ten', 'ter', 'te', "'t", 'in', 'op', 'aan', 'bij', 'uit', 'von', 'zu',
                  'la', 'le', 'du', 'di', 'da', 'dos', 'del'}


def akte(naam):
    """v5.0 #14: naam zoals op de akte. Een naamdeel dat helemaal klein getypt is ("Danillo frederik") krijgt een hoofdletter;
    tussenvoegsels blijven klein."""
    return ' '.join(w[0].upper() + w[1:] if w.islower() and w not in TUSSENVOEGSELS else w for w in naam.split())


def invoer(order):
    raw = order.get('intake_data') or {}
    raw = json.loads(raw) if isinstance(raw, str) else raw
    # Leeg veld = de naam hierboven is de geboortenaam (hint in het intakeformulier: alleen invullen als hij afwijkt)
    geboortenaam = akte(' '.join(str(raw.get('geboortenaam') or f"{raw.get('voornaam') or ''} {raw.get('achternaam') or ''}").split()) \
        or str(order.get('full_birth_name') or order.get('client_name') or ''))
    tijd_status = str(raw.get('birth_time_status') or 'exact')
    tijd = str(order.get('birth_time') or raw.get('geboortetijd') or '').strip()
    lat = order.get('birth_lat') or raw.get('geboorte_lat')
    lon = order.get('birth_lng') or raw.get('geboorte_lng')
    plaats = (order.get('birth_location') or raw.get('geboorteplaats_volledig') or raw.get('geboorteplaats') or '').split(',')[0].strip()
    # Geen exacte tijd: liever opleveren met een geboortetijdnoot dan tegenhouden.
    # Benadering = midden van het gekozen dagdeelvenster ("06:00–12:00"), onbekend = 12:00.
    if not re.match(r'^\d{1,2}:\d{2}$', tijd):
        venster = re.findall(r'\d{1,2}:\d{2}', str(raw.get('birth_time_window') or ''))
        if len(venster) == 2:
            a, b = (int(h) * 60 + int(m) for h, m in (v.split(':') for v in venster))
            mid = (a + (b if b > a else b + 1440)) // 2 % 1440
            tijd, tijd_status = f'{mid // 60:02d}:{mid % 60:02d}', 'benadering'
        else:
            tijd, tijd_status = '12:00', 'onbekend'
    land = raw.get('geboorteland')
    tz = order.get('birth_tz') or raw.get('geboorte_tz')
    if not plaats and lat not in (None, '') and lon not in (None, ''):
        plaats, land = plaatsnaam(lat, lon)
    if not plaats:
        raise Tegenhouden('geboorteplaats ontbreekt (masterprompt 3.1: altijd de werkelijke stad)')
    dubbel = []
    if lat in (None, '') or lon in (None, ''):
        lat, lon, dubbel = geocode(plaats, land)
    else:   # v5.0 #2: gekozen in de stadzoeker, dus die coördinaten gelden; bestaat de naam vaker, dan een "!" voor Elly
        try:
            dubbel = [f"{h.get('admin1')}, {h.get('admin2')}" for h in naamgenoten(plaats, land)]
        except Exception:  # noqa: BLE001
            pass
    if not tz:
        tz = tijdzone(lat, lon)
    datetime.strptime(order['birth_date'], '%Y-%m-%d')
    voornaam = akte(str(raw.get('voornaam') or order.get('client_name') or geboortenaam)).split()[0]
    # Geboortenaam = de echte naam (achternaam op het account is vaak die van de partner): ook op omslag, rug en koppen
    return dict(naam=geboortenaam, voornaam=voornaam, geboortenaam=geboortenaam, datum=order['birth_date'], tijd=tijd.zfill(5),
                plaats=plaats, lat=float(lat), lon=float(lon), tz=tz,
                woonplaats_tz=raw.get('woonplaats_tijdzone'), tijd_status=tijd_status, roepnaam=str(raw.get('roepnaam') or '').strip(), plaats_dubbel=dubbel if len(dubbel) > 1 else []), raw


# ---------- bouwen en controleren ----------
def run(cmd, cwd, env=None, timeout=900):
    return subprocess.run(cmd, cwd=cwd, env={**os.environ, **(env or {})}, capture_output=True, text=True, timeout=timeout)


# v7.1 §7.1: vier edities (soort = sleutel in de return van genereer en in lib/kit-worker.js / kit-files.js)
EDITIES = (('digitaal', 'A4', 'digitaal'), ('a5digitaal', 'A5', 'digitaal'), ('a4boek', 'A4', 'boek'), ('a5boek', 'A5', 'boek'))
EINDE = {'digitaal': ('_v7_A4_Digitaal', '_v7_A4_Digital_EN'), 'a5digitaal': ('_v7_A5_Travel_Edition_Digitaal', '_v7_A5_Travel_Edition_Digital_EN'),
         'a4boek': ('_v7_A4_Boek', '_v7_A4_Book_EN'), 'a5boek': ('_v7_A5_Travel_Edition_Boek', '_v7_A5_Travel_Edition_Book_EN')}


def bouwen(job_dir, rug=None, soorten=None):
    """Bouwt de vier edities en de Print&Bind-bestanden van het A5 Boek (binnenwerk + omslag, §12.1).
    Geeft {soort: pad zonder extensie} voor digitaal, a5digitaal, a4boek, a5boek, binnenwerk en omslag.
    soorten = alleen die edities (geen drukbestanden): een snelle eerste audit op de A4 Digitaal."""
    uit = {}
    for soort, fmt, ed in EDITIES:
        if soorten and soort not in soorten:
            continue
        r = run([datalaag.py(), os.path.join(SCRIPTS, 'build_blueprint.py')], job_dir, {'BP_JOB': job_dir, 'SZINN_FORMAAT': fmt, 'SZINN_EDITIE': ed})
        if r.returncode:
            raise RuntimeError(f'bouwen {soort} mislukt: {r.stderr[-1500:]}')
        einde = EINDE[soort][os.environ.get('BLUEPRINT_LANG', 'nl').startswith('en')]   # rug-run: taal uit current.json
        uit[soort] = max(glob.glob(os.path.join(job_dir, f'*{einde}_print.html')), key=os.path.getmtime)[:-len('_print.html')]
    if soorten:
        return uit
    r = run([datalaag.py(), os.path.join(SCRIPTS, 'book.py')] + ([str(rug)] if rug else []), job_dir, {'BP_JOB': job_dir, 'SZINN_FORMAAT': 'A5'})
    if r.returncode:
        raise RuntimeError(f'drukbestanden mislukt: {r.stderr[-1500:]}')
    stam = uit['a5boek'].split('_v7_')[0] + '_v7'
    uit.update(binnenwerk=stam + '_BOEK_binnenwerk', omslag=stam + '_BOEK_omslag')
    return uit


def corpus_zonder(order_id, geboortenaam):
    """Map met alle eerder opgeleverde Blueprints, behalve die van deze order zelf (her-generatie) en eerdere
    Blueprints van dezelfde persoon (nieuwe bestelling): daarin staan dezelfde posities en getallen, dat is geen overname."""
    tmp = tempfile.mkdtemp(prefix='andere_')
    naam = ' '.join(geboortenaam.lower().split())
    for fp in glob.glob(os.path.join(CORPUS, '*')):
        if order_id in os.path.basename(fp):
            continue
        if fp.endswith('.txt') and naam and naam in ' '.join(open(fp, errors='ignore').read().lower().split()):
            continue
        os.symlink(fp, os.path.join(tmp, os.path.basename(fp)))
    return tmp


GEAUDIT = {}   # job_dir -> (sha van content.json, soorten): wat de audit het laatst op precies deze tekst heeft gecontroleerd


def _content_sha(job_dir):
    import hashlib
    return hashlib.sha256(open(os.path.join(job_dir, 'content.json'), 'rb').read()).hexdigest()


class GeenAudit(RuntimeError):
    """Oplevering zonder audit op de eindtekst: harde fout (status mislukt + beheerdersmelding via de callback), nooit stil."""


def eis_audit(job_dir, bestanden):
    """Test 9: de oplevering eist dat de audit op precies deze content.json en op alle edities heeft gedraaid."""
    sha, soorten = GEAUDIT.get(job_dir, (None, set()))
    nodig = set(EINDE)
    if sha != _content_sha(job_dir) or not nodig <= set(soorten) or not nodig <= set(bestanden):
        raise GeenAudit(f'oplevering zonder audit op de eindtekst (geaudit: {sorted(soorten)}, content gelijk: {sha == _content_sha(job_dir)})')


def audit(job_dir, bestanden, f, order_id, heeft_intake):
    """audit.py drie keer per editie op dezelfde versie (v7.1 §15; masterprompt sectie 9 "drievoudige controle", audit.py telt
    de OK-runs per versie in het controlelog en eist er 3). Geeft (ok, fouten, uitvoer per editie)."""
    andere = corpus_zonder(order_id, f['geboortenaam'])
    edities = [bestanden[s] + '_print.html' for s, *_ in EDITIES if s in bestanden]
    fouten, uitvoer, ok = [], [], True
    try:
        for soort, _, ed in EDITIES:
            if soort not in bestanden:
                continue
            b = bestanden[soort]
            cmd = [datalaag.py(), os.path.join(SCRIPTS, 'audit.py'), os.path.join(job_dir, 'klant_chart.json'), b + '_print.html',
                   f['geboortenaam'], str(f['dag']), str(f['maand']), str(f['jaar']), '--andere', andere, '--voornaam', f['voornaam'],
                   '--schrijftekst', os.path.join(job_dir, 'content.json'), '--facts', os.path.join(job_dir, 'facts.json'),
                   '--kalender', f"{f['maanden'][0]['jaar']}-{f['maanden'][0]['maand']:02d}", '--pdf', b + '.pdf', '--editie', ed, '--edities', *edities]
            if f.get('woonplaats_tz'):   # v4.9 A: kalender in de tijdzone van de woonplaats (zelfde als datalaag.run_transits)
                cmd += ['--tz', f['woonplaats_tz']]
            if heeft_intake:
                cmd += ['--intake', os.path.join(job_dir, 'intake.txt')]
            for _ in range(3):
                r = run(cmd, SCRIPTS)
                if r.returncode or 'RESULTAAT: OK' not in r.stdout:
                    break
            uitvoer.append(f'### {os.path.basename(b)}.pdf\n{r.stdout.strip()}')
            ok3 = re.search(r'is (\d+) keer OK gecontroleerd', r.stdout)
            if r.returncode or 'RESULTAAT: OK' not in r.stdout or not (ok3 and int(ok3.group(1)) >= 3):
                ok = False
                regels = [l.strip()[2:] for l in r.stdout.splitlines() if l.strip().startswith('✗')]
                fouten += [x for x in regels if x not in fouten] if regels else [f'audit.py {soort} faalde: {r.stderr[-800:]}']
        GEAUDIT[job_dir] = (_content_sha(job_dir), set(s for s in bestanden if s in EINDE))
        return ok, fouten, '\n\n'.join(uitvoer)
    finally:
        shutil.rmtree(andere, ignore_errors=True)


CLAIMS = {'zeldzaam/uniek': r'\b(zeldzaam|zeldzame|uniek)\b', 'causaal': r'verklaart waarom|bewijst|is de reden dat|zorgt ervoor dat',
          'medisch': r'\b(diagnose|ziekte|stoornis)\b', 'em-dash': r'[a-z,] — [a-z]', 'u/uw': r'\b(uw|U)\b [a-zà-ÿ]', 'Szinn': r'\bSzinn\b'}
if writer.LANG == 'en':
    CLAIMS = {'zeldzaam/uniek': r'\b(rare|unique)\b', 'causaal': r'explains why|proves that|is the reason that|ensures that',
              'medisch': r'\b(diagnosis|disease|disorder|illness)\b', 'em-dash': r'[a-z,] — [a-z]', 'Szinn': r'\bSzinn\b'}


def groepen_voor(fout, groepen):
    """Welke schrijfgroep(en) bevatten de tekst waar audit.py over valt."""
    teksten = {g: json.dumps({k: v for k, v in c.items() if k != 'kern'}, ensure_ascii=False) for g, c in groepen.items()}   # kern ligt vast
    laag = {g: ' '.join(re.findall(r"[a-zà-ÿ0-9']+", t.lower())) for g, t in teksten.items()}
    for lab, rx in CLAIMS.items():
        if fout.startswith(lab):
            return [g for g, t in teksten.items() if re.search(rx, t)] or list(groepen)
    for s in re.findall(r"(\d{1,2}°\d{2}')", fout) + re.findall(r'"([^"]{8,})', fout):
        s = s.rstrip('…')
        woorden = ' '.join(re.findall(r"[a-zà-ÿ0-9']+", s.lower())[:8])
        hit = [g for g in groepen if s in teksten[g] or (len(woorden) > 20 and woorden in laag[g])]
        if hit:
            return hit
    for sleutel, g in (('geboortetijdnoot', 'B'), ('aspect ', 'B'), ('returning number', 'C'), ('praktijken', 'D'),
                       ('prompts', 'D'), ('kalendermaanden', 'D'), ('kalender', 'D'), ('calendar', 'D'), ('Inner Permissions', 'E')):
        if sleutel in fout:
            return [g]
    if 'naam van een andere klant' in fout:   # audit.py noemt de naam niet (privacy): zelf zoeken in de voornamen uit het corpus
        namen = {m.group(1) for fp in glob.glob(os.path.join(CORPUS, '*')) for m in [re.search(r'Blueprint_([A-Za-zÀ-ÿ]+)_', os.path.basename(fp))] if m}
        return [g for g, t in teksten.items() if any(re.search(rf'\b{re.escape(n)}\b', t) for n in namen)] or list(groepen)
    return list(groepen)


def naam_hint(fout, groep):
    """Alleen voor de AI (niet in rapport of log): welk woord in deze groep de voornaam van een andere klant is."""
    if 'naam van een andere klant' not in fout:
        return ''
    t = json.dumps(groep, ensure_ascii=False)
    namen = {m.group(1) for fp in glob.glob(os.path.join(CORPUS, '*')) for m in [re.search(r'Blueprint_([A-Za-zÀ-ÿ]+)_', os.path.basename(fp))] if m}
    hit = sorted(n for n in namen if re.search(rf'\b{re.escape(n)}\b', t))
    return f' (in deze groep: {", ".join(hit)}; gebruik dat woord niet)' if hit else ''


def samenvoegen(groepen):
    c = {}
    for g in writer.GROEPEN:
        c.update(groepen[g])
    c['kern'] = {k: v for k, v in (c.get('kern') or {}).items() if k != 'skelet'}   # skelet = alleen voor de vormcontrole
    return c


def dashboard_teksten(c, lp):
    """De velden die dashboard, companion en journey uit texts.json lezen, gevuld vanuit de nieuwe content."""
    P = c['planeten']

    def pp(xs):
        return ''.join(f'<p>{html.escape(x, quote=False)}</p>' for x in xs)
    return dict(
        introduction=pp(c['introductie']),
        summary=dict(oneLiner=c['overzicht']['een_zin'], tikkunSub=c['tikkun'][0]['titel'], rows=c['overzicht']['rijen']),
        astrology=dict(qualities=dict(sun=P['Zon'], moon=P['Maan'], mercury=P['Mercurius'], venus=P['Venus'], mars=P['Mars'], jupiter=P['Jupiter'],
                                      saturn=P['Saturnus'], uranus=P['Uranus'], neptune=P['Neptunus'], pluto=P['Pluto'], northNode=P['Noordknoop'],
                                      southNode=c['zuidknoop_kaart'], chiron=P['Chiron'], ascendant=P['Ascendant'], mc=P['Midhemel'])),
        numerology=dict(lifePathTitle=LP_NAAM[lp], lifePathBody=pp(c['num']['lp']), pyBody=pp(c['num']['pj']),
                        expressionBody=c['num']['uitdrukking'], soulUrgeBody=c['num']['zielenurge'], personalityBody=c['num']['persoonlijkheid']),
        tikkun=dict(cards=[dict(title=x['titel'], body=x['tekst']) for x in c['tikkun']]),
        integration=dict(layers=dict(astro=c['integratie']['lagen'], focus=c['dagfocus']),
                         shadow=' '.join(f"{x['titel']}: {x['eruitzien']}" for x in c['schaduw']),
                         gifts=[x['tekst'] for x in c['integratie']['gaven']],
                         practices=[dict(title=x['titel'], body=x['tekst']) for x in c['integratie']['praktijken']]),
        # alleen voor het overzichtsblad (lib/overview.js)
        elements=dict(distribution=c['elementen']['verdeling'], pull=c['elementen']['pull']),
        patterns=[dict(label=x['label'], title=x['titel'], body=x['tekst']) for x in c['patroonkaarten']],
        permissions=[dict(text=x['tekst'], note=x['uitleg']) for x in c['permissions']],
        thoughts=[dict(text=writer._ontdaan(x['gedachte']), source=x['plaatsing']) for x in c.get('gedachten', [])],
        nodes=dict(body=pp(c['knopen']), south=c['zuidknoop_kaart'], north=c['noordknoop_kaart'], chiron=c['chiron']),
        reflection=dict(questions=c['reflectie']),
        flow=dict(questions=c['flow']['vragen']),
    )


def rapport(f, heeft_intake, uitvoer, rondes, paginas=None):
    """Auditrapport voor Elly (masterprompt sectie 9), nooit in het klantdocument."""
    return '\n'.join([
        f"# Auditrapport · {f['naam']}", '',
        f"- Geboortegegevens: {f['geboortedatum']} · {f['geboortetijd']} ({f['tijd_status']}) · {f['geboorteplaats']}",
        f"- Tijdzone UTC{f['tz']:+g} · coördinaten {f['lat']}, {f['lon']} · geboortenaam {f['geboortenaam']}",
        f"- Ascendant wisselt van teken over {f['asc_marge_min']} min · gevoelig: {'; '.join(f['gevoelig']) or 'geen'} · wisselt bij ±2 min: {', '.join(f['wankel']) or 'geen'}",
        f"- Intake: {'ingevuld, maar niet gebruikt (v7.1: geen intake)' if heeft_intake else 'nee'} · roepnaam {f.get('roepnaam')}",
        f"- Kernzin: {(f.get('kern') or {}).get('kernzin', '?')}", f"- Groeizin: {(f.get('kern') or {}).get('groeizin', '?')}"]
        + ([f"- ! Geboorteplaats {f['geboorteplaats']} bestaat {len(f['plaats_dubbel'])} keer ({'; '.join(f['plaats_dubbel'])}): "
            f"coördinaten uit de stadzoeker gebruikt ({f['lat']}, {f['lon']}), controleer of dat de juiste is"] if f.get('plaats_dubbel') else [])
        + [
        f"- Vergeleken met {len(glob.glob(os.path.join(CORPUS, '*')))} eerder opgeleverde Blueprints",
        f"- Schrijf- en controlerondes: {rondes}",
        f"- Pagina's: " + (' · '.join(f'{k} {v}' for k, v in (paginas or {}).items()) or 'onbekend'), '', '## Laatste auditronde (per editie)', '```', uitvoer.strip(), '```'])


def callback(url, payload):
    body = json.dumps({**payload, 'secret': SECRET}).encode()
    for poging in range(5):
        try:
            req = urllib.request.Request(url, data=body, headers={'Content-Type': 'application/json'}, method='POST')
            with urllib.request.urlopen(req, timeout=60) as r:
                if r.status < 300:
                    return True
        except Exception as e:  # noqa: BLE001 — elke netwerkfout: opnieuw proberen
            print(f'callback poging {poging + 1} mislukt: {e}', flush=True)
        time.sleep(10 * (poging + 1))
    return False


def genereer(job):
    oid = job['orderId']
    job_dir = os.path.join(DATA, 'orders', oid, datetime.now().strftime('%Y%m%d-%H%M%S'))
    os.makedirs(job_dir, exist_ok=True)
    o, raw = invoer(job['order'])
    o['job_dir'] = job_dir
    f, _, ruw = datalaag.bouw(o)
    f['plaats_dubbel'] = o['plaats_dubbel']
    json.dump(f, open(os.path.join(job_dir, 'facts.json'), 'w'), ensure_ascii=False, indent=1)
    open(os.path.join(job_dir, 'datalaag.txt'), 'w').write(ruw)
    intake = writer.intake_tekst(raw)
    open(os.path.join(job_dir, 'intake.txt'), 'w').write(intake)
    log(oid, f"datalaag klaar (LP {f['levenspad']}, PJ {f['pj']}, tijdnoot {f['tijdnoot_nodig']})")

    groepen = writer.schrijf(f, intake, log=lambda m: log(oid, m))
    laatste, uitvoer, ok, vorm_open, vorm_ooit = [], '', False, [], []
    for ronde in range(1, MAX_RONDES + 1):
        writer.zonder_aanhalingstekens(groepen)
        vorm = writer.vormcontrole(groepen, f, leesbaar=ronde <= 2)
        vorm_open = sum(vorm.values(), [])
        vorm_ooit += [x for x in vorm_open if x not in vorm_ooit]   # test 10: voor het rapport (open of opgelost)
        if vorm:
            log(oid, f'ronde {ronde}: vormcontrole {vorm}')
            if ronde < MAX_RONDES:
                nieuw = writer.schrijf(f, intake, list(vorm), groepen, vorm, log=lambda m: log(oid, m))
                if not writer.ALLES_OPGEGEVEN:
                    groepen.update(nieuw)
                    continue
            # test 9: een opgegeven vormpunt (of de laatste ronde) blokkeert niet: door naar bouwen + audit met de tekst zoals hij is;
            # het open vormpunt komt in het rapport en in audit_open. De audit beslist.
            log(oid, f'ronde {ronde}: vormpunten blijven open, door naar de audit: {vorm_open}')
        content = samenvoegen(groepen)
        json.dump(content, open(os.path.join(job_dir, 'content.json'), 'w'), ensure_ascii=False, indent=1)
        # eerst alleen de A4 Digitaal: valt de audit daarop, dan hoeven de andere drie edities en de drukbestanden niet
        bestanden = bouwen(job_dir, soorten=('digitaal',))
        ok, laatste, uitvoer = audit(job_dir, bestanden, f, oid, bool(intake.strip()))
        if ok:
            bestanden = bouwen(job_dir)
            ok, laatste, uitvoer = audit(job_dir, bestanden, f, oid, bool(intake.strip()))
        log(oid, f"ronde {ronde}: audit {'OK (3×)' if ok else laatste}")
        if ok or ronde == MAX_RONDES:   # na de laatste audit niet meer herschrijven: opgeleverd wordt wat geaudit is
            break
        per = {}
        for fout in laatste:
            for g in groepen_voor(fout, groepen):
                per.setdefault(g, []).append(fout + naam_hint(fout, groepen[g]))
        nieuw = writer.schrijf(f, intake, list(per), groepen, per, log=lambda m: log(oid, m))
        if writer.ALLES_OPGEGEVEN:   # dezelfde meldingen kwamen te vaak terug: stoppen, opleveren wat geaudit is
            log(oid, f'ronde {ronde}: schrijflaag geeft het op voor alle open meldingen; stoppen')
            break
        groepen.update(nieuw)
    if not ok:   # nooit tegenhouden: de geaudite versie opleveren, met het volledige auditlog van alle edities en de open punten
        if set(bestanden) != set(EINDE) | {'binnenwerk', 'omslag'}:   # de audit viel op de A4 Digitaal: alle edities bouwen en auditen
            bestanden = bouwen(job_dir)
            ok, laatste, uitvoer = audit(job_dir, bestanden, f, oid, bool(intake.strip()))
        if not ok:
            uitvoer = (f'! Na {ronde} ronde(s) toch opgeleverd. Open punten:\n' + '\n'.join(f'✗ {x}' for x in laatste) + f'\n\nLaatste audit:\n{uitvoer}')
            log(oid, f'na {ronde} ronde(s) toch opgeleverd: {laatste}')
    if vorm_ooit:   # test 10: alle vormpunten van de run, open (blokkeren niet, ook in audit_open) of opgelost
        uitvoer = ('## Vormpunten tijdens de run\n' + '\n'.join(f"- {'OPEN' if x in vorm_open else 'opgelost'}: {x}" for x in vorm_ooit)
                   + '\n\n' + uitvoer)
    eis_audit(job_dir, bestanden)   # test 9: geen oplevering zonder audit op precies deze tekst, in alle edities

    log(oid, writer.tokenregel())   # tokens van de hele run (per aanroep staan ze hierboven)
    f['kern'] = groepen['A'].get('kern')   # v7.1 §5.1: kern- en groeizin in het auditrapport
    # opleveren: versie vastleggen, in de vergelijkingsmap, rapport voor Elly
    # corpus voor de overname-controle: de tekst van de A4 Digitaal (alle edities hebben dezelfde inhoud, §7.1)
    ruwe_html = re.sub(r'data:[^)"]+|<svg.*?</svg>|<style.*?</style>', '', open(bestanden['digitaal'] + '_print.html').read(), flags=re.S)
    plain = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', ruwe_html)))
    open(os.path.join(CORPUS, f"SZINN_Alignment_Blueprint_{re.sub(r'[^A-Za-zÀ-ÿ]', '', f['voornaam'])}_{oid}_3delen.txt"), 'w').write(plain)
    paginas = {}
    try:  # paginatallen voor het rapport; pages = het A5 Boek (gaat naar Print&Bind); mag de oplevering niet breken
        import fitz  # pymupdf
        paginas = {s: fitz.open(b + '.pdf').page_count for s, b in bestanden.items()}
    except Exception as e:  # noqa: BLE001 — zonder pages meldt print-book-background het aan de admin
        log(oid, f'paginatal niet bepaald: {e}')
    open(os.path.join(job_dir, 'audit.md'), 'w').write(rapport(f, bool(intake.strip()), uitvoer, ronde, paginas))
    # relatief t.o.v. DATA: de rugbreedte-run pakt job.tar.gz uit op een andere runner
    json.dump({'dir': os.path.relpath(job_dir, DATA), 'bestanden': {s: os.path.relpath(b, DATA) for s, b in bestanden.items()}, 'lang': writer.LANG},
              open(os.path.join(DATA, 'orders', oid, 'current.json'), 'w'))
    return dict(ok=True, lang=writer.LANG, texts=dashboard_teksten(content, f['levenspad']), mail=content['mail'],
                files=['digitaal', 'a5digitaal', 'a4boek', 'a5boek', 'binnenwerk', 'omslag', 'audit'], rondes=ronde, pages=paginas.get('a5boek'),
                audit_open=([] if ok else laatste[:20]) + vorm_open[:20])


def huidig(oid):
    cur = json.load(open(os.path.join(DATA, 'orders', oid, 'current.json')))
    return os.path.join(DATA, cur['dir']), {s: os.path.join(DATA, b) for s, b in (cur.get('bestanden') or {}).items()}


def rug(oid, mm):
    job_dir, _ = huidig(oid)
    os.environ['BLUEPRINT_LANG'] = json.load(open(os.path.join(DATA, 'orders', oid, 'current.json'))).get('lang', 'nl')  # voor bouwen/audit
    f = json.load(open(os.path.join(job_dir, 'facts.json')))
    bestanden = bouwen(job_dir, mm)
    ok, fouten, uitvoer = audit(job_dir, bestanden, f, oid, bool(open(os.path.join(job_dir, 'intake.txt')).read().strip()))
    if not ok:
        uitvoer = '! Audit niet OK, omslag toch opgeleverd:\n' + '\n'.join(f'✗ {x}' for x in fouten) + '\n' + uitvoer
    with open(os.path.join(job_dir, 'audit.md'), 'a') as a:
        a.write(f'\n\n## Omslag opnieuw met rugbreedte {mm} mm ({datetime.now():%Y-%m-%d %H:%M})\n```\n{uitvoer.strip()}\n```\n')


# ---------- opslag: releases in de runner-repo ----------
def gh(*args):
    r = subprocess.run(['gh', *args, '-R', os.environ['GITHUB_REPOSITORY']], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f'gh {" ".join(args[:2])}: {r.stderr.strip()[-500:]}')
    return r.stdout


def haal_corpus():
    try:
        gh('release', 'download', 'corpus', '-D', CORPUS, '--clobber')
    except RuntimeError as e:  # nog geen corpus: de eerste Blueprint vergelijkt met niets
        print(f'corpus: {e}', flush=True)


def haal_job(oid):
    tar = os.path.join(DATA, 'job.tar.gz')
    gh('release', 'download', f'order-{oid}', '-p', 'job.tar.gz', '-O', tar, '--clobber')
    subprocess.run(['tar', '-xzf', tar, '-C', DATA], check=True)


def opslaan(oid, nieuw=False):
    """De vier edities, de drukbestanden van het A5 Boek, het auditrapport en de jobmap (zonder pdf/html, voor de
    rugbreedte) naar release order-<id>. Nieuw = de vorige versie gaat eruit (bestandsnamen kunnen wijzigen) en
    deze Blueprint gaat in het corpus."""
    job_dir, b = huidig(oid)
    audit_md = os.path.join(DATA, os.path.basename(b['digitaal']).split('_v7_')[0] + '_v7_auditrapport.md')
    shutil.copy(os.path.join(job_dir, 'audit.md'), audit_md)
    tar = os.path.join(DATA, 'job.tar.gz')
    subprocess.run(['tar', '-czf', tar, '--exclude=*.pdf', '--exclude=*.html', '--exclude=*_controlelog.txt', '-C', DATA,
                    os.path.relpath(job_dir, DATA), os.path.join('orders', oid, 'current.json')], check=True)
    tag = f'order-{oid}'
    if nieuw:
        try:
            gh('release', 'delete', tag, '--yes', '--cleanup-tag')
        except RuntimeError:
            pass
    try:
        gh('release', 'view', tag)
    except RuntimeError:
        gh('release', 'create', tag, '--title', tag, '--notes', 'SZINN Blueprint (kit v7.1)')
    pdfs = [b[s] + '.pdf' for s in ('digitaal', 'a5digitaal', 'a4boek', 'a5boek', 'binnenwerk', 'omslag')]
    gh('release', 'upload', tag, *pdfs, audit_md, tar, '--clobber')
    if nieuw:
        try:
            gh('release', 'view', 'corpus')
        except RuntimeError:
            gh('release', 'create', 'corpus', '--title', 'corpus', '--notes', 'Eerder opgeleverde Blueprints (overname-controle)')
        gh('release', 'upload', 'corpus', *glob.glob(os.path.join(CORPUS, f'*_{oid}_3delen.txt')), '--clobber')


if __name__ == '__main__':
    oid = os.environ['ORDER_ID']
    haal_corpus()
    if os.environ.get('RUG'):
        mm = float(os.environ['RUG'])
        if not 1 <= mm <= 60:
            sys.exit('rugbreedte in mm (1–60) verplicht')
        haal_job(oid); rug(oid, mm); opslaan(oid)
        log(oid, f'omslag opnieuw met rug {mm} mm')
        sys.exit(0)
    try:
        res = genereer({'orderId': oid, 'order': json.loads(os.environ['ORDER_JSON'])})
        opslaan(oid, nieuw=True)  # eerst opslaan, dan pas melden: de klant krijgt direct een werkende link
    except Tegenhouden as e:
        log(oid, f'tegengehouden: {e}'); res = dict(ok=False, hold=True, error=f'Niet automatisch opgeleverd: {e}')
    except Exception as e:  # noqa: BLE001 — elke fout moet als 'failed' bij Netlify aankomen
        traceback.print_exc(); res = dict(ok=False, error=str(e)[:2000])
    if os.environ.get('CALLBACK_URL') and not callback(os.environ['CALLBACK_URL'], {'orderId': oid, **res}):
        sys.exit('callback mislukt')
    sys.exit(0 if res['ok'] else 1)
