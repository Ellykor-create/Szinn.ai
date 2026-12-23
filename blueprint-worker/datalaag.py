# -*- coding: utf-8 -*-
"""SZINN · datalaag per klant. Draait de kit-scripts (chart.py, transits.py, szinn_numerologie.py) ongewijzigd
en zet alle getallen en rekenstappen klaar voor de schrijflaag en het bouwscript. Hier wordt niets geschreven,
alleen berekend en geformatteerd."""
import json, os, re, subprocess, sys, tempfile
from datetime import datetime, date, timedelta
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(HERE, 'kit', 'scripts')
sys.path.insert(0, SCRIPTS)
from szinn_numerologie import lp, reduceer, naamgetal, naamdelen, normaliseer, splits, groeigetallen, MEESTERS  # noqa: E402
from verdieping import verdieping, HEERSER  # noqa: E402
from szinn_taal import LANG, nm, nm_deep, MAANDEN as _MND  # noqa: E402
import swisseph as swe  # noqa: E402  (verdieping zet het ephemeris-pad)

MAANDEN = _MND[LANG]
TEKENS = ['Ram', 'Stier', 'Tweelingen', 'Kreeft', 'Leeuw', 'Maagd', 'Weegschaal', 'Schorpioen', 'Boogschutter', 'Steenbok', 'Waterman', 'Vissen']
TIEN = ['Zon', 'Maan', 'Mercurius', 'Venus', 'Mars', 'Jupiter', 'Saturnus', 'Uranus', 'Neptunus', 'Pluto']
EL = {'vuur': ['Ram', 'Leeuw', 'Boogschutter'], 'lucht': ['Tweelingen', 'Weegschaal', 'Waterman'],
      'water': ['Kreeft', 'Schorpioen', 'Vissen'], 'aarde': ['Stier', 'Maagd', 'Steenbok']}
