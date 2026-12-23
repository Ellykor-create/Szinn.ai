# -*- coding: utf-8 -*-
"""Zelftest van de schrijflaag met een nagebootste Claude-client (geen netwerk, geen sleutel):
volgorde kern → A t/m E tegelijk, herschrijfronde met alleen de afgekeurde velden (patch), max_tokens als fout.
Draaien: BLUEPRINT_LANG=nl|en python test_schrijflaag.py (verzonnen testpersoon, rekent de datalaag lokaal)."""
import hashlib, json, os, re, sys, tempfile, threading, time, types
from collections import Counter
from datetime import date

sys.modules['anthropic'] = types.SimpleNamespace(APIConnectionError=type('APIConnectionError', (Exception,), {}),
                                                 APIStatusError=type('APIStatusError', (Exception,), {}))
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import datalaag, writer  # noqa: E402

o = dict(naam='Sanne Verbeek', voornaam='Sanne', geboortenaam='Sanne Verbeek', roepnaam='', datum='1985-03-14', tijd='07:42', plaats='Haarlem',
         lat=52.38, lon=4.64, tz='Europe/Amsterdam', woonplaats_tz=None, tijd_status='exact', job_dir=tempfile.mkdtemp())
F, _, _ = datalaag.bouw(o, vandaag=date(2026, 12, 22))


def dummy(s, tekst='x'):
    if s.get('type') == 'object':
        return {k: dummy(v, tekst) for k, v in s['properties'].items()}
    if s.get('type') == 'array':
        return [dummy(s['items'], tekst) for _ in range(2)]
    return s['enum'][0] if 'enum' in s else tekst


class Nep:
    """client.beta.messages.stream(...) zoals writer._call hem gebruikt; antwoord(kw) -> (json, stop_reason)."""
    def __init__(self, antwoord, duur=0.15):
        self.antwoord, self.duur, self.aanroepen, self.lock, self.fout400 = antwoord, duur, [], threading.Lock(), 0
        self.beta = types.SimpleNamespace(messages=types.SimpleNamespace(stream=self.stream))

    def stream(self, **kw):
        nep = self

        class Ctx:
            def __enter__(self):
                tekst = kw['messages'][0]['content'][-1]['text']
                assert writer.past_maat(kw['output_config']['format']['schema']), writer.schema_maat(kw['output_config']['format']['schema'])
                if nep.fout400:   # eerste aanroep: API weigert de cache-instelling
                    nep.fout400 -= 1
                    raise writer_anthropic.APIStatusError('400 invalid cache_control ttl')
                soort = tekst.split(' ', 1)[0].split('\n')[0]
                soort = (re.match(r'GROEP ([A-F])', tekst).group(1) + (re.search(r'\(deel (\d) van 2', tekst.split(chr(10))[0]) or [None, ''])[1]) if soort == 'GROEP' else 'K' if soort == 'KERN' else soort
                rec = dict(soort=soort, patch='HERSTEL.' in tekst, tekst=tekst, kw=kw, start=time.time())
                time.sleep(nep.duur)
                data, stop = nep.antwoord(rec)
                rec['eind'] = time.time()
                with nep.lock:
                    nep.aanroepen.append(rec)
                u = types.SimpleNamespace(input_tokens=100, cache_read_input_tokens=0, cache_creation_input_tokens=0, output_tokens=64000 if stop == 'max_tokens' else 500)
                msg = types.SimpleNamespace(stop_reason=stop, usage=u, content=[types.SimpleNamespace(type='text', text=json.dumps(data))])
                return types.SimpleNamespace(get_final_message=lambda: msg)

            def __exit__(self, *a):
                return False
        return Ctx()


def f_maand(m, x='x'):   # een goede maandkaart voor F (test 7): per transit alleen de betekeniszin, per maanfase de duiding
    return {'titel': x, 'vraagt': x, 'betekenis': [f"{'This may be' if writer.LANG == 'en' else 'Het kan'} {x} {i}" for i, _ in enumerate(m['transits'])],
            'maan': [f'{x} maan' for _ in m.get('maanfasen') or []], 'stil': '' if m['transits'] else 'Een rustige maand.'}


def antwoord(rec):
    if rec['soort'] == 'F' and not rec['patch']:
        return {'maanden': [f_maand(m) for m in F['maanden']]}, 'end_turn'
    return dummy(rec['kw']['output_config']['format']['schema'], 'NIEUW' if rec['patch'] else 'x'), 'end_turn'


writer_anthropic = sys.modules['anthropic']
writer_anthropic.APIStatusError = type('APIStatusError', (Exception,), {'status_code': 400})


# (e) elk schema binnen de bekende-goede maat van run 2 (groep B: 35 eigenschappen, diepte 5, 1 enum, geen anyOf, 2009 tekens)
for g in ('K', 'F') + tuple(writer.GROEPEN):
    assert writer.past_maat(writer.api_schema(g, F)), (g, writer.schema_maat(writer.api_schema(g, F)))
print('maten:', {g: writer.schema_maat(writer.api_schema(g, F)) for g in ('K', 'D', 'F')})
groot = writer.obj(**{f'v{i}': writer.schema('B') for i in range(2)})
assert not writer.past_maat(groot), 'maatcontrole laat een te groot schema door'
print('schema-maat ok:', {g: writer.schema_maat(writer.schema(g, F))['eigenschappen'] for g in ('K',) + tuple(writer.GROEPEN)}, '≤', writer.MAX_SCHEMA)


log = []
nep = Nep(antwoord)
VORIGE = {}
uit = writer.schrijf(F, log=log.append, client=nep)

