# -*- coding: utf-8 -*-
"""Robuustheidstest van alles wat zonder AI draait vóór en na de schrijflaag (test 7: bronverdeling crashte met StopIteration op
een kaart die in de gewone tests niet voorkwam). Willekeurige geboortemomenten 1930-2015, breedtes -45..65, verspreid over
tijdzones, dezelfde set met onbekende geboortetijd, plus randgevallen (stellium, geen aspecten, geen yod, tekengrens, poolbreedte).
Per kaart: datalaag, feiten_tekst, bronverdeling, prompt_plaatsingen, de opdracht van elke aanroep, de kalender-samenvoeging met een
nagebootste F, hemelzin, yod-zin, geboortetijdrij, Het moment, retrograde-alinea en de vormcontrole op nagebootste content.
Geen enkele uitzondering toegestaan.
Draaien: BLUEPRINT_LANG=nl|en ROBUUST_N=500 python test_robuust.py   (standaard 8 kaarten: snelle versie voor de zelftest/CI)"""
import json, os, random, sys, tempfile, traceback, types
from concurrent.futures import ProcessPoolExecutor
from datetime import date

sys.modules.setdefault('anthropic', types.SimpleNamespace(APIConnectionError=Exception, APIStatusError=Exception))
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(1, os.path.join(HERE, 'kit', 'scripts'))
import datalaag, writer  # noqa: E402
from szinn_vast import hemelzin, yod_wie, geboortetijd_rij, retro_alinea  # noqa: E402

ZONES = [('Europe/Amsterdam', 52, 5), ('Europe/London', 51, 0), ('America/New_York', 41, -74), ('America/Sao_Paulo', -23, -46),
         ('America/Argentina/Buenos_Aires', -35, -58), ('Africa/Johannesburg', -34, 18), ('Asia/Kolkata', 19, 73), ('Asia/Tokyo', 36, 140),
         ('Australia/Hobart', -43, 147), ('Pacific/Auckland', -41, 175), ('America/Anchorage', 61, -150), ('Atlantic/Reykjavik', 64, -22),
         ('Asia/Singapore', 1, 104), ('Africa/Lagos', 6, 3), ('Europe/Moscow', 56, 38)]


def dummy(s, tekst):
    if s.get('type') == 'object':
        return {k: dummy(v, tekst) for k, v in s['properties'].items()}
    if s.get('type') == 'array':
        return [dummy(s['items'], tekst) for _ in range(2)]
    return s['enum'][0] if 'enum' in s else tekst


def momenten(n, seed=7):
    r = random.Random(seed)
    uit = []
    for _ in range(n):
        tz, la, lo = r.choice(ZONES)
        lat = max(-45, min(65, la + r.uniform(-4, 4)))
        y = r.randint(1930, 2015); m = r.randint(1, 12); d = r.randint(1, 28)
        uit.append(dict(datum=f'{y}-{m:02d}-{d:02d}', tijd=f'{r.randint(0, 23):02d}:{r.randint(0, 59):02d}', lat=round(lat, 2), lon=lo, tz=tz))
    return uit


RAND = [dict(datum='1962-02-04', tijd='05:00', lat=52.37, lon=4.9, tz='Europe/Amsterdam'),     # zeven planeten in Waterman
        dict(datum='1984-11-20', tijd='22:15', lat=40.7, lon=-74.0, tz='America/New_York'),     # stellium Schorpioen
        dict(datum='1990-03-20', tijd='22:19', lat=-33.9, lon=18.4, tz='Africa/Johannesburg'),  # Zon op 0° Ram (tekengrens)
        dict(datum='1941-06-30', tijd='12:00', lat=64.9, lon=-18.0, tz='Atlantic/Reykjavik'),   # poolbreedte
        dict(datum='2000-05-05', tijd='08:00', lat=-44.9, lon=169.0, tz='Pacific/Auckland'),     # vijf planeten in Stier
        dict(datum='1930-01-01', tijd='00:00', lat=0.5, lon=32.6, tz='Africa/Kampala'),
        dict(datum='2015-12-31', tijd='23:59', lat=35.7, lon=139.7, tz='Asia/Tokyo')]


def mutaties(f):
    """Kunstmatige randgevallen op een echte kaart: geen aspecten, geen yod/verdieping, geen transits, alles in één teken."""
    yield 'geen aspecten', dict(f, aspecten_alle=[], aspecten_tabel=[])
    yield 'geen verdieping/yod', dict(f, verdieping=[], yod=None)
    yield 'geen transits', dict(f, maanden=[dict(m, transits=[], reeksen=[], maanfasen=[]) for m in f['maanden']])
    yield 'alles in één teken', dict(f, planeten={k: dict(v, teken=f['planeten']['Zon']['teken']) for k, v in f['planeten'].items()})


