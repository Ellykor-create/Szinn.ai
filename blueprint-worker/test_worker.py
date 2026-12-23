# -*- coding: utf-8 -*-
"""Zelftest van de herschrijf- en opleverlus van worker.genereer (test 9: run 9 werd opgeleverd zonder dat de audit draaide, omdat
de schrijflaag een vormpunt opgaf). Geen AI, geen netwerk, geen PDF: schrijflaag, bouwen en audit zijn nagebootst; de lus zelf is echt.
Bewijst: (1) een vormpunt dat blijft hangen blokkeert niet, de audit draait toch op alle edities, het rapport bevat het volledige
auditlog en het vormpunt staat in audit_open; (2) zonder audit op de eindtekst geen oplevering maar een harde fout (GeenAudit);
(3) een audit die blijft afkeuren levert na het maximum aantal rondes op met het volledige laatste auditlog en de open punten.
Draaien: DATA_DIR=<tijdelijke map> python test_worker.py"""
import json, os, sys, tempfile, types
os.environ.setdefault('DATA_DIR', tempfile.mkdtemp())
sys.modules.setdefault('anthropic', types.SimpleNamespace(APIConnectionError=Exception, APIStatusError=Exception))
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import worker, writer  # noqa: E402
from test_robuust import dummy  # noqa: E402
from datetime import date  # noqa: E402

FEITEN, _, _ = worker.datalaag.bouw(dict(naam='Test Persoon', voornaam='Test', geboortenaam='Test Persoon', roepnaam='', datum='1985-03-14',
                                         tijd='07:42', plaats='X', lat=52.38, lon=4.64, tz='Europe/Amsterdam', woonplaats_tz=None,
                                         tijd_status='exact', job_dir=tempfile.mkdtemp()), vandaag=date(2026, 12, 22))
GROEPEN = {g: dummy(writer.schema(g, FEITEN), 'x') for g in writer.GROEPEN}
GROEPEN['A']['kern'] = {'kernzin': 'k', 'groeizin': 'g'}
VORMPUNT = 'integratie.prompts[5].tekst noemt geen plaatsing of getal uit de FEITEN'
AUDITLOG = 'RONDE 1 · BEREKENINGEN\n   ✓ alles\nRESULTAAT: OK, klaar voor oplevering'


def opzet(audit_ok=lambda ronde: True, vorm=lambda ronde: {'D': [VORMPUNT]}, audit_aan=True):
    """Bootst alles om de lus heen na en geeft een dict terug waarin de aanroepen worden geteld."""
    tel = dict(audits=0, vorm=0, ronde=0, schrijf=0)
    worker.GEAUDIT.clear()
    worker.invoer = lambda raw: (dict(naam='Test Persoon', voornaam='Test', plaats_dubbel=[]), {})
    worker.datalaag.bouw = lambda o, **kw: (dict(FEITEN), None, '')
    worker.writer.intake_tekst = lambda raw: ''

    def schrijf(f, intake, groepen=None, vorige=None, correcties=None, log=print, client=None):
        tel['schrijf'] += 1
        writer.ALLES_OPGEGEVEN = vorige is not None   # zoals in run 9: de schrijflaag geeft het vormpunt op
        return {} if vorige else json.loads(json.dumps(GROEPEN))
    worker.writer.schrijf = schrijf

    def vc(groepen, f, leesbaar=True):
        tel['vorm'] += 1
        return vorm(tel['vorm'])
    worker.writer.vormcontrole = vc

    def bouwen(job_dir, rug=None, soorten=None):
        uit = {}
        for s in (soorten or list(worker.EINDE) + ['binnenwerk', 'omslag']):
            b = os.path.join(job_dir, f'SZINN_Alignment_Blueprint_Test_Persoon_v7_{s}')
            open(b + '_print.html', 'w').write('<p>x</p>'); open(b + '.pdf', 'w').write('')
            uit[s] = b
        return uit
    worker.bouwen = bouwen

    def audit(job_dir, bestanden, f, oid, heeft_intake):
        tel['audits'] += 1
        if audit_aan:
            worker.GEAUDIT[job_dir] = (worker._content_sha(job_dir), set(s for s in bestanden if s in worker.EINDE))
        ok = audit_ok(tel['audits'])
        return ok, ([] if ok else ['huis klopt niet met de datalaag: x']), '\n\n'.join(f'### {s}.pdf\n{AUDITLOG}' for s in bestanden if s in worker.EINDE)
    worker.audit = audit
    return tel


def lees_rapport(res):
    cur = json.load(open(os.path.join(worker.DATA, 'orders', 'TEST-9', 'current.json')))
    return open(os.path.join(worker.DATA, cur['dir'], 'audit.md')).read()


# (1) vormpunt blijft hangen -> toch bouwen + audit op alle edities, volledig rapport, vormpunt in audit_open
tel = opzet()
res = worker.genereer({'orderId': 'TEST-9', 'order': {}})
r = lees_rapport(res)
assert tel['audits'] >= 2, tel   # eerst de A4 Digitaal, daarna alle edities
assert res['ok'] and VORMPUNT in res['audit_open'], res.get('audit_open')
assert r.count('RESULTAAT: OK') == len(worker.EINDE) and 'Vormpunten tijdens de run' in r and f'OPEN: {VORMPUNT}' in r, r[:600]
print('lus ok: vormpunt open → audit draait toch op alle', len(worker.EINDE), 'edities, rapport volledig, vormpunt in audit_open')

# (2) geen audit op de eindtekst -> harde fout, geen oplevering
tel = opzet(audit_aan=False)
try:
    worker.genereer({'orderId': 'TEST-9', 'order': {}})
    raise AssertionError('opgeleverd zonder audit')
except worker.GeenAudit:
    pass
print('oplevering zonder audit: GeenAudit (harde fout, de callback meldt failed en de beheerder krijgt een melding)')

# (3) audit keurt steeds af -> na MAX_RONDES (of als de schrijflaag opgeeft) toch opgeleverd, met het volledige laatste auditlog
tel = opzet(audit_ok=lambda n: False, vorm=lambda n: {})
res = worker.genereer({'orderId': 'TEST-9', 'order': {}})
r = lees_rapport(res)
assert 'toch opgeleverd' in r and 'huis klopt niet' in r and r.count('RESULTAAT: OK') == len(worker.EINDE), r[:600]
assert 'huis klopt niet met de datalaag: x' in res['audit_open']
print('audit blijft afkeuren: opgeleverd met open punten en het volledige laatste auditlog van alle edities')
print('test_worker ok')