# (b) volgorde: eerst alleen de kern, daarna A t/m E tegelijk (allemaal gestart voordat de eerste klaar is)
k = [a for a in nep.aanroepen if a['soort'] == 'K']
rest = [a for a in nep.aanroepen if a['soort'] != 'K']
assert len(k) == 1 and sorted(a['soort'] for a in rest) == ['A1', 'A2', 'B1', 'B2', 'C', 'D', 'E', 'F'], [a['soort'] for a in nep.aanroepen]
assert k[0]['eind'] <= min(a['start'] for a in rest), 'groepen startten voordat de kern klaar was'
assert max(a['start'] for a in rest) < min(a['eind'] for a in rest), 'A t/m E liepen niet tegelijk'
eff = {a['soort']: a['kw']['output_config']['effort'] for a in nep.aanroepen}
assert eff == {g: writer.EFFORT[g[0]] for g in ['K', 'A1', 'A2', 'B1', 'B2', 'C', 'D', 'E', 'F']}, eff
assert 'VASTGESTELD IN DE KERN' in next(a['tekst'] for a in rest if a['soort'] == 'A1')
assert all('PROFIEL' in a['tekst'] for a in rest if a['soort'] in 'CDE')
assert uit['A']['kern']['kernzin'] == 'x' and uit['A']['kern']['skelet']['valkuilen_pull'] == 'x'
# 8: kalender uit F, één item per transit, samengevoegd tot de vertrouwde tekst per maand
assert 'maanden' not in writer.api_schema('D')['properties']['integratie']['properties'] and 'maanden' in writer.schema('D')['properties']['integratie']['properties']
# test 7: de feiten van elke transit komen vast uit facts, F levert alleen de betekenis; alle transits aanwezig, geen "exact"
for k, (m, mf) in enumerate(zip(uit['D']['integratie']['maanden'], F['maanden'])):
    for t in mf['transits']:
        assert t.split(' · ')[0] in m['transits'], (k, t, m['transits'])
    assert m['transits'].count('kan x') + m['transits'].count('may be x') == len(mf['transits']), m['transits']
    assert not re.search(r'\bexact\b|natal', m['transits']), m['transits']
    assert not writer.betekenis_fout(m['transits']), writer.betekenis_fout(m['transits'])
assert 'F' in uit and not [a for a in nep.aanroepen if a['soort'] == 'F' and a['patch']], 'goede kalender ging toch terug naar F'
# 9: per prompt een plaatsing, deterministisch
pp = writer.prompt_plaatsingen(F, {'skelet': {'valkuilen': [{'label': 'Mars in Ram · haast'}, {'label': 'Saturnus in Schorpioen'}]}})
assert len(pp) == 6 and pp[3] == 'Mars in Ram' and pp[4] == 'Saturnus in Schorpioen' and 'yod' in ' '.join(pp), pp
# test 6: 02 (knopenas), 04, 05, 06 vier verschillende bronnen; 06 is niet de Zuidknoop
kn = pp[1] if writer.LANG == 'nl' else pp[2]
assert len({kn, pp[3], pp[4], pp[5]}) == 4 and writer.nm('Zuidknoop') not in pp[5], pp
pp2 = writer.prompt_plaatsingen(F, {'skelet': {'valkuilen': [{'label': 'Zuidknoop in Schorpioen'}, {'label': 'Mars in Ram'}, {'label': 'Mars in Ram · haast'}]}})
assert len({pp2[3], pp2[4], pp2[5]}) == 3 and 'Zuidknoop' not in pp2[3] + pp2[4], pp2
assert 'PLAATSING PER PROMPT' in next(a['tekst'] for a in rest if a['soort'] == 'D')
# 5, 6, 10b, 10d in de vormcontrole
vv = lambda g, c: ' | '.join(writer._vaste_vormen({g: c}, F).get(g, []))
tal = [dict(titel='t', label=' in '.join(map(writer.nm, l.split(' in '))), tekst='x') for l in ('Mercurius in Ram', 'Venus in Ram', 'Mars in Ram', 'Zon in Vissen', 'Levenspad 4', 'Noordknoop in Stier')]
assert 'kaarten uit' in vv('A', {'talenten': tal}) and 'kaarten uit' not in vv('A', {'talenten': tal[1:]})
assert 'Eerst X, dan Y' in vv('A', {'karakter': [dict(titel='Eerst voelen, dan zeggen')], 'valkuilen': [dict(titel='Eerst doen, dan denken')]})
if writer.LANG == 'nl':
    mis = F['groei']['missing']
    fout_kop = ', '.join(['x'] * (len(mis) - 2)) + ' en y'   # één woord te weinig, zoals "uiten, zorg en kracht" bij 3, 6, 7, 8
    assert 'untrained_kop' in vv('C', {'num': {'untrained_kop': fout_kop}}), (mis, fout_kop)
    assert 'untrained_kop' not in vv('C', {'num': {'untrained_kop': 'uiten, zorg, inkeer en kracht'}}) or len(mis) != 4
    assert 'disclaimer' in vv('C', {'num': {'pj': ['Sanne, 2026 is een jaar 9. Dit is een thema om mee te leven, geen voorspelling.', 'x']}})
print('test 3 punten 5-10 ok')

# ---- test 4 ----
# (c) betekeniszin: de vier afgekeurde zinnen uit de log van run 4 worden afgekeurd, een goede zin niet
if writer.LANG == 'nl':
    slecht = ['Op 21 april steunt Jupiter je Ascendant opnieuw, de derde keer na september 2026 en 5 april.',
              'Op 21 april steunt Jupiter opnieuw je Ascendant, na september 2026 en 5 april.',
              'Op 21 april steunt Jupiter voor de derde keer je Ascendant, na september 2026 en 5 april.',
              'Op 21 april steunt Jupiter je Ascendant opnieuw, dezelfde maand als op 5 april en eerder al in september 2026.']
    for z in slecht:
        assert writer.betekenis_fout(z + ' Diezelfde dag steunt Chiron ook je Maan. Dat kan zacht zijn.') == [z], (z, writer.betekenis_fout(z))
    assert not writer.betekenis_fout(slecht[0] + ' Je zelfvertrouwen kan dan wat langer blijven hangen.')
    assert not writer.betekenis_fout('Op 7 april is het nieuwe maan in Ram, bij je Ascendant.')
    vd = writer._vaste_vormen({'D': {'integratie': {'maanden': [{'transits': slecht[0]}]}}}, F)['D']
    assert any('betekenis-zin' in x and 'maanden[0].transits' in x for x in vd), vd
    assert 'betekeniszin met kan' in writer.uitleg('kalender: transit Jupiter → Ascendant 21 april zonder korte betekenis-zin erbij in "x"')