def nep_f(f):
    return {'maanden': [{'titel': 'x', 'vraagt': 'x', 'betekenis': [('It may be x.' if writer.LANG == 'en' else 'Het kan x zijn.') for _ in m['transits']],
                         'maan': ['x' for _ in m.get('maanfasen') or []], 'stil': '' if m['transits'] else 'Rustig.'} for m in f.get('maanden') or []]}


def alles(f):
    """Alles wat zonder AI draait op één feitenset; elke uitzondering is een fout."""
    writer.feiten_tekst(f)
    bv = writer.bronverdeling(f, log=lambda m: (_ for _ in ()).throw(AssertionError(m)))   # een terugval telt hier als fout
    assert isinstance(bv, dict)
    k = {'kernzin': 'k', 'groeizin': 'g', 'thema': 't', 'profiel': 'p',
         'skelet': {'karakter': [{'titel': 't', 'label': 'Mars in Ram'}] * 6, 'valkuilen': [{'titel': 't', 'label': 'Zuidknoop in Ram'}] * 6, 'valkuilen_pull': 'v'}}
    writer.prompt_plaatsingen(f, k)
    for g in ('K', 'A1', 'A2', 'B1', 'B2', 'C', 'D', 'E', 'F'):
        t = writer.opdracht(g, f, None if g == 'K' else k)
        assert '{' not in t.replace('{R}', ''), g
        writer.api_schema(g, f)
    km = writer.kalender_naar_d(nep_f(f), f, log=lambda m: None)
    assert len(km) == len(f.get('maanden') or [])
    for m, mf in zip(km, f.get('maanden') or []):
        assert not writer.betekenis_fout(m['transits']), m['transits']
    if f.get('hemel'):
        hemelzin(f['hemel'])
    if f.get('yod'):
        tk = {p: writer._punt_teken(f, p) for p in (f['yod']['a'], f['yod']['b'], f['yod']['apex'])}
        yod_wie(f['yod'], tk)
    geboortetijd_rij((f.get('tijdnoot') or {}).get('wissels') or [], bool(f.get('tijd_onbekend')))
    writer.het_moment(f)
    retro_alinea('Bij jouw geboorte gingen x achteruit. Persoonlijker is y.', f.get('retrograde'))
    groepen = {g: dummy(writer.schema(g, f), 'Het kan x zijn.') for g in writer.GROEPEN}
    groepen['A']['kern'] = {'kernzin': 'k', 'groeizin': 'g', 'skelet': k['skelet']}
    groepen['D']['integratie']['maanden'] = km
    groepen['F'] = nep_f(f)
    writer.vormcontrole(groepen, f, leesbaar=True)
    writer.vormcontrole(groepen, f, leesbaar=False)


def een(arg):
    i, mo, onbekend = arg
    try:
        o = dict(naam='Test Persoon', voornaam='Test', geboortenaam='Test Persoon', roepnaam='', plaats='X', woonplaats_tz=None,
                 tijd_status='onbekend' if onbekend else 'exact', job_dir=tempfile.mkdtemp(), **mo)
        if onbekend:
            o['tijd'] = '12:00'
        f, _, _ = datalaag.bouw(o, vandaag=date(2026, 12, 22))
        alles(f)
        for lab, fm in mutaties(f):
            try:
                alles(fm)
            except Exception:
                return f'kaart {i} {mo} {"tijd onbekend " if onbekend else ""}mutatie {lab}: {traceback.format_exc(limit=3)}'
        return None
    except Exception:
        return f'kaart {i} {mo} {"tijd onbekend" if onbekend else ""}: {traceback.format_exc(limit=4)}'


if __name__ == '__main__':
    n = int(os.environ.get('ROBUUST_N', '8'))
    lijst = RAND + momenten(n)
    taken = [(i, mo, onb) for i, mo in enumerate(lijst) for onb in (False, True)]
    with ProcessPoolExecutor(min(12, os.cpu_count() or 2)) as ex:
        fouten = [x for x in ex.map(een, taken) if x]
    for x in fouten[:10]:
        print(x)
    print(f'robuust {writer.LANG}: {len(taken)} kaarten ({len(lijst)} momenten x exact/onbekend, elk plus 4 mutaties), {len(fouten)} fouten')
    sys.exit(1 if fouten else 0)