MOD_NAAM = {'hoofd': 'hoofdtekens', 'vast': 'vaste tekens', 'veranderlijk': 'veranderlijke tekens'}
TELWOORD = ['nul', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien']
MEESTER_NAAM = {11: 'de intuïtieve', 22: 'de meesterbouwer', 33: 'de meesterleraar'}
# v7.1 §6.5: een huis heet in de tekst een levensgebied
GEBIED = {'nl': {1: 'hoe je binnenkomt en je laat zien', 2: 'wat je waardevol vindt, geld, je eigen talenten', 3: 'praten, leren, je directe omgeving',
                 4: 'thuis, wortels, je binnenwereld', 5: 'plezier, creativiteit, liefde, spel', 6: 'je dagelijkse ritme, werk en gezondheid',
                 7: 'relaties en samenwerking, de ander', 8: 'intimiteit, delen, diepe verandering', 9: 'betekenis, reizen, geloof, groter denken',
                 10: 'werk, roeping, hoe de wereld je ziet', 11: 'vrienden, groepen, je toekomstbeeld', 12: 'stilte, het onbewuste, wat achter de schermen gebeurt'},
          'en': {1: 'how you come in and show yourself', 2: 'what you value, money, your own talents', 3: 'talking, learning, your direct surroundings',
                 4: 'home, roots, your inner world', 5: 'pleasure, creativity, love, play', 6: 'your daily rhythm, work and health',
                 7: 'relationships and working together, the other person', 8: 'intimacy, sharing, deep change', 9: 'meaning, travel, belief, bigger thinking',
                 10: 'work, calling, how the world sees you', 11: 'friends, groups, your picture of the future', 12: 'silence, the unconscious, what happens behind the scenes'}}
# Korte benaming per huis: de koppen van HUIZEN in 03 (szinn_vast), voor de Inner Permissions ("…, in het huis van relaties.", Elly 12)
GEBIED_KORT = {'nl': {1: 'identiteit en lichaam', 2: 'waarden', 3: 'communicatie', 4: 'thuis en wortels', 5: 'creativiteit', 6: 'werk en gezondheid',
                      7: 'relaties', 8: 'transformatie', 9: 'zingeving', 10: 'roeping', 11: 'gemeenschap', 12: 'het verborgen leven'},
               'en': {1: 'identity and body', 2: 'values', 3: 'communication', 4: 'home and roots', 5: 'creativity', 6: 'work and health',
                      7: 'relationships', 8: 'transformation', 9: 'meaning', 10: 'calling', 11: 'community', 12: 'the hidden life'}}
# vaste Levenspad-titels (§4.2), zelfde als LP_NAAM in szinn_vast(_en).py; hier los zodat de datalaag niet van de vaste teksten afhangt
LP_TITEL = {'nl': {1: 'De Pionier', 2: 'De Diplomaat', 3: 'De Schepper', 4: 'De Bouwer', 5: 'De Avonturier', 6: 'De Verzorger', 7: 'De Zoeker',
                   8: 'De Manifestator', 9: 'De Weldoener', 11: 'De Intuïtieve', 22: 'De Meesterbouwer', 33: 'De Meesterleraar'},
            'en': {1: 'The Pioneer', 2: 'The Diplomat', 3: 'The Creator', 4: 'The Builder', 5: 'The Adventurer', 6: 'The Caregiver', 7: 'The Seeker',
                   8: 'The Manifestor', 9: 'The Humanitarian', 11: 'The Intuitive', 22: 'The Master Builder', 33: 'The Master Teacher'}}
TRAAG = dict(Jupiter=swe.JUPITER, Saturnus=swe.SATURN, Uranus=swe.URANUS, Neptunus=swe.NEPTUNE, Pluto=swe.PLUTO, Chiron=swe.CHIRON)
HOEK = dict(conjunct=0, sextiel=60, vierkant=90, driehoek=120, oppositie=180)


def py():
    return os.environ.get('PYTHON', sys.executable)


def tz_offset(tzname, datum, tijd):
    """UTC-offset die op het geboortemoment gold. Masterprompt 3.1: Nederland vóór 1977 altijd UTC+1."""
    y, m, d = map(int, datum.split('-')); hh, mm = map(int, tijd.split(':'))
    if (not tzname or tzname == 'Europe/Amsterdam') and y < 1977:
        return 1.0
    return ZoneInfo(tzname or 'Europe/Amsterdam').utcoffset(datetime(y, m, d, hh, mm)).total_seconds() / 3600


def run_chart(job_dir, datum, tijd, tz, lat, lon, bestand='klant_chart.json'):
    out = os.path.join(job_dir, bestand)
    r = subprocess.run([py(), os.path.join(SCRIPTS, 'chart.py'), '--datum', datum, '--tijd', tijd, '--tz', str(tz),
                        '--lat', str(lat), '--lon', str(lon), '--out', out], capture_output=True, text=True, check=True)
    return json.load(open(out)), r.stdout


def run_transits(chart_path, jaar, maand, n=6, tz='Europe/Amsterdam', vanaf=None):
    """transits.py ongewijzigd draaien en de uitvoer per kalendermaand groeperen. tz = IANA-zone van de woonplaats.
    vanaf (date): momenten vóór die dag (de dag van generatie) vallen weg; ze zijn bij levering al voorbij."""
    r = subprocess.run([py(), os.path.join(SCRIPTS, 'transits.py'), chart_path, f'{jaar}-{maand:02d}', str(n), tz],
                       capture_output=True, text=True, check=True)
    per = {}
    for line in r.stdout.splitlines():
        m = re.search(r'(\d{1,2})-(\d{1,2})-(\d{4})', line)
        if not m or line.startswith('=='):
            continue
        d, mo, y = map(int, m.groups())
        if vanaf and date(y, mo, d) < vanaf:
            continue
        # v5.0 #20: datum = lokale datum van het exacte moment; het tijdstip zelf laten we weg, zodat 00:45 op de 16e
        # niet als "de avond van de 15e" gelezen wordt
        tekst = re.sub(r'^\S+ \d\d:\d\d\s+', f'{d} {MAANDEN[mo - 1]} · ', line.strip())
        soort = 'maanfasen' if ('Nieuwe maan' in line or 'Volle maan' in line) else 'transits'
        maand = per.setdefault((y, mo), {'transits': [], 'maanfasen': [], '_wat': []})
        maand[soort].append(tekst)
        if soort == 'transits':
            w = re.search(r'(\w+) (conjunct|sextiel|vierkant|driehoek|oppositie) natale (\w+)', line)
            maand['_wat'].append((w.group(1), w.group(2), w.group(3), swe.julday(y, mo, d, 12)))
    return per, r.stdout


def _passages(p, doel, jd0, jd1, stap=0.25):
    """Alle momenten waarop planeet p lengte doel raakt (exact) of tot op minder dan 1° nadert en omkeert (bijna exact),
    met dezelfde toets als transits.py, zodat de telling klopt met de kalender."""
    g = lambda jd: (swe.calc_ut(jd, p)[0][0] - doel + 180) % 360 - 180
    uit, hist, t, a = [], [], jd0, g(jd0)
    while t < jd1:
        b = g(t + stap)
        if abs(a) < 5 and abs(b) < 5 and (a <= 0) != (b <= 0):
            uit.append((t, True))
        hist.append((t, abs(a)))
        t, a = t + stap, b
    for (ta, x), (tb, y), (tc, z) in zip(hist, hist[1:], hist[2:]):
        if y <= x and y < z and y < 1:
            lo, hi = ta, tc
            for _ in range(60):   # ternair zoeken naar de kleinste afstand
                m1, m2 = lo + (hi - lo) / 3, hi - (hi - lo) / 3
                lo, hi = (lo, m2) if abs(g(m1)) < abs(g(m2)) else (m1, hi)
            if abs(g(lo)) > 1 / 60:
                uit.append((lo, False))
    return sorted(uit)


HITS_VAN, HITS_TOT = swe.julday(2023, 1, 1, 0), swe.julday(2031, 1, 1, 0)


def reeks(chart, tn, aspect, nn, jd):
    """hits.py-telling (masterprompt v7.1 §4.3) over 2023 tot en met 2030: k = de hoeveelste exacte passage deze transit is
    (None bij "bijna exact": die telt niet mee), n = het aantal exacte passages, momenten = hun maanden."""
    nat = {'Ascendant': chart['asc'], 'Midhemel': chart['mc']}.get(nn, chart['pos'].get(nn, {}).get('lon'))
    if nat is None or tn not in TRAAG:
        return None
    hoek = HOEK[aspect]
    for doel in {(nat + hoek) % 360, (nat - hoek) % 360}:
        ps = _passages(TRAAG[tn], doel, HITS_VAN, HITS_TOT)
        hit = next(((x, e) for x, e in ps if abs(x - jd) < 3), None)
        if hit:
            exact = [x for x, e in ps if e]
            maanden = []
            for x in exact:
                y, m = swe.revjul(x)[:2]
                maanden.append(f'{MAANDEN[m - 1]} {y}')
            return dict(k=exact.index(hit[0]) + 1 if hit[1] else None, n=len(exact), momenten=maanden)


# ---------- rekenstappen als tekst ----------
def keten(n):
    out = [n]
    while n > 9 and n not in MEESTERS:
        n = sum(int(c) for c in str(n)); out.append(n)
    return out


def pijl(k):
    return ' → '.join(map(str, k))


# Notatie zoals in Elly's decembervoorbeelden (Elly 12): "8 · 4 · 1987→25→7 · som 8+4+7=19→10→1", een meestergetal aan het eind
# van een reeks met "(meestergetal, blijft staan)"; bij een naamdeel kort "(meestergetal)" (EN overal "(master number, stays)").
MEESTER_LAB = {'nl': ' (meestergetal, blijft staan)', 'en': ' (master number, stays)'}
NAAMDEEL_MEESTER = {'nl': ' (meestergetal)', 'en': ' (master number, stays)'}


def _reeks(k, pijl_=' → ', lab=None):
    return pijl_.join(map(str, k)) + ((lab or MEESTER_LAB[LANG]) if k[-1] in MEESTERS else '')


def datum_stappen(d, m, j):
    delen = [keten(d), keten(m), keten(j)]
    vals = [k[-1] for k in delen]
    tot = keten(sum(vals))
    return f"{' · '.join(_reeks(k, '→') for k in delen)} · {'sum' if LANG == 'en' else 'som'} {'+'.join(map(str, vals))}={_reeks(tot, '→')}", tot[-1]


def gd_stappen(d):
    """Geboortedag: NL "20→2", onder de 10 "geboren op de 8e"; EN "24 → 2+4 = 6", onder de 10 "born on the 8th"."""
    if d < 10:
        return f"born on the {d}{ {1: 'st', 2: 'nd', 3: 'rd'}.get(d, 'th')}" if LANG == 'en' else f'geboren op de {d}e'
    if LANG == 'nl' or d in MEESTERS:
        return _reeks(keten(d), '→')
    return f"{d} → {'+'.join(str(d))} = {_reeks(keten(sum(map(int, str(d)))))}"


def naam_stappen(naam, welke):
    """NL "TEST 10 → 1 · PERSOON 39 → 12 → 3 · samen 4"; EN "TEST 10 → 1 · PERSOON 39 → 12 → 3 · 1 + 3 = 4",
    bij klinkers en medeklinkers in het Engels "E = 5 · EOO = 17 → 8"."""
    val, sub = naamgetal(naam, welke)
    en = LANG == 'en'
    items = []
    for deel, (red, s) in zip(naamdelen(naam), sub):
        kl, mk = splits(deel)
        letters = normaliseer(deel) if welke == 'uitdrukking' else (''.join(kl if welke == 'zielenurge' else mk) or '—')
        items.append(f"{letters}{' = ' if en and welke != 'uitdrukking' else ' '}{_reeks(keten(s), lab=NAAMDEEL_MEESTER[LANG])}")
    reds = [r for r, _ in sub]
    eind = _reeks(keten(sum(reds)))
    return f"{' · '.join(items)} · " + (f"{' + '.join(map(str, reds))} = {eind}" if en else f'samen {eind}'), val


def deg(l):
    x = l % 30
    return f"{int(x)}°{int((x - int(x)) * 60):02d}'"


def sign(l):
    return TEKENS[int(l // 30)]


def modaliteit_zin(modaliteiten):
    mods = sorted(((k, v) for k, v in modaliteiten.items() if v), key=lambda kv: -kv[1])
    delen = [f'{TELWOORD[v]} in {MOD_NAAM[k]}' for k, v in mods]
    eerste = delen[0].replace(' in ', ' staat in ' if mods[0][1] == 1 else ' staan in ', 1)
    delen = [eerste[0].upper() + eerste[1:]] + delen[1:]
    return (', '.join(delen[:-1]) + ' en ' + delen[-1] if len(delen) > 1 else delen[0]) + '.'


# ---------- de volledige datalaag ----------
def bouw(order, vandaag=None):
    """order: dict met naam, voornaam, geboortenaam, datum (JJJJ-MM-DD), tijd (UU:MM), plaats, lat, lon, tz (IANA),
    tijd_status en job_dir. Geeft (facts, chart, ruwe_uitvoer) terug."""
    vandaag = vandaag or date.today()
    job = order['job_dir']
    tz = tz_offset(order.get('tz'), order['datum'], order['tijd'])
    chart, chart_out = run_chart(job, order['datum'], order['tijd'], tz, order['lat'], order['lon'])
    # masterprompt v4.9 A: kalender in de tijdzone van de woonplaats, nooit die van de geboorteplaats
    woonplaats_tz = order.get('woonplaats_tz') or 'Europe/Amsterdam'
    trans, trans_out = run_transits(os.path.join(job, 'klant_chart.json'), vandaag.year, vandaag.month, 6, woonplaats_tz, vanaf=vandaag)

    y, mo, d = map(int, order['datum'].split('-'))
    naam = order['geboortenaam']
    pos = chart['pos']
    planeten = {n: dict(teken=v['sign'], graad=deg(v['lon']), huis=v['house'], rx=v['rx'], txt=v['txt'])
                for n, v in pos.items()}
    asc = dict(teken=sign(chart['asc']), graad=deg(chart['asc']))
    mc = dict(teken=sign(chart['mc']), graad=deg(chart['mc']))
    zk = dict(teken=sign(chart['sn']), graad=deg(chart['sn']), huis=chart['sn_house'])

    # elementen (tien planeten), per element de plaatsingen; Asc en MC alleen als vermelding
    mx = max(chart['elementen'].values()) or 1
    el_kaarten = []
    for e in sorted(EL, key=lambda k: -chart['elementen'][k]):
        groepen = []
        for n in TIEN:
            if pos[n]['sign'] not in EL[e]:
                continue
            key = (pos[n]['sign'], pos[n]['house'])
            for g in groepen:
                if g[0] == key:
                    g[1].append(n); break
            else:
                groepen.append((key, [n]))
        wie = [f"{', '.join(ns[:-1]) + ' en ' + ns[-1] if len(ns) > 1 else ns[0]} in {k[0]}, huis {k[1]}" for k, ns in groepen]
        if asc['teken'] in EL[e]: wie.append(f"Ascendant in {asc['teken']}")
        if mc['teken'] in EL[e]: wie.append(f"Midhemel in {mc['teken']}")
        el_kaarten.append(dict(element=e, aantal=chart['elementen'][e], pct=round(chart['elementen'][e] / mx * 100),
                               wie=' · '.join(wie) or 'Geen van de tien planeten'))
    el_lead = ('Over de tien planeten gerekend krijg je deze verhouding: '
               + ', '.join(f"{k['element']} {k['aantal']}" for k in el_kaarten) + '. ' + modaliteit_zin(chart['modaliteiten']))

    # aspecttabel: tot 5°, nauwste eerst; X oppositie Noordknoop wordt X conjunct Zuidknoop
    aspecten_tabel = []
    for a in chart['aspecten']:
        if a['orb'] > 5:
            continue
        x, t, z = a['a'], a['type'], a['b']
        if 'Noordknoop' in (x, z) and t == 'oppositie':
            x, t, z = (z if x == 'Noordknoop' else x), 'conjunct', 'Zuidknoop'
        aspecten_tabel.append(dict(sleutel=f'{x} {t} {z}', orb=(f"{a['orb']:.1f}".replace('.', ',') if LANG == 'nl' else f"{a['orb']:.1f}") + '°'))

    # geboortetijdgevoeligheid (masterprompt 3.1 en audit 1c)
    gevoelig = []
    for n, v in pos.items():
        if v['tot_volgende_cusp'] < 0.25:
            gevoelig.append(f"{n} staat {v['tot_volgende_cusp']:.2f}° vóór de grens van huis {v['house'] % 12 + 1} (nu huis {v['house']})")
        elif v['na_eigen_cusp'] < 0.25:
            gevoelig.append(f"{n} staat {v['na_eigen_cusp']:.2f}° na het begin van huis {v['house']} (anders huis {(v['house'] - 2) % 12 + 1})")
    asc_grens = chart['asc'] % 30 < 2 or chart['asc'] % 30 > 28
    wankel = _wankel(chart)
    tijdnoot = geboortetijdnoot(order, tz, chart)
    tijdnoot_nodig = tijdnoot['nodig']

    # numerologie
    lp_stappen, LP = datum_stappen(d, mo, y)
    assert LP == lp(d, mo, y)[0]
    vlak = keten(sum(int(c) for c in f'{d}{mo}{y}'))
    ondertoon = None
    if vlak[-1] in MEESTERS and vlak[-1] != LP:
        ondertoon = dict(getal=vlak[-1], naam=nm(MEESTER_NAAM[vlak[-1]]), som=' + '.join(f'{d}{mo}{y}') + f' = {pijl(vlak)}')
    PJ = lp(d, mo, vandaag.year)[0]; PJ2 = lp(d, mo, vandaag.year + 1)[0]
    naamgetallen = {}
    for w in ('uitdrukking', 'zielenurge', 'persoonlijkheid'):
        st, val = naam_stappen(naam, w)
        naamgetallen[w] = dict(getal=val, stappen=st)
    onbekend = (order.get('tijd_status') or 'exact') == 'onbekend'
    maanden = []
    for k in range(6):
        jj, mm = (vandaag.year * 12 + vandaag.month - 1 + k) // 12, (vandaag.month - 1 + k) % 12 + 1
        pjm = lp(d, mo, jj)[0]
        t = trans.get((jj, mm), {'transits': [], 'maanfasen': [], '_wat': []})
        wat = t.pop('_wat')
        reeksen = [reeks(chart, *w) for w in wat]
        if onbekend:   # v7.1 §4.1: geen transits over Ascendant, Midhemel en Maan; lunaties zonder huis
            keep = [i for i, w in enumerate(wat) if w[2] not in ('Ascendant', 'Midhemel', 'Maan')]
            t['transits'] = [re.sub(r',? huis \d+', '', t['transits'][i]) for i in keep]
            reeksen = [reeksen[i] for i in keep]
            t['maanfasen'] = [re.sub(r' · huis \d+', '', x) for x in t['maanfasen']]
        # v7.1 §4.2: Persoonlijke Maand = Persoonlijk Jaar + kalendermaandnummer, gereduceerd (11 en 22 blijven staan)
        maanden.append(dict(naam=f'{MAANDEN[mm - 1].capitalize()} {jj}', maand=mm, jaar=jj, pj=pjm,
                            pm=reduceer(pjm + mm), nieuw_pj=(mm == 1 and k > 0), reeksen=reeksen, **t))

    facts = dict(
        naam=order['naam'], voornaam=order['voornaam'], geboortenaam=naam,
        geboortedatum=f'{d} {MAANDEN[mo - 1]} {y}', dag=d, maand=mo, jaar=y,
        geboortetijd=order['tijd'], geboorteplaats=order['plaats'], tijd_status=order.get('tijd_status') or 'exact',
        tz=tz, woonplaats_tz=woonplaats_tz, lat=order['lat'], lon=order['lon'], oplevering=f'{MAANDEN[vandaag.month - 1]} {vandaag.year}', leverdag=vandaag.day,
        planeten=planeten, asc=asc, mc=mc, zuidknoop=zk, elementen=chart['elementen'], modaliteiten=chart['modaliteiten'],
        el_kaarten=el_kaarten, el_lead=el_lead, huizen_telling=chart['huizen_telling'],
        aspecten_alle=[f"{a['a']} {a['type']} {a['b']} (orb {a['orb']}°)" for a in chart['aspecten']],
        aspecten_tabel=aspecten_tabel, asc_marge_min=chart['asc_tekenwissel_marge_min'],
        gevoelig=gevoelig, asc_grens=asc_grens, wankel=sorted(wankel), tijdnoot_nodig=tijdnoot_nodig,
        levenspad=LP, lp_stappen=lp_stappen, geboortedag=reduceer(d), gd_stappen=gd_stappen(d),
        pj=PJ, pj_jaar=vandaag.year, pj_stappen=datum_stappen(d, mo, vandaag.year)[0],
        pj2=PJ2, pj2_jaar=vandaag.year + 1, pj2_stappen=datum_stappen(d, mo, vandaag.year + 1)[0],
        ondertoon=ondertoon, naamgetallen=naamgetallen, groei=groeigetallen(naam, d, mo, y), maanden=maanden,
        retrograde=[n for n in TIEN + ['Chiron'] if pos[n]['rx']], verdieping=verdieping(chart, vandaag, onbekend),
        retro_sinds={n: dagen_sinds_station(chart['jd_ut'], n) for n in TIEN + ['Chiron'] if pos[n]['rx'] and 'jd_ut' in chart},
    )
    # Engels: termen in de berekende tekst vertalen; sleutels (planeten, aspecten, elementen) blijven Nederlands
    nl_verdieping = list(facts['verdieping'])   # vóór de vertaling: Nederlandse puntnamen, zoals planeten/asc/mc
    facts = nm_deep(facts) if LANG == 'en' else facts
    facts['yod'] = yod_uit(nl_verdieping)
    facts['tijdnoot'] = tijdnoot   # identificerend (audit leest het): altijd Nederlandse namen, ook in het Engels
    v7(facts, order, chart, tz, onbekend)
    return facts, chart, chart_out + '\n' + trans_out


TELWOORD_EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']


def _lijst(xs, en=' en '):
    return ', '.join(xs[:-1]) + en + xs[-1] if len(xs) > 1 else xs[0]


def v7(f, order, chart, tz, onbekend):
    """Extra feiten voor masterprompt v7.1 (§2, §4, §6.5), na de vertaling gezet en meteen in de taal van de Blueprint."""
    en = LANG == 'en'
    G, tw, EN_ = GEBIED[LANG], (TELWOORD_EN if en else TELWOORD), (' and ' if en else ' en ')
    f['roepnaam'] = (order.get('roepnaam') or '').strip() or f['voornaam']
    f['tijd_onbekend'] = onbekend
    f['lp_titel'] = LP_TITEL[LANG][f['levenspad']]
    pos = chart['pos']
    for n, p in f['planeten'].items():
        p['gebied'], p['gebied_kort'] = G[p['huis']], GEBIED_KORT[LANG][p['huis']]
    f['zuidknoop']['gebied'], f['zuidknoop']['gebied_kort'] = G[f['zuidknoop']['huis']], GEBIED_KORT[LANG][f['zuidknoop']['huis']]
    # tijd in wereldtijd (UT) en of de zomertijd gold (voor de geboortetijdnoot)
    geb = datetime.strptime(f"{order['datum']} {order['tijd']}", '%Y-%m-%d %H:%M')
    utd = geb - timedelta(minutes=round(tz * 60))
    f['ut_tijd'] = utd.strftime('%H:%M')
    f['ut_datum'] = f'{utd.day} {MAANDEN[utd.month - 1]}' if utd.date() != geb.date() else ''   # Elly 12: "(22:10 wereldtijd, UT, op 7 april)"
    y = int(order['datum'][:4])
    zone = ZoneInfo(order.get('tz') or 'Europe/Amsterdam')
    dst = zone.dst(datetime.strptime(f"{order['datum']} {order['tijd']}", '%Y-%m-%d %H:%M'))
    f['zomertijd'] = bool(dst) and not ((order.get('tz') or 'Europe/Amsterdam') == 'Europe/Amsterdam' and y < 1977)
    # elementen in gewone woorden: zonder huis, met wat "weinig" en "ontbreekt" heet (§6.7.3)
    # "het minst" alleen als geen element er minder heeft (vuur 2 naast lucht 1 is niet "het minst")
    laagste = min(k['aantal'] for k in f['el_kaarten'])
    for k in f['el_kaarten']:
        e = k['element']
        per = {}
        for n in TIEN:
            if pos[n]['sign'] in EL[e]:
                per.setdefault(pos[n]['sign'], []).append(nm(n))
        wie = [f"{_lijst(ns, EN_)} in {nm(t)}" for t, ns in per.items()]
        buiten = [f"{nm(x)} in {f[k2]['teken']}" for x, k2 in (('Ascendant', 'asc'), ('Midhemel', 'mc'))
                  if not onbekend and chart_teken(chart, k2) in EL[e]]
        k['wie_v7'] = ' · '.join(wie + ([('outside the count: ' if en else 'buiten de telling: ') + _lijst(buiten, EN_)] if buiten else [])) \
            or ('None of the ten planets' if en else 'Geen van de tien planeten')
        k['status'] = ('missing' if en else 'ontbreekt') if k['aantal'] == 0 else ('little' if en else 'weinig') if k['aantal'] == 1 \
            else (('the least' if en else 'het minst') if k['aantal'] == laagste and k['aantal'] < max(x['aantal'] for x in f['el_kaarten']) else '')
    punten = [(n, pos[n]['sign']) for n in ('Noordknoop', 'Chiron')] + [('Zuidknoop', sign(chart['sn']))] \
        + ([] if onbekend else [('Ascendant', sign(chart['asc'])), ('Midhemel', sign(chart['mc']))])
    f['ip_bronnen'] = {e: dict(planeten=[f"{nm(n)} in {nm(pos[n]['sign'])}" for n in TIEN if pos[n]['sign'] in EL[e]],
                               punten=[f"{nm(n)} in {nm(t)}" for n, t in punten if t in EL[e]]) for e in EL}
    naam_el = {'vuur': 'fire', 'lucht': 'air', 'water': 'water', 'aarde': 'earth'} if en else {e: e for e in EL}
    telling = _lijst([f"{tw[k['aantal']]} in {naam_el[k['element']]}" for k in f['el_kaarten'] if k['aantal']], EN_)
    zin = [f'Your ten planets are spread like this: {telling}.' if en else f'Je tien planeten verdelen zich zo: {telling}.']
    if not onbekend:
        ea, em = (next(e for e in EL if chart_teken(chart, x) in EL[e]) for x in ('asc', 'mc'))
        zin.append(f"Your Ascendant in {nm(f['asc']['teken'])} is {naam_el[ea]} and your Midheaven in {nm(f['mc']['teken'])} is {naam_el[em]}; "
                   'they do not count in this overview.' if en else
                   f"Je Ascendant in {f['asc']['teken']} is {ea} en je Midhemel in {f['mc']['teken']} is {em}; die tellen in dit overzicht niet mee.")
    tempo = (dict(hoofd=('likes to start', 'like to start'), vast=('likes to keep going', 'like to keep going'), veranderlijk=('likes to adapt', 'like to adapt'))
             if en else dict(hoofd=('begint graag', 'beginnen graag'), vast=('houdt graag vol', 'houden graag vol'), veranderlijk=('beweegt graag mee', 'bewegen graag mee')))
    mods = sorted(chart['modaliteiten'].items(), key=lambda kv: -kv[1])
    delen = [f"{tw[v] if v else ('none' if en else 'geen enkele')} {tempo[m][v > 1]}" for m, v in mods]
    v0 = mods[0][1]
    delen[0] = f"{tw[v0]} {('planet' if en else 'planeet') if v0 == 1 else ('planets' if en else 'planeten')} {tempo[mods[0][0]][v0 > 1]}"
    zin.append(('In terms of pace: ' if en else 'Naar tempo bekeken: ') + _lijst(delen, EN_) + '.')
    f['el_lead_v7'] = ' '.join(zin)
    # bijzonderheden uit §2 die verdieping.py niet geeft (in de taal van de Blueprint via nm)
    bz = []
    for n, v in pos.items():
        g = int(v['lon'] % 30)
        if g in (0, 29):
            bz.append(f"{nm(n)} at the very {'start' if g == 0 else 'end'} of {nm(v['sign'])} ({g}°)" if en else
                      f"{n} helemaal aan het {'begin' if g == 0 else 'eind'} van {v['sign']} ({g}°)")
    for a in chart['aspecten']:
        duo = {a['a'], a['b']}
        if 'Noordknoop' in duo and duo & {'Zon', 'Maan'} and a['type'] in ('conjunct', 'oppositie'):
            p = (duo - {'Noordknoop'}).pop()
            knoop = 'Noordknoop' if a['type'] == 'conjunct' else 'Zuidknoop'
            bz.append(f"nodal axis at the {nm(p)}: {nm(p)} conjunct {nm(knoop)} (orb {a['orb']}°)" if en else
                      f"knopenas bij de {p}: {p} conjunct {knoop} (orb {a['orb']}°)")
        if a['orb'] <= 1:
            bz.append(f"near-exact aspect: {nm(a['a'])} {nm(a['type'])} {nm(a['b'])} (orb {a['orb']}°)" if en else
                      f"bijna exact aspect: {a['a']} {a['type']} {a['b']} (orb {a['orb']}°)")
    f['bijzonder'] = bz
    # geboortetijd onbekend: wisselt de Maan die dag van teken? (§4.1, script rekent, de tekst noemt beide)
    f['maan_wissel'] = maan_wissel(order['datum'], tz) if onbekend else None
    for w in f['tijdnoot']['wissels']:
        if w['soort'] == 'huis':
            w['gebied_van'], w['gebied_naar'] = G[w['van']], G[w['naar']]
    f['geboortetijdnoot_v7'] = tijdnoot_v7(f, order)
    f['hemel'] = None if onbekend else hemel(chart, order['tijd'])
    f['gebieden'] = {h: [G[h], GEBIED_KORT[LANG][h]] for h in G}   # audit.py: levensgebied in de tekst -> huis


TAL = {'nl': ['', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien',
              'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien', 'twintig', 'eenentwintig', 'tweeëntwintig', 'drieëntwintig',
              'vierentwintig', 'vijfentwintig', 'zesentwintig', 'zevenentwintig', 'achtentwintig', 'negenentwintig', 'dertig'],
       'en': ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
              'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four',
              'twenty-five', 'twenty-six', 'twenty-seven', 'twenty-eight', 'twenty-nine', 'thirty']}
RANG = {'nl': ['', 'eerste', 'tweede', 'derde', 'vierde', 'vijfde', 'zesde', 'zevende', 'achtste', 'negende', 'tiende', 'elfde', 'twaalfde'],
        'en': ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth']}


def yod_uit(verdieping):
    """De yod uit VERDIEPING als {soort, a, b, apex} (Nederlandse namen); een exacte yod gaat voor een ruime. None zonder yod."""
    for soort, rx in (('yod', r'(?<!ruime )\byod: (\w+) en (\w+) wijzen samen naar (\w+)'), ('ruim', r'\bruime yod: (\w+) en (\w+) wijzen samen naar (\w+)')):
        for v in verdieping or []:
            m = re.search(rx, v)
            if m:
                return dict(soort=soort, a=m.group(1), b=m.group(2), apex=m.group(3))
    return None


SWE_ID = dict(Zon=swe.SUN, Maan=swe.MOON, Mercurius=swe.MERCURY, Venus=swe.VENUS, Mars=swe.MARS, Jupiter=swe.JUPITER, Saturnus=swe.SATURN,
              Uranus=swe.URANUS, Neptunus=swe.NEPTUNE, Pluto=swe.PLUTO, Chiron=swe.CHIRON)


def dagen_sinds_station(jd, naam, max_dagen=400):
    """Test 10: hoeveel dagen vóór de geboorte de planeet stationair werd en retrograde ging (snelheid wisselt van teken).
    None als het niet binnen max_dagen te vinden is (of de planeet onbekend is)."""
    p = SWE_ID.get(naam)
    if p is None:
        return None
    try:
        for d in range(0, max_dagen):
            if swe.calc_ut(jd - d, p, swe.FLG_SPEED)[0][3] >= 0:
                return d
    except Exception:  # noqa: BLE001 — een ontbrekend ephemeris-bestand mag de datalaag niet laten vallen
        return None
    return None


def tijdnoot_v7(f, order):
    """Geboortetijdnoot als vaste scripttekst (v7.1 §4.1 en §17 regel 2), zonder het label "Geboortetijdnoot:" ervoor.
    Leeg als de noot niet verplicht is. Alle minuten, huizen en tekens komen uit datalaag.wissels()."""
    en, tn = LANG == 'en', f['tijdnoot']
    if tn['zekerheid'] == 'onbekend':
        return ('Your birth time is not known, so this chart has been calculated for 12:00 noon. The planets in their signs remain; '
                'Ascendant, Midheaven and houses depend on the exact time and are left out.' if en else
                'Je geboortetijd is niet bekend, daarom is deze kaart berekend op 12:00 uur. De planeten in hun tekens blijven staan; '
                'Ascendant, Midhemel en huizen hangen af van de exacte tijd en zijn weggelaten.')
    if not f['tijdnoot_nodig']:
        return ''
    ams = (order.get('tz') or 'Europe/Amsterdam') == 'Europe/Amsterdam'
    # Elly 12: NL "Nederlandse wintertijd/zomertijd" (vóór 1977 had Nederland geen zomertijd: "Nederlandse tijd");
    # EN zoals de Engelse voorbeelden: "(… UT; in June 1984 Italy was on summer time, UTC+2)", "… had no summer time in 1965"
    zomer, jaar = f.get('zomertijd'), f.get('jaar') or 9999
    zone = ('Dutch time' if ams else 'local time') if en else \
        ((('Nederlandse zomertijd' if zomer else 'Nederlandse wintertijd') if jaar >= 1977 else 'Nederlandse tijd') if ams else 'lokale tijd')
    dag = f.get('ut_datum')
    ut = (f"{f['ut_tijd']} Universal Time, UT" + (f', on {dag}' if dag else '')) if en else \
        (f"{f['ut_tijd']} wereldtijd, UT" + (f', op {dag}' if dag else ''))
    if en and ams and f.get('maand'):
        ut += (f"; in {MAANDEN[f['maand'] - 1]} {jaar} the Netherlands was on {'summer' if zomer else 'standard'} time, UTC+{int(f['tz'])}"
               if jaar >= 1977 else f'; the Netherlands had no summer time in {jaar}')
    zinnen = [f"the starting point is the time given, {f['geboortetijd']} {zone} ({ut})." if en else
              f"uitgangspunt is de doorgegeven tijd, {f['geboortetijd']} {zone} ({ut})."]
    if tn['zekerheid'] == 'ongeveer':
        zinnen.append('That time was given as an approximation.' if en else 'Die tijd is bij benadering opgegeven.')
    T, R = TAL[LANG], RANG[LANG]
    asc = False
    for w in tn['wissels']:
        mins = T[w['minuten']] if w['minuten'] < len(T) else str(w['minuten'])
        mins = (f"{mins} {'minute' if w['minuten'] == 1 else 'minutes'} {'earlier' if w['richting'] == 'eerder' else 'later'}" if en else
                f"{mins} {'minuut' if w['minuten'] == 1 else 'minuten'} {w['richting']}")
        if w['soort'] == 'teken' and w['wat'] != 'Ascendant':   # Elly 12: Maan of Midhemel net op een tekengrens
            je = w['wat'] in ('Zon', 'Maan', 'Midhemel')
            zinnen.append(f"Had you been born {mins}, {'your ' if je else ''}{nm(w['wat'])} would be in {nm(w['naar'])} instead of {nm(w['van'])}." if en else
                          f"{mins.capitalize()} staat {'je ' if je else ''}{w['wat']} in {w['naar']} in plaats van {w['van']}.")
        elif w['soort'] == 'teken':
            asc = True
            zinnen.append(f"Had you been born {mins}, your Ascendant would be {nm(w['naar'])} instead of {nm(w['van'])}, and your chart ruler "
                          f"{nm(w['chartheerser_naar'])} instead of {nm(w['chartheerser_van'])}." if en else
                          f"{mins.capitalize()} is je Ascendant {w['naar']} in plaats van {w['van']}, en je chartheerser {w['chartheerser_naar']} "
                          f"in plaats van {w['chartheerser_van']}.")
        elif w['wat'] == 'Noordknoop':
            zinnen.append(f"Had you been born {mins}, your nodal axis would shift: your North Node would be in your {R[w['naar']]} house instead of the {R[w['van']]}." if en else
                          f"{mins.capitalize()} verschuift je knopenas: je Noordknoop staat dan in je {R[w['naar']]} huis in plaats van het {R[w['van']]}.")
        else:
            je = w['wat'] in ('Zon', 'Maan')   # "je Zon", maar "Saturnus"
            zinnen.append(f"Had you been born {mins}, {'your ' if je else ''}{nm(w['wat'])} would be in your {R[w['naar']]} house instead of the {R[w['van']]}." if en else
                          f"{mins.capitalize()} staat {'je ' if je else ''}{w['wat']} in je {R[w['naar']]} huis in plaats van het {R[w['van']]}.")
    if not asc:
        m = T[tn['marge_asc_min']] if tn['marge_asc_min'] < len(T) else str(tn['marge_asc_min'])
        zinnen.append(f"Your Ascendant stays {f['asc']['teken']} within {m} minutes earlier or later." if en else
                      f"Je Ascendant blijft {f['asc']['teken']} binnen {m} minuten eerder of later.")
    zinnen.append('If you know your exact time from your birth certificate, it is worth checking. Differences of one arc minute from other '
                  'programs are because we truncate arc minutes.' if en else
                  'Ken je je exacte tijd uit de geboorteakte, dan is het de moeite waard die na te gaan. Kleine verschillen van één boogminuut '
                  "met andere programma's ontstaan doordat wij boogminuten afkappen.")
    return ' '.join(zinnen)


def hemel(chart, tijd):
    """De hemel op het geboortemoment voor de mandalazin (Elly 12): hoogte en richting van zon en maan boven de horizon,
    de afstand maan-zon (maanfase) en dagdeel/seizoen. Seizoen uit de zonnestand, op het zuidelijk halfrond omgekeerd;
    binnen de tropen geen seizoen (seizoen=None), daar zeggen de voorbeelden niets over."""
    jd, inv = chart['jd_ut'], chart['invoer']
    geo = (inv['lon'], inv['lat'], 0)
    uit = dict(uur=int(tijd.split(':')[0]))
    for k, p in (('zon', swe.SUN), ('maan', swe.MOON)):
        x = swe.calc_ut(jd, p, swe.FLG_EQUATORIAL)[0]
        az, alt = swe.azalt(jd, swe.EQU2HOR, geo, 0, 10, (x[0], x[1], x[2]))[:2]
        uit[f'{k}_hoogte'], uit[f'{k}_az'] = round(alt, 1), round((az + 180) % 360, 1)   # swisseph: azimut vanaf het zuiden
    zon, maan = chart['pos']['Zon']['lon'], chart['pos']['Maan']['lon']
    seizoen = None if abs(inv['lat']) < 23.44 else (int(zon // 90) + (2 if inv['lat'] < 0 else 0)) % 4
    uit.update(elong=round((maan - zon) % 360, 2), seizoen=seizoen, laat=int(zon % 90 >= 45))
    return uit


def chart_teken(chart, k):
    return sign(chart[k])


def maan_wissel(datum, tz):
    y, m, d = map(int, datum.split('-'))
    jd0 = swe.julday(y, m, d, 0) - tz / 24
    t = lambda jd: int(swe.calc_ut(jd, swe.MOON)[0][0] // 30)
    if t(jd0) == t(jd0 + 1 - 1e-6):
        return None
    lo, hi = jd0, jd0 + 1 - 1e-6
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if t(mid) == t(jd0) else (lo, mid)
    minuut = int(round((hi - jd0) * 1440)) % 1440
    return dict(tekens=[nm(TEKENS[t(jd0)]), nm(TEKENS[t(jd0 + 1 - 1e-6)])], tijd=f'{minuut // 60:02d}:{minuut % 60:02d}')


# masterprompt v4.9 B: marge in minuten (planeet van huis, Ascendant van teken) per zekerheid van de geboortetijd
MARGE = {'exact': (10, 15), 'ongeveer': (30, 30)}


def wissels(order, tz, chart, zoek):
    """chart.py ongewijzigd opnieuw draaien met de geboortetijd ±1..zoek minuten verschoven (tz-offset van het
    geboortemoment blijft staan, de datum schuift mee over middernacht). Per punt en richting de eerste wissel."""
    t0 = datetime.strptime(f"{order['datum']} {order['tijd']}", '%Y-%m-%d %H:%M')
    asc0 = sign(chart['asc'])
    lon = lambda ch, n: ch['mc'] if n == 'Midhemel' else ch['pos'][n]['lon']
    uit = []
    with tempfile.TemporaryDirectory() as tmp:
        for richting, stap in (('eerder', -1), ('later', 1)):
            open_ = set(chart['pos']) | {'Ascendant'}
            teken_open = set(chart['pos']) | {'Midhemel'}   # Elly 12 (v7.1): ook een planeet of de Midhemel die van teken wisselt
            for k in range(1, zoek + 1):
                t = t0 + timedelta(minutes=stap * k)
                c, _ = run_chart(tmp, t.strftime('%Y-%m-%d'), t.strftime('%H:%M'), tz, order['lat'], order['lon'], 'schuif.json')
                for n in sorted(teken_open):
                    if sign(lon(c, n)) != sign(lon(chart, n)):
                        uit.append(dict(wat=n, soort='teken', van=sign(lon(chart, n)), naar=sign(lon(c, n)), minuten=k, richting=richting))
                        teken_open.discard(n)
                for n in sorted(open_):
                    if n == 'Ascendant':
                        if sign(c['asc']) != asc0:
                            uit.append(dict(wat=n, soort='teken', van=asc0, naar=sign(c['asc']), minuten=k, richting=richting,
                                            chartheerser_van=HEERSER[asc0], chartheerser_naar=HEERSER[sign(c['asc'])]))
                            open_.discard(n)
                    elif c['pos'][n]['house'] != chart['pos'][n]['house']:
                        uit.append(dict(wat=n, soort='huis', van=chart['pos'][n]['house'], naar=c['pos'][n]['house'],
                                        minuten=k, richting=richting))
                        open_.discard(n)
                if not open_ and not teken_open:
                    break
    return sorted(uit, key=lambda w: (w['minuten'], w['richting'], w['wat']))


def geboortetijdnoot(order, tz, chart):
    """v4.9 B: noot verplicht als binnen de marge een planeet van huis of de Ascendant van teken wisselt.
    Onbekende tijd: regel 'geboortetijd onbekend' (4.1), geen wissels."""
    status = order.get('tijd_status') or 'exact'
    if status == 'onbekend':
        return dict(nodig=True, zekerheid='onbekend', marge_min=None, marge_asc_min=None, wissels=[])
    zekerheid = 'ongeveer' if status in ('benadering', 'ongeveer') else 'exact'
    mp, ma = MARGE[zekerheid]
    ws = [w for w in wissels(order, tz, chart, max(mp, ma)) if w['minuten'] <= (ma if w['wat'] == 'Ascendant' else mp)]
    return dict(nodig=bool(ws), zekerheid=zekerheid, marge_min=mp, marge_asc_min=ma, wissels=ws)


def _wankel(chart):
    """Planeten die van huis wisselen bij ±2 minuten geboortetijd of ±0,01° coördinaten (dezelfde toets als audit.py 1c)."""
    import swisseph as swe
    swe.set_ephe_path(os.path.join(SCRIPTS, '..', 'assets', 'ephe'))
    inv, jd, out = chart['invoer'], chart['jd_ut'], set()

    def house(l, cs):
        for i in range(12):
            s, e = cs[i], cs[(i + 1) % 12]
            if (l - s) % 360 < (e - s) % 360: return i + 1
    for dt in (-2 / 1440, 2 / 1440):
        for dl in (-0.01, 0.01):
            cs = swe.houses(jd + dt, inv['lat'] + dl, inv['lon'] + dl, b'P')[0]
            out |= {n for n, v in chart['pos'].items() if house(v['lon'], cs) != v['house']}
    return out


if __name__ == '__main__':
    # zelftest tegen de voorbeelden uit masterprompt v4 (sectie 3.2) en de tijdzoneregel (3.1)
    assert datum_stappen(15, 8, 2026) == (('15→6 · 8 · 2026→10→1 · sum 6+8+1=15→6' if LANG == 'en' else '15→6 · 8 · 2026→10→1 · som 6+8+1=15→6'), 6)
    assert datum_stappen(29, 6, 2027)[0].endswith('2027→11' + MEESTER_LAB[LANG] + (' · sum ' if LANG == 'en' else ' · som ') + '11+6+11=28→10→1')
    assert gd_stappen(8) == ('born on the 8th' if LANG == 'en' else 'geboren op de 8e') and gd_stappen(20) == ('20 → 2+0 = 2' if LANG == 'en' else '20→2')
    assert gd_stappen(29) == ('29 → 2+9 = 11' if LANG == 'en' else '29→11') + MEESTER_LAB[LANG]
    assert naam_stappen('Test Persoon', 'uitdrukking')[0] == ('TEST 10 → 1 · PERSOON 39 → 12 → 3 · 1 + 3 = 4' if LANG == 'en'
                                                              else 'TEST 10 → 1 · PERSOON 39 → 12 → 3 · samen 4')
    assert naam_stappen('Test Persoon', 'zielenurge')[0] == ('E = 5 · EOO = 17 → 8 · 5 + 8 = 13 → 4' if LANG == 'en' else 'E 5 · EOO 17 → 8 · samen 13 → 4')
    assert datum_stappen(15, 8, 2027)[1] == 7   # 2027 → 11 blijft meestergetal: 6 + 8 + 11 = 25 → 7
    assert keten(38) == [38, 11]
    assert tz_offset('Europe/Amsterdam', '1972-07-10', '14:00') == 1.0
    assert tz_offset('Europe/Amsterdam', '1990-07-10', '14:00') == 2.0
    assert modaliteit_zin({'vast': 5, 'veranderlijk': 3, 'hoofd': 2}) == 'Vijf staan in vaste tekens, drie in veranderlijke tekens en twee in hoofdtekens.'
    # v7.1 §4.2: Persoonlijke Maand = PJ + kalendermaand, gereduceerd; december bij PJ 8 is 20 → 2, PJ 9 + februari = 11 blijft staan
    assert reduceer(8 + 12) == 2 and reduceer(9 + 2) == 11
    assert TAL['nl'][26] == 'zesentwintig' and RANG['en'][12] == 'twelfth'
    # Elly 12: een Maan op 0° van een teken komt in de geboortetijdnoot
    tn = dict(zekerheid='exact', marge_asc_min=15, wissels=[dict(wat='Maan', soort='teken', van='Schorpioen', naar='Weegschaal', minuten=2, richting='eerder')])
    noot = tijdnoot_v7(dict(tijdnoot=tn, tijdnoot_nodig=True, geboortetijd='08:00', ut_tijd='07:00', asc=dict(teken='Leeuw')), {})
    assert 'Twee minuten eerder staat je Maan in Weegschaal in plaats van Schorpioen.' in noot or LANG == 'en', noot
    # mandalazin (Elly 12): vb "21:50, maan minder dan een dag voor nieuwe maan" en "00:45, afnemend, bijna vier dagen na volle maan"
    from szinn_vast import hemelzin
    h = dict(uur=21, zon_hoogte=-40, zon_az=340, maan_hoogte=-35, maan_az=320, elong=355.5, seizoen=3, laat=0)
    assert 'minder dan een dag voor nieuwe maan' in hemelzin(h)[1] or LANG == 'en', hemelzin(h)
    h = dict(uur=0, zon_hoogte=-50, zon_az=0, maan_hoogte=50, maan_az=130, elong=180 + 3.9 * 12.19, seizoen=2, laat=1)
    assert 'afnemend en bijna vier dagen na volle maan, stond hoog in het zuidoosten' in hemelzin(h)[1] or LANG == 'en', hemelzin(h)
    assert hemelzin(h)[0] == ('on a late autumn night' if LANG == 'en' else 'een nacht in de late herfst'), hemelzin(h)
    assert hemelzin(dict(h, seizoen=None))[0] == ('at night' if LANG == 'en' else "'s nachts"), hemelzin(dict(h, seizoen=None))
    # zuidelijk halfrond: Kaapstad in januari = zomer, in juli = winter; Singapore (tropen): geen seizoen
    for datum, lat, lon, tz, verwacht in (('1990-01-15', -33.92, 18.42, 'Africa/Johannesburg', 'zomer'), ('1990-07-15', -33.92, 18.42, 'Africa/Johannesburg', 'winter'),
                                          ('1990-01-15', 52.37, 4.9, 'Europe/Amsterdam', 'winter'), ('1990-07-15', 1.35, 103.8, 'Asia/Singapore', None)):
        import tempfile
        c, _ = run_chart(tempfile.mkdtemp(), datum, '12:00', tz_offset(tz, datum, '12:00'), lat, lon)
        h = hemel(c, '12:00')
        dd = hemelzin(h)[0]
        assert (h['seizoen'] is None) if verwacht is None else ({'zomer': 'summer', 'winter': 'winter'}[verwacht] if LANG == 'en' else verwacht) in dd, (datum, lat, dd)
    print('datalaag ok')