# (3) ontbrekend of samengevoegd item: precies die maand terug naar F, met de transits uit de feiten
i4 = next(i for i, m in enumerate(F['maanden']) if len(m['transits']) >= 2)
km = [f_maand(m) for m in F['maanden']]
km[i4]['betekenis'] = km[i4]['betekenis'][:1] + km[i4]['betekenis'][2:]   # één betekeniszin te weinig
assert writer.kalender_fouten(km[i4], F['maanden'][i4]) and not writer.kalender_fouten(f_maand(F['maanden'][i4]), F['maanden'][i4])
nep6 = Nep(lambda rec: ({'v0': f_maand(F['maanden'][i4], 'NIEUW')}, 'end_turn') if rec['patch'] else ({}, 'end_turn'), duur=0)
log.clear()
hersteld = writer.kalender_herstel(nep6, {'maanden': km}, F, writer.feiten_tekst(F), None, log.append)
assert len(nep6.aanroepen) == 1 and nep6.aanroepen[0]['soort'] == 'F' and nep6.aanroepen[0]['patch'], nep6.aanroepen
assert F['maanden'][i4]['transits'][1].split(' · ')[0] in nep6.aanroepen[0]['tekst'] and 'v0 = maand' in nep6.aanroepen[0]['tekst']
assert hersteld['maanden'][i4]['betekenis'][0].endswith('NIEUW 0') and hersteld['maanden'][0 if i4 else 1] == km[0 if i4 else 1]
assert any('terug naar F' in x for x in log), log
# (1/2) lus: dezelfde melding op hetzelfde veld zonder dat de patch iets veranderde → tweede keer high + vorige poging, derde keer opgeven
writer.POGINGEN.clear()
mi = next(i for i, m in enumerate(F['maanden']) if m['transits'])
dat = F['maanden'][mi]['transits'][0].split(' · ')[0]
melding = f'kalender: transit x {dat} zonder korte betekenis-zin erbij in "{writer.kalender_feiten(F)[mi][0][0][:60]}"'
nep7 = Nep(lambda rec: ({'v0': uit['F']['maanden'][mi]['betekenis'][0]}, 'end_turn'), duur=0); log.clear()   # de AI verandert niets
for ronde in range(3):
    u7 = writer.schrijf(F, groepen=['D'], vorige=dict(uit), correcties={'D': [melding]}, log=log.append, client=nep7)
eff7 = [a['kw']['output_config']['effort'] for a in nep7.aanroepen]
assert eff7 == [writer.EFFORT['patch'], 'high'] and all(a['soort'] == 'F' and a['patch'] for a in nep7.aanroepen), eff7
assert f'maanden[{mi}].betekenis[0]' in nep7.aanroepen[0]['tekst'] and 'regel: direct na de zin met de datum' in nep7.aanroepen[0]['tekst']
assert 'De vorige poging' in nep7.aanroepen[1]['tekst'] and writer.ALLES_OPGEGEVEN, (u7, log)
assert any('geeft het op' in x for x in log) and any('effort high' in x for x in log), log
# test 9: de patch veranderde de zin wél en de melding komt terug → label "vermoedelijk vals alarm", maar toch één escalatie;
# de derde keer opgeven
writer.POGINGEN.clear(); teller = iter(range(100))
nep8 = Nep(lambda rec: ({'v0': f'Het kan iets anders zijn {next(teller)}'}, 'end_turn'), duur=0); log.clear()
v8 = dict(uit)
for ronde in range(3):
    u8 = writer.schrijf(F, groepen=['D'], vorige=v8, correcties={'D': [melding]}, log=log.append, client=nep8)
    v8 = {**v8, **u8}
assert [a['kw']['output_config']['effort'] for a in nep8.aanroepen] == [writer.EFFORT['patch'], 'high'], [a['kw']['output_config']['effort'] for a in nep8.aanroepen]
assert any('vermoedelijk vals alarm' in x and 'toch één escalatie' in x for x in log) and writer.ALLES_OPGEGEVEN, log
# test 9: prompt 6 uit run 9 ("drie planeten in Ram", "Jupiter schuurt met Pluto") is een plaatsing; de melding noemt de toegewezen bron
assert writer.PLAATSING_RX.search('Ik ben Sanne. Mijn drie planeten in Ram maken dat ik snel in de aanval schiet.' if writer.LANG == 'nl' else 'I am Sanne. My three planets in Aries make me attack.')
assert writer.PLAATSING_RX.search(f"Ik ben Sanne, net als wanneer mijn Jupiter schuurt met Pluto." if writer.LANG == 'nl' else 'I am Sanne, as when my Jupiter rubs against Pluto.')
assert not writer.PLAATSING_RX.search('Ik ben Sanne. Ik wil kijken naar mijn patroon.')
D9 = json.loads(json.dumps(uit['D'])); D9['integratie']['prompts'] = [dict(onderwerp='o', tekst='x') for _ in range(6)]; D9['integratie']['prompts'][5]['tekst'] = writer.FR['ik_ben'].format(R=F['roepnaam']) + '. ' + writer.FR['drama'] + ' ' + ', '.join(writer.FR['shifts'])
m9 = [x for x in writer.vormcontrole({'D': D9}, F, leesbaar=False).get('D', []) if 'prompts[5].tekst noemt geen plaatsing' in x]
assert m9 and writer.prompt_plaatsingen(F)[5] in m9[0] and 'Vissen' not in m9[0].replace(writer.prompt_plaatsingen(F)[5], ''), m9
writer.POGINGEN.clear()
print('test 4 ok: betekeniszin als in de audit, ontbrekend item → F, lus → escalatie → stop')

