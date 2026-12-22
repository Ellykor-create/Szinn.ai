# -*- coding: utf-8 -*-
"""Zelftest van de schrijflaag met een nagebootste Claude-client (geen netwerk, geen sleutel):
volgorde kern → A t/m E tegelijk, herschrijfronde met alleen de afgekeurde velden (patch), max_tokens als fout.
Draaien: BLUEPRINT_LANG=nl|en python test_schrijflaag.py (verzonnen testpersoon, rekent de datalaag lokaal)."""
import hashlib, json, os, re, sys, tempfile, threading, time, types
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
        self.antwoord, self.duur, self.aanroepen, self.lock = antwoord, duur, [], threading.Lock()
        self.beta = types.SimpleNamespace(messages=types.SimpleNamespace(stream=self.stream))

    def stream(self, **kw):
        nep = self

        class Ctx:
            def __enter__(self):
                tekst = kw['messages'][0]['content']
                soort = tekst.split(' ', 1)[0].split('\n')[0]
                soort = re.match(r'GROEP ([A-E])', tekst).group(1) if soort == 'GROEP' else 'K' if soort == 'KERN' else soort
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


def antwoord(rec):
    if rec['patch']:
        uit = []
        for pad in re.findall(r'^- pad: (\S+)', rec['tekst'], re.M):
            oud = writer._haal(VORIGE[rec['soort']], pad)
            uit.append({'pad': pad, 'waarde': 'NIEUW' if isinstance(oud, str) else json.dumps(dummy(writer._subschema(writer.schema(rec['soort']), pad), 'NIEUW'))})
        return {'patch': uit}, 'end_turn'
    return {rec['soort']: dummy(writer.schema(rec['soort']))}, 'end_turn'


log = []
nep = Nep(antwoord)
VORIGE = {}
uit = writer.schrijf(F, log=log.append, client=nep)

# (b) volgorde: eerst alleen de kern, daarna A t/m E tegelijk (allemaal gestart voordat de eerste klaar is)
k = [a for a in nep.aanroepen if a['soort'] == 'K']
rest = [a for a in nep.aanroepen if a['soort'] != 'K']
assert len(k) == 1 and sorted(a['soort'] for a in rest) == list('ABCDE'), [a['soort'] for a in nep.aanroepen]
assert k[0]['eind'] <= min(a['start'] for a in rest), 'groepen startten voordat de kern klaar was'
assert max(a['start'] for a in rest) < min(a['eind'] for a in rest), 'A t/m E liepen niet tegelijk'
eff = {a['soort']: a['kw']['output_config']['effort'] for a in nep.aanroepen}
assert eff == {g: writer.EFFORT[g] for g in 'KABCDE'}, eff
assert 'VASTGESTELD IN DE KERN' in next(a['tekst'] for a in rest if a['soort'] == 'A')
assert all('PROFIEL' in a['tekst'] for a in rest if a['soort'] in 'CDE')
assert uit['A']['kern']['kernzin'] == 'x' and uit['A']['kern']['skelet']['valkuilen_pull'] == 'x'
print('volgorde ok: kern →', ', '.join(f"{g}={eff[g]}" for g in 'ABCDE'), 'tegelijk')

# (a) voorvoegsel tot en met het cache-breakpoint (model, systeem met FEITEN, schema) byte-gelijk voor elke aanroep en ronde
def voorvoegsel(kw):
    assert kw['system'][-1].get('cache_control') == {'type': 'ephemeral', 'ttl': '1h'} and isinstance(kw['messages'][0]['content'], str)
    return hashlib.sha256(json.dumps({'model': kw['model'], 'system': kw['system'], 'format': kw['output_config']['format']},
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
        'D': ['integratie.maanden[1]: de transit van 5 april ontbreekt of de datum klopt niet']}
VORIGE['A']['voor'] = 'Dit is wellicht zo.'
uit2 = writer.schrijf(F, groepen=list(corr), vorige=VORIGE, correcties=corr, log=log.append, client=nep)
assert sorted(a['soort'] for a in nep.aanroepen) == ['A', 'D'] and all(a['patch'] for a in nep.aanroepen), [a['soort'] for a in nep.aanroepen]
assert max(a['start'] for a in nep.aanroepen) < min(a['eind'] for a in nep.aanroepen), 'patches liepen niet tegelijk'
ta = next(a['tekst'] for a in nep.aanroepen if a['soort'] == 'A')
assert re.findall(r'^- pad: (\S+)', ta, re.M) == ['karakter[1].tekst', 'voor'], re.findall(r'^- pad: (\S+)', ta, re.M)
assert 'valkuilen' not in ta.split('HERSTEL.')[1], 'niet-afgekeurde velden gingen mee'
assert uit2['A']['karakter'][1]['tekst'] == 'NIEUW' and uit2['A']['voor'] == 'NIEUW' and uit2['A']['karakter'][0] == VORIGE['A']['karakter'][0]
assert uit2['D']['integratie']['maanden'][1] == {'titel': 'NIEUW', 'vraagt': 'NIEUW', 'transits': 'NIEUW'}
assert uit2['D']['integratie']['maanden'][0] == VORIGE['D']['integratie']['maanden'][0] and uit2['D']['integratie']['gaven'] == VORIGE['D']['integratie']['gaven']
assert all(a['kw']['output_config']['effort'] == writer.EFFORT['patch'] for a in nep.aanroepen)
c = VORIGE['D']; ok = ['integratie.maanden[1]']
for slecht in ([{'pad': 'integratie.maanden[9]', 'waarde': '{}'}], [{'pad': 'integratie.maanden[1].bestaatniet', 'waarde': 'x'}],
               [{'pad': 'integratie.maanden[1]', 'waarde': 'geen json'}], [{'pad': 'integratie.maanden[1]', 'waarde': '["lijst"]'}],
               [{'pad': 'integratie.maanden[1]', 'waarde': json.dumps({'titel': 'x'})}], [{'pad': 'integratie.lagen', 'waarde': 'x'}]):
    try:
        writer.pas_patch(c, slecht, ok, writer.schema('D'))
        raise AssertionError(f'patch niet geweigerd: {slecht}')
    except ValueError:
        pass
assert writer.pas_patch(c, [{'pad': 'integratie.maanden[1].transits', 'waarde': 'y'}], ok, writer.schema('D'))['integratie']['maanden'][1]['transits'] == 'y'
assert writer.paden_voor('"vier planeten in ram", maar de datalaag geeft 3 in "Dit is wellicht zo."', VORIGE['A']) == ['voor']
HASHES += [voorvoegsel(a['kw']) for a in nep.aanroepen]
assert len(HASHES) == 8 and len(set(HASHES)) == 1, HASHES
print('cache ok: voorvoegsel van alle', len(HASHES), 'aanroepen (kern, A-E, patches) gelijk:', HASHES[0][:12])
print('patch ok: alleen afgekeurde paden, genest en met index samengevoegd, onbekend pad/verkeerd type geweigerd')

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