# ---- test 5 ----
# 4: bronverdeling op drie verzonnen kaarten (met stellium, zonder stellium, zonder geboortetijd)
def kaart(**kw):
    o = dict(naam='Test Persoon', voornaam='Test', geboortenaam='Test Persoon', roepnaam='', plaats='X', woonplaats_tz=None,
             job_dir=tempfile.mkdtemp(), tijd_status='exact')
    o.update(kw)
    return datalaag.bouw(o, vandaag=date(2026, 12, 22))[0]
kaarten = {'stellium': F,
           'geen stellium': kaart(datum='1990-07-04', tijd='15:20', lat=51.92, lon=4.48, tz='Europe/Amsterdam'),
           'tijd onbekend': kaart(datum='1978-11-30', tijd='12:00', lat=50.85, lon=4.35, tz='Europe/Brussels', tijd_status='onbekend')}
for lab, fk in kaarten.items():
    bv = writer.bronverdeling(fk)
    assert set(bv) == {s_ for s_, _, _ in writer.SECTIES}, bv
    eerste = Counter(xs[0] for xs in bv.values())
    assert max(eerste.values()) <= 2, (lab, eerste)
    for sectie, xs in bv.items():
        assert max(Counter(xs).values()) <= 2, (lab, sectie, xs)
    secties_per_bron = Counter(x for xs in bv.values() for x in set(xs))   # test 6: geen bron in meer dan drie secties
    assert max(secties_per_bron.values()) <= 3, (lab, secties_per_bron)
    # test 6: tweede plaatsing alleen met passend aspect (steunend bij talenten/praktijken/ritme, schurend bij schaduw/patroon/gedachten)
    for regel in writer.bronverdeling_tekst(fk).splitlines()[1:]:
        sectie, rest_ = regel.strip().split(': ', 1)
        for deel in rest_.split('; '):
            if ' + ' in deel:
                asp = deel.split(' + ')[1].split()[1]
                goed = writer.HARMONISCH if sectie in ('talenten', 'praktijken', 'ritme') else writer.SPANNING
                assert asp in goed, (lab, sectie, deel)
    pt = writer.prompt_plaatsingen(fk, {'skelet': {'valkuilen': [{'label': 'Zuidknoop in Ram'}, {'label': f"{writer.nm('Saturnus')} in Ram"}, {'label': f"{writer.nm('Mars')} in Ram"}]}})
    kn = pt[1] if writer.LANG == 'nl' else pt[2]
    assert len({kn, pt[3], pt[4], pt[5]}) == 4, (lab, pt)
    if lab == 'stellium':
        assert any(('planeten in' in n or 'planets in' in n) for n, _ in writer.bronnen(fk)), writer.bronnen(fk)
    assert 'BRONVERDELING PER SECTIE' in writer.feiten_tekst(fk)
# test 7: kalender uit vaste feitzinnen op drie kaarten: elke transit aanwezig met datum en aspectwoord, geen "exact", lopende tekst
for lab, fk in kaarten.items():
    kd = writer.kalender_naar_d({'maanden': [f_maand(m) for m in fk['maanden']]}, fk)
    for m, mf in zip(kd, fk['maanden']):
        for t in mf['transits']:
            assert t.split(' · ')[0] in m['transits'] or (writer.LANG == 'nl' and 'Diezelfde dag' in m['transits']), (lab, t)
        assert not re.search(r'\bexact\b|natal', m['transits']) and not writer.betekenis_fout(m['transits']), (lab, m['transits'])
        assert m['transits'].count('Op ' if writer.LANG == 'nl' else 'On ') <= len(mf['transits'])
# test 7: Zon, Maan en Ascendant elk in minstens twee secties; hoofd + tweede bron samen hooguit drie keer
for lab, fk in kaarten.items():
    regels = writer.bronverdeling_tekst(fk).splitlines()[1:]
    bv7 = writer.bronverdeling(fk); namen7 = {p_: n__ for n__, p_ in writer.bronnen(fk) if p_}
    for p_ in ['Zon', 'Maan'] + ([] if fk.get('tijd_onbekend') else ['Ascendant']):
        t_ = (fk['asc'] if p_ == 'Ascendant' else fk['planeten'][p_])['teken']
        nm_ = namen7.get(p_) or next(x for xs in bv7.values() for x in xs if writer.nm(t_) in x)
        n_ = sum(nm_ in xs for xs in bv7.values())
        assert n_ >= 2, (lab, p_, n_, regels)
    tel7 = Counter(p_ for r in regels for p_ in set(writer.PLANEET_RX.findall(r.split(': ', 1)[1])))
    assert max(tel7.values()) <= 3, (lab, tel7, regels)   # een planeet (hoofd- of tweede bron) in hooguit drie secties
# test 7: één huis voor een groep planeten in verschillende huizen
z7 = f"{writer.nm('Mercurius')}, {writer.nm('Venus')} {'and' if writer.LANG == 'en' else 'en'} {writer.nm('Mars')} in {writer.nm('Ram')}, {'in the house of' if writer.LANG == 'en' else 'in het huis van'} {F['planeten']['Venus']['gebied_kort']}."
if F['planeten']['Mercurius']['huis'] != F['planeten']['Venus']['huis']:
    assert writer.huis_groep_fouten({'A': {'x': z7}}, F), z7
    assert not writer.huis_groep_fouten({'A': {'x': z7.replace(writer.nm('Mercurius') + ', ', '')}}, F)
    assert ('DIFFERENT HOUSES' if writer.LANG == 'en' else 'VERSCHILLENDE HUIZEN') in writer.feiten_tekst(F)
# test 7: lengteband bij de patch
assert writer.lengteband('A', 'karakter[1].tekst') == (26, 36) and writer.lengteband('A', 'voor') is None
# test 7: de eerste zin leest het label niet voor
k7 = [dict(titel='t', label=f"{writer.nm('Venus')} {'and' if writer.LANG == 'en' else 'en'} {writer.nm('Mars')} in Ram", tekst=f"{writer.nm('Venus')} {'and' if writer.LANG == 'en' else 'en'} {writer.nm('Mars')} staan samen. x")]
assert any('herhaalt de plaatsingen uit het label' in x for x in writer.vormcontrole({'A': {**{k: v for k, v in uit['A'].items()}, 'karakter': k7 * 6}}, F, leesbaar=False).get('A', []))
# test 7: levensgebieden zijn geen beeld
assert not writer.beeld_herhaling({'A': {'x': ('relationships and working together. ' if writer.LANG == 'en' else 'relaties en samenwerking. ') * 5}})
# test 7: valse meldingen uit run 7 worden niet gemeld door de vormcontrole, de echte fouten uit run 6 wel
if writer.LANG == 'nl':
    goed7 = ['Diezelfde dag komt Pluto heel dicht bij je Jupiter en keert dan om, zonder exact te worden.',
             'Op 10 april steunt Saturnus je Uranus, een moment dat verder niet terugkeert in deze jaren. Dat kan rust geven.']
    for z in goed7:
        assert not writer.feit_fouten({'E': {'x': z}}, F), (z, writer.feit_fouten({'E': {'x': z}}, F))
    assert writer.feit_fouten({'E': {'x': 'Rond 1 januari keert Pluto exact terug op zijn eigen plek.'}}, F) or not any('Pluto vierkant' in t for m in F['maanden'] for t in m['transits'])
# ---- test 10 ----
if writer.LANG == 'nl':
    f10 = dict(F, retrograde=['Venus', 'Saturnus', 'Pluto'], retro_sinds={'Venus': 1, 'Saturnus': 7, 'Pluto': 37})
    r10 = lambda t: [x for x in writer._vaste_vormen({'B': {'retrograde': t}}, f10).get('B', []) if 'die dag' in x]
    assert r10('Bij jouw geboorte gingen Venus, Saturnus en Pluto achteruit. Ook Saturnus keerde die dag naar binnen.')
    assert not r10('Bij jouw geboorte gingen Venus, Saturnus en Pluto achteruit. Venus keerde die dag om.')   # Venus: binnen een dag
    assert not r10('Bij jouw geboorte gingen Venus, Saturnus en Pluto achteruit. Ook Saturnus liep rond die tijd naar binnen.')
    assert 'liep rond die tijd al achteruit' in writer.feiten_tekst(dict(F, retrograde=['Saturnus'], retro_sinds={'Saturnus': 7}))
    nf = lambda t: writer.naam_fouten({'A': {'x': t}}, F).get('A', [])
    for goed_ in ('Sanne, jij gaat vooruit.', 'Daar heb je weinig van, Sanne, dus je voelt meer.', 'Herken je dit, Sanne?', 'Ik ben Sanne (14 maart).',
                  'Je hoeft niet te kiezen, Sanne; je mag allebei.', 'Sanne: een felle vonk.'):
        assert not nf(goed_), goed_
    for fout_ in ('Bij Sanne werken vuur en water samen als een stille motor.', 'Sannes kracht zit in haar tempo.', 'Dit is voor Sanne.', 'Sanne groeit door los te laten.'):
        assert nf(fout_), fout_
    # 3/4: aspectwoord bij de juiste planeet in een zin met twee transits; de juiste zin telt en is goed, met "steunt" fout
    f3 = dict(F, maanden=[dict(transits=['3 april · Saturnus conjunct natale Ascendant · exact · transit', '5 april · Jupiter driehoek natale Ascendant · exact · transit'])])
    t3 = lambda t: writer.feit_fouten({'D': {'lagen': t}}, f3).get('D', [])
    assert not t3('Begin april valt Saturnus samen met je Ascendant, een pittig moment, en Jupiter steunt die plek vanuit plezier.')
    assert t3('Begin april steunt Saturnus je Ascendant, een pittig moment.')
    assert not t3('In april valt Saturnus samen met je Ascendant.')
# 5: de vaste maanfasezin blijft altijd onder de zinsgrens, de duiding is een eigen zin
for fk in kaarten.values():
    for feit, maan in writer.kalender_feiten(fk):
        for z in feit + maan:
            assert len(re.findall(r"[\wà-ÿ']+", z)) <= writer.MAX_ZIN, z
km5 = writer.kalender_naar_d({'maanden': [dict(f_maand(m), maan=['Tijd voor iets nieuws.'] * len(m.get('maanfasen') or [])) for m in F['maanden']]}, F)
assert all('. Tijd voor iets nieuws.' in m['transits'] for m, mf in zip(km5, F['maanden']) if mf.get('maanfasen'))
# 6: openers: lidwoord/je/jij geen opener (jij pas bij 4), inhoudswoord of twee woorden wel bij 3
op6 = lambda ws: [x for x in writer._vaste_vormen({'A': {'talenten': [dict(titel='t', label='l', tekst=w) for w in ws]}}, F).get('A', []) if 'beginnen met' in x]
if writer.LANG == 'nl':
    assert not op6(['Jij x.', 'Jij y.', 'Jij z.', 'Een a.', 'Een b.', 'Een c.'])
    assert op6(['Jij x.', 'Jij y.', 'Jij z.', 'Jij q.', 'Een b.', 'De c.'])
    assert op6(['Moed a.', 'Moed b.', 'Moed c.', 'x', 'y', 'z']) and op6(['Een gevoel a.', 'Een gevoel b.', 'Een gevoel c.'])
# 7: een planeet in hooguit drie secties van het hele boek, vaste promptbronnen meegeteld
for lab, fk in kaarten.items():
    bv10 = writer.bronverdeling(fk)
    tel10 = Counter(p_ for xs in bv10.values() for p_ in set().union(*(set(writer.PLANEET_RX.findall(x)) for x in xs))) + writer.vaste_bronnen(fk)
    plekken = sum(n for _, n, _ in writer.SECTIES) + sum(writer.vaste_bronnen(fk).values())
    haalbaar = 3 * len(writer.bronnen(fk)) >= plekken + 3   # een wens: bij te weinig bronnen de best haalbare verdeling
    assert max(tel10.values() or [0]) <= (3 if haalbaar else 4), (lab, tel10, len(writer.bronnen(fk)), plekken)
print('test 10 ok: retrograde zonder "die dag", voornaam alleen als aanspreekvorm, aspectwoord per deelzin, korte maanfasezin, openers, bron in hooguit 3 secties')
# 4c: hooguit twee items per sectie met dezelfde bron
# 8: hooguit twee karaktertrekken uit één teken (stellium + Ascendant = één bron)
kar = [dict(titel='t', label=l, tekst='x') for l in (f"{writer.nm('Mercurius')} in {writer.nm('Ram')}", f"{writer.nm('Venus')} in {writer.nm('Ram')}", 'Ascendant', f"{writer.nm('Zon')} in {writer.nm('Vissen')}")]
assert any('karaktertrekken uit' in x for x in writer._vaste_vormen({'A': {'karakter': kar}}, F).get('A', []))
assert not any('karaktertrekken uit' in x for x in writer._vaste_vormen({'A': {'karakter': kar[1:]}}, F).get('A', []))
# 11: openers
kar2 = [dict(titel='t', label='l', tekst=('When ' if writer.LANG == 'en' else 'Jij ') + 'x') for _ in range(3)]
assert any('kaarten beginnen met' in x for x in writer._vaste_vormen({'A': {'karakter': kar2}}, F).get('A', []))
# 10: retrograde geen patroon; 9: prompt titel = tekst; 5: natale; 6: jaartal bij de datum
vf6 = writer._vaste_vormen({'B': {'patroonkaarten': [dict(label='Venus retrograde', titel='t', tekst='x')]},
                            'D': {'integratie': {'prompts': [dict(onderwerp=f"{writer.nm('Mars')}", tekst='Ik ben x.')],
                                                 'maanden': [{'transits': 'Op 8 mei 2027 steunt Jupiter je natale Uranus. Dat mag.'}]}}}, F)
assert any('geen patroon' in x for x in vf6['B']) and any('dezelfde bron' in x for x in vf6['D'])
assert any('natale' in x for x in vf6['D']) and any('zonder jaartal' in x for x in vf6['D']), vf6
assert 'natale' not in writer.feiten_tekst(F)
sch = [dict(titel='t', eruitzien='e', themas=f'{writer.nm("Mars")} in Ram.', kracht='k', anker='a')] * 3
assert any('schaduw: 3 items met' in x for x in writer._vaste_vormen({'E': {'schaduw': sch}}, F).get('E', []))
# 5: Wat opvalt noemt bij een aspect beide planeten
op = ['x', 'x', ('Your dreams support how you come across.' if writer.LANG == 'en' else 'Je dromen steunen hoe je overkomt.'), 'x', 'x']
assert any('opvalt[2]' in x for x in writer._vaste_vormen({'B': {'opvalt': op}}, F).get('B', []))
op[2] = 'Your Moon supports your Mars.' if writer.LANG == 'en' else 'Je Maan steunt je Mars.'
assert not any('opvalt[2]' in x for x in writer._vaste_vormen({'B': {'opvalt': op}}, F).get('B', []))
# 6: herhaald beeld
bh = writer.beeld_herhaling({'A': {'voor': 'Je bouwt steen voor steen. Steen voor steen.', 'x': 'Weer steen voor steen.'}})
assert bh == {'steen voor steen': 3}, bh
# 7: twee transits op dezelfde dag zonder "Diezelfde dag"
kal = {'integratie': {'maanden': [{'transits': 'Op 8 mei steunt Jupiter je Uranus. Dat mag. Op 8 mei steunt Chiron je Maan. Dat zou kunnen.'}]}}
if writer.LANG == 'nl':
    assert any('Diezelfde dag' in x for x in writer._vaste_vormen({'D': kal}, F).get('D', []))
print('test 5 ok: bronverdeling (stellium / geen / tijd onbekend), sectiebron, opvalt-aspect, beeld, zelfde dag')
# test 5: B = B1 + B2, samengevoegd tot de vorm van schema('B'); elk deel binnen de maat
assert list(uit['B']) == list(writer.schema('B')['properties']) and writer._past(writer.schema('B'), uit['B'])
for g in ('B1', 'B2'):
    assert writer.past_maat(writer.api_schema(g, F)), (g, writer.schema_maat(writer.api_schema(g, F)))
assert set(writer.B_DELEN['B1']) | set(writer.B_DELEN['B2']) == set(writer.schema('B')['properties']) and not set(writer.B_DELEN['B1']) & set(writer.B_DELEN['B2'])
tb1 = next(a['tekst'] for a in rest if a['soort'] == 'B1'); tb2 = next(a['tekst'] for a in rest if a['soort'] == 'B2')
assert '- planeten:' in tb1 and '- knopen:' not in tb1 and '- knopen:' in tb2 and '- overzicht.een_zin' in tb2 and 'THEMA VAN DIT BOEK' in tb2
# test 6: A = A1 + A2, elk binnen de maat
assert list(uit['A'])[:len(writer.schema('A')['properties'])] == list(writer.schema('A')['properties']) and uit['A']['kern']['kernzin'] == 'x'
for g in ('A1', 'A2'):
    assert writer.past_maat(writer.api_schema(g, F)), (g, writer.schema_maat(writer.api_schema(g, F)))
assert set(writer.B_DELEN['A1']) | set(writer.B_DELEN['A2']) == set(writer.schema('A')['properties'])
ta2 = next(a['tekst'] for a in rest if a['soort'] == 'A2')
assert '- voor:' in ta2 and '- karakter:' not in ta2 and 'Kernzin: x' in ta2
# 7: beeldcontrole zonder vals alarm
assert writer.beeld_herhaling({'A': {'x': 'Een moment waarop je stopt. Een moment waarop je gaat. Een moment waarop je lacht. Een moment waarop je wacht.'}}) == {}
assert 'stap voor stap' in writer.beeld_herhaling({'A': {'x': 'Stap voor stap. Stap voor stap. Stap voor stap.'}})
print('A-split ok:', {g: writer.schema_maat(writer.api_schema(g, F))['eigenschappen'] for g in ('A1', 'A2')})
print('B-split ok:', {g: writer.schema_maat(writer.api_schema(g, F))['eigenschappen'] for g in ('B1', 'B2')})
print('volgorde ok: kern →', ', '.join(f"{g}={eff[g]}" for g in ('A1', 'A2', 'B1', 'B2', 'C', 'D', 'E', 'F')), 'tegelijk')

# (a) wat gedeeld kan worden (model, systeem, FEITEN tot en met het tweede breakpoint) is byte-gelijk voor elke aanroep en ronde;
# het schema verschilt per aanroep (de documentatie zegt niet of dat buiten het voorvoegsel valt: reken op een cache per schema)
def voorvoegsel(kw):
    assert 'cache_control' not in json.dumps(kw), 'cache staat uit (test 3: 224k geschreven, 0 gelezen)'
    return hashlib.sha256(json.dumps({'model': kw['model'], 'system': kw['system'], 'feiten': kw['messages'][0]['content'][0]},
                                     sort_keys=True, ensure_ascii=False).encode()).hexdigest()
HASHES = [voorvoegsel(a['kw']) for a in nep.aanroepen]

# A wijkt af van de kern -> vormcontrole noemt het pad
A2 = json.loads(json.dumps(uit['A'])); A2['karakter'][1]['titel'] = 'Iets anders'
assert any(m.startswith('karakter[1].titel moet letterlijk') for m in writer.vormcontrole({'A': A2}, F, leesbaar=False).get('A', [])), \
    writer.vormcontrole({'A': A2}, F, leesbaar=False)

# (c) herschrijfronde: alleen de afgekeurde paden, geneste paden en lijstindexen, rest blijft staan; geen nieuwe kern
VORIGE = json.loads(json.dumps(uit))
nep.aanroepen.clear()
corr = {'A': ['karakter[1].tekst: zin van 31 woorden ("x…"); knip op', 'het woord "wellicht" gebruikt; schrijf "misschien"'],
        'D': ['integratie.lagen: zin van 31 woorden; knip op', 'integratie.maanden[1]: 40 woorden; richtlengte 70 tot 190']}
VORIGE['A']['voor'] = 'Dit is wellicht zo.'
uit2 = writer.schrijf(F, groepen=list(corr), vorige=VORIGE, correcties=corr, log=log.append, client=nep)
assert sorted(a['soort'] for a in nep.aanroepen) == ['A', 'D', 'F'] and all(a['patch'] for a in nep.aanroepen), [a['soort'] for a in nep.aanroepen]   # kalender naar F
assert max(a['start'] for a in nep.aanroepen) < min(a['eind'] for a in nep.aanroepen), 'patches liepen niet tegelijk'
ta = next(a['tekst'] for a in nep.aanroepen if a['soort'] == 'A')
assert re.findall(r'^- v\d = (\S+)', ta, re.M) == ['karakter[1].tekst', 'voor'], re.findall(r'^- v\d = (\S+)', ta, re.M)
sa = next(a['kw']['output_config']['format']['schema'] for a in nep.aanroepen if a['soort'] == 'A')
assert list(sa['properties']) == ['v0', 'v1'] and sa['properties']['v0'] == {'type': 'string'}, sa   # alleen de gevraagde paden
assert 'valkuilen' not in ta.split('HERSTEL.')[1], 'niet-afgekeurde velden gingen mee'
assert uit2['A']['karakter'][1]['tekst'] == 'NIEUW' and uit2['A']['voor'] == 'NIEUW' and uit2['A']['karakter'][0] == VORIGE['A']['karakter'][0]
assert uit2['D']['integratie']['lagen'] == 'NIEUW' and uit2['F']['maanden'][1]['titel'] == 'NIEUW' and uit2['D']['integratie']['maanden'][1]['titel'] == 'NIEUW'
assert uit2['D']['integratie']['maanden'][0] == VORIGE['D']['integratie']['maanden'][0] and uit2['D']['integratie']['gaven'] == VORIGE['D']['integratie']['gaven']
assert all(a['kw']['output_config']['effort'] == writer.EFFORT['patch'] for a in nep.aanroepen)
c = VORIGE['D']; m1 = {'titel': 'y', 'vraagt': 'y', 'transits': 'y'}
for paden, slecht in ((['integratie.maanden[9]'], {'v0': m1}), (['integratie.maanden[1].bestaatniet'], {'v0': 'x'}),
                      (['integratie.maanden[1]'], {'v0': 'geen object'}), (['integratie.maanden[1]'], {'v0': ['lijst']}),
                      (['integratie.maanden[1]'], {'v0': {'titel': 'x'}}), (['integratie.maanden[1]'], {'v0': m1, 'v1': 'x'}),
                      (['integratie.maanden[1]'], [m1])):
    try:
        writer.pas_patch(c, slecht, paden, writer.schema('D'))
        raise AssertionError(f'patch niet geweigerd: {slecht}')
    except ValueError:
        pass
assert writer.pas_patch(c, {'v0': 'y'}, ['integratie.maanden[1].transits'], writer.schema('D'))['integratie']['maanden'][1]['transits'] == 'y'
# test 3: audit-melding met een citaat dat ook in kern.skelet staat (karaktertitel) -> alleen het veld in A, nooit kern
A3 = json.loads(json.dumps(VORIGE['A'])); A3['karakter'][1]['titel'] = 'Denkt sneller dan ze praat'
A3['kern']['skelet'] = writer.skelet(A3)
ex, ps = writer.herstel_opdracht(['derde persoon over de klant: "Denkt sneller dan ze praat"'], A3, 'A')
assert ps == ['karakter[1].titel'] and writer.past_maat(writer.patch_schema('A', ps)), ps
# de herschreven titel wordt het nieuwe kernstuk (de kern kan dat ene stuk niet meer zelf herstellen)
nep4 = Nep(antwoord, duur=0)
u4 = writer.schrijf(F, groepen=['A'], vorige={**VORIGE, 'A': A3}, correcties={'A': ['derde persoon over de klant: "Denkt sneller dan ze praat"']}, log=log.append, client=nep4)
assert u4['A']['karakter'][1]['titel'] == 'NIEUW' and u4['A']['kern']['skelet']['karakter'][1]['titel'] == 'NIEUW'
assert not any('moet letterlijk' in m for m in writer.vormcontrole({'A': u4['A']}, F, leesbaar=False).get('A', []))
# onbekend pad of pad onder kern: geen crash, terugval op de hele groep
assert writer.herstel_opdracht(['kern.skelet.karakter[0].titel: x', 'bestaatniet[3].x: y'], A3, 'A') == (None, [])
assert writer.herstel_opdracht(['huis klopt niet met de datalaag: Pluto (huis 7) in het levensgebied van huis 8: "geen tekst die hier staat"'], A3, 'A') == (None, [])
nep5 = Nep(antwoord, duur=0); log.clear()
u5 = writer.schrijf(F, groepen=['A'], vorige={**VORIGE, 'A': A3}, correcties={'A': ['kern.skelet.karakter[0].titel: x']}, log=log.append, client=nep5)
assert not nep5.aanroepen[0]['patch'] and any('hele groep opnieuw' in x for x in log), log
orig = writer.herstel_opdracht
writer.herstel_opdracht = lambda *a: (_ for _ in ()).throw(KeyError('kern'))
log.clear(); writer.schrijf(F, groepen=['A'], vorige={**VORIGE, 'A': A3}, correcties={'A': ['x']}, log=log.append, client=Nep(antwoord, duur=0))
writer.herstel_opdracht = orig
assert any('KeyError' in x and 'hele groep opnieuw' in x for x in log), log
# audit-meldingen van test 3 (huis, kalender) komen bij het juiste veld
D3 = json.loads(json.dumps(VORIGE['D'])); D3['integratie']['maanden'][1]['transits'] = 'Op 10 april steunt Saturnus ook je Uranus, eenmalig in deze jaren. Meer.'
assert writer.herstel_opdracht(['kalender: transit Saturnus → Uranus 10 april zonder korte betekenis-zin erbij in "Op 10 april steunt Saturnus ook je Uranus, eenmalig in deze jaren."'], D3, 'D')[1] == ['integratie.maanden[1].transits']
print('test 3 ok: citaat uit kern → veld in A, onbekend pad/kern/uitzondering → hele groep, audit-meldingen → juist veld')

# te veel afgekeurde velden voor de maat -> de hele groep opnieuw (gewoon groepsschema)
veel = [f'{p}: te lang' for p, _ in writer._teksten(VORIGE['B'], ())]
assert writer.herstel_opdracht(veel, VORIGE['B'], 'B') == (None, [])
assert writer.herstel_opdracht(['integratie.maanden[1]: x', 'integratie.maanden[1].titel: y'], VORIGE['D'], 'D')[1] == ['integratie.maanden[1]']
assert writer.paden_voor('"vier planeten in ram", maar de datalaag geeft 3 in "Dit is wellicht zo."', VORIGE['A']) == ['voor']
HASHES += [voorvoegsel(a['kw']) for a in nep.aanroepen]
assert len(HASHES) == 12 and len(set(HASHES)) == 1, HASHES
print('verzoek ok: geen cache_control, systeem + FEITEN gelijk in alle', len(HASHES), 'aanroepen:', HASHES[0][:12])
print('patch ok: alleen afgekeurde paden, genest en met index samengevoegd, onbekend pad/verkeerd type geweigerd')

# test 8: elke melding landt op het veld dat hij noemt of citeert, ook velden met een cijfer in de naam (deel1_quote)
A8 = json.loads(json.dumps(uit['A'])); A8['deel1_quote'] = 'Een felle vonk.'; A8['karakter'][1]['tekst'] = 'Je bent uniek in wat je doet.'
for m8, verwacht in (('deel1_quote herhaalt het beeld van de kernzin (buiten de vaste plekken al in 3 velden, hooguit 2); kies hier een eigen beeld', ['deel1_quote']),
                     ('karakter[1].tekst: zin van 31 woorden ("x…"); knip op', ['karakter[1].tekst']),
                     ('derde persoon over de klant: "Een felle vonk."', ['deel1_quote']),
                     ('zeldzaam/uniek: 1×', ['karakter[1].tekst'])):
    assert writer.paden_voor(m8, A8) == verwacht, (m8, writer.paden_voor(m8, A8))
nep9 = Nep(antwoord, duur=0); log.clear()
u9 = writer.schrijf(F, groepen=['A'], vorige={**uit, 'A': A8}, correcties={'A': ['deel1_quote herhaalt het beeld van de kernzin (buiten de vaste plekken al in 3 velden, hooguit 2)']}, log=log.append, client=nep9)
assert [a['soort'] for a in nep9.aanroepen] == ['A'] and nep9.aanroepen[0]['patch'] and not any('hele groep' in x for x in log), ([a['soort'] for a in nep9.aanroepen], log)
assert u9['A']['deel1_quote'] == 'NIEUW' and u9['A']['karakter'] == A8['karakter']
print('test 8 ok: melding landt op het veld (deel1_quote, index, citaat, claim), patch in plaats van de hele groep')

# (d) max_tokens = fout: gelogd met tokens, één keer lager, daarna Afgekapt
log.clear()
nep2 = Nep(lambda rec: ({}, 'max_tokens'), duur=0)
try:
    writer._schrijf_een(nep2, 'D', F, writer.feiten_tekst(F), None, 'medium', log=log.append)
    raise AssertionError('max_tokens niet als fout behandeld')
except writer.Afgekapt as e:
    assert 'uit 64000 tokens' in str(e)
assert [a['kw']['output_config']['effort'] for a in nep2.aanroepen] == ['medium', 'low']
assert any('afgekapt op max_tokens bij effort medium' in x and 'opnieuw met effort low' in x for x in log), log
assert any('(low, ' in x and 'max_tokens' in x for x in log), log
print('max_tokens ok: gelogd, één keer lager, daarna fout')


print(writer.tokenregel())
print('test_schrijflaag ok', writer.LANG)
