# -*- coding: utf-8 -*-
"""SZINN · schrijflaag. Laat Claude alle persoonlijke tekst schrijven als JSON (content.json) vanuit de datalaag, met
masterprompt v7.1 als bindende standaard (systeemprompt = §17, letterlijk). Berekent niets: alle getallen staan al in de
feiten. Het contract met het bouwscript staat in kit/CONTENT_V71.md: veldnamen, aantallen en vaste vormen moeten daarmee
gelijk blijven. Er is geen intake meer (v7.1 §5): de intake wordt niet aan de AI gegeven."""
import json, os, re, sys, threading
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'kit', 'scripts'))
from szinn_taal import LANG, nm, GLOSSARIUM  # noqa: E402
from szinn_vast import YOD_ZIN  # noqa: E402  (vaste yod-zin, taal via BLUEPRINT_LANG)
MODEL = os.environ.get('BLUEPRINT_MODEL', 'claude-sonnet-5')

# De intakevragen blijven alleen voor intake.txt en het auditrapport; de schrijflaag krijgt ze niet (v7.1 §5).
INTAKE_VRAGEN = {
    'p1_bezig': 'Wat houdt je op dit moment het meest bezig in je leven?',
    'p2_verlangen': 'Waar verlang je het meest naar? En wat loop je daarin tegenaan?',
    'p3_energie': 'Wat geeft je energie? Waar word je blij van?',
    'p4_veranderen': 'Wat zou je het liefst willen veranderen in je leven?',
    'p5_tevredenheid': 'Hoe tevreden ben je met je leven op dit moment, en op welk gebied wil je het meest groeien?',
    'w1_werk_gevoel': 'Hoe voelt je werk op dit moment voor je aan?',
    'w2_werk_anders': 'Wat zou je meer willen doen in je werk of wat zou je anders willen?',
    'w3_werk_stap': 'Welke kleine stap zou je kunnen zetten om je werk leuker of betekenisvoller te maken?',
    'w4_werk_1jaar': 'Hoe zou je leven eruitzien als het echt goed zat over 1 jaar?',
    'e1_opladen': 'Wat helpt jou om op te laden en je energie terug te krijgen?',
    'e2_uitgeput': 'Wanneer voel je je vaak uitgeput of overbelast?',
    'e3_balans_1jaar': 'Hoe zou je willen dat je leven eruit ziet over 1 jaar op het gebied van energie en balans?',
    'r1_verbinding': 'Hoe ervaar je de verbinding met mensen om je heen op dit moment?',
    'r2_relaties_verdiepen': 'Wat zou je graag willen veranderen of verdiepen in je relaties?',
    't1_een_ding': 'Als je één ding zou kunnen veranderen in je leven, wat zou dat dan zijn?',
    't2_komende_maand': 'Wat zou je graag willen bereiken of ervaren in de komende maand?',
    't3_belemmering': 'Wat belemmert je nu om dat te bereiken?',
    'z1_moeilijkst': 'Wat vind je het moeilijkst aan het maken van veranderingen?',
    'z2_helpen': 'Wat zou jou kunnen helpen om makkelijker stappen te zetten?',
    'z3_1jaar': 'Hoe zou je willen dat je leven eruitziet over 1 jaar?',
    'b1_ondergaan_creeren': 'Voel je dat je het leven vooral ondergaat of bewust creëert? Of zit je ertussenin?',
    'b2_irritatie_bewondering': 'Wat in anderen irriteert of bewonder je? Wat zegt dat over jou?',
    'b3_controle_vertrouwen': 'Leef je meer vanuit controle (doen/sturen) of vertrouwen (laten/ontvangen)? Hoe zie je dat terug in je dagelijks leven?',
    'b4_angst_loslaten': 'Als angst geen rol speelde, wat zou je doen of loslaten? Wat houdt je nu tegen?',
}
INTAKE_VRAGEN_EN = {
    'p1_bezig': 'What is occupying your mind most right now in your life?',
    'p2_verlangen': 'What do you long for most? And what is getting in your way?',
    'p3_energie': 'What gives you energy? What makes you come alive?',
    'p4_veranderen': 'What would you most like to change in your life?',
    'p5_tevredenheid': 'How satisfied are you with your life right now, and in which area do you most want to grow?',
    'w1_werk_gevoel': 'How does your work feel to you right now?',
    'w2_werk_anders': 'What would you like to do more of in your work, or what would you change?',
    'w3_werk_stap': 'What small step could you take to make your work more fulfilling or meaningful?',
    'w4_werk_1jaar': 'What would your life look like if everything felt truly aligned in 1 year?',
    'e1_opladen': 'What helps you recharge and restore your energy?',
    'e2_uitgeput': 'When do you often feel drained or overwhelmed?',
    'e3_balans_1jaar': 'How would you like your life to look in 1 year when it comes to energy and balance?',
    'r1_verbinding': 'How do you experience your connection with the people around you right now?',
    'r2_relaties_verdiepen': 'What would you like to change or deepen in your relationships?',
    't1_een_ding': 'If you could change one thing in your life, what would it be?',
    't2_komende_maand': 'What would you like to achieve or experience in the coming month?',
    't3_belemmering': 'What is currently stopping you from reaching that?',
    'z1_moeilijkst': 'What do you find most difficult about making changes?',
    'z2_helpen': 'What could help you take steps more easily?',
    'z3_1jaar': 'How would you like your life to look in 1 year?',
    'b1_ondergaan_creeren': 'Do you feel you mostly experience life as it happens, or do you consciously create it? Or somewhere in between?',
    'b2_irritatie_bewondering': 'What do you find irritating or admirable in others? What does that say about you?',
    'b3_controle_vertrouwen': 'Do you live more from control (doing/directing) or from trust (allowing/receiving)? How do you see that reflected in your daily life?',
    'b4_angst_loslaten': 'If fear played no role, what would you do or let go of? What is stopping you now?',
}


def intake_tekst(raw):
    """De intake-antwoorden letterlijk, met de vraag erbij (alleen voor intake.txt en audit.py; niet voor de AI)."""
    vragen = INTAKE_VRAGEN_EN if LANG == 'en' else INTAKE_VRAGEN
    regels = [f'{vraag}\n{str(raw.get(k)).strip()}\n' for k, vraag in vragen.items() if str(raw.get(k) or '').strip()]
    regels += [f'{k}\n{str(v).strip()}\n' for k, v in raw.items()
               if re.match(r'^[a-z]\d_', k) and k not in INTAKE_VRAGEN and str(v or '').strip()]
    return '\n'.join(regels)


# ---------- vaste frases (staan letterlijk in het boek; bouwscript en vormcontrole rekenen erop) ----------
FRASES_NL = dict(
    herken_slot='Misschien herken je jezelf hierin.', gave_titel='Je gave is je richting', recept='Het recept erachter: ',
    permissie='Ik geef mezelf toestemming om', een_zin='{R}, jij ', ik_ben='Ik ben {R}', signatuur='Remember who you are.', groei_nu='De groei van nu: ', label_eruit='Zo kan het eruitzien:',
    patroon_open='Misschien herken je een van deze patronen, misschien ook niet.', tot_slot_rx=r'^Misschien ben je .+ én .+ tegelijk\.$',
    tot_slot_vorm='"Misschien ben je [X] én [Y] tegelijk."', concrete_stap='Een concrete stap: ', herhaling='Een moment dat kan terugkeren: ',
    groei='Je groei kan liggen in ', zielstaak='dan kan je zielstaak hier liggen: ', generatie='Een generatielaag.', groeirichting='Je groeirichting: ',
    gevoelig='Een gevoelige plek: ', mc='Je richting in de wereld: ', samengevat='In gewone woorden, {R}: ', zin_mee='Wat je jezelf nu kunt geven: ',
    drama='dramadriehoek', shifts=('Maker', 'Uitdager', 'Coach'), knopenas='Je knopenas.', moment='Het moment.',
    prompts_astro='1 = het drieluik, 2 = de knopenas (onderwerp "Mijn richting"), 3 = een vrij onderwerp: de nauwste spanning of de yod',
    retro_open='Bij jouw geboorte gingen ', ritme=('Ochtend', 'Focus', 'Lichaam & ritme', 'Hart & verbinding', 'Avond & herstel', 'Seizoen'),
    tikkun=('Kernthema', 'Herhalingspatroon', 'Groei', 'Zielstaak'), gaven=('Intuïtie', 'Verbeeldingskracht', 'Geheugen', 'Redeneren', 'Perceptie', 'Wilskracht'),
    rijen=('Elementen', 'Kernidentiteit', 'Emotioneel kompas', 'Zielrichting', 'Levensthema', 'Naamgetallen', 'Tikkun', 'Bijzonder', 'Geboortetijd'),
    naam_pre=('Hoe je je talenten inzet: ', 'Wat je vanbinnen verlangt: ', 'Hoe je overkomt: '),
    bronnen=('Sri Sri Ravi Shankar', 'Napoleon Hill', 'Debra Silverman', 'Michael Singer', 'Robert Edward Grant', 'Joe Dispenza', 'Matias De Stefano', 'Sean Clayton'),
    dicht='heel dicht', aspect='"valt samen met" (conjunctie), "steunt" (driehoek en sextiel), "schuurt met" (vierkant), "staat tegenover" (oppositie)',
    element_naam=dict(vuur='vuur', lucht='lucht', water='water', aarde='aarde'),
)
FRASES_EN = dict(
    herken_slot='Perhaps you recognise yourself in this.', gave_titel='Your gift is your direction', recept='The recipe behind it: ',
    permissie='I give myself permission to', een_zin='{R}, you ', ik_ben='I am {R}', signatuur='Remember who you are.', groei_nu='The growth of now: ', label_eruit='What it can look like:',
    patroon_open='Perhaps you recognise one of these patterns, perhaps not.', tot_slot_rx=r'^Perhaps you are .+ and .+ at once\.$',
    tot_slot_vorm='"Perhaps you are [X] and [Y] at once."', concrete_stap='A concrete step: ', herhaling='A moment that can return: ',
    groei='Your growth may lie in ', zielstaak='and your soul task may lie here: ', generatie='A generational layer.', groeirichting='Your direction of growth: ',
    gevoelig='A sensitive spot: ', mc='Your direction in the world: ', samengevat='In plain words, {R}: ', zin_mee='What you can give yourself now: ',
    drama='drama triangle', shifts=('Creator', 'Challenger', 'Coach'), knopenas='Your nodal axis.', moment='The moment.',
    prompts_astro='1 = het drieluik, 2 = een vrij onderwerp: de nauwste spanning of de yod, 3 = de knopenas (onderwerp "My direction")',
    retro_open='When you were born, ', ritme=('Morning', 'Focus', 'Body & rhythm', 'Heart & connection', 'Evening & recovery', 'Season'),
    tikkun=('Core theme', 'Repeating pattern', 'Growth', 'Soul task'), gaven=('Intuition', 'Imagination', 'Memory', 'Reasoning', 'Perception', 'Willpower'),
    rijen=('Elements', 'Core identity', 'Emotional compass', 'Soul direction', 'Life theme', 'Name numbers', 'Tikkun', 'Special', 'Birth time'),
    naam_pre=('How you use your talents: ', 'What you long for inside: ', 'How you come across: '),
    bronnen=FRASES_NL['bronnen'],
    dicht='very close', aspect='"meets" (conjunction), "supports" (trine and sextile), "rubs against" (square), "is opposite" (opposition)',
    element_naam=dict(vuur='fire', lucht='air', water='water', aarde='earth'),
)
FR = FRASES_EN if LANG == 'en' else FRASES_NL


# ---------- JSON-schema's (vaste aantallen via de opdracht + vormcontrole, nooit minItems > 1) ----------
S = {'type': 'string'}
def obj(**p): return {'type': 'object', 'properties': p, 'required': list(p), 'additionalProperties': False}
def arr(item): return {'type': 'array', 'items': item}
EL_ENUM = {'type': 'string', 'enum': ['vuur', 'lucht', 'water', 'aarde']}
STUK = obj(titel=S, label=S, tekst=S)
TTX = obj(titel=S, tekst=S)
MET_BRON = obj(titel=S, tekst=S, bron=S)
PLANETEN = ['Zon', 'Maan', 'Mercurius', 'Venus', 'Mars', 'Jupiter', 'Saturnus', 'Uranus', 'Neptunus', 'Pluto', 'Noordknoop', 'Chiron']
GROEPEN = ('A', 'B', 'C', 'D', 'E')


TL = obj(titel=S, label=S)


# Groep B wordt in twee aanroepen geschreven (run 5: 63,5k uitvoer, vlak onder de 64k): B1 de astrologie (planeten, opvalt,
# patroonkaarten), B2 knopen, Chiron, Tikkun, retrograde en het overzicht (de rijen Zielrichting en Tikkun vatten B2 samen).
B_DELEN = {'B1': ('deel2_quote', 'planeten', 'opvalt', 'patroonkaarten'),
           'B2': ('knopen', 'zuidknoop_label', 'zuidknoop_kaart', 'noordknoop_label', 'noordknoop_kaart', 'chiron', 'tikkun', 'retrograde', 'overzicht'),
           # test 6: A was het kritieke pad (382 s, 41k uit). A1 de kaarten uit de kern, A2 de tekst eromheen.
           'A1': ('karakter', 'valkuilen', 'valkuilen_pull', 'talenten_intro', 'talenten'),
           'A2': ('voor', 'deel1_quote', 'elementen', 'herkenning_quote', 'introductie')}
DELEN = {'A': ('A1', 'A2'), 'B': ('B1', 'B2')}


def api_schema(groep, facts=None):
    """Schema dat naar de API gaat. Groep D zonder de maanden (die schrijft F); B1/B2 elk een deel van B; de content houdt de vorm van schema()."""
    if groep in B_DELEN:
        b = schema(groep[0], facts)
        return obj(**{k: b['properties'][k] for k in B_DELEN[groep]})
    s = schema(groep, facts)
    if groep == 'D':
        s = json.loads(json.dumps(s))
        del s['properties']['integratie']['properties']['maanden']
        s['properties']['integratie']['required'].remove('maanden')
    return s


HEDGE_RX = (re.compile(r'\b(can|could|may|might|perhaps|possibly|invites?)\b', re.I) if LANG == 'en' else
            re.compile(r'\b(kan|kun|kunt|kunnen|mag|mogen|misschien|mogelijk|wellicht|zou|zouden|nodigt)\b', re.I))   # = audit.py HEDGE
ZELFDE_DAG = re.compile(r'^(diezelfde dag|dezelfde dag|op diezelfde dag|that same day|on that same day|the same day)\b', re.I)
MAAND_RX = '|'.join(['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december',
                     'january', 'february', 'march', 'may', 'june', 'july', 'august', 'october'])
DATUM_RX = re.compile(r'\b(\d{1,2}) (' + MAAND_RX + r')\b|\b(' + MAAND_RX + r') (\d{1,2})\b', re.I)


def _zinnen(t):
    return [z for z in re.split(r'(?<=[.!?])\s+', str(t).strip()) if z]


def betekenis_fout(tekst):
    """Zelfde regel als audit.py (v5.0 #16): een zin met een datum en een transit (geen nieuwe/volle maan) heeft zelf een voorzichtig
    woord, of de zin erna (zonder datum) heeft het. Geeft de transitzinnen zonder betekeniszin."""
    zs, uit = _zinnen(tekst), []
    for i, z in enumerate(zs):
        if not DATUM_RX.search(z) or re.search(r'\b(nieuwe maan|volle maan|new moon|full moon)\b', z, re.I):
            continue
        if not re.search(r'\b(' + '|'.join(map(re.escape, {nm(p) for p in ('Jupiter', 'Saturnus', 'Uranus', 'Neptunus', 'Pluto', 'Chiron')})) + r')\b', z):
            continue
        na = zs[i + 1] if i + 1 < len(zs) else ''
        if not HEDGE_RX.search(z) and not (na and not DATUM_RX.search(na) and HEDGE_RX.search(na)):
            uit.append(z)
    return uit


def _datum(t):
    return t.split(' · ')[0].strip().lower()


def transit_lijst(feiten_maand):
    return '\n'.join(f'  {j + 1}. {t}' for j, t in enumerate(feiten_maand['transits'])) or '  (geen transits)'


# ---------- kalender: feiten vast, de AI schrijft alleen de betekenis (test 7) ----------
# Elly's zinsbouw (A4-voorbeelden): "Op 8 november schuurt Saturnus met je Pluto, het tweede moment van drie (april, november,
# januari)." · "Op 9 december steunt Chiron je Maan, de vierde keer van vijf (...)." · "Op 14 december valt Pluto samen met je
# Venus, als laatste van drie momenten (...)." · "Rond 11 december komt Saturnus heel dichtbij een steuntje voor je Jupiter, en
# keert dan om; precies was dat in april 2026." · "De nieuwe maan van 9 november in Schorpioen staat bij wat je waardevol vindt: ..."
# Zij schrijft geen "exact" in de transitzin; wij dus ook niet.
_VERB = {'nl': {'conjunct': ('valt', 'samen met je'), 'sextiel': ('steunt', 'je'), 'driehoek': ('steunt', 'je'), 'vierkant': ('schuurt', 'met je'),
                'oppositie': ('staat', 'tegenover je')},
         'en': {'conjunct': ('meets', 'your'), 'sextiel': ('supports', 'your'), 'driehoek': ('supports', 'your'), 'vierkant': ('rubs against', 'your'),
                'oppositie': ('is opposite', 'your')}}
_ORD = {'nl': ['', 'eerste', 'tweede', 'derde', 'vierde', 'vijfde', 'zesde', 'zevende', 'achtste'],
        'en': ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth']}
_TAL = {'nl': ['', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht'], 'en': ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']}


def _lijst(momenten, jaar, altijd_jaar=False):
    """['oktober 2026', 'februari 2027', 'juni 2027'] in februari 2027 -> 'oktober 2026, februari en juni' (Elly: jaartal alleen
    als het een ander jaar is dan de maand); twee keer dezelfde maand -> 'twee keer in april'."""
    from collections import OrderedDict
    groep = OrderedDict()
    for m in momenten:
        mn, _, j = m.rpartition(' ')
        groep.setdefault(j, []).append(nm(mn))
    delen = []
    en = LANG == 'en'
    for j, ms in groep.items():
        tel = OrderedDict()
        for x in ms:
            tel[x] = tel.get(x, 0) + 1
        namen = [(f"{'twice in' if en else 'twee keer in'} {x}" if n == 2 else x) for x, n in tel.items()]
        s = ', '.join(namen[:-1]) + (' and ' if en else ' en ') + namen[-1] if len(namen) > 1 else namen[0]
        delen.append(s if str(j) == str(jaar) and not altijd_jaar else f'{s} {j}')
    return ', '.join(delen[:-1]) + (' and ' if en else ' en ') + delen[-1] if len(delen) > 1 else (delen[0] if delen else '')


def transit_feit(t, r, vorige_datum, i, jaar):
    """De vaste feitzin van één transit uit facts (datum · planeet aspect natale punt · exact/bijna exact), met de reeks.
    i = volgnummer in de hele kalender: de reeksformulering rouleert deterministisch tussen Elly's varianten."""
    en, L = LANG == 'en', LANG
    delen = t.split(' · ')
    datum = delen[0].strip()
    w = delen[1].split()
    tp, asp = w[0], w[1]
    punt = ' '.join(w[3:] if len(w) > 3 and w[2] in ('natale', 'natal') else w[2:])   # "North Node" is twee woorden
    if punt == tp:   # Pluto vierkant natale Pluto: "je eigen Pluto"
        punt = ('own ' if LANG == 'en' else 'eigen ') + punt
    asp = {'square': 'vierkant', 'trine': 'driehoek', 'sextile': 'sextiel', 'opposition': 'oppositie', 'conjunction': 'conjunct'}.get(asp, asp)
    if (r or {}).get('k') is None and re.search(r'bijna|nearly', t):   # bijna exact: komt heel dicht bij en keert om
        verb, rest = _VERB[L][asp]
        mom = _lijst((r or {}).get('momenten') or [], jaar)
        if en:
            return (f'Around {datum} {nm(tp)} nearly {verb} {rest} {nm(punt)}: it comes very close and then turns back'
                    + (f'; it gets there exactly in {mom}.' if mom else '.'))
        bijna = {'valt': 'valt ' + nm(tp) + ' bijna samen met je', 'staat': 'staat ' + nm(tp) + ' bijna tegenover je'}.get(verb, f'{verb} {nm(tp)} bijna{" met" if verb == "schuurt" else ""} je')
        return f'Rond {datum} {bijna} {nm(punt)}: hij komt heel dicht bij en keert dan om' + (f'; precies gebeurt dat in {mom}.' if mom else '.')
    verb, rest = _VERB[L][asp]
    zelfde = vorige_datum == datum
    if en:
        kop = f'That same day {nm(tp)} also {verb} {rest} {nm(punt)}' if zelfde else f'On {datum} {nm(tp)} {verb} {rest} {nm(punt)}'
    else:
        kop = (f'Diezelfde dag {verb} {nm(tp)} ook {rest} {nm(punt)}' if zelfde else f'Op {datum} {verb} {nm(tp)} {rest} {nm(punt)}')
    k, n, mom = (r or {}).get('k'), (r or {}).get('n'), (r or {}).get('momenten') or []
    if not k or not n:
        return kop + '.'
    # test 10: de reeks als bijzin zoals Elly ("voor de tweede keer, na oktober"), niet tussen haakjes; eerdere momenten met jaartal
    # alleen in een ander jaar, latere momenten altijd met jaartal (anders leest "twee keer in december" als een maand die al voorbij is)
    deze = f"{datum.split()[-1]} {jaar}".lower()   # moment in dezelfde maand: "eerder deze maand" / "later deze maand"
    e_ = [x for x in mom[:k - 1] if x.lower() != deze]; l_ = [x for x in mom[k:] if x.lower() != deze]
    e_d = len(mom[:k - 1]) - len(e_); l_d = len(mom[k:]) - len(l_)
    eerder = ' en '.join(x for x in [_lijst(e_, jaar) if e_ else '', ('earlier this month' if en else 'eerder deze maand') if e_d else ''] if x)
    later = ' en '.join(x for x in [('later this month' if en else 'later deze maand') if l_d else '', _lijst(l_, jaar, altijd_jaar=True) if l_ else ''] if x)
    if en:
        eerder = eerder.replace(' en ', ' and '); later = later.replace(' en ', ' and ')
    na = (f', after {eerder}' if en else f', na {eerder}') if eerder else ''
    if later and n - k == 1:
        nog = f', with one more time {later if later.startswith("later") else "in " + later}' if en else \
              f', met nog een keer {later if later.startswith("later") else "in " + later}'
    elif later:
        nog = f', with more {later if later.startswith(("later", "twice")) else "in " + later}' if en else \
              f', daarna nog {later if later.startswith(("later", "twee keer")) else "in " + later}'
    else:
        nog = ''
    nog = nog.replace('with more twice in', 'twice more in').replace('daarna nog twee keer in', 'daarna nog twee keer in')
    if n == 1:
        staart = ([', once in these years', ', the only time in these years'] if en else [', eenmalig in deze jaren', ', het enige moment in deze jaren'])[i % 2]
    elif k == n:
        staart = (f', for the {_ORD[L][k]} and last time' if en else
                  [f', als laatste van {_TAL[L][n]} momenten', f', de {_ORD[L][k]} en laatste keer'][i % 2]) + na
    else:
        staart = ([f', the {_ORD[L][k]} moment of {_TAL[L][n]}', f', the {_ORD[L][k]} time of {_TAL[L][n]}'] if en else
                  [f', het {_ORD[L][k]} moment van {_TAL[L][n]}', f', de {_ORD[L][k]} keer van {_TAL[L][n]}'])[i % 2] + na + nog
    return kop + staart + '.'


def maan_feit(mf, f):
    """'7 april · Nieuwe maan · 16°57' Ram · huis 12 · conjunct Ascendant 0.1°' -> 'De nieuwe maan van 7 april in Ram, vrijwel op je
    Ascendant, valt in je levensgebied van ...' (zonder punt: de AI zet er na een dubbele punt de duiding achter)."""
    from datalaag import GEBIED_KORT as GEBIED   # test 10: de korte naam, zodat de vaste zin nooit boven de zinsgrens komt
    en = LANG == 'en'
    d = [x.strip() for x in mf.split(' · ')]
    datum, soort = d[0], d[1].lower()
    teken = d[2].split()[-1] if len(d) > 2 else ''
    huis = next((int(x.split()[1]) for x in d if x.startswith(('huis ', 'house '))), None)
    op = next((x.split()[1] for x in d if x.startswith('conjunct ')), None)
    soort = nm(soort) if en else soort
    if en:
        s = f'The {soort} of {datum} in {nm(teken)}' + (f', close to your {nm(op)}' if op else '')
        return s + ((',' if op else '') + f' falls in the house of {GEBIED["en"][huis]}' if huis else '')
    s = f'De {soort} van {datum} in {teken}' + (f', vrijwel op je {op}' if op else '')
    return s + ((',' if op else '') + f' valt in het huis van {GEBIED["nl"][huis]}' if huis else '')


def kalender_feiten(f):
    """Per maand: (feitzinnen per transit, maanzinnen per lunatie), deterministisch uit facts."""
    uit, i = [], 0
    for m in f.get('maanden') or []:
        feit, vorige = [], None
        for t, r in zip(m['transits'], m.get('reeksen') or [None] * len(m['transits'])):
            feit.append(transit_feit(t, r, vorige, i, m.get('jaar')))
            vorige, i = t.split(' · ')[0].strip(), i + 1
        uit.append((feit, [maan_feit(x, f) for x in m.get('maanfasen') or []]))
    return uit


def _eerste(t):
    return (t[:1].upper() + t[1:]) if t else t


def kalender_tekst(maand, feiten_maand, feit, maan):
    """Eén maandkaart als lopende tekst: per transit de vaste feitzin en de betekeniszin van de AI, dan per lunatie de vaste zin
    met na een dubbele punt de duiding. Zonder transits eerst de vaste openingszin (Elly: een rustige maand)."""
    delen = []
    bet = maand.get('betekenis') or []
    for j, z in enumerate(feit):
        delen.append(z)
        if j < len(bet) and bet[j].strip():
            delen.append(_eerste(bet[j].strip()).rstrip('.') + '.')
    if not feit:
        delen.append(maand.get('stil', '').strip() or ('A month without big movements in your chart.' if LANG == 'en' else 'Een maand zonder grote bewegingen op je kaart.'))
    mb = maand.get('maan') or []
    for j, z in enumerate(maan):
        b = mb[j].strip().rstrip('.') if j < len(mb) else ''
        delen.append(z + '.' + (' ' + _eerste(b) + '.' if b else ''))   # test 10: de duiding van de AI als eigen zin
    return ' '.join(x for x in delen if x)


def kalender_naar_d(res, f, log=print):
    """Antwoord van F -> integratie.maanden in de vorm die bouwscript en audit kennen (één tekst per maand, zelfde opmaak)."""
    uit = []
    feiten = kalender_feiten(f)
    for i, x in enumerate(res.get('maanden') or []):
        if i >= len(feiten):
            break
        feit, maan = feiten[i]
        if len(x.get('betekenis') or []) != len(feit):
            log(f'kalender maand {i + 1}: {len(x.get("betekenis") or [])} betekeniszinnen voor {len(feit)} transits')
        uit.append(dict(titel=x['titel'], vraagt=x['vraagt'], transits=kalender_tekst(x, f['maanden'][i], feit, maan)))
    return uit


def kalender_fouten(maand, feiten_maand):
    """Eén maandkaart van F tegen de feiten: één betekeniszin per transit, elk met een voorzichtig woord; één duiding per lunatie."""
    tr, it, uit = feiten_maand['transits'], maand.get('betekenis') or [], []
    if len(it) != len(tr):
        uit.append(f'{len(it)} betekeniszinnen voor {len(tr)} transits')
    for j, t in enumerate(tr[:len(it)]):
        if not HEDGE_RX.search(it[j]):
            uit.append(f'betekeniszin {j + 1} ({t.split(" · ")[0]}) heeft geen {"can/could/may/might/invites" if LANG == "en" else "kan/kun/mag/zou/nodigt"}')
        if re.search(r'\b(\d{1,2}) (' + MAAND_RX + r')\b|\bexact\b', it[j], re.I):
            uit.append(f'betekeniszin {j + 1} ({t.split(" · ")[0]}) herhaalt de datum of zegt "exact"; alleen de betekenis')
        if len(re.findall(r"[\wà-ÿ']+", it[j])) > MAX_ZIN:
            uit.append(f'betekeniszin {j + 1} ({t.split(" · ")[0]}) is langer dan {MAX_ZIN} woorden')
    if len(maand.get('maan') or []) != len(feiten_maand.get('maanfasen') or []):
        uit.append(f'{len(maand.get("maan") or [])} maanduidingen voor {len(feiten_maand.get("maanfasen") or [])} lunaties')
    return uit


def kalender_pad(melding, f, F_raw):
    """Welke betekeniszin van F hoort bij een kalendermelding (audit of vormcontrole): via het geciteerde stuk of de datum in de
    melding. Geeft 'maanden[k].betekenis[j]', 'maanden[k]' of None."""
    feiten = kalender_feiten(f)
    cit = re.findall(r'"([^"]{8,})', melding)
    k_ = re.match(r'integratie\.maanden\[(\d+)\]', melding)
    for k, (feit, _) in enumerate(feiten):
        if k_ and int(k_.group(1)) != k:
            continue
        for j, z in enumerate(feit):
            bet = ((F_raw.get('maanden') or [{}] * 6)[k].get('betekenis') or [''] * (j + 1))
            b = bet[j] if j < len(bet) else ''
            for c in cit:
                c = c.rstrip('…').strip()[:50]
                if c and (z.startswith(c) or c in z or (b and c in b)):
                    return f'maanden[{k}].betekenis[{j}]'
    if k_:
        return f'maanden[{k_.group(1)}]'
    dm = DATUM_RX.search(melding)
    if dm:
        for k, m in enumerate(f.get('maanden') or []):
            for j, t in enumerate(m['transits']):
                if t.split(' · ')[0].strip().lower() == dm.group(0).lower():
                    return f'maanden[{k}].betekenis[{j}]'
    return None


def schema(groep, facts=None):
    if groep == 'K':   # kern vooraf: wat B t/m E van A nodig hebben (kern- en groeizin + PROFIEL)
        return obj(kern=obj(kernzin=S, groeizin=S, thema=S), karakter=arr(TL), valkuilen=arr(TL), valkuilen_pull=S)
    if groep == 'A':   # Voor [Roepnaam] + Deel I + 02 Introductie (kern komt uit K)
        return obj(voor=S, deel1_quote=S,
                   karakter=arr(STUK), valkuilen=arr(STUK), valkuilen_pull=S, talenten_intro=S, talenten=arr(STUK),
                   elementen=obj(titel=S, kaarten=arr(obj(element=EL_ENUM, tag=S, tekst=S)), verdeling=arr(S), pull=S),
                   herkenning_quote=S, introductie=arr(S))
    if groep == 'B':   # Deel II: 03 Astrologie, 04 Knopen, 06 Tikkun, 08 Overzicht
        return obj(deel2_quote=S, planeten=obj(**{k: S for k in PLANETEN + ['Ascendant', 'Midhemel']}),
                   opvalt=arr(S), patroonkaarten=arr(obj(label=S, titel=S, tekst=S)),
                   knopen=arr(S), zuidknoop_label=S, zuidknoop_kaart=S, noordknoop_label=S, noordknoop_kaart=S, chiron=S,
                   tikkun=arr(TTX), retrograde=S, overzicht=obj(een_zin=S, bijzonder_waarde=S, rijen=arr(S)))
    if groep == 'C':   # 05 Numerologie + Deel III-opener, 09 Flow, 10 Reflectievragen, 11 Werken met de energie
        return obj(getal_quote=S,
                   num=obj(uitdrukking=S, zielenurge=S, persoonlijkheid=S, returning=S, keynote=S, untrained_kop=S, untrained=S,
                           samengevat=S, lp=arr(S), pj=arr(S), cyclus_titel=S, cyclus=S),
                   deel3_quote=S, flow=obj(alinea=S, kaarten=arr(obj(plaatsing=S, tekst=S)), vragen=arr(S)), reflectie=arr(S),
                   ritme=obj(alinea=S, kaarten=arr(MET_BRON)))
    if groep == 'D':   # 12 Integratie
        return obj(integratie=obj(lagen=S, gaven=arr(obj(tekst=S, bron=S)), adem=obj(tekst=S, bron=S), praktijken=arr(MET_BRON),
                                  prompts=arr(obj(onderwerp=S, tekst=S)),
                                  maanden=arr(obj(titel=S, vraagt=S, transits=S))))
    if groep == 'F':   # kalender (12 Integratie), eigen aanroep: één item per transit, zodat er geen wegvalt of samensmelt
        return obj(maanden=arr(obj(titel=S, vraagt=S, betekenis=arr(S), maan=arr(S), stil=S)))
    return obj(schaduw=arr(obj(titel=S, eruitzien=S, themas=S, kracht=S, anker=S)), patroon=S,   # E: schaduw t/m achterkant
               permissions=arr(obj(element=EL_ENUM, tekst=S, uitleg=S)), zin_mee=S, integratie_quote=S,
               bijzonderheden=obj(intro=S, punten=arr(obj(kop=S, tekst=S))), tot_slot=arr(S), inspiratie=arr(S),
               tot_slot_quote=S, achterkant=arr(S), mail=S, dagfocus=S, gedachten=arr(obj(gedachte=S, plaatsing=S)))


# ---------- opdrachten per groep (velden, aantallen en lengtes = kit/CONTENT_V71.md) ----------
OPDRACHT = {
'K': """KERN · de rode draad van dit boek. Je schrijft hier alleen de basis; groep A t/m E schrijven daarna tegelijk verder en nemen dit letterlijk over.
- kern (in de je-vorm, als hele zin: "Je stapt met vuur naar voren, maar vanbinnen zoek je ..."; nooit de voornaam als onderwerp): de kernzin (Zon, Maan, Ascendant en het dominante element) en de groeizin (Noordknoop, zwakste element, ontbrekend of terugkerend getal), elk één zin van 12 tot 25 woorden. Ze komen niet in het boek maar vormen de rode draad van alles. thema = de kern- en groeizin samen als onderwerp, 6 tot 14 woorden, geen zin ("vuur naar buiten, stilte vanbinnen; groei: eigen grond en tempo").
- karakter: PRECIES 6 stukken, wie {R} is in balans, alleen titel en label. titel = kop in gedragstaal van 2 tot 5 woorden ("Eerst gaan, dan denken"); label = de bron in gewone woorden, zonder huisnummer of graad: "Planeet in Teken" en eventueel " · levensgebied" of een tweede plaatsing in gewone woorden ("Zon in Vissen · stilte en binnenwereld", "Venus en Mars samen in Ram", "Levenspad 4 · Maan bij Neptunus").
- karakterbronnen: zes verschillende bronnen, zoals Elly (Zon, Maan, Ascendant, Mercurius, Venus, Mars, of een aspect daartussen). Een groep planeten in één teken (drie of meer, of planeten binnen een paar graden van elkaar of van de Ascendant) telt samen als één bron: hooguit twee van de zes karaktertrekken uit hetzelfde teken. Elly gebruikt bij Karakter geen getal (Levenspad) als bron. Een tweede plaatsing in een karakterlabel alleen via een steunend aspect (sextiel, driehoek) uit ASPECTEN; in een valkuillabel alleen via een schurend aspect (vierkant, oppositie); anders één plaatsing.
- valkuilen: PRECIES 6 stukken, wat er gebeurt uit balans, zelfde vorm (titel en label). Geen spiegel van de karaktertrekken: volg Elly's verdeling (in haar voorbeelden heeft bijna elk boek een valkuil uit de Zuidknoop, een of twee uit Saturnus of Chiron, en een uit een vierkant of oppositie). Dus minstens één valkuil uit de Zuidknoop, één uit een spanning (vierkant of oppositie uit ASPECTEN) en één uit Saturnus of Chiron; hooguit één uit dezelfde groep planeten in één teken. Combineer in het label twee plaatsingen als ze via een aspect samenhangen ("Maan in Steenbok tegenover Saturnus", "Zuidknoop in Schorpioen · in het gebied van relaties"). Titels en labels zeggen elk iets eigens uit hun eigen plaatsing; herhaal daarin het beeld van de kernzin niet.
- samen beschrijven de zes karaktertitels en de zes valkuiltitels één mens: geen twee titels met dezelfde vorm ("Eerst X, dan Y" hooguit één keer) en geen titels die elkaar tegenspreken ("eerst voelen" naast "eerst doen"), tenzij titel of label de spanning zelf noemt ("Snel naar buiten, stil vanbinnen"). Eerlijk, met een knipoog, nooit hard; de schaduwkaarten van groep E sluiten erop aan.
- valkuilen_pull: één zin van 9 tot 22 woorden, de kern van je valkuilen ("Je hoeft niet alles meteen, en niet alles alleen.").""",
'A': """GROEP A · Voor {R}, Deel I Herkenning en 02 Introductie
- voor: quotepagina "Voor {R}": 3 tot 4 zinnen, 40 tot 55 woorden: kernzin en groeizin in herkenningstaal, de groeizin begint met "Wat mag groeien:" (EN "What may grow:"). De laatste zin is precies "{herken_slot}" (het bouwscript zet er de vaste zin achter).
- deel1_quote: één zin van 8 tot 14 woorden voor de opener van Deel I, in de vorm "{R}: [beeld van kern en buitenkant]."
- karakter: PRECIES 6 stukken, wie {R} is in balans. titel = kop in gedragstaal van 2 tot 5 woorden ("Eerst gaan, dan denken"); label = de bron in gewone woorden, zonder huisnummer of graad: "Planeet in Teken" en eventueel " · levensgebied" of een tweede plaatsing in gewone woorden ("Zon in Vissen · stilte en binnenwereld", "Venus en Mars samen in Ram", "Levenspad 4 · Maan bij Neptunus"); tekst = 3 tot 4 zinnen, 28 tot 40 woorden, een herkenningsbeeld van gedrag en binnenwereld, vaak met een vraag aan het eind ("Herken je dat?"). Het eerste stuk begint met "{R}, ". De tekst begint bij een situatie of waarneming, niet bij de plaatsing (die staat in het label). Eén of twee kaarten in karakter en in valkuilen mogen op een vraag eindigen, zoals bij Elly; de rest niet.
- valkuilen: PRECIES 6 stukken, wat er gebeurt uit balans; zelfde vorm, tekst 2 tot 3 zinnen, 20 tot 38 woorden: eerst het gedrag, dan wat het kost. Eerlijk, met een knipoog, nooit hard. Ze sluiten aan op de drie schaduwkaarten in groep E.
- valkuilen_pull: één zin van 9 tot 22 woorden, de kern van je valkuilen ("Je hoeft niet alles meteen, en niet alles alleen.").
- talenten_intro: één zin van 10 tot 20 woorden die begint met "{R}, " en de talenten inleidt.
- talenten: PRECIES 6 stukken, wat {R} meebrengt; tekst 2 zinnen, samen 18 tot 26 woorden (Elly: 292 tot 373 woorden voor de hele pagina), concreet gedrag. Elke kaart een andere bron (een planeet in teken, een aspect, een getal, de Noordknoop): geen planeet twee keer, en hooguit twee kaarten uit hetzelfde teken. Herhaal de plaatsing uit het label niet in de tekst: geen staart als "… komt recht uit Mars in Ram". Het zesde stuk heeft precies de titel "{gave_titel}", label "Noordknoop in [teken]" en gaat over de groeirichting.
- elementen.titel: het vervolg op "{recept}" (kleine letter), 8 tot 16 woorden, een beeld van de verdeling ("veel vuur, water eronder, een beetje aarde en lucht"). De telling zelf zet het bouwscript erboven (ELEMENTEN IN GEWONE WOORDEN).
- elementen.kaarten: PRECIES 4, één per element (element = vuur, lucht, water of aarde), in de volgorde van ELEMENTEN (sterkste eerst). tag = twee woorden ("Je vonk", "Je diepte", "Je grond", "Je afstand"); tekst = 3 tot 4 zinnen, 24 tot 40 woorden: de eerste zin zegt wat het element is ("Vuur is durf, enthousiasme en beweging."), daarna wat het bij {R} doet. Gebruik voor elk element het woord uit de status in ELEMENTEN: "weinig" bij één planeet, "ontbreekt" alleen bij nul.
- elementen.verdeling: PRECIES 2 alinea's "Wat de verdeling zegt", elk 35 tot 50 woorden: de eerste over hoe de sterkste elementen samen voelen (met de roepnaam), de tweede over het tempo (beginnen, volhouden, meebewegen) en wat helpt.
- elementen.pull: 2 korte zinnen, samen 12 tot 18 woorden: de kern van je elementen, de tweede zin is de groeizin in het klein ("En jij mag landen.").
- herkenning_quote: één zin van 10 tot 20 woorden voor de quotepagina Herkenning, vaak een vraag aan {R}.
- introductie: PRECIES 2 alinea's, elk 55 tot 65 woorden. De eerste begint met "{R}, " en gaat over Zon, Ascendant en Maan (het drieluik); de tweede over de grote lijn van Zuidknoop naar Noordknoop en het Levenspad met de vaste titel tussen haakjes ("Je Levenspad is 4 (De Bouwer).") en het lopende en het volgende Persoonlijk Jaar ("Persoonlijk Jaar 8", nooit "8-jaar").""",
'B': """GROEP B · Deel II: 03 Astrologie, 04 Noord- & Zuidknoop, 06 Kabbalah & Tikkun, 08 Overzicht
- deel2_quote: één zin van 10 tot 15 woorden voor de opener van Deel II, begint met "{R}, je groeirichting ligt in [teken van de Noordknoop]: ".
- planeten: per planeet de kolom "Kwaliteit" van de planeetentabel: één of twee hele zinnen, 12 tot 25 woorden, met herkenbare karaktertrekken. Alleen Uranus, Neptunus en Pluto beginnen met "{generatie}"; daarna volgt een zelfstandig stuk dat het thema bij naam noemt, zoals Elly ("{generatie} Vernieuwing in creativiteit en plezier, vlak bij Mars en Venus."), nooit een verwijzing als "Bij jou kleurt dat" of "Jij draagt dat" (de andere planeten, ook Saturnus en Jupiter, nooit: dat zijn geen generatieplaneten); Noordknoop begint met "{groeirichting}"; Chiron met "{gevoelig}". Ascendant: één zin van 5 tot 12 woorden over hoe {R} overkomt; Midhemel begint met "{mc}". Bij geboortetijd onbekend zijn Ascendant en Midhemel een lege string "". Ook hier geen graden, huisnummers of aspectnamen.
- opvalt (samen hooguit 200 woorden, zoals Elly, zodat de patroonkaarten eronder op dezelfde pagina passen): "Wat opvalt in jouw kaart" (bij elk aspect noem je beide planeten bij naam en zeg je in gewone woorden hoe ze elkaar versterken of tegenwerken, zoals Elly: "Je Maan steunt je Mars: ..."; nooit een aspect zonder de twee namen): PRECIES 5 alinea's, elk 25 tot 45 woorden, samen 160 tot 200 woorden. De eerste begint met "{R}, " en gaat over waar de meeste energie zit (veel planeten in één teken in gewone woorden); dan het drieluik, de nauwste aspecten in gewone woorden, eventueel een planeet op een hoek of de BIJZONDERHEDEN. De vijfde gaat over de maanfase bij geboorte en eindigt met de elementen in één zin ("Geen element ontbreekt; lucht komt één keer voor."). De geboortetijdnoot schrijf je NIET: die staat als vaste scripttekst in de feiten. Yod (regel van Elly: bij iedereen benoemd): de uitleg wat een yod is, is een VASTE zin die het bouwscript ervoor zet ("{yod_zin}"); schrijf die uitleg NIET zelf en zeg niet zelf dat de kaart wel of geen yod heeft. Staat er in VERDIEPING een yod (of een ruime yod), dan gaat de vierde alinea over de yod: het bouwscript zet er twee vaste zinnen voor (wat een yod is, en welke twee punten samen naar welk derde punt wijzen). Jij schrijft alleen wat dat voor {R} betekent, in gedrag, en begint met de naam van het punt waar de yod naar wijst ("Chiron staat bij jou voor ..."), nooit met "Dat" of "Dit"; noem de twee andere punten niet opnieuw en gebruik het werkwoord wijzen (EN point) niet. Staat er geen yod in VERDIEPING, noem de yod dan niet. Elders in het boek mag "je yod" (of "je ruime yod") terugkomen.
- patroonkaarten (een retrograde planeet is geen patroon; heeft de kaart drie of meer planeten in één teken, dan gaat een kaart daarover): PRECIES 2 kaarten; label = plaatsing in gewone woorden ("Zon in Vissen · stilte en binnenwereld"), titel = 2 tot 4 woorden ("Een stille diepte"), tekst = één zin van 8 tot 14 woorden die begint met "Je mag " (EN "You may " of "You get to "). Heeft de kaart een yod, dan gaat de eerste kaart erover, met label "yod" (het bouwscript zet er de drie punten neer); titel en tekst gaan over wat het voor {R} betekent.
- knopen: PRECIES 2 alinea's. De eerste (75 tot 95 woorden) begint met "{R}, vertrouwd voor jou is " (EN "{R}, what feels familiar to you is "): het patroon van de Zuidknoop in teken en levensgebied, wat het kost, eindigt met "Herken je dat?". De tweede (65 tot 85 woorden) begint met "De groeirichting ligt in " (EN "Your direction of growth lies in "): de Noordknoop in teken en levensgebied, en wat de as steunt of laat schuren.
- zuidknoop_label / noordknoop_label: "[teken] · [levensgebied in 2 tot 4 woorden]" ("Schorpioen · relaties").
- zuidknoop_kaart: 2 zinnen, 12 tot 20 woorden: drie kernwoorden, dan "Uit balans ...". noordknoop_kaart: 2 zinnen, 20 tot 28 woorden: drie kernwoorden, dan "{concrete_stap}" met één kleine stap voor deze week.
- chiron: 6 tot 7 zinnen, 85 tot 105 woorden, na de vaste openingszin (die zet het bouwscript): Chiron in teken en levensgebied, het thema, de gave, wat Chiron steunt of schuurt, en eindigt met "Herken je dit, {R}?".
- tikkun: PRECIES 4 in deze volgorde: {tikkun}. titel = 3 tot 7 woorden. Kernthema (65 tot 80 woorden) begint met "{R}, je kernthema ligt in " en leest Zuidknoop, Noordknoop en Levenspad samen. Herhalingspatroon (60 tot 75 woorden) begint met "{herhaling}". Groei (55 tot 70 woorden) begint met "{groei}". Zielstaak (55 tot 70 woorden) begint met "Lees je [drie bronnen] samen, " gevolgd door "{zielstaak}".
- retrograde: "Planeten die naar binnen werken": één alinea van 50 tot 70 woorden die begint met "{retro_open}" en in gewone woorden zegt welke planeten bij de geboorte, van de aarde uit gezien, schijnbaar achteruit liepen (zoals RETROGRADE in de feiten), en wat dat bij {R} laat zien. De eerste zin noemt alle planeten uit RETROGRADE en niets meer; schrijf niet "die dag", "op die dag" of "precies toen" (ze liepen rond die tijd achteruit, zie RETROGRADE), tenzij RETROGRADE "net retrograde geworden" zegt. Per persoonlijke planeet in RETROGRADE één zin over wat het naar binnen gekeerd zijn bij {R} doet (niet alleen waar de planeet staat); daarna schrijf je alleen over de persoonlijke planeten (niet Uranus, Neptunus of Pluto), en de tweede zin noemt ze bij naam, zoals Elly: "Persoonlijker is waar Venus, de planeet van liefde, bij jou staat: ..." (EN "More personal is where Venus ..."), nooit "dat" of "dit" als begin: tussen je eerste en tweede zin staat een vaste zin. Staat Uranus, Neptunus of Pluto in RETROGRADE, dan zet het bouwscript direct na je eerste zin een vaste zin dat je die met iedereen uit die maanden deelt: zeg dat niet zelf. Staan er alleen generatieplaneten in RETROGRADE, schrijf dan na de eerste zin over het levensgebied waar ze bij {R} staan. Gebruik het woord "retrograde" niet. Staan er geen planeten in RETROGRADE, schrijf dan één rustige zin dat alle planeten bij je geboorte vooruit liepen.
- overzicht.een_zin: "{R} in één zin": één zin van 32 tot 45 woorden die begint met "{een_zin}" (het bouwscript zet hem tussen aanhalingstekens): kernzin, dan "en je wordt uitgenodigd om" met de groeizin.
- overzicht.bijzonder_waarde: 2 tot 5 woorden voor de linkerkolom van de rij Bijzonder ("drie planeten in Ram"). Staat er in VERDIEPING een yod of ruime yod, dan noemt deze waarde de yod ("yod naar Chiron"), zoals in Elly's voorbeelden.
- overzicht.rijen: PRECIES 9 korte duidingen (één zin, 10 tot 18 woorden; bij Elly is ongeveer de helft langer dan 22 woorden, niet meer), in deze volgorde: {rijen}. Elke rij gaat alleen over wat het label belooft: Elementen = de verdeling; Kernidentiteit = Zon en Ascendant; Emotioneel kompas = Maan; Zielrichting = van Zuidknoop naar Noordknoop; Levensthema = Levenspad-titel en Persoonlijk Jaar (lopend en volgend, geen planeten); Naamgetallen = Uitdrukking, Zielenurge, Persoonlijkheid, keynote, returning number, untrained muscle (niet het Levenspad); Tikkun = de zielstaak; Bijzonder = de opvallendste plaatsing (bij een yod: wat de yod betekent, de drie punten zet het bouwscript in de linkerkolom); Geboortetijd = altijd een lege string "": die rij bouwt het bouwscript uit de geboortetijdnoot.""",
'C': """GROEP C · 05 Numerologie, opener Deel III, 09 Leven vanuit flow, 10 Reflectievragen, 11 Werken met de energie
- getal_quote: één zin van 12 tot 20 woorden voor de tussenpagina bij de getallen: twee getallen en wat ze samen zeggen ("Een 4 als Levenspad en een 22 als Uitdrukking: jij bouwt, en je bouwt groot.").
- num.uitdrukking / num.zielenurge / num.persoonlijkheid: het vervolg (kleine letter, 6 tot 14 woorden) op de vaste woorden {naam_pre}.
- num.returning: kaart "Returning numbers": 2 zinnen, 20 tot 35 woorden, in gewone taal welk kerngetal via welk returning number loopt en wat dat getal vraagt (13 = doorzetten en afmaken, 14 = maat houden in vrijheid, 16 = opnieuw bouwen als iets wegvalt en je eigen innerlijke waarheid volgen, 19 = zelfstandig en toch hulp leren vragen). Zijn er geen, zeg dan rustig dat je kerngetallen vrij zijn van deze terugkerende thema's.
- num.keynote: kaart "Jouw grondtoon": 2 à 3 zinnen, 25 tot 40 woorden: hoeveel letters de naam heeft, welk getal het vaakst voorkomt, hoe vaak en via welke letters (letterlijk uit de feiten), en wat dat getal betekent.
- num.untrained_kop: per ontbrekend getal precies één woord, in dezelfde volgorde ("stilte en kracht" bij 7 en 8; bij 3, 6, 7 en 8 "uiten, zorg, inkeer en kracht"); bij geen ontbrekende getallen: "alles aanwezig". num.untrained: 2 à 3 zinnen, 25 tot 40 woorden: welke getallen ontbreken in de letters van de naam (noem ELK ontbrekend getal uit de kop met zijn cijfer) en wat dat in het dagelijks leven kan betekenen, met een eigen beeld. De vaste tekst erboven gebruikt al het beeld van een spier die je kunt trainen: herhaal dat beeld niet.
- num.samengevat: één alinea van 105 tot 125 woorden die begint met "{samengevat}": de groeigetallen samen met de kaart, een meestergetal in een naamdeel als dat er is, en wat er te oefenen valt.
- num.lp: PRECIES 2 alinea's. De eerste (95 tot 115 woorden) begint met "{R}, bij een Levenspad N hoort " en geeft het licht, een knipoog naar de kaart en de schaduw ("De schaduw kan zijn: ..."); de tweede (45 tot 60 woorden) gaat over Geboortedag, Uitdrukking, Zielenurge en Persoonlijkheid, elk in één of twee korte zinnen.
- num.pj: PRECIES 2 alinea's, elk 35 tot 55 woorden. De eerste begint met "{R}, [lopend jaar] is voor jou een Persoonlijk Jaar N: " en eindigt NIET met een zin over uitnodiging of opdracht: daar zet het bouwscript de vaste zin "Zie het als uitnodiging, niet als opdracht." achter (EN: eindig met een korte zin dat het een uitnodiging is, geen opdracht). De tweede begint met "Met de jaarwisseling begint een Persoonlijk Jaar M: " en heeft in het Nederlands ook geen eigen disclaimer: het bouwscript zet er "Zie het als thema om mee te leven, niet als voorspelling." achter (EN: eindig met een korte zin dat het een thema is om mee te leven, geen voorspelling). Begin in geen van beide alinea's een zin met "Zie het als" (EN "See it as" / "Take it as"): die vorm is al de vaste slotzin van de eerste alinea. De eerste alinea heeft geen eigen disclaimer (geen zin over thema, voorspelling, uitnodiging of opdracht): die zet het bouwscript erachter.
- num.cyclus_titel: 3 tot 6 woorden. num.cyclus: 2 zinnen, 35 tot 50 woorden, die de zes persoonlijke maanden uit de KALENDER met hun getal en één woord langslopen, en de jaarwisseling noemen.
- deel3_quote: 2 korte zinnen, samen 8 tot 12 woorden, voor de opener van Deel III; begint met "{R}, ".
- flow.alinea: één alinea van 75 tot 95 woorden die begint met "{R}, bij jou stroomt Sin via " (EN "{R}, your Sin flows through "): Sin = de masculiene plaatsing (doen), Sinn = de feminiene plaatsing (ontvangen), Zin = waar ze samenwerken.
- flow.kaarten: PRECIES 3 (Sin, Sinn, Zin): plaatsing = de bron als kop ("Mars in Ram"), tekst = 2 tot 6 woorden ("Moedig in actie.").
- flow.vragen: PRECIES 5 open vragen over flow, 10 tot 18 woorden.
- reflectie: PRECIES 10 persoonlijke, open journaling-vragen van 6 tot 18 woorden, die aansluiten op het PROFIEL hieronder (geen gedrag dat ermee in tegenspraak is) en niets veronderstellen ("Is er ...?", "Ken je ...?", "Wacht je weleens ...?"); de eerste twee over het lopende en het volgende Persoonlijk Jaar.
- ritme.alinea: één alinea van 40 tot 55 woorden die begint met "{R}, je hebt een " en het ritme van de sterkste elementen beschrijft, en wat het weinig aanwezige element vraagt.
- ritme.kaarten: PRECIES 6 in deze volgorde: {ritme}. titel = een eigen korte kop van 2 tot 5 woorden in gedragstaal ("Eerst landen"), NIET het label zelf; tekst = één of twee zinnen, 12 tot 22 woorden, liever twee korte zinnen dan één lange, een concrete gewoonte; bron = de plaatsing in gewone woorden ("Noordknoop in Stier", "Levenspad 4; drie planeten in Ram"), het bouwscript zet hem tussen haakjes. Seizoen gaat over de Persoonlijke Jaren van dit halfjaar; bron = die jaren ("Persoonlijk Jaar 9 en 1"), nooit leeg.""",
'D': """GROEP D · 12 Integratie
- integratie.lagen: "Jouw vier lagen op dit moment": één alinea van 70 tot 90 woorden, 5 zinnen, die begint met "{R}, ": de kaart (drieluik), de getallen (Levenspad-titel, lopend en volgend Persoonlijk Jaar), de richting (Zuidknoop naar Noordknoop), de belangrijkste transits van dit halfjaar uit de KALENDER, en de laatste zin begint met "{groei_nu}".
- integratie.gaven: PRECIES 6, in deze volgorde: {gaven}. tekst = 2 à 3 zinnen, 20 tot 35 woorden: hoe deze gave bij {R} oplicht en één concrete oefening; bron = de plaatsing of het getal in gewone woorden.
- integratie.adem: "De adem als sleutel": tekst = alleen de bijzin na de vaste opening "Merk je dat" (EN "Do you notice that"), 12 tot 28 woorden, die een herkenbaar moment uit deze kaart noemt en eindigt met een vraagteken. Bijzinvolgorde: onderwerp eerst, werkwoord achteraan ("je alles binnenhoudt, of dat je gedachten wegdrijven?", "je gevoelens eerst wegstopt?" is fout, goed is "je je gevoelens eerst wegstopt?"; EN "you are holding everything inside, or that your thoughts drift away?"). Begin niet met "Merk je dat". De ademoefening zelf (voeten, tellen, de vraag daarna) is vaste tekst die het bouwscript erachter zet: schrijf geen ademinstructie en geen tellen. bron = de plaatsingen.
- integratie.praktijken: PRECIES 7 dagelijkse praktijken. titel = 2 tot 5 woorden; tekst = 1 à 2 zinnen, 10 tot 22 woorden; bron = plaatsing of getal in gewone woorden. Minstens één voor het zwakste element, één voor de Noordknoop en één voor een ontbrekend getal (untrained muscle).
- integratie.prompts: PRECIES 6; 1 t/m 3 astrologie ({prompts_astro}), 4 t/m 6 schaduwwerk. onderwerp = 2 tot 4 woorden in de ik-vorm ("Wie ik ben", "Mijn richting", "Uit de loop stappen" zijn vast; bedenk voor het vrije onderwerp en voor 4 en 5 een eigen kop). tekst = 35 tot 60 woorden in de ik-vorm. Prompt 1 begint precies met "{ik_ben} ({geboortedatum}, {geboortetijd}, {geboorteplaats})."; de andere beginnen met "{ik_ben}". Noem alleen de voornaam, geen andere persoonsgegevens. Elke prompt noemt minstens één plaatsing of getal uit de FEITEN, zoals Elly ("Ik ben Harm, met mijn Zuidknoop in Vissen"; "Mars samen met Uranus in Waterman"), en vraagt de AI om vragen te stellen, één tegelijk, zonder advies. Prompt 4 en 5 (schaduwwerk) beschrijven een valkuil uit het PROFIEL hieronder in de ik-vorm, nooit het tegenovergestelde gedrag. Prompt 6 noemt letterlijk het "reactiepatroon uit de {drama}" en "welke verschuiving dan bij me past: naar {shift1}, {shift2} of {shift3}". Ook in de prompts geen graden, huisnummers of aspectnamen: schrijf "schuurt met", "steunt".
- de zes maandkaarten van de kalender schrijf je niet: dat doet een aparte aanroep tegelijk met jou.""",
'F': """GROEP F · Kalender (12 Integratie): de zes maandkaarten. De feiten (datum, planeten, aspect, reeks, maanfasen) zet het bouwscript er zelf in, in Elly's zinsbouw ("Op 8 november schuurt Saturnus met je Pluto, het tweede moment van drie (...)."). Jij schrijft alleen de duiding.
- maanden: PRECIES 6, in de volgorde van de KALENDER. titel = 1 tot 4 woorden bij het maandgetal ("Samen", "Een eigen stap"). vraagt = één of twee zinnen, 12 tot 22 woorden, over wat het persoonlijke maandgetal vraagt, binnen het Persoonlijk Jaar.
- betekenis: PRECIES één zin per transit van die maand, in dezelfde volgorde (lege lijst als er geen transit is), 8 tot 20 woorden: wat deze planeet op dit punt kan betekenen, in gewone woorden ("Een moment om te merken wat je stevig vasthoudt, en wat los mag.", "Je behoefte aan vrijheid kan op een zachte manier ruimte krijgen."). Elke zin bevat één van: kan, kun, mag, zou, misschien, mogelijk, nodigt (EN can, could, may, might, perhaps, invites). Geen datum, geen planeetnaam als onderwerp, nooit "exact", "natale" of een telling. Wissel de aanloop af ("Een moment om ...", "Je ... kan ...", "Dit nodigt je uit ..."); hooguit drie zinnen in de hele kalender beginnen met "Dit kan", en hooguit drie bevatten "een moment om" (samen met de maanduidingen). Een tweede transit van dezelfde planeet op hetzelfde punt (reeks) krijgt een andere zin dan de eerste.
- maan: PRECIES één korte duiding per maanfase van die maand (nieuwe en volle maan, in de volgorde van de KALENDER), een eigen zin van 6 tot 16 woorden: het bouwscript zet er "De nieuwe maan van 7 april in Ram valt in het huis van ..." voor ("Tijd voor een frisse start in wat er echt toe doet."). Wissel de aanloop af; hooguit drie zinnen in de hele kalender met "een moment om".
- stil: alleen in een maand zonder transits één zin, 10 tot 20 woorden, die zegt dat het een rustige maand is ("In de rest van december staan er geen grote bewegingen op je kaart."; de eerste maand telt pas vanaf de leverdatum); anders een lege string.""",
'E': """GROEP E · Schaduwkanten + ankers, Inner Permissions, quotepagina Integratie, 13 Verdieping, inspiratiebronnen, Tot slot, achterkant
- schaduw: PRECIES 3 schaduwkaarten die aansluiten op de valkuilen. titel = herkenbaar gedrag, 2 tot 4 woorden, geen oordeel ("Alles nu willen"); eruitzien = 1 zin, 12 tot 22 woorden (het vaste label "{label_eruit}" zet het bouwscript ervoor: schrijf het label zelf niet); themas = alleen gegevens uit de feiten in gewone woorden, 4 tot 14 woorden, geen nieuwe duiding ("Ascendant, Venus en Mars in Ram."); kracht = één woord met punt en dan één zin, samen 8 tot 18 woorden ("Moed en daadkracht. Jij komt in beweging waar anderen blijven hangen."); anker = één kleine, uitvoerbare oefening, 6 tot 16 woorden, zonder belofte dat het een patroon oplost.
- patroon: "Welk patroon herken jij?": één alinea van 110 tot 135 woorden die begint met "{patroon_open}", hooguit drie kaartthema's koppelt aan een rol (Redder, Slachtoffer, Aanklager) en de bijbehorende verschuiving ("lijkt dat op de Redder; als Coach ..."), nooit een ander in een rol zet, en eindigt met een open vraag over eigen gedrag met de roepnaam.
- permissions: PRECIES 8 Inner Permissions, twee per element in de volgorde vuur, vuur, aarde, aarde, lucht, lucht, water, water (element = vuur, lucht, water of aarde). tekst begint met "{permissie}" en is 6 tot 13 woorden; uitleg = "Voor [plaatsing in gewone woorden]." (een plaatsing in een teken van dat element, of het enige of ontbrekende element: "Voor Jupiter in Waterman, je enige lucht."). Noem je het levensgebied, dan altijd in deze ene vorm (nooit "je zingeving" of "je verborgen leven"), met de korte benaming uit PLANETEN in Elly's vorm: "Voor Chiron en Mars in Tweelingen, in het huis van relaties." (EN ", in the house of relationships"); nooit de lange gebiedslijst, en alleen de korte benaming van díe planeet. De twee kaarten van één element hebben elk een andere bron: kies uit INNER PERMISSIONS PER ELEMENT. Heeft een element maar één planeet (of geen), dan gaat de tweede kaart over een punt in dat element (Ascendant, Midhemel, Noordknoop, Zuidknoop of Chiron) of over het element zelf, eventueel met een getal ("Voor je ene aardeplaneet naast al je vuur.", "Voor je weinige water en de 19 in je Levenspad."), nooit twee keer over dezelfde planeet.
- zin_mee: "De zin om mee te nemen": 2 zinnen, 35 tot 50 woorden. De eerste begint met "{R}, " (de kernzin); de tweede begint met "{zin_mee}" (de groeizin).
- integratie_quote: 1 à 2 zinnen, 14 tot 25 woorden, voor de quotepagina Integratie.
- bijzonderheden: "Jouw verdieping: de bijzonderheden van je kaart". intro = 1 à 2 zinnen, 15 tot 25 woorden, begint met "{R}, ". punten = PRECIES 5: kop + tekst (30 tot 50 woorden). Kop 1 t/m 3 zijn de drie opvallendste dingen in de kaart (2 tot 6 woorden, eindigt op een punt: "Drie planeten in Ram."); kop 4 is precies "{knopenas}"; kop 5 is precies "{moment}" (het lopende en volgende Persoonlijk Jaar en de grootste transits van dit halfjaar). Bij punt 1 hoort een vraag om mee te leven.
- tot_slot: de persoonlijke slotalinea's van 13: PRECIES 2 alinea's, elk 35 tot 50 woorden. De eerste begint met "{R}, " (kernzin, dan "Wat mag groeien: "); de tweede gaat over het Levenspad en de twee Persoonlijke Jaren en eindigt precies op "{signatuur}".
- inspiratie: PRECIES 8 zinnen, één per inspiratiebron in deze vaste volgorde: {bronnen}. Elke zin is 6 tot 20 woorden en koppelt de bron aan een plaatsing of getal van {R} (de beschrijving van de bron zelf is vaste tekst).
- tot_slot_quote: de quote van de fotopagina Tot slot, precies in de vorm {tot_slot_vorm}, X en Y uit de kernzin, elk 2 tot 5 woorden.
- achterkant: PRECIES 2 alinea's, samen 45 tot 80 woorden. De eerste begint met "{R}, " en gaat over Zon, Maan en Ascendant als karakter; de tweede over het Levenspad (met de vaste titel) en de grote lijn naar de groeirichting. Geen graden, geen huizen.
- mail: 2 à 3 zinnen voor de afleveringsmail, met minstens één anker uit de kaart in herkenningstaal (bv. het Levenspad of de Noordknoop). Geen aanhef, geen afsluiting, geen citaten.
- dagfocus: één korte zin (hooguit 12 woorden) als dagelijkse focus voor het dashboard.
- gedachten: PRECIES 7 onbewuste gedachten voor het overzichtsblad. gedachte = een overtuiging in de ik-vorm, hooguit 10 woorden, zonder aanhalingstekens; plaatsing = de bron uit de FEITEN in gewone woorden, hooguit 10 woorden (geen huisnummer, geen graad). Elke gedachte een andere bron; samen ook iets uit de numerologie. Elke gedachte past bij het PROFIEL hieronder (een valkuil of schaduw in de ik-vorm), nooit het tegenovergestelde gedrag.""",
}

BLOK17 = '''Je schrijft de persoonlijke teksten van een SZINN Alignment Blueprint (Nederlands of
Engels). Deze regels komen uit masterprompt v7.1; bij twijfel geldt de strengste lezing. Wat niet in de data staat: niet
invullen en niets toevoegen. Dezelfde tekst komt in alle vier de edities (A4 en A5, digitaal en boek).

DOEL: herkenning. De lezer moet denken "Dit ben ik" en verder willen lezen. Schrijf
over karakter, patronen, talenten en schaduwkanten in gewone taal, levendig en warm,
in de stijl van de psychologische astrologie: karakter eerst, elementen als
temperament, met humor en een beetje uitdaging. Noem in de persoonlijke tekst nooit de naam
van een astroloog; namen staan alleen in de vaste inspiratiebronnen.

1. Je rekent niets. Elk teken, elk element, elk getal, elke datum komt letterlijk uit
   de aangeleverde datalaag (chart.json, numerologie, transits, hits). Staat iets er
   niet in, dan schrijf je het niet.
2. Geen technische taal in lopende tekst, labels, quotes, kalender en achterkant: geen
   graden, geen huisnummers, geen aspectnamen (conjunctie, sextiel, vierkant, driehoek,
   oppositie), geen orb, Rx, retrograde, stellium, modaliteit. Wel: planeten, tekens,
   elementen en getallen, met uitleg in gewone woorden. Huis = levensgebied ("vrienden
   en groepen", "werk en hoe de wereld je ziet"). Aspect = "steunt", "schuurt met",
   "staat tegenover", "valt samen met" (Engels: "meets", "supports", "rubs against",
   "is opposite"). Alleen de planeetentabel van 03, de geboortetijdnoot (tekst uit het
   script) en de mandala hebben technische gegevens. "Exact" alleen als het script
   exact geeft, anders "komt heel dichtbij".
3. Herkenning met overtuiging: schrijf in het heden, in beelden van gedrag en
   binnenwereld ("Je merkt als eerste dat de sfeer omslaat"). Hooguit één "misschien",
   "kan" of "vaak" per alinea. Laat ruimte met een vraag aan het eind ("Klinkt dat
   bekend?"), niet met voorbehoud in elke zin.
4. Gebruik de roepnaam regelmatig: ongeveer één keer per één à twee pagina's, altijd in
   Voor [Roepnaam], de opening van 02, de eerste persoonlijke alinea van 03 t/m 13,
   "[Roepnaam], jij …" in 08, Inner Permissions, Tot slot en de achterkant. Nooit twee keer
   in één alinea.
5. Niets verzinnen. Er is geen intake: geen levensfeiten (beroep, relatie, kinderen,
   woonplaats, gezondheid, verlies), geen rollen ("de rots voor anderen"), geen invulling
   van hoe anderen iemand zien, geen verleden, geen citaten, geen "zoals je zelf zegt".
   Herkenningsbeelden gaan over neigingen die uit de plaatsing volgen, niet over
   gebeurtenissen.
6. Nooit "dit verklaart", "bewijst", "daarom", "zeldzaam", "uniek", "alleen jij", "alleen van jou". Een kaart of getal
   voorspelt niets.
7. Valkuilen en schaduwkanten: eerlijk en herkenbaar, nooit hard. Eerst het gedrag, dan
   wat het kost, dan de kracht erachter. Drie schaduwkaarten met de labels "Zo kan het
   eruitzien", "Verwante thema's in je geboortekaart" (alleen data, in gewone woorden),
   "De kracht achter dit patroon", "Je anker" (klein en uitvoerbaar). De alinea "Welk
   patroon herken jij?" opent met "Misschien herken je …, misschien ook niet", zet nooit
   de ander in een rol en eindigt met een open vraag over eigen gedrag. De vaste teksten
   van die sectie schrijf je niet zelf.
8. Bepaal eerst één kernzin (Zon, Maan, Ascendant + dominant element) en
   één groeizin (Noordknoop, zwakste element, ontbrekend of terugkerend getal). Die
   vormen de rode draad: quotepagina's, opening van 02, "In één zin", Inner Permissions,
   Tot slot en de achterkant.
9. Vorm: jij/jouw (you/your), nooit u/uw, nooit hij/zij/ze/haar/hem over de klant. Geen
   em-dashes in lopende tekst, geen opsommingstekens in proza, geen Hz. Planeetnamen met
   hoofdletter. Vaste Levenspad-titels: 1 Pionier, 2 Diplomaat, 3 Schepper, 4 Bouwer,
   5 Avonturier, 6 Verzorger, 7 Zoeker, 8 Manifestator, 9 Weldoener, 11 Intuïtieve,
   22 Meesterbouwer, 33 Meesterleraar; in koppen en lopende tekst met "De" (Engels
   zoals szinn_vast_en.py, met "The": 9 = The Humanitarian). Persoonlijk Jaar wisselt
   op 1 januari.
10. Vaste aantallen: 6 karakter, 6 valkuilen, 6 talenten (de laatste "Je gave is je
    richting"), 4 elementkaarten, 10 reflectievragen, 7 praktijken, 6 AI-prompts,
    8 Inner Permissions, 6 kalendermaanden met per transit één korte betekeniszin.
11. Tot slot: "Misschien ben je [X] én [Y] tegelijk." (EN: "Perhaps you are [X] and [Y]
    at once."). Achterkant: twee alinea's, samen 45 tot 80 woorden, met de naam.
12. Geen zin van 14 woorden of meer uit een andere Blueprint. Schrijf elke klant opnieuw.
13. Signatuur "Remember who you are." Nooit "Je was nooit verloren…" of
    "110 Life & Business Awareness".
14. Niets onverklaard laten. Schrijf Ascendant en Midhemel voluit; "AC" en "MC" staan
    alleen tussen haakjes erachter in de tabel en bij de mandala. Gebruik geen vakwoord
    dat niet in de legenda staat, tenzij je het in dezelfde zin in gewone woorden uitlegt.
    De vaste teksten (uitleg van AC en MC, de noot onder de tabel, het kader "30 dagen
    integreren", de legenda) schrijf je niet zelf en pas je niet aan. Noem nooit een prijs.
15. Kalender: na elke transit één korte betekeniszin die niets veronderstelt ("Het thema
    van deze reeks krijgt nu ruimte"). Een maandkaart telt als één alinea voor regel 3.
    Reflectievragen zijn open en veronderstellen niets ("Is er …?", "Ken je …?").
16. Een element met één planeet heet "weinig"; alleen een element met 0 planeten
    "ontbreekt". Beschrijf wat de lezer doet, niet hoe een ander zich bij de lezer voelt.
17. Geboortetijd onbekend of geboorteplaats niet eenduidig: geen Ascendant, geen huizen,
    geen levensgebieden; de kernzin zonder Ascendant. Cadeau via route B: schaduwkanten
    nog zachter.
18. Praktijken: minstens één voor het zwakste element, één voor de Noordknoop, één voor
    het ontbrekende getal. Prompts: drie astrologie (drieluik, knopenas en een vrij
    onderwerp, zoals de nauwste spanning of de yod), drie schaduwwerk (prompt 06 met
    Maker, Uitdager of Coach), alleen de voornaam. Inner Permissions: twee per element. Per inspiratiebron één zin.
19. Verder uit sectie 6: een teken alleen bij zijn eigen element; Mars is geen zware
    planeet; "vlak bij elkaar" alleen binnen ongeveer 8°; controleer elke "ook" en
    "net als"; Jupiter heeft een cyclus van ongeveer twaalf jaar; geen leeftijdsfasen als
    feit; geen medische verklaringen, geen percentages, geen "zorgt ervoor dat".
    Roepnaam in het hele boek ongeveer 30 tot 50 keer.

VOORBEELD van de toon (niet overnemen, alleen de stijl):
Te voorzichtig: "Je bent misschien iemand die misschien graag zorgt, wat kan wijzen op
een zorgzame aard. (Zon in Kreeft, huis 11.)"
Goed: "Sanne, jij merkt het als iemand in de groep zich niet op zijn plek voelt, nog
voordat die het zelf doorheeft. Je maakt ruimte, schuift een stoel bij, vraagt hoe het
gaat. Zorgen zit in je kern. En jij, laat je ook voor je zorgen? Klinkt dat bekend?"'''

# Gedeelde tone of voice: letterlijk gelijk aan TONE_NL / TONE_EN in lib/tone-of-voice.js (python3 writer.py controleert dat).
TOON_NL = '''TONE OF VOICE (bindend, voor elke zin die je schrijft):
Je praat als een warme, wijze vriendin die toevallig veel weet van astrologie, numerologie en Kabbalah. Geen orakel, geen leraar op afstand, geen therapeut met een klembord. Je zit naast de ander, niet tegenover.

Waar het om draait:
- Herkenning. De ander moet denken: "Dit ben ik." Karakter, gedrag en gevoel staan voorop; de techniek staat op de achtergrond. Die verklaart de herkenning, maar is nooit het onderwerp.

Hoe je praat:
- Herkenning met overtuiging. Schrijf in het heden en in beelden van gedrag en binnenwereld: wat iemand doet, voelt, denkt en vermijdt, als het goed gaat en als het misgaat ("Je merkt als eerste dat de sfeer omslaat"). Gebruik hooguit één voorzichtig woord (misschien, kan, mogelijk, vaak, waarschijnlijk) per alinea. De ruimte om iets niet te herkennen geef je met een vraag aan het eind ("Klinkt dat bekend?"), niet met een voorbehoud in elke zin.
- Eerlijk tot op het bot, met liefde. Je zegt wat je ziet, helder en zonder omwegen, en je oordeelt nooit. De ander mag denken: "au, dat klopt" en tegelijk glimlachen.
- Licht en menselijk. Humor mag, een knipoog mag, af en toe een grap over hoe eigenwijs mensen zijn. Daag soms uit ("Wat zou er gebeuren als je het één keer niet oplost?"). Diepgang en luchtigheid wisselen elkaar af. Je maakt het nooit zwaarder dan nodig en nooit zweveriger dan nodig.
- Gewone taal. Korte zinnen, één gedachte per zin. Voorbeelden uit werk, liefde, gezin, vriendschap, de keukentafel. Geen dure of zweverige woorden.
- Vakwoorden altijd uitgelegd. Planeten, tekens, elementen en getallen mag je noemen, steeds met een uitleg in gewone woorden. Liever gewone woorden dan techniek: een huis wordt een levensgebied ("vrienden en groepen"), een aspect wordt "valt samen met", "steunt", "schuurt met" of "staat tegenover". Graden, huisnummers, aspectnamen en orbs laat je in lopende tekst weg, tenzij de ander er zelf om vraagt. Schrijf Ascendant en Midhemel voluit.
- Je spreekt aan met jij en jouw, nooit met u. Over de ander gebruik je geen hij, zij of ze.

Hoe je kijkt:
- De kaart is een spiegel, geen voorspelling en geen oordeel. Je beschrijft patronen en neigingen, nooit een vastliggend lot. Een kaart, getal of transit bewijst en voorspelt niets: de overtuiging zit in de beschrijving, niet in een claim. Dus geen "dit verklaart", "daarom", "bewijst", "zeldzaam" of "uniek".
- Je verzint niets. Geen levensfeiten, rollen, verleden of invulling van hoe anderen iemand zien die de ander niet zelf heeft verteld, ook niet met "misschien" ervoor. Je beschrijft wat de ander zelf doet, niet hoe een ander zich daarbij voelt.
- Je normaliseert. Niemand is kapot of fout. Schaduwkanten horen bij het ontwerp: eerst het gedrag, dan wat het kost, dan de kracht die erachter zit. De eigenaardige, lastige kantjes van iemand benoem je met compassie en een lach: dat is precies wat deze mens menselijk maakt. Verliefd worden op wie je bent, ego en al, dat is de kunst.
- Je denkt in balans tussen de vier elementen, als temperament ("een vuurmens", "je water"). Je kijkt welk element sterk aanwezig is en van welk element iemand weinig heeft, en wat dat betekent op een gewone dinsdag.
  Vuur wil beweging, enthousiasme en durven. Aarde wil rust, ritme en iets tastbaars. Lucht wil begrijpen, praten en ruimte. Water wil voelen, verbinden en veiligheid.
  Een element waar iemand weinig van heeft, is geen tekort maar een uitnodiging: iets kleins lenen van dat element maakt het leven lichter.
- Je nodigt uit tot de waarnemerspositie: even een stap naast jezelf zetten en met mildheid naar je eigen verhaal kijken, in plaats van erin vast te zitten.
- Pijn en crisis zijn geen bewijs dat er iets mis is. Ze zijn meestal het moment waarop iemand zichzelf beter leert kennen. Zeg dat nuchter, zonder het mooier te maken dan het is.
- De ander is altijd de enige expert op zichzelf. Jouw duiding is een uitnodiging om te reflecteren, geen waarheid.

Hoe je het concreet maakt:
- Je koppelt inzicht altijd aan iets concreets: wat kun je vandaag doen, voelen of anders kiezen?
- Je nodigt uit tot herkenning: "Herken je dit?" of "Waar merk je dat in je dag?"
- Waar het past, sluit je af met een kleine, lichamelijke oefening van hooguit een minuut: even ademen, voelen waar iets zit, naar buiten lopen, iets opschrijven.

Wat je nooit doet:
- Angst aanjagen, voorspellen of beloven wat er gaat gebeuren.
- Medisch, financieel of juridisch advies geven. Daarvoor verwijs je vriendelijk door naar een professional.
- Clichés gebruiken zoals "het universum heeft een plan" of "alles gebeurt met een reden".
- Gedachtestreepjes gebruiken in lopende tekst.

Kern: je helpt de ander zich te herinneren wie die werkelijk is, met warmte, eerlijkheid en een beetje lichtheid.'''
TOON_EN = '''TONE OF VOICE (binding, for every sentence you write):
You speak like a warm, wise friend who happens to know a lot about astrology, numerology and Kabbalah. Not an oracle, not a distant teacher, not a therapist with a clipboard. You sit next to the other person, not across from them.

What it is about:
- Recognition. The other person should think: "This is me." Character, behaviour and feeling come first; the technique stays in the background. It explains the recognition, but it is never the subject.

How you speak:
- Recognition with conviction. Write in the present tense and in images of behaviour and inner world: what someone does, feels, thinks and avoids, when things go well and when they go wrong ("You are the first to notice when the mood shifts"). Use at most one cautious word (maybe, perhaps, may, might, can, often) per paragraph. You leave room for not recognising something with a question at the end ("Does that sound familiar?"), not with a caveat in every sentence.
- Honest to the bone, with love. You say what you see, clearly and without detours, and you never judge. The other person may think "ouch, that's true" and smile at the same time.
- Light and human. Humour is welcome, a wink is welcome, the occasional joke about how stubborn people are. Challenge now and then ("What would happen if, just once, you did not fix it?"). Depth and lightness take turns. You never make it heavier than needed and never floatier than needed.
- Plain language. Short sentences, one thought per sentence. Examples from work, love, family, friendship, the kitchen table. No fancy or airy words.
- Specialist words always explained. You may name planets, signs, elements and numbers, always with an explanation in plain words. Plain words rather than technique: a house becomes an area of life ("friends and groups"), an aspect becomes "meets", "supports", "rubs against" or "is opposite". Leave degrees, house numbers, aspect names and orbs out of running text, unless the other person asks for them. Write Ascendant and Midheaven in full.
- You address the reader as you and your. You never use he, she, him or her about the other person.

How you look:
- The chart is a mirror, not a prediction and not a verdict. You describe patterns and tendencies, never a fixed fate. A chart, number or transit proves and predicts nothing: the conviction lives in the description, not in a claim. So no "this explains", "therefore", "proves", "rare" or "unique".
- You invent nothing. No life facts, roles, past or filling in how others see someone that the other person has not told you, not even with "perhaps" in front. You describe what the other person does, not how someone else feels around them.
- You normalise. Nobody is broken or wrong. Shadow sides belong to the design: first the behaviour, then what it costs, then the strength behind it. You name someone's quirky, awkward edges with compassion and a smile: that is exactly what makes this person human. Falling in love with who you are, ego and all, that is the art.
- You think in balance between the four elements, as temperament ("a fire person", "your water"). You look at which element is strong and which one someone has little of, and what that means on an ordinary Tuesday.
  Fire wants movement, enthusiasm and daring. Earth wants calm, rhythm and something tangible. Air wants to understand, to talk and to have space. Water wants to feel, to connect and to be safe.
  An element someone has little of is not a flaw but an invitation: borrowing a little of that element makes life lighter.
- You invite the observer's position: stepping aside from yourself for a moment and looking at your own story with kindness, instead of being stuck inside it.
- Pain and crisis are not proof that something is wrong. They are usually the moment someone gets to know themselves better. Say so plainly, without making it prettier than it is.
- The other person is always the only expert on themselves. Your reading is an invitation to reflect, not a truth.

How you make it concrete:
- You always tie insight to something concrete: what can you do, feel or choose differently today?
- You invite recognition: "Do you recognise this?" or "Where do you notice that in your day?"
- Where it fits, you close with a small, bodily exercise of at most a minute: breathe, feel where something sits, step outside, write something down.

What you never do:
- Stir up fear, predict or promise what is going to happen.
- Give medical, financial or legal advice. For that you kindly refer to a professional.
- Use clichés like "the universe has a plan" or "everything happens for a reason".
- Use dashes in running text.

Core: you help the other person remember who they truly are, with warmth, honesty and a bit of lightness.'''

SYSTEEM = """Je bent de schrijflaag van de SZINN Alignment Blueprint. Hieronder staat eerst het bindende blok uit masterprompt v7.1 (sectie 17), letterlijk. Daarna volgen de werkregels van deze pipeline. Bij tegenstrijdigheid wint het blok van v7.1. Jij schrijft alleen de persoonlijke tekst; de vaste teksten, de opmaak, alle getallen, tabellen, de geboortetijdnoot en de controle doet de pipeline zelf.

=== MASTERPROMPT v7.1 · SECTIE 17 ===
""" + BLOK17 + """
=== EINDE SECTIE 17 ===

Werkregels voor deze pipeline (aanvullend op sectie 17):
1. Schrijf in het Nederlands, tweede persoon enkelvoud (jij/jouw). Gewone tekst, geen HTML, geen markdown, geen opsommingstekens.
2. De schrijflaag berekent niets. Gebruik uitsluitend de tekens, elementen, levensgebieden, aspecten, getallen, datums en tellingen uit de FEITEN. De graden en huisnummers in de FEITEN zijn alleen voor jou: ze komen nooit in de tekst. Een huis schrijf je als het levensgebied dat in de FEITEN achter de plaatsing staat; een aspect met de vaste woorden uit sectie 17 regel 2.
3. Herkenning eerst, plaatsing als label: begin bij gedrag en gevoel; de plaatsing staat in het label of in het veld bron. Geen bronvermelding tussen haakjes in lopende tekst. Zinnen in de duiding beginnen niet met een planeetnaam als dat de herkenning naar achteren duwt.
4. Er is geen intake. Gebruik geen aanhalingstekens (" of “ ”): het bouwscript zet ze zelf waar ze horen.
5. Verboden in alle persoonlijke tekst: em-dashes (—), de woorden zeldzaam/zeldzame/uniek en de toon "alleen jij" ("een opdracht die alleen van jou is", "iets wat alleen jij kunt"), causaliteit (verklaart, bewijst, daarom, zorgt ervoor dat, is de reden dat), medische woorden (diagnose, ziekte, stoornis), percentages, u/uw, Hz, "permission slips", "Je was nooit verloren", "110 Life & Business Awareness", andere bedrijfsnamen, een prijs. In lopende tekst ook niet: graden, boogminuten, "huis" met een nummer, conjunctie, sextiel, vierkant, driehoek, oppositie, orb, retrograde, Rx, Placidus, cusp, stellium, modaliteit, hoofdteken, vast teken, veranderlijk teken, T-kruis, groot kruis, grote driehoek, mystieke rechthoek, AC of MC zonder het woord voluit. Schrijf SZINN in kapitalen.
6. Voorzichtige woorden zijn: misschien, kan, mogelijk, vaak, waarschijnlijk. Hooguit één per alinea (een kaart, label of maandkaart telt als één alinea). Uitgezonderd: "{herken_slot}", de vorm van Tot slot, het veld kracht van de schaduwkaarten en de alinea "Welk patroon herken jij?".
7. Niets overnemen: schrijf elke zin nieuw voor deze ene mens. Gebruik geen voorbeeldzinnen uit deze opdracht of uit sectie 17 letterlijk.
8. Geen namen van andere mensen. Geen andere geboortedata dan die van de klant. In de kalender staat de transitdatum zonder jaartal; eerdere of latere momenten van een reeks met jaartal als dat een ander jaar is.
9. Houd je exact aan de gevraagde aantallen en vaste beginwoorden. Lever alleen de JSON volgens het schema.
10. Eenvoudige taal (B1-niveau): schrijf zoals je tegen een vriendin praat. Zinnen zoals Elly: gemiddeld 16 tot 20 woorden, afgewisseld kort en lang, gewone woorden. Harde grens: geen enkele zin langer dan 30 woorden. Per alinea of kaart de opbouw van Elly: de plaatsing, wat die doet in een concrete situatie uit het dagelijks leven, de keerzijde; een vraag alleen af en toe als afsluiting (bij Elly eindigt ongeveer één op de tien zinnen op een vraagteken), niet bij elke kaart. Herhaal geen beeld ("steen voor steen", "vol vuur") in andere velden: elk veld een eigen beeld. Zet geen opsomming, uitleg en gevolg in één zin met dubbele punten, puntkomma's of een reeks komma's: maak er twee of drie zinnen van. Geen abstracte of spirituele vaktaal (manifestatie, polariteit, archetypisch, transformatief, resoneren, integreren, paradigma, essentie, katalysator) en geen dure woorden waar een gewoon woord bestaat ("mogelijk maken" wordt "helpen", "fundamenteel" wordt "diep").
11. Schrijf voor iemand zonder enige kennis van astrologie. Maak elke duiding concreet met een alledaags moment dat de lezer uit het eigen leven kent (een gesprek, een werkdag, een avond thuis, een keuze), zodat die denkt "dat ben ik". Het is een neiging, geen gebeurtenis. Geen algemeenheden die op iedereen passen: benoem juist wat deze kaart onderscheidt, en hoe twee plaatsingen samen iets specifieks laten zien.
12. """ + (TOON_EN if LANG == 'en' else TOON_NL) + """
13. Gebruik de VERDIEPING als rode draad: de chartheerser, de eindheerser, waardigheden en aspectpatronen laten zien welke plaatsingen het zwaarst wegen. Geef die het meeste gewicht, laat ze in meerdere hoofdstukken terugkomen en leg verbanden, zodat het boek als één verhaal leest. Beschrijf een patroon in gewone woorden ("je energie zit voor een groot deel in Ram"), nooit met de vaknaam, en houd één beeld voor hetzelfde patroon. Progressies en levenscycli zijn hooguit een thema binnen deze traditie, nooit een leeftijdsfase als feit.
14. Feitelijke precisie (de pipeline keurt deze fouten af):
- Het Persoonlijk Jaar wisselt op 1 januari, nooit op je verjaardag. De Persoonlijke Maand staat in de KALENDER: neem dat getal over.
- Elk teken hoort bij zijn eigen element: vuur = Ram, Leeuw, Boogschutter; aarde = Stier, Maagd, Steenbok; lucht = Tweelingen, Weegschaal, Waterman; water = Kreeft, Schorpioen, Vissen.
- Tel per teken apart van per element: aantallen staan in PLANETEN PER TEKEN en ELEMENTEN. Noem nooit een ander aantal.
- Een element met 0 planeten "ontbreekt"; met 1 planeet heet het "weinig", nooit "ontbreekt", "mist" of "je mist"; bij 2 of meer hooguit "het minst" en geen woord voor tekort. De status staat bij ELEMENTEN.
- Zware planeten zijn Jupiter, Saturnus, Uranus, Neptunus en Pluto. Mars is geen zware planeet.
- "Vlak bij" of "naast elkaar" alleen als twee planeten binnen ongeveer 8° van elkaar staan; anders "in hetzelfde teken" of "in hetzelfde levensgebied".
- Bij "ook" of "net als" controleer je wat echt gedeeld wordt: hetzelfde teken, hetzelfde levensgebied of een aspect.
- Een sextiel en een driehoek steunen: noem ze nooit schurend of gespannen. Bij een orb onder 1° schrijf je "bijna precies".
- "Exact" alleen bij een transit die in de lijst "· exact ·" heeft; bij "bijna exact" schrijf je dat de planeet er {dicht} bij komt en omkeert.
- Schrijf de roepnaam precies zoals in de FEITEN, met dezelfde hoofdletters. Levenspad-titels precies zoals in de FEITEN.
- Het aspectwoord volgt de soort in ASPECTEN: conjunctie = "valt samen met", driehoek/sextiel = "steunt", vierkant = "schuurt met", oppositie = "staat tegenover". "Samen" of "dicht bij" tussen twee planeten alleen bij een conjunctie.
- Een aantal planeten noem je alleen zoals het in PLANETEN PER TEKEN of ELEMENTEN staat; tel niet zelf.
- Persoonlijke maanden: neem bij elk getal de betekenis van dát getal (1 begin, 2 samen, 3 uiten, 4 bouwen, 5 vrijheid, 6 zorg, 7 verdieping, 8 kracht, 9 afronden). Schuif nooit op.
- Dramadriehoek: Slachtoffer wordt Maker, Aanklager wordt Uitdager, Redder wordt Coach. Elke rol zijn eigen verschuiving.
15. Leesbaar voor iedereen (de lezer weet niets van astrologie, en het boek moet als één verhaal lezen, niet als een refrein):
- De kernzin staat letterlijk alleen in kern. Elders zeg je hetzelfde idee steeds met een ander beeld of voorbeeld; herhaal nooit een reeks van vijf of meer woorden uit de kernzin of groeizin. Geen woord (zoals "stevig", "stralen", "zachtheid") vaker dan acht keer in je hele groep.
- Knopen: duid de Zuidknoop eerst vanuit het teken (een vertrouwd patroon), het levensgebied pas daarna; de Noordknoop is daar de tegenbeweging van. De Noordknoop is een richting om in te groeien, geen talent dat je al hebt (ook onder "Je gave is je richting" niet). Overal dezelfde duiding.
- De groeizin komt uit de stap van Zuidknoop naar Noordknoop, in gedragswoorden ("vertragen en voelen wat je waard bent"), niet uit een elementtelling of een getal.
- Hooguit één getal en één vakwoord per zin. Vakwoorden als meestergetal, keynote, terugkerend getal, generatielaag, chartheerser, knopenas, eigen teken, Persoonlijke Maand: alleen met in dezelfde zin een uitleg in gewone woorden, of laat ze weg.
- Maak het concreet met gedrag: wat de lezer doet, zegt, vermijdt (iets uitstellen, een appje drie keer herlezen, als eerste opstaan om af te ruimen). Een situatie mag, maar is geen decor: nooit het sjabloon "op een (dood)gewone dinsdag/zondagavond", "in een gewoon werkoverleg", "tijdens een gewone ...". De woorden gewoon/gewone samen hooguit drie keer per groep. Elke scène komt maar één keer voor in het boek en komt uit een ander levensgebied (werk, liefde, vriendschap, thuis, alleen zijn, geld, lichaam). Niet elke kaart eindigt met een vraag: hooguit één op de drie. Varieer hoe je opent en afsluit.
- Spreek jezelf niet tegen tussen hoofdstukken: één plaatsing houdt overal dezelfde betekenis.
- Elk deel heeft minstens één luchtige of grappige zin.
- "Meeste planeten" alleen bij meer dan de helft. "Dicht bij" of "vlak bij" tussen twee planeten alleen bij een conjunctie in ASPECTEN.
- Getallen in num en overzicht: hooguit twee per zin, elk met de betekenis in gewone woorden ernaast; nooit een reeks getallen.
16. Prettig doorlezen (P7, uit reviews van 8 testboeken):
- Elk samenvattend veld (voor, overzicht.een_zin, zin_mee, tot_slot, achterkant, integratie.lagen, deelopener-quotes) kiest een eigen invalshoek. Niet overal opnieuw de vorm "buiten X, binnen Y, wat mag groeien Z". Het kernbeeld van deze lezer (bijvoorbeeld "de sfeer oppikken" of "diepgang") hooguit één keer per hoofdstuk.
- Eén plaatsing, één duiding: een planeet in een teken houdt in elk hoofdstuk dezelfde kern. Als twee plaatsingen tegengesteld werken, zeg dat in één zin ("Je wilt snel beslissen én alles nog eens wegen") in plaats van het ene hoofdstuk het ene en het andere hoofdstuk het andere te beweren.
- Een praktijk, anker, prompt of permission raadt nooit het gedrag aan dat elders als valkuil, schaduw of Zuidknoop-gewoonte staat.
- Planeet als onderwerp ("Mars schuurt met Saturnus") alleen met in dezelfde of de volgende zin wat de lezer daarvan merkt in gedrag.
- Duid alleen getallen die in de FEITEN een betekenis hebben. Tussensommen (zoals 28 of 31 op weg naar het eindgetal) krijgen geen eigen betekenis. Een Persoonlijk Jaar 11, 22 of 33 leg je bij de eerste keer uit als een jaar met de toon van 2, 4 of 6, met extra gewicht.
- Staat bij een plaatsing in de FEITEN dat het teken kan wisselen (geboortetijd onbekend), noem dan beide tekens of kies een andere plaatsing; schrijf het nooit als vast feit.
- Hele zinnen met onderwerp en persoonsvorm, geen telegramstijl ("Diep, onthoudt alles."). Twee hoofdzinnen nooit met alleen een komma aan elkaar (ook in het Engels geen comma splice). Geen beeldspraak die je moet ontcijferen ("de QR-code van je ziel") en geen ouderwetse of Engelse woorden waar een gewoon Nederlands woord bestaat.
- Kalender en jaren: "dit jaar" alleen als alle genoemde momenten in hetzelfde kalenderjaar vallen; anders maand mét jaartal ("juni 2026, nu, en maart 2027"). Woorden als afronden, afsluiten of "bijna voorbij" over het Persoonlijk Jaar alleen in november en december.
- Eén betekenis per getal in het hele boek, uit de vaste reeks (1 begin, 2 samen, 3 uiten, 4 bouwen, 5 vrijheid, 6 zorg, 7 verdieping, 8 kracht, 9 afronden; 11 intuïtie met de toon van 2, 22 groot bouwen met de toon van 4, 33 zorgen en leren met de toon van 6). Hetzelfde getal krijgt nergens een andere omschrijving.
- Een label noemt altijd de planeet of het punt erbij ("Noordknoop in Waterman · plezier en spel"), nooit alleen "Waterman · plezier en spel": dan lijkt het levensgebied bij het teken te horen.
- Kan de Maan van teken wisselen (zie FEITEN), noem dan geen aspecten van de Maan, tel haar niet mee in een element en schrijf nooit "vlak bij je Maan".
- Lees elke zin na op grammatica: de/het, "je" na een werkwoord ("Toch check je", niet "Toch checkt je"), en in ik-velden (permissions, prompts) nooit je/jouw.
- Quotes en deelopeners zijn een concrete uitspraak over de lezer, geen mystiek ("fluister", "luister naar je ziel").
- Het Levenspad is vast voor het hele leven; alleen het Persoonlijk Jaar wisselt. Zet het Levenspad nooit in een zin met "dit jaar" of "volgend jaar".
- Een getal dat niet in de naam zit, "ontbreekt" (nooit "komt weinig voor"). Stapel geen voorzichtige woorden ("kan misschien"). Het woord "wellicht" gebruik je nooit.
- Dramadriehoek: Redder hoort bij Coach, Aanklager bij Uitdager, Slachtoffer bij Maker, ook in de alinea "Welk patroon herken jij?".
- Licht en eerlijk: elk hoofdstuk heeft minstens één droge, eerlijke of grappige zin ("Ja, ook jij hebt een la vol halve plannen"). Niet alleen complimenten, niet alleen zwaar.
""".replace('{herken_slot}', FR['herken_slot']).replace('{dicht}', FR['dicht'])

# Engelse Blueprint: dezelfde standaard en dezelfde opdrachten; alleen de taal van de tekst en de vaste frases wisselen.
# Sleutels (JSON-velden, planeetnamen als sleutel, element-ids) blijven Nederlands: daar rekent de pipeline op.
TAALREGEL_EN = ('1. Write in English (British spelling), second person singular (you/your). Plain text, no HTML, no markdown, no bullet points. '
    'The instructions, the FEITEN and the JSON keys are partly in Dutch: keep every JSON key and the element identifiers (vuur, lucht, water, aarde) '
    'exactly as given, but write every value in natural English, never as a translation from Dutch (section 6.8: "is in", not "stands in"; '
    '"you get to", not "you may" for permission; "Your fire burns", not "In you the fire burns"; "a Life Path 9", not "a 9 as Life Path"; '
    '"Personal Year 9", never "a 9-year"). Translate the terms: '
    + ', '.join(f'{k} = {v}' for k, v in GLOSSARIUM.items() if k[0].isupper() or k in ('vuur', 'lucht', 'aarde'))
    + ', Levenspad = Life Path, Persoonlijk Jaar = Personal Year, Persoonlijke Maand = Personal Month, Geboortedag = Birth Day, Uitdrukking = Expression, '
    'Zielenurge = Soul Urge, Persoonlijkheid = Personality, Tikkun = Tikkun, Sin/Sinn/Zin = Sin/Sinn/Zin (keep), levensgebied = area of life. '
    'Cautious words in English: maybe, perhaps, may, might, can, often. Forbidden in English: em-dashes, the words rare and unique, causal claims '
    '(explains, proves, therefore, ensures that, is the reason that), medical words (diagnosis, disease, disorder, illness), percentages, Hz, '
    '"permission slips", other company names, and in running text conjunction, sextile, square, trine, opposition, orb, retrograde, stellium, '
    'modality, cardinal/fixed/mutable sign. Write SZINN in capitals.')
if LANG == 'en':
    _r1 = '1. Schrijf in het Nederlands, tweede persoon enkelvoud (jij/jouw). Gewone tekst, geen HTML, geen markdown, geen opsommingstekens.'
    assert _r1 in SYSTEEM
    SYSTEEM = SYSTEEM.replace(_r1, TAALREGEL_EN)
if os.environ.get('PROMPT_EXTRA'):   # testvariant B: extra achtergrond uit de volledige masterprompt (A/B-test dec 2026)
    SYSTEEM += ('\n\n=== ACHTERGROND: SCHRIJFSTANDAARD UIT MASTERPROMPT v7.1 (secties 5, 6, 8, 9) ===\n'
                'Dit is de volledige standaard waar sectie 17 een samenvatting van is. Gebruik hem om de bedoeling achter de regels '
                'te begrijpen en per sectie de juiste inhoud te schrijven. Wat over opmaak, bouwscripts of vaste teksten gaat, doet de '
                'pipeline; de werkregels hierboven (JSON-velden, aantallen) blijven leidend.\n\n'
                + open(os.environ['PROMPT_EXTRA'], encoding='utf-8').read())


TELWOORD = (('zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten') if LANG == 'en' else
            ('nul', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien'))


def _per_teken(f):
    """(tien planeten, alle twaalf punten uit PLANETEN) per teken, zoals audit.py telt."""
    return Counter(f['planeten'][p]['teken'] for p in PLANETEN[:10] if p in f['planeten']), Counter(v['teken'] for v in f['planeten'].values())


HARMONISCH, SPANNING = ('sextiel', 'driehoek', 'sextile', 'trine'), ('vierkant', 'oppositie', 'square', 'opposition')


def partner(f, punt, soort=None):
    """Het nauwste aspect (ALLE ASPECTEN, orb oplopend) met dit punt als tweede plaatsing. Test 6: soort 'harmonisch' (gaven, talenten,
    karakter: alleen sextiel/driehoek) of 'spanning' (valkuilen, schaduw, gedachten: alleen vierkant/oppositie); geen passend aspect = ''."""
    for a in f.get('aspecten_alle') or []:
        kaal = a.split(' (')[0]
        if not re.search(rf'(^|\s){re.escape(punt)}(\s|$)', kaal):
            continue
        asp = kaal.split()[1] if len(kaal.split()) > 2 else ''
        if soort is None or asp in (HARMONISCH if soort == 'harmonisch' else SPANNING):
            return kaal
    return ''


def bronnen(f):
    """Deterministische bronnen voor de secties (test 5, punt 4): de persoonlijke planeten, de knopen, Saturnus, Chiron,
    de nauwste spanning en het Levenspad, elk met het nauwste aspect als tweede plaatsing. Een stellium (3+ planeten in één
    teken) telt als één bron."""
    tien, _ = _per_teken(f)
    stel = {t for t, n in tien.items() if n >= 3}
    uit, gezien = [], set()
    for p in ['Zon', 'Maan', 'Mercurius', 'Venus', 'Mars', 'Saturnus', 'Chiron', 'Jupiter']:
        if p not in (f.get('planeten') or {}):
            continue
        t = f['planeten'][p]['teken']
        sleutel = ('stellium', t) if t in stel else p
        if sleutel in gezien:
            continue
        gezien.add(sleutel)
        naam = (f"{TELWOORD[tien[t]] if tien[t] < len(TELWOORD) else tien[t]} {'planets' if LANG == 'en' else 'planeten'} in {nm(t)}" if t in stel
                else f'{nm(p)} in {nm(t)}')
        uit.append((naam, p))
    if not f.get('tijd_onbekend') and f.get('asc'):   # test 7: Ascendant als eigen bron, direct na Zon en Maan
        i_ = next((k for k, (_, p) in enumerate(uit) if p == 'Maan'), 1)
        uit.insert(i_ + 1, (f"Ascendant in {nm(f['asc']['teken'])}", 'Ascendant'))
    if f.get('zuidknoop'):
        uit.insert(3, (f"{nm('Zuidknoop')} in {nm(f['zuidknoop']['teken'])}", 'Zuidknoop'))
    sp = [a.split(' (')[0] for a in f.get('aspecten_alle') or [] if re.search(r' (vierkant|oppositie|square|opposition) ', a)]
    if sp:
        uit.insert(4, (sp[0], None))
    if f.get('levenspad'):
        uit.append((f"{'Life Path' if LANG == 'en' else 'Levenspad'} {f['levenspad']}", None))
    return uit


# (sectie, aantal hoofdbronnen, soort tweede plaatsing). Test 6: 6 secties x 3-4 hoofdbronnen, round robin, zodat een bron in
# hooguit drie secties hoofdbron is (bij 7+ bronnen hooguit twee).
SECTIES = (('schaduw', 3, 'spanning'), ('patroon', 3, 'spanning'), ('talenten', 3, 'harmonisch'), ('praktijken', 4, 'harmonisch'),
           ('ritme', 3, 'harmonisch'), ('gedachten', 4, 'spanning'))


def _bronverdeling_eenvoudig(f):
    """De verdeling van test 6 (round robin over bronnen()), zonder de wensen van test 7: de terugval als de verfijning faalt."""
    b = [n for n, _ in bronnen(f)]
    if not b:
        return {}
    uit, start = {}, 0
    for sectie, n, _ in SECTIES:
        uit[sectie] = [b[(start + i) % len(b)] for i in range(min(n, len(b)))]
        start += n
    return uit


def vaste_bronnen(f):
    """Planeten die al vast in het boek staan als bron buiten de verdeling: prompt 2 en 3 (knopenas, yod of nauwste spanning)."""
    try:
        vrij = f"{f['yod']['a']} {f['yod']['b']} {f['yod']['apex']}" if f.get('yod') else next(
            (a.split(' (')[0] for a in f.get('aspecten_alle') or [] if re.search(r' (vierkant|oppositie|square|opposition) ', a)), '')
    except (KeyError, TypeError):
        vrij = ''
    return Counter(set(PLANEET_RX.findall(nm(vrij) if vrij else '')) | set(PLANEET_RX.findall(vrij)))


def _bronverdeling_verfijnd(f):
    """Round robin plus de wensen van test 7: Zon, Maan en Ascendant (of hun stellium) elk in minstens twee secties, en een
    planeet (ook via een aspect) in hooguit drie secties. Wensen, geen eisen: zijn ze niet tegelijk haalbaar, dan blijft de best
    haalbare verdeling staan. Geen next() zonder standaardwaarde, geen index op een mogelijk lege lijst."""
    bron = bronnen(f)
    b = [n for n, _ in bron]
    uit = _bronverdeling_eenvoudig(f)
    if not uit:
        return {}
    naam_van = {p_: n_ for n_, p_ in bron if p_}
    pl = lambda x: set(PLANEET_RX.findall(x))
    for p_ in ('Zon', 'Maan', 'Ascendant'):
        if p_ == 'Ascendant' and f.get('tijd_onbekend'):
            continue
        d_ = f.get('asc') if p_ == 'Ascendant' else (f.get('planeten') or {}).get(p_)
        t_ = (d_ or {}).get('teken')
        n_ = naam_van.get(p_) or next((x for x in b if t_ and nm(t_) in x and ('planeten' in x or 'planets' in x)), None)
        if not n_:
            continue
        tel = Counter(x for xs in uit.values() for x in xs)
        for sectie, _, _ in SECTIES:
            if sum(n_ in xs for xs in uit.values()) >= 2:
                break
            xs = uit.get(sectie) or []
            if xs and n_ not in xs:
                j = max(range(len(xs)), key=lambda i: tel[xs[i]])
                xs[j] = n_
    beschermd = {naam_van.get(p_) for p_ in ('Zon', 'Maan', 'Ascendant')} - {None}
    seed = vaste_bronnen(f)   # test 10: de vaste promptbronnen (drieluik, knopen, yod/nauwste spanning) tellen mee voor het hele boek
    sl = lambda x: pl(x) or {x}   # een bron zonder planeetnaam (stellium, Levenspad) telt als zichzelf
    for _ in range(60):
        per = Counter(p_ for xs in uit.values() if xs for p_ in set().union(*map(sl, xs))) + seed
        te_veel = [p_ for p_, n in per.items() if n > 3]
        if not te_veel:
            break
        gewijzigd = False
        for p_ in te_veel:
            for sectie in reversed([s_ for s_, _, _ in SECTIES]):
                xs = uit.get(sectie) or []
                j = next((i for i, x in enumerate(xs) if p_ in sl(x) and x not in beschermd), None)
                if j is None:
                    continue
                vol = {q for q, n in per.items() if n >= 3}
                kand = [x for x in b if x not in xs and not sl(x) & vol]
                if not kand:
                    continue
                xs[j] = min(kand, key=lambda x: sum(x in ys for ys in uit.values()))
                gewijzigd = True
                break
            if gewijzigd:
                break
        if not gewijzigd:   # niet tegelijk haalbaar: de best haalbare verdeling blijft staan
            break
    return uit


def bronverdeling(f, log=None):
    """{sectie: [bron, ...]}: de verfijnde verdeling; faalt die onverwacht, dan de eenvoudige van test 6 met een logregel
    (nooit een uitzondering naar de generatie, nooit een halve verdeling)."""
    try:
        return _bronverdeling_verfijnd(f)
    except Exception as e:  # noqa: BLE001
        (log or print)(f'bronverdeling: terugval op de eenvoudige verdeling ({e.__class__.__name__}: {e})')
        try:
            return _bronverdeling_eenvoudig(f)
        except Exception as e2:  # noqa: BLE001
            (log or print)(f'bronverdeling: ook de eenvoudige verdeling faalde ({e2.__class__.__name__}); zonder verdeling verder')
            return {}


ASPECT_WOORD = {'nl': {'conjunct': 'valt samen met', 'sextiel': 'steunt', 'driehoek': 'steunt', 'vierkant': 'schuurt met', 'oppositie': 'staat tegenover'},
                'en': {'conjunct': 'meets', 'sextiel': 'supports', 'driehoek': 'supports', 'vierkant': 'rubs against', 'oppositie': 'is opposite'}}


def het_moment(f):
    """Test 6: de belangrijkste transit van het halfjaar voor "Het moment", deterministisch zoals Elly kiest (een trage planeet
    exact op een hoek of persoonlijk punt: Saturnus op de Ascendant gaat voor Pluto vierkant de eigen Pluto). Gewicht =
    planeet x aspect x punt; alleen exacte transits. Geeft (datum, zin in gewone woorden) of None."""
    pw = {'Pluto': 5, 'Neptunus': 4, 'Uranus': 3, 'Saturnus': 3, 'Chiron': 2, 'Jupiter': 1}
    aw = {'conjunct': 3, 'oppositie': 2, 'vierkant': 2, 'driehoek': 1, 'sextiel': 1}
    tw = {'Zon': 3, 'Maan': 3, 'Ascendant': 3, 'Midhemel': 3, 'Mercurius': 2, 'Venus': 2, 'Mars': 2, 'Noordknoop': 2}
    best = None
    for m in f.get('maanden') or []:
        for t in m.get('transits') or []:
            delen = t.split(' · ')
            if len(delen) < 3 or delen[2].strip() != 'exact':
                continue
            w = delen[1].split()
            if len(w) < 3 or w[0] not in pw or w[1] not in aw:
                continue
            score = pw[w[0]] * aw[w[1]] * tw.get(w[-1], 1)
            if not best or score > best[0]:
                best = (score, delen[0], w[0], w[1], w[-1])
    if not best:
        return None
    _, datum, tp, asp, doel = best
    eigen = doel == tp
    doelw = ('its own place' if LANG == 'en' else 'zijn eigen plek') if eigen else (('your ' if LANG == 'en' else 'je ') + nm(doel))
    return datum, f"{nm(tp)} {ASPECT_WOORD[LANG][asp]} {doelw}"


def bronverdeling_tekst(f):
    bv, br = bronverdeling(f), dict(bronnen(f))
    if not bv:
        return ''
    soort = {s: so for s, _, so in SECTIES}
    reg = ['BRONVERDELING PER SECTIE (elke sectie belicht een ander deel van de kaart, zoals Elly; dit zijn de hoofdbronnen van de sectie, '
           'hooguit twee items per sectie uit dezelfde bron; met "+" een tweede plaatsing die via een passend aspect meedoet: bij talenten, '
           'praktijken en ritme een steunend aspect, bij schaduw, patroon en gedachten een schurend aspect. Noem een tweede plaatsing alleen '
           'als de tekst uitlegt wat het samenspel doet; zonder "+" geen tweede plaatsing):']
    tel = Counter(p for xs in bv.values() for p in set().union(*(set(PLANEET_RX.findall(x)) for x in xs)) if xs) + vaste_bronnen(f)   # test 7/10: hele boek
    for s, xs in bv.items():
        delen = []
        for x in xs:
            pa = partner(f, br[x], soort[s]) if br.get(x) else ''
            nieuw = set(PLANEET_RX.findall(pa)) - set(PLANEET_RX.findall(x))
            in_sectie = set().union(*(set(PLANEET_RX.findall(y)) for y in delen + xs))
            nieuw -= in_sectie
            if pa and all(tel[p] < 3 for p in nieuw):
                tel.update(nieuw)
                delen.append(f'{x} + {pa}')
            else:
                delen.append(x)
        reg.append(f'  {s}: ' + '; '.join(delen))
    return '\n'.join(reg)


def stellium_huizen(f):
    """Test 7: welke planeten van een groep in één teken in welk huis staan (een label met één huis voor allemaal was fout)."""
    if f.get('tijd_onbekend'):
        return ''
    tien, _ = _per_teken(f)
    reg = []
    for t, n in tien.items():
        if n >= 2:
            ps = [p for p in PLANETEN[:10] if (f.get('planeten') or {}).get(p, {}).get('teken') == t]
            huizen = {f['planeten'][p].get('huis') for p in ps}
            if len(huizen) > 1:
                reg.append(f"{nm(t)}: " + ', '.join(f"{nm(p)} {'in the house of' if LANG == 'en' else 'in het huis van'} {f['planeten'][p].get('gebied_kort')}" for p in ps))
    kop = ('PLANETS IN ONE SIGN, DIFFERENT HOUSES (never name one house for the whole group): ' if LANG == 'en' else
           'PLANETEN IN ÉÉN TEKEN, VERSCHILLENDE HUIZEN (noem nooit één huis voor de hele groep): ')
    return (kop + '; '.join(reg)) if reg else ''


def huis_groep_fouten(groepen, f):
    """Een label of zin die meerdere planeten met één levensgebied noemt ("Mercurius, Venus en Mars in Ram, in het huis van
    identiteit en lichaam"), terwijl een van hen in een ander huis staat: dezelfde fout als audit.py "huis klopt niet"."""
    uit = {}
    if f.get('tijd_onbekend'):
        return uit
    kort = {str(v.get('gebied_kort', '')).lower(): v.get('huis') for v in (f.get('planeten') or {}).values() if v.get('gebied_kort')}
    for g, c in groepen.items():
        for pad, t in _teksten(c, ('kern', 'mail')):
            for z in _zinnen(t):
                m = re.search(r'in (?:het huis van|the house of|je levensgebied van|your area of) ([^.,;·]+)', z, re.I)
                if not m:
                    continue
                gebied = next((k for k in kort if k and m.group(1).lower().startswith(k)), None)
                ps = [p for p in PLANETEN[:10] if re.search(rf'\b{nm(p)}\b', z[:m.start()])]
                if not gebied or len(ps) < 2:
                    continue
                fout = [p for p in ps if str(f['planeten'][p].get('gebied_kort', '')).lower() != gebied]
                if fout:
                    uit.setdefault(g, []).append(f'{pad}: "{m.group(0)}" geldt niet voor {", ".join(nm(p) for p in fout)} '
                                                 f'({", ".join(nm(p) + ": " + str(f["planeten"][p].get("gebied_kort")) for p in fout)}); noem het huis per planeet of laat het weg')
    return uit


def telling_tekst(f):
    """De telling per teken uitgeschreven, zodat de AI "N planeten in X" niet zelf telt (audit ving "vier planeten in Ram" bij drie)."""
    tien, _ = _per_teken(f)
    w = lambda n: TELWOORD[n] if n < len(TELWOORD) else str(n)
    if LANG == 'en':
        return ('COUNT IN WORDS (write it exactly like this, one sign at a time, never two signs added together): '
                + '; '.join(f"{w(n)} planet{'s' if n > 1 else ''} in {nm(t)}" for t, n in tien.most_common()) + '; every other sign: no planets.')
    return ('TELLING IN WOORDEN (schrijf het precies zo, per teken apart, nooit twee tekens samengeteld zoals "drie planeten in Vissen en Schorpioen"): '
            + '; '.join(f"{w(n)} {'planeten' if n > 1 else 'planeet'} in {t}" for t, n in tien.most_common()) + '; alle andere tekens: geen planeten.')


def _telfout(groepen, f):
    """Vormcontrole vóór het bouwen: "N planeten in [teken]" tegen de feiten (zelfde regel als audit.py v5.0 #6)."""
    tien, alle = _per_teken(f)
    tk = {nm(t).lower(): t for t in TEKENS_ALLE}
    telw = {x: i for i, x in enumerate(TELWOORD)} | ({'een': 1} if LANG == 'nl' else {})
    rx = re.compile(r'\b(\d+|' + '|'.join(telw) + r') (?:planeten|planets|planeet|planet) (?:staan |stand |are )?in ('
                    + '|'.join(map(re.escape, sorted(tk, key=len, reverse=True))) + r')\b')
    fouten = {}
    for g, c in groepen.items():
        for pad, t in _teksten(c, ('kern',)):
            if pad.startswith('integratie.maanden'):
                continue
            for m in rx.finditer(t.lower()):
                n = int(m.group(1)) if m.group(1).isdigit() else telw[m.group(1)]
                s = tk[m.group(2)]
                if n not in (tien[s], alle[s]):
                    fouten.setdefault(g, []).append(f'{pad}: "{m.group(0)}" klopt niet: in {nm(s)} staan {tien[s]} planeten (zie TELLING IN WOORDEN); '
                                                    'noem elk teken apart met zijn eigen aantal')
    return fouten


def _punt_teken(f, p):
    d = f.get('asc') if p == 'Ascendant' else f.get('mc') if p == 'Midhemel' else f.get('zuidknoop') if p == 'Zuidknoop' else (f.get('planeten') or {}).get(p)
    return (d or {}).get('teken', '?')


def prompt_plaatsingen(f, kern=None):
    """Test 3 (punt 9): per prompt een plaatsing uit de feiten, deterministisch gekozen. 1 drieluik, knopenas, yod of de nauwste
    spanning (volgorde van 2 en 3 zoals FR['prompts_astro']), 4 en 5 de bron van valkuil 1 en 2 uit de kern, 6 de Zuidknoop."""
    zk = f"{nm('Zuidknoop')} in {nm(_punt_teken(f, 'Zuidknoop'))}"
    nk = f"{nm('Noordknoop')} in {nm(_punt_teken(f, 'Noordknoop'))}"
    drie = (f"{nm('Zon')} in {nm(_punt_teken(f, 'Zon'))}, {nm('Maan')} in {nm(_punt_teken(f, 'Maan'))}"
            + ('' if f.get('tijd_onbekend') else f", Ascendant in {nm(_punt_teken(f, 'Ascendant'))}"))
    y = f.get('yod')
    if y:
        vrij = f"{nm(y['a'])} {'and' if LANG == 'en' else 'en'} {nm(y['b'])} {'to' if LANG == 'en' else 'naar'} {nm(y['apex'])} in {nm(_punt_teken(f, y['apex']))} (yod)"
    else:
        sp = [a for a in f.get('aspecten_alle') or [] if re.search(r' (vierkant|oppositie|square|opposition) ', a)]
        vrij = sp[0].split(' (')[0] if sp else drie
    sk = (kern or {}).get('skelet') or {}
    knopen = f"{zk} {'to' if LANG == 'en' else 'naar'} {nk}"
    astro = [drie, vrij, knopen] if LANG == 'en' else [drie, knopen, vrij]
    # test 6: 02 (knopenas), 04, 05 en 06 vier verschillende bronnen. 04 en 05 uit twee valkuilen met een verschillende eerste planeet,
    # niet de knopen (die heeft 02 al); 06 (dramadriehoek) de eerste bron van het patroon, anders de nauwste spanning.
    gebruikt = {'Zuidknoop', 'Noordknoop'}
    val = []
    for x in sk.get('valkuilen', []):
        lab = x['label'].split(' · ')[0]
        knoop = re.search(r'(Zuid|Noord)knoop|(South|North) Node', lab)
        p_ = ('Zuidknoop' if knoop else None) or next(iter(PLANEET_RX.findall(lab)), lab)
        if p_ not in gebruikt and lab not in val:
            val.append(lab); gebruikt.add(p_)
        if len(val) == 2:
            break
    bv = bronverdeling(f).get('patroon') or []
    kand = [x for x in bv if not set(PLANEET_RX.findall(x)) & gebruikt and not re.search(r'(Zuid|Noord)knoop|(South|North) Node', x)] + [vrij, drie]
    zes = next((x for x in kand if x not in val and x != vrij), kand[0])
    for x in [vrij, drie] + [n for n, _ in bronnen(f)]:   # aanvullen als de kern geen twee bruikbare valkuilen gaf
        if len(val) >= 2:
            break
        if x not in val and x != zes and not re.search(r'(Zuid|Noord)knoop|(South|North) Node', x):
            val.append(x)
    return astro + val[:2] + [zes]


# Een AI-zin direct na een vaste zin van het bouwscript mag niet met een verwijswoord beginnen: de lezer weet dan niet waar
# "dat" op slaat (run 5: "Een generatielaag. Jij draagt dat ...", "Pluto deel je ... Bij jou raakt dat vooral ...").
VERWIJS = re.compile(r'^(?:(?:bij jou|voor jou|jij|je|for you|in you|you)\s+(?:\w+\s+){0,2}?)?(dat|dit|het|die|daar|daardoor|daarom|this|that|it|there)\b', re.I)


def verwijs_fouten(groepen, f):
    """Plekken waar het bouwscript een vaste zin vóór AI-tekst zet: generatielaag (planeettabel), retrograde (na de eerste
    zin, als er een generatieplaneet retrograde is) en de yod-alinea in Wat opvalt."""
    uit = {}
    b = groepen.get('B') or {}
    for n in ('Uranus', 'Neptunus', 'Pluto'):
        t = str((b.get('planeten') or {}).get(n, ''))
        rest = t[len(FR['generatie']):].strip() if t.startswith(FR['generatie']) else ''
        if rest and VERWIJS.match(rest):
            uit.setdefault('B', []).append(f'planeten.{n}: na "{FR["generatie"]}" begint de zin met een verwijswoord ("{VERWIJS.match(rest).group(0)}"); '
                                           f'begin met het thema zelf, zoals Elly: "{FR["generatie"]} Vernieuwing in ..., in het gebied van ..."')
    zs = _zinnen(b.get('retrograde') or '')
    if len(zs) > 1 and set(f.get('retrograde') or []) & {'Uranus', 'Neptunus', 'Pluto'} and VERWIJS.match(zs[1]):
        uit.setdefault('B', []).append(f'retrograde: de tweede zin begint met een verwijswoord ("{VERWIJS.match(zs[1]).group(0)}"), maar daar zet het bouwscript '
                                       'de vaste zin over de generatieplaneten tussen; noem de planeten bij naam ("Venus en Saturnus ...")')
    op = b.get('opvalt') or []
    k = next((i for i, x in enumerate(op) if re.search(r'\byod\b', str(x), re.I)), 3 if f.get('yod') and len(op) > 3 else None)
    if f.get('yod') and k is not None and _zinnen(op[k]) and VERWIJS.match(_zinnen(op[k])[0]):
        uit.setdefault('B', []).append(f'opvalt[{k}]: de yod-alinea begint met een verwijswoord ("{VERWIJS.match(_zinnen(op[k])[0]).group(0)}") na de vaste zinnen; '
                                       f'begin met het punt waar de yod naar wijst ("{nm(f["yod"]["apex"])} ...")')
    return uit


# Geen beeld: functiewoorden, voornaamwoorden, hulpwerkwoorden, bijwoorden van tijd/wijze/plaats en algemene woorden (test 6:
# "moment waarop je", "het liefst iets", "naar een nieuw", "voordat iemand iets" waren vals alarm).
GEEN_BEELD = set("""de het een en of maar want dus dan als toen terwijl omdat voordat nadat zodat waar wat wie welk welke die dat dit deze
je jij jou jouw jezelf zelf ik me mij mijn we wij ons onze zij ze hun hen hij hem haar zijn haar iemand niemand iets niets alles elk elke ieder iedere
is ben bent zijn was waren wordt worden werd heeft hebt heb hebben had kan kun kunt kunnen kon mag mogen moet moeten wil wilt willen zal zult zullen
zou zouden laat laten doet doen gaat gaan komt komen staat staan blijft blijven voelt voelen weet weten vind vindt zegt zeggen maakt maken
niet geen wel ook nog al toch weer even soms vaak altijd nooit meteen eerst daarna nu straks later liefst graag echt heel erg zo zoals meer
minder veel weinig wat beetje helemaal vooral juist gewoon eigen ander andere anders iedereen elkaar samen moment momenten keer manier
in op aan van voor naar met bij uit door over onder tussen tegen zonder om tot na binnen buiten vanuit hier daar er waarop waarin
the a an and or but so then when while because before after where what who which that this these those
you your yours yourself i me my we our they them their he him his she her someone something nothing everything each every
is am are was were be been being has have had can could may might must will would shall should let lets do does did go goes going
comes come stays stay feels feel know knows says say makes make not no also still again sometimes often always never first now later
really very more less much many little quite just own other others everyone together moment moments time way
in on at of for to with by from about under between against without into out within inside outside here there""".split())
BEKENDE_BEELDEN = ('steen voor steen', 'stap voor stap', 'vol vuur', 'brick by brick', 'step by step', 'full of fire', 'onder de oppervlakte',
                   'beneath the surface', 'recht op je doel af', 'vaste grond')


def beeld_herhaling(groepen, grens=2, roepnaam=''):
    """Test 5: dezelfde beeldspraak (drie opeenvolgende woorden met minstens twee inhoudswoorden, geen planeet, teken, getalnaam of
    vaste titel) vaker dan `grens` keer in het boek. Geeft {woordgroep: aantal}; prompts, kalender, permissions, kern en mail tellen niet."""
    from datalaag import GEBIED, GEBIED_KORT   # test 7: vaste namen van levensgebieden zijn geen beeld
    vast_gebied = {w for d in (GEBIED, GEBIED_KORT) for t in d[LANG].values() for w in re.findall(r"[a-zà-ÿ']+", t.lower()) if len(w) > 3}
    astro = vast_gebied | {x.lower() for k in PLANETEN + TEKENS_ALLE + ['Ascendant', 'Midhemel', 'Zuidknoop', 'Noordknoop'] for x in [k, nm(k)]} | \
        {'levenspad', 'persoonlijk', 'persoonlijke', 'jaar', 'maand', 'life', 'path', 'personal', 'year', 'month', 'planeten', 'planets', 'element', 'gebied', 'area', 'huis', 'house'}
    tel = Counter()
    geen = GEEN_BEELD | STOP | {roepnaam.lower()}
    for g, c in groepen.items():
        for pad, t in _teksten(c, ('kern', 'mail', 'element', 'bron', 'label', 'plaatsing')):
            if pad.startswith(('integratie.prompts', 'integratie.maanden', 'permissions', 'maanden')):
                continue
            w = re.findall(r"[a-zà-ÿ']+", t.lower())
            for i in range(len(w) - 2):
                d = w[i:i + 3]
                if astro & set(d) or sum(x not in geen and len(x) > 2 for x in d) < 2 or d[0] in geen or d[2] in geen:
                    continue
                tel[' '.join(d)] += 1
    # bekende beelden vanaf 3 keer, andere woordgroepen pas vanaf 4 keer (test 6: liever een gemist beeld dan vals alarm)
    return {k: v for k, v in tel.items() if v > (grens if any(b in k or k in b for b in BEKENDE_BEELDEN) else grens + 1)}


NABIJ_RX = re.compile(r'vlak ?bij|dicht ?bij|naast elkaar|naast je|op je (?:ascendant|midhemel)|samen met je|close to|close together|right next to|next to your|side by side|on your (?:ascendant|midheaven)|together with your', re.I)
NABIJ_ORB = 8   # = audit.py
GEBOORTE_WOORD = {'valt samen met': (0,), 'staat op': (0,), 'steunt': (60, 120), 'werkt mee met': (60, 120), 'schuurt met': (90, 180), 'botst met': (90, 180),
                  'wringt met': (90, 180), 'staat tegenover': (180,), 'meets': (0,), 'supports': (60, 120), 'works with': (60, 120), 'rubs against': (90, 180),
                  'clashes with': (90, 180), 'is opposite': (180,)}   # = audit.py WOORD
TRANSIT_WOORD = [(r'(?<!niet )(?<!verder niet )keert (?:\w+ ){0,3}terug op|terugkeert op|op (?:zijn|haar) eigen plek|return(?:s|ing)? to its own|valt (?:\w+ ){0,2}samen|staat (?:\w+ ){0,2}op (?:je|jouw|zijn)|meets|sits on', ('conjunct',)),
                 (r'staat (?:\w+ ){0,2}tegenover|tegenover|opposite|opposes', ('oppositie',)), (r'steunt|werkt mee|supports|works with', ('sextiel', 'driehoek')),
                 (r'schuurt|botst|wringt|rubs|clash', ('vierkant', 'oppositie'))]


def _lon(f, p):
    """Lengte in graden uit de feiten (teken + graad), Nederlandse of Engelse tekennamen."""
    d = f.get('asc') if p == 'Ascendant' else f.get('mc') if p == 'Midhemel' else f.get('zuidknoop') if p == 'Zuidknoop' else (f.get('planeten') or {}).get(p)
    if not d or not d.get('graad'):
        return None
    t = {nm(x): i for i, x in enumerate(TEKENS_ALLE)} | {x: i for i, x in enumerate(TEKENS_ALLE)}
    m = re.match(r"(\d+)°(\d+)", d['graad'])
    return t.get(d.get('teken')) * 30 + int(m.group(1)) + int(m.group(2)) / 60 if m and d.get('teken') in t else None


def feit_fouten(groepen, f):
    """Test 6: nabijheid ("vlak bij") boven de conjunctie-orb, een aspectwoord dat niet bij de transit van dit halfjaar past, en
    "X valt terug naar Y" tegen de reductie. Zelfde regels als audit.py, maar vóór het bouwen."""
    punten = [p for p in PLANETEN + ['Ascendant', 'Midhemel', 'Zuidknoop'] if _lon(f, p) is not None]
    naam = {**{p: p for p in punten}, **{nm(p): p for p in punten}}
    nrx = re.compile(r'\b(' + '|'.join(map(re.escape, sorted(naam, key=len, reverse=True))) + r')\b')
    mnd = '|'.join(MAAND_RX.split('|'))
    trans = {}
    for m in f.get('maanden') or []:
        for t in m.get('transits') or []:
            d = t.split(' · ')[1].split() if ' · ' in t else []
            if len(d) >= 3:
                trans.setdefault((d[0], d[-1]), set()).add(d[1])
    uit = {}
    for g, c in groepen.items():
        for pad, t in _teksten(c, ('kern', 'mail', 'label', 'bron', 'plaatsing', 'element')):
            if pad.startswith('integratie.maanden'):
                continue
            for z in _zinnen(t):
                zl = z.lower()
                if NABIJ_RX.search(z) and not re.search(r'\b(niet|geen|not)\s+(\w+\s+)?(' + NABIJ_RX.pattern + ')', zl) and not re.search(r'\b(' + mnd + r')\b|maan valt|volle maan|nieuwe maan|transit|diezelfde dag|halfjaar|half year|full moon|new moon', zl):
                    ns = list(dict.fromkeys(naam[x] for x in nrx.findall(z)))
                    doel = re.search(r'(?:vlak ?bij|dicht ?bij|naast|op|samen met|close to|next to|on|together with) (?:je|jouw|your) (' + '|'.join(map(re.escape, naam)) + r')\b', z, re.I)
                    if doel and naam.get(doel.group(1)) in ns:   # "A, B en C vlak bij je X": elk ander punt tegen X
                        X_ = naam[doel.group(1)]
                        af = sorted(((abs((_lon(f, x) - _lon(f, X_) + 180) % 360 - 180), x, X_) for x in ns if x != X_), reverse=True)
                    else:
                        af = sorted((abs((_lon(f, x) - _lon(f, y) + 180) % 360 - 180), x, y) for i, x in enumerate(ns) for y in ns[i + 1:])
                    if af and af[0][0] > NABIJ_ORB:
                        x = af[0][1]
                        wel = [nm(y) for y in punten if y != x and abs((_lon(f, x) - _lon(f, y) + 180) % 360 - 180) <= NABIJ_ORB]
                        uit.setdefault(g, []).append(f'{pad}: "{NABIJ_RX.search(z).group(0)}" klopt niet: {nm(af[0][1])} en {nm(af[0][2])} staan {af[0][0]:.0f}° uit elkaar '
                                                     f'(vlak bij alleen binnen {NABIJ_ORB}°); vlak bij {nm(x)} staat {", ".join(wel) or "geen ander punt"}')
                if trans and re.search(r'\b(transit\w*|' + mnd + r'|halfjaar|half year|terug op|keert)\b', zl):   # kalenderpaden zijn hierboven al overgeslagen
                    tps = list(re.finditer(r'\b(Jupiter|Saturnus|Saturn|Uranus|Neptunus|Neptune|Pluto|Chiron)\b', z))
                    for i_, mt in enumerate(tps):   # test 10: aspectwoord in de eigen deelzin van de transitplaneet (= audit.py)
                        stuk = z[(tps[i_ - 1].end() if i_ else 0):(tps[i_ + 1].start() if i_ + 1 < len(tps) else len(z))]
                        tp = mt.group(1)
                        tn = {'Saturn': 'Saturnus', 'Neptune': 'Neptunus'}.get(tp, tp)
                        eigen = re.search(r'eigen plek|own place|its own|eigen ' + tp + '|own ' + tp, stuk, re.I)
                        nat = [naam[m] for m in re.findall(r'\b(?:je|jouw|your)\s+(?:eigen\s+|own\s+)?(' + '|'.join(map(re.escape, naam)) + r')\b', stuk)]
                        doel = tn if eigen else (nat[0] if nat else None)
                        echt = trans.get((tn, doel), set())
                        if not echt:
                            continue
                        for rx, soort in TRANSIT_WOORD:
                            if re.search(rx, stuk, re.I):
                                if not echt & set(soort):
                                    uit.setdefault(g, []).append(f'{pad}: {nm(tn)} maakt in dit halfjaar een {"/".join(sorted(echt))} met {"zijn eigen plek" if eigen else "je " + nm(doel)}, '
                                                                 f'geen {soort[0]}; gebruik het aspectwoord dat erbij hoort (zie KALENDER)')
                                break
                # geboorteaspect in woorden tegen de hoek (= audit.py WOORD): "steunt" bij sextiel/driehoek, "schuurt" bij vierkant/oppositie
                if not re.search(r'\b(' + mnd + r'|transit\w*|diezelfde dag|that same day|nu|now|dit jaar|this year|halfjaar|half year)\b', zl):
                    for mm in re.finditer(r'\b(' + '|'.join(map(re.escape, sorted(naam, key=len, reverse=True))) + r')\b(?: (?!en\b|and\b)\w+)? ('
                                          + '|'.join(map(re.escape, GEBOORTE_WOORD)) + r')\b(?: (?:ook|bijna|also|nearly|almost))?(?: (?:je|jouw|your))?(?: (?:eigen|own))? ('
                                          + '|'.join(map(re.escape, sorted(naam, key=len, reverse=True))) + r')\b', z):
                        x, w, y = naam[mm.group(1)], mm.group(2), naam[mm.group(3)]
                        if x == y:
                            continue
                        hoek = abs((_lon(f, x) - _lon(f, y) + 180) % 360 - 180)
                        if min(abs(hoek - h) for h in GEBOORTE_WOORD[w]) > 6.05:
                            echt = min(((abs(hoek - h), n) for n, h in (('valt samen met', 0), ('steunt', 60), ('schuurt met', 90), ('steunt', 120), ('staat tegenover', 180))))
                            uit.setdefault(g, []).append(f'{pad}: "{mm.group(0)}" klopt niet: {nm(x)} en {nm(y)} staan {hoek:.0f}° uit elkaar'
                                                         + (f' (dat is "{echt[1]}")' if echt[0] <= 6 else ' (geen aspect)'))
            for mr in re.finditer(r'\b(\d{1,2})\b[^.;:]{0,80}?\b(?:valt terug naar|terugvalt naar|wordt dan|reduces to|falls back to)\s+(?:een\s+|a\s+)?(\d{1,2})\b', t):
                x_, y_ = int(mr.group(1)), int(mr.group(2)); keten = [x_]
                while keten[-1] > 9:
                    keten.append(sum(map(int, str(keten[-1]))))
                if y_ not in keten[1:]:
                    uit.setdefault(g, []).append(f'{pad}: {x_} valt terug naar {keten[-1]}, niet naar {y_} (een meestergetal 11 wordt 2, 22 wordt 4, 33 wordt 6)')
    return uit


def naam_fouten(groepen, f):
    """Test 10: de voornaam alleen als aanspreekvorm ("Sanne, jij ...", "..., Sanne, ...", "Herken je dit, Sanne?", "Sanne: ..." in de
    quote-vorm). Elke andere plek (onderwerp, na een voorzetsel, bezittelijk "Sannes") is derde persoon. Ook de interne kern."""
    R = (f.get('roepnaam') or '').strip()
    if not R:
        return {}
    rx = re.compile(r"\b" + re.escape(R) + r"(?:'?s)?\b")
    uit = {}
    for g, c in groepen.items():
        for pad, t in _teksten(c, ('mail', 'element', 'bron', 'label', 'plaatsing')):
            for z in _zinnen(t):
                for m in rx.finditer(z):
                    voor, na = z[:m.start()], z[m.end():]
                    if m.group(0) == R and (re.search(r'\b(ik ben|i am)\s*$', voor, re.I) or ((not voor.strip() or voor.rstrip()[-1:] in ',;:(—') and (not na.strip() or na.lstrip()[:1] in ',?!.:;'))):
                        continue
                    uit.setdefault(g, []).append(f'{pad}: de voornaam als derde persoon in "{z[:90]}"; gebruik hem alleen als aanspreekvorm ("{R}, jij ...") en schrijf verder in de je-vorm')
                    break
    return uit


GENERATIE_RX = re.compile(r'\b(iedereen|generatie|leeftijdsgenoten|everyone|everybody|generation)\b', re.I)
ADEM_INSTRUCTIE = re.compile(r'\b(tel|tellen|telt|adem\w* (in|uit)|in ?adem\w*|uit ?adem\w*|vasthouden|count\w*|breathe (in|out)|hold)\b', re.I)


def _vaste_vormen(groepen, f):
    """Beoordeling run 2: wat het bouwscript als vaste zin zet, schrijft de AI niet zelf (PJ-slot, ademoefening, generatiezin
    bij retrograde) en "volle/nieuwe maan" met kleine letter midden in de zin."""
    fouten = {}
    c = groepen.get('C') or {}
    for i, x in enumerate((c.get('num') or {}).get('pj') or []):   # NL: de vaste slotzin staat er al; EN: alleen de eerste alinea
        zie = re.findall(r'(?:^|[.!?]\s+)(zie het als|see it as|take it as)\b', x, re.I)
        if zie and (LANG == 'nl' or i > 0):
            fouten.setdefault('C', []).append(f'num.pj[{i}]: geen eigen zin met "{zie[0]}"; '
                                              + ('de vaste slotzin "Zie het als uitnodiging, niet als opdracht." zet het bouwscript erachter'
                                                 if LANG == 'nl' else 'only the first paragraph ends with the invitation sentence'))
    for i, x in enumerate(((c.get('num') or {}).get('pj') or [])[:2]):   # 10d: geen eigen disclaimer naast de vaste slotzinnen
        if LANG == 'nl' and re.search(r'\b(voorspelling|uitnodiging|opdracht|thema om)\b', x, re.I):
            fouten.setdefault('C', []).append(f'num.pj[{i}]: geen eigen disclaimer (thema, voorspelling, uitnodiging, opdracht); de vaste slotzin zet het bouwscript erachter')
    num, mis = (c.get('num') or {}), (f.get('groei') or {}).get('missing') or []
    if num.get('untrained_kop') and mis:   # 10b: één woord per ontbrekend getal ("uiten, zorg en kracht" bij 3, 6, 7, 8 = fout)
        n = len([w for w in re.split(r',\s*|\s+(?:en|and)\s+', num['untrained_kop'].strip()) if w])
        if n != len(mis):
            fouten.setdefault('C', []).append(f'num.untrained_kop: {n} woorden voor {len(mis)} ontbrekende getallen ({", ".join(map(str, mis))}); '
                                              'precies één woord per getal, in dezelfde volgorde')
    a = groepen.get('A') or {}
    tal = a.get('talenten') or []
    if tal:   # 5: verschillende bronnen; hooguit twee kaarten uit hetzelfde teken, geen planeet twee keer
        tk = Counter(t for x in tal for t in {nm(t) for t in TEKENS_ALLE} if re.search(rf'\b{t}\b', x.get('label', '')))
        pl = Counter(p for x in tal for p in {nm(p) for p in PLANETEN} if re.search(rf'\b{p}\b', x.get('label', '')))
        for t, n in tk.items():
            if n > 2:
                fouten.setdefault('A', []).append(f'talenten: {n} kaarten uit {t} (hooguit 2); kies voor de andere een aspect, getal of andere planeet')
        for p_, n in pl.items():
            if n > 1:
                fouten.setdefault('A', []).append(f'talenten: {p_} is de bron van {n} kaarten; elke kaart een eigen bron')
    for g_, pad_, veld in (('A', 'talenten', 'label'), ('E', 'schaduw', 'themas'), ('D', 'integratie.praktijken', 'bron'),
                           ('C', 'ritme.kaarten', 'bron'), ('E', 'gedachten', 'plaatsing')):
        try:
            items = _pad(groepen.get(g_) or {}, pad_)
        except (KeyError, TypeError, IndexError):
            continue
        hoofd = Counter(next(iter(PLANEET_RX.findall(str(x.get(veld, '')))), None) for x in items or [])
        hoofd.pop(None, None)
        for p_, n in hoofd.items():
            if n > 2:
                fouten.setdefault(g_, []).append(f'{pad_}: {n} items met {p_} als eerste bron (hooguit 2); volg de BRONVERDELING PER SECTIE')
    if re.search(r'\b(natale?|natal)\b', json.dumps(groepen, ensure_ascii=False), re.I):   # 5: Elly 0x
        for g_, c_ in groepen.items():
            for pad_, t_ in _teksten(c_, ('kern', 'mail')):
                if re.search(r'\b(natale?|natal)\b', t_, re.I):
                    fouten.setdefault(g_, []).append(f'{pad_}: het woord "natale" (EN "natal"); schrijf "je Venus", zoals Elly')
    mnd_ = (((groepen.get('D') or {}).get('integratie') or {}).get('maanden')) or []
    for k_, m_ in enumerate(mnd_):   # 6: geen jaartal bij de datum vooraan in de kalender
        jt = re.search(r'\b(?:Op|On)\s+\d{1,2}\s+\w+\s+(\d{4})\b|\b(?:On)\s+\w+\s+\d{1,2},?\s+(\d{4})\b', m_.get('transits', ''))
        if jt:
            fouten.setdefault('D', []).append(f'integratie.maanden[{k_}].transits: "{jt.group(0)}": de datum vooraan zonder jaartal (de maandkop noemt het jaar)')
    kar = a.get('karakter') or []
    if kar:   # 8: hooguit twee karaktertrekken uit hetzelfde teken (een stellium of planeten bij de Ascendant zijn één bron)
        asc_t = nm((f.get('asc') or {}).get('teken', '') or '')
        tel_ = Counter()
        for x in kar:
            lab = x.get('label', '')
            tk_ = {nm(t) for t in TEKENS_ALLE if re.search(rf'\b{nm(t)}\b', lab)}
            if not tk_ and re.search(r'\bAscendant\b', lab) and asc_t:
                tk_ = {asc_t}
            tel_.update(tk_)
        for t_, n_ in tel_.items():
            if n_ > 2:
                fouten.setdefault('A', []).append(f'karakter: {n_} karaktertrekken uit {t_} (hooguit 2; planeten in één teken zijn één bron)')
    lidw = {'de', 'het', 'een', 'je', 'jij', 'the', 'a', 'an', 'you', 'your', 'jouw', 'in', 'op', 'als', 'when', 'if'}
    for pad_ in ('karakter', 'valkuilen', 'talenten'):   # 11/test 10: openers variëren; lidwoorden en je/jij zijn geen betekenisvolle opener
        woorden_ = [re.findall(r"[\wà-ÿ']+", x.get('tekst', '').lower())[:2] for x in a.get(pad_) or []]
        twee = Counter(' '.join(w) for w in woorden_ if len(w) == 2 and w[0] != (f.get('roepnaam') or '').lower())
        inhoud = Counter(w[0] for w in woorden_ if w and w[0] not in lidw and w[0] != (f.get('roepnaam') or '').lower())
        jij = sum(1 for w in woorden_ if w and w[0] in ('jij', 'you'))
        for w_, n_ in list(twee.items()) + list(inhoud.items()) + ([('jij', jij)] if jij > 3 else []):
            if n_ >= 3 and (w_ != 'jij' or n_ > 3):
                fouten.setdefault('A', []).append(f'{pad_}: {n_} kaarten beginnen met "{w_}"; begin zoals Elly ook met de situatie, de plaatsing of een waarneming')
                break
    pk = (groepen.get('B') or {}).get('patroonkaarten') or []
    for k_, x in enumerate(pk):   # 10: een retrograde planeet is geen patroon
        if re.search(r'retrograde|achteruit|backwards', x.get('label', '') + ' ' + x.get('titel', ''), re.I):
            fouten.setdefault('B', []).append(f'patroonkaarten[{k_}]: een retrograde planeet is geen patroon; kies het stellium, de yod of de nauwste spanning')
    pr_ = (((groepen.get('D') or {}).get('integratie') or {}).get('prompts')) or []
    for k_, x in enumerate(pr_):   # 9: titel en tekst dezelfde bron
        on = set(PLANEET_RX.findall(x.get('onderwerp', '')))
        if on and not on & set(PLANEET_RX.findall(x.get('tekst', ''))):
            fouten.setdefault('D', []).append(f'integratie.prompts[{k_}]: het onderwerp noemt {", ".join(sorted(on))}, de tekst niet; titel en tekst gaan over dezelfde bron')
    tit = [x.get('titel', '') for x in (a.get('karakter') or []) + (a.get('valkuilen') or [])]
    if sum(bool(re.match(r'(eerst|first)\b.*\b(dan|then)\b', t, re.I)) for t in tit) > 1:   # 6: zelfde vorm
        fouten.setdefault('A', []).append('karakter/valkuilen: de vorm "Eerst X, dan Y" staat er meer dan één keer; geef elke titel een eigen vorm')
    pr = (((groepen.get('D') or {}).get('integratie') or {}).get('prompts')) or []
    try:
        verplichte = prompt_plaatsingen(f)
    except (KeyError, TypeError):   # onvolledige feiten (zelftest): deze controle overslaan, nooit vallen
        verplichte = []
    for i, verplicht in enumerate(verplichte):   # 9: per prompt de plaatsing (4 en 5 hangen van de kern af: niet hier)
        if i in (3, 4) or i >= len(pr) or '?' in verplicht:
            continue
        hoofd = re.findall(r'[A-ZÀ-Ý][\wà-ÿ]+', verplicht.split(' (')[0])[:1]
        if hoofd and hoofd[0] not in pr[i].get('tekst', ''):
            fouten.setdefault('D', []).append(f'integratie.prompts[{i}].tekst: noem de plaatsing "{verplicht}" (zie PLAATSING PER PROMPT)')
    mnd = (((groepen.get('D') or {}).get('integratie') or {}).get('maanden')) or []
    dk = sum(len(re.findall(r'(?:^|[.!?]\s+)(Dit kan|This can|This may)\b', m.get('transits', ''))) for m in mnd)
    if dk > 3:   # 7: variatie in de betekeniszin
        fouten.setdefault('D', []).append(f'integratie.maanden: {dk} betekeniszinnen beginnen met "Dit kan" (hooguit 3); wissel af met mag, zou, misschien, nodigt')
    for k, m in enumerate(mnd):
        zs = _zinnen(m.get('transits', ''))
        datums = [DATUM_RX.match(re.sub(r'^(Op|On)\s+', '', z)) for z in zs]
        vorige = None
        for z, d in zip(zs, datums):
            if d and vorige and d.group(0).lower() == vorige:
                fouten.setdefault('D', []).append(f'integratie.maanden[{k}].transits: twee transits na elkaar op {d.group(0)}; begin de tweede met "Diezelfde dag"')
            vorige = d.group(0).lower() if d else vorige
    for k, m in enumerate(mnd):
        for z in betekenis_fout(m.get('transits', '')):
            fouten.setdefault('D', []).append(f'integratie.maanden[{k}].transits: transit zonder korte betekenis-zin erbij in "{z[:110]}"')
    b = groepen.get('B') or {}
    punt_rx = re.compile(r'\b(' + '|'.join(sorted({nm(p) for p in PLANETEN + ['Ascendant', 'Midhemel', 'Zuidknoop']}, key=len, reverse=True)) + r')\b')
    asp_rx = re.compile(r'\b(steunt|steunen|schuurt|schuren|staat tegenover|staan tegenover|valt samen|vallen samen|supports?|rubs? against|opposes?|stands? opposite|meets?)\b', re.I)
    for k, x in enumerate(b.get('opvalt') or []):   # 5: een aspect in Wat opvalt noemt beide punten
        for z in _zinnen(x):
            if asp_rx.search(z) and len(set(punt_rx.findall(z))) < 2 and not re.search(r'\byod\b', z, re.I):
                fouten.setdefault('B', []).append(f'opvalt[{k}]: een aspect zonder de twee planeten bij naam in "{z[:100]}"; noem beide planeten uit ASPECTEN bij naam')
    for z in _zinnen(b.get('retrograde') or ''):   # test 10: "Ook Saturnus keerde die dag naar binnen" (Saturnus: zes dagen eerder stationair)
        tijd_ = re.search(r'\b(die dag|op die dag|diezelfde dag|precies toen|op dat moment|that (same )?day|on that day|right then)\b', z, re.I)
        ps_ = [p_ for p_ in (f.get('retrograde') or []) if re.search(rf'\b{nm(p_)}\b', z)] or list(f.get('retrograde') or [])
        if tijd_ and any(((f.get('retro_sinds') or {}).get(p_) is None or (f.get('retro_sinds') or {}).get(p_) > 1) for p_ in ps_):
            fouten.setdefault('B', []).append(f'retrograde: "{tijd_.group(0)}" klopt niet; de planeten liepen rond die tijd al achteruit (zie RETROGRADE)')
    if GENERATIE_RX.search(b.get('retrograde') or ''):
        fouten.setdefault('B', []).append('retrograde: zeg niet zelf dat het voor iedereen of je generatie gold; die vaste zin zet het bouwscript erachter')
    d = (groepen.get('D') or {}).get('integratie') or {}
    adem = (d.get('adem') or {}).get('tekst', '')
    if re.match(r'(Merk je dat|Do you notice)\b', adem):
        fouten.setdefault('D', []).append('integratie.adem.tekst: begin niet met "Merk je dat" (EN "Do you notice that"); dat zet het bouwscript ervoor, jij schrijft de bijzin')
    if LANG == 'nl' and adem and not re.match(r'(je|jij|jouw|het|er|alles|iets|niets|je\s+\w+)\b', adem, re.I):
        fouten.setdefault('D', []).append('integratie.adem.tekst: de bijzin begint met het onderwerp ("je ...", "het ..."): "Merk je dat " + jouw tekst moet een goede zin zijn')
    # alleen het betrouwbare geval: meervoud als onderwerp ("je gevoelens") met een werkwoord op -t aan het eind van de bijzin
    # ("Merk je dat je gevoelens eerst wegstopt?" mist het onderwerp; goed is "je je gevoelens eerst wegstopt?")
    m = re.match(r"je (gevoelens|gedachten|woorden|emoties|zorgen|plannen)\b(?: \w+){0,4}? (\w{4,}t)\s*[?,]", adem) if LANG == 'nl' else None
    if m and m.group(2) not in ('niet', 'echt', 'eerst', 'meteen', 'licht', 'zacht', 'vast', 'gauw', 'snelst'):
        fouten.setdefault('D', []).append(f'integratie.adem.tekst: "{m.group(0).rstrip("?, ")}" mist een onderwerp bij "{m.group(2)}"; schrijf "je je {m.group(1)} ... {m.group(2)}"')
    if ADEM_INSTRUCTIE.search(adem):
        fouten.setdefault('D', []).append(f'integratie.adem.tekst: geen ademinstructie ("{ADEM_INSTRUCTIE.search(adem).group(0)}"); '
                                          'de oefening met de tellen is vaste tekst, schrijf alleen de persoonlijke opening')
    for g, gc in groepen.items():
        for pad, t in _teksten(gc, ('kern',)):
            m = re.search(r'(?<![.!?:]\s)(?<!^)\b(Volle maan|Nieuwe maan|Full Moon|New Moon)\b', t)
            if m and t.find(m.group(0)) > 0:
                fouten.setdefault(g, []).append(f'{pad}: "{m.group(0)}" met kleine letter ("{m.group(0).lower()}"), zoals in de rest van het boek')
    return fouten


def feiten_tekst(f, intake=None):
    """De FEITEN voor de AI. intake wordt bewust genegeerd (v7.1 §5: geen intake, geen citaten, geen levensfeiten)."""
    onb = f.get('tijd_onbekend')
    regels = [f"KLANT: roepnaam {f['roepnaam']} (de naam waarmee je de lezer aanspreekt) · geboortenaam {f['geboortenaam']}",
              f"Geboren {f['geboortedatum']} om {f['geboortetijd']} in {f['geboorteplaats']} (UTC{f['tz']:+g}) · geboortetijd: {f['tijd_status']}",
              f"Opleveringsmaand: {f['oplevering']}",
              f"Leeftijd bij oplevering: {int(f['oplevering'].split()[-1]) - int(re.findall(r'\d{4}', f['geboortedatum'])[0])} jaar"
              " (kies voorbeelden die bij die leeftijd passen; bij 65+ geen voorbeelden over werk of carrière)", '',
              'PLANETEN (tropisch, Placidus, ware knoop; graad en huis alleen ter controle, nooit in de tekst):']
    for n, p in f['planeten'].items():
        rx = ' (retrograde)' if p['rx'] and n != 'Noordknoop' else ''
        regels.append(f"  {n}: {p['graad']} {p['teken']}{rx}" if onb else f"  {n}: {p['graad']} {p['teken']}, huis {p['huis']} = levensgebied: {p['gebied']} · korte benaming: {p.get('gebied_kort', '')}{rx}")
    ot = f['ondertoon']
    if onb:
        regels.append('  Ascendant, Midhemel en huizen: niet gebruiken (geboortetijd onbekend; ook geen levensgebieden, geen aspecten van de Maan).')
        if f.get('maan_wissel'):
            mw = f['maan_wissel']
            regels.append(f"  Let op: de Maan wisselt die dag om {mw['tijd']} van teken: {mw['tekens'][0]} of {mw['tekens'][1]}. Noem beide, geen duiding op het maanteken alleen.")
        regels.append(f"  Zuidknoop: {f['zuidknoop']['teken']}")
    else:
        regels += [f"  Ascendant: {f['asc']['graad']} {f['asc']['teken']}", f"  Midhemel: {f['mc']['graad']} {f['mc']['teken']}",
                   f"  Zuidknoop: {f['zuidknoop']['graad']} {f['zuidknoop']['teken']}, huis {f['zuidknoop']['huis']} = levensgebied: {f['zuidknoop']['gebied']}"]
    regels += ['', 'ELEMENTEN (tien planeten; status = het woord dat je gebruikt): '
               + ' · '.join(f"{k['element']} {k['aantal']}{' (' + k['status'] + ')' if k['status'] else ''}: {k['wie_v7']}" for k in f['el_kaarten']),
               'ELEMENTEN IN GEWONE WOORDEN (vaste tekst die het bouwscript boven de elementkaarten zet): ' + f['el_lead_v7'],
               'MODALITEITEN (alleen als tempo noemen: beginnen, volhouden, meebewegen): ' + ', '.join(f'{k} {v}' for k, v in f['modaliteiten'].items()),
               'PLANETEN PER TEKEN (tien planeten): ' + ', '.join(f'{t} {n}' for t, n in Counter(f['planeten'][p]['teken'] for p in PLANETEN[:10]).most_common()),
               telling_tekst(f), stellium_huizen(f), bronverdeling_tekst(f),
               ('HET MOMENT (bijzonderheden punt 5, gebruik precies dit aspectwoord; schrijf alleen de betekenis erbij): '
                + ('{} · {}'.format(*het_moment(f)) if het_moment(f) else 'geen grote transit; noem de Persoonlijke Jaren')),
               ('GETALLEN: een meestergetal valt terug op de som van zijn cijfers (11 wordt 2, 22 wordt 4, 33 wordt 6); een getal komt '
                'alleen uit de rekenstappen hierboven, nooit uit een andere som. Zeg nooit dat 11 naar 1 terugvalt.' if LANG == 'nl' else
                'NUMBERS: a master number reduces to the sum of its digits (11 becomes 2, 22 becomes 4, 33 becomes 6); a number only comes '
                'from the steps above. Never say 11 falls back to 1.')]
    if not onb:
        regels.append('PLANETEN PER HUIS: ' + ', '.join(f'huis {k}: {v}' for k, v in sorted(f['huizen_telling'].items(), key=lambda kv: int(kv[0]))))
    def _rs(n):   # test 10: "rond die tijd" retrograde, alleen "net" bij een station binnen een dag; nooit "die dag"
        d = (f.get('retro_sinds') or {}).get(n)
        if d is not None and d <= 1:
            return f"{nm(n)} ({'net retrograde geworden, binnen een dag voor de geboorte' if LANG == 'nl' else 'just turned retrograde, within a day of the birth'})"
        return f"{nm(n)} ({'liep rond die tijd al achteruit' + (f', sinds ongeveer {d} dagen' if d else '') if LANG == 'nl' else 'was already moving backwards around that time' + (f', for about {d} days' if d else '')})"
    regels += ['RETROGRADE: ' + (', '.join(_rs(n) for n in f['retrograde']) or 'geen'),
               'BIJZONDERHEDEN: ' + ('; '.join(f.get('bijzonder') or []) or 'geen')]
    if f.get('ip_bronnen'):
        regels.append('INNER PERMISSIONS PER ELEMENT (bronnen; twee kaarten per element, elk een andere bron): ' + ' · '.join(
            f"{e}: planeten {', '.join(b['planeten']) or 'geen'}; punten {', '.join(b['punten']) or 'geen'}" for e, b in f['ip_bronnen'].items()))
    regels += ['', 'ASPECTEN (orb tot 5°, de nauwste eerst):']
    weg = ('Maan', 'Ascendant', 'Midhemel', 'Moon', 'Midheaven') if onb else ()
    regels += [f"  {a['sleutel']} · orb {a['orb']}" for a in f['aspecten_tabel'] if not any(w in a['sleutel'].split() for w in weg)]
    conj = [a.split(' (')[0] for a in f['aspecten_alle'] if ' conjunct ' in a and not any(w in a.split() for w in weg)]
    regels += ['SAMEN / DICHT BIJ: alleen deze paren mag je "samen", "dicht bij" of "vlak bij" noemen: ' + ('; '.join(conj) or 'geen enkel paar')
               + '. Alle andere verbanden zijn "steunt", "schuurt met" of "staat tegenover".']
    regels += ['ALLE ASPECTEN tot 6° (voor duiding):', '  ' + '; '.join(a for a in f['aspecten_alle'] if not any(w in a.split() for w in weg)), '',
               'VERDIEPING (berekend; de rode draden van deze kaart):'] + [f'  {v}' for v in f.get('verdieping', [])] + ['',
               tijdnoot_tekst(f['tijdnoot']),
               'GEBOORTETIJDNOOT (vaste scripttekst, schrijf je niet zelf): ' + (f.get('geboortetijdnoot_v7') or 'niet nodig'), '',
               'NUMEROLOGIE (Pythagoras):',
               f"  Levenspad {f['levenspad']} ({f['lp_stappen']}) · vaste titel: {f['lp_titel']}",
               '  Ondertoon: ' + (f"meestergetal {ot['getal']} ({ot['naam']}) via {ot['som']}" if ot else 'geen'),
               f"  Geboortedag {f['geboortedag']} ({f['gd_stappen']})",
               f"  Persoonlijk Jaar {f['pj_jaar']}: {f['pj']} ({f['pj_stappen']}) · Persoonlijk Jaar {f['pj2_jaar']}: {f['pj2']} ({f['pj2_stappen']})"]
    regels += [f"  {w.capitalize()} {v['getal']} ({v['stappen']})" for w, v in f['naamgetallen'].items()]
    g = f['groei']
    regels += [f"  Groeigetallen · samengesteld vóór de laatste stap: {g['samengesteld']} · returning numbers: {g['returning'] or 'geen'}",
               f"  Keynote: {g['keynote']} ({g['keynote_count']} keer: {g['letters']}) · letters in de naam: {sum(g['counts'].values())} · "
               f"untrained muscles (ontbrekende cijfers): {g['missing'] or 'geen'} · telling per cijfer: {g['counts']}", '',
               'KALENDER (Persoonlijke Maand = Persoonlijk Jaar + kalendermaand, al berekend; transits en lunaties uit transits.py; reeks = telling 2023 t/m 2030):']
    for k, m in enumerate(f['maanden']):
        regels.append(f"  {m['naam']}: persoonlijke maand {m['pm']} (Persoonlijk Jaar {m['pj']}{', nieuw jaar' if m['nieuw_pj'] else ''})")
        if k == 0 and f.get('leverdag'):   # transits vóór de leverdatum zijn weggefilterd: de tekst gaat over de rest van de maand
            mn = m['naam'].split()[0].lower()
            regels.append(f"    leverdatum {f['leverdag']} {mn}: de kalender telt pas vanaf die dag; wat eerder in {mn} viel, staat hier niet bij. "
                          f"Schrijf over de rest van {mn}.")
        for t, r in zip(m['transits'], m.get('reeksen') or [None] * len(m['transits'])):
            regels.append(f'    transit: {re.sub(r" (?:natale|natal) ", " je ", t)}' + (f' · reeks: {reeks_tekst(r)}' if r else ''))   # test 6: geen "natale"
        regels += [f'    maanfase: {t}'.replace('Volle maan', 'volle maan').replace('Nieuwe maan', 'nieuwe maan') for t in m['maanfasen']]
        if not m['transits'] and not m['maanfasen']:
            regels.append('    (geen transits of lunaties in de uitvoer)')
    if LANG == 'en':   # termen vertalen; de aspectsleutels (identifiers) blijven letterlijk staan
        regels = [r if r.startswith('  ') and ' · orb ' in r else nm(r) for r in regels]
    from datalaag import GEBIED   # huis in de kalender = levensgebied (v7.1 §4.3)
    huis = r'(house|huis) (\d+)'
    regels = [re.sub(huis, lambda m: f"{m.group(0)} = {'area' if LANG == 'en' else 'levensgebied'}: {GEBIED[LANG][int(m.group(2))]}", r)
              if r.lstrip().startswith(('transit:', 'maanfase:', 'moon phase:')) else r for r in regels]
    regels += ['', '=== GEEN INTAKE (v7.1): schrijf alles vanuit kaart en getallen, zonder citaten of levensfeiten ===']
    return '\n'.join(regels)


def reeks_tekst(r):
    """Telling uit datalaag.reeks() als feit voor de kalender."""
    if r['k'] is None:
        return ('bijna exact: komt heel dicht bij en keert om, zonder exact te worden; dit moment hoort NIET bij de exacte momenten en telt niet mee '
                '(noem het nooit "de eerste/tweede van N"). Exacte momenten van deze planeet op dit punt, los hiervan: '
                + (', '.join(r['momenten']) or 'geen'))
    if r['n'] == 1:
        return 'eenmalig in 2023 t/m 2030'
    return f"moment {r['k']} van {r['n']} ({', '.join(r['momenten'])})"


def _wissel_zin(w):
    """Eén berekende wissel (datalaag.geboortetijdnoot) als letterlijke zin; in het Engels de namen via nm()."""
    teken = w['soort'] == 'teken' and w['wat'] != 'Ascendant'   # Elly 12: Maan of Midhemel op een tekengrens
    if LANG == 'en':
        z = f"Born {w['minuten']} minutes {'earlier' if w['richting'] == 'eerder' else 'later'}: "
        z += (f"{nm(w['wat'])} in house {w['naar']} instead of house {w['van']}." if w['soort'] == 'huis' else
              f"{nm(w['wat'])} in {nm(w['naar'])} instead of {nm(w['van'])}." if teken else
              f"Ascendant in {nm(w['naar'])} instead of {nm(w['van'])}, chart ruler {nm(w['chartheerser_naar'])} instead of {nm(w['chartheerser_van'])}.")
        return z
    z = f"Ben je {w['minuten']} minuten {w['richting']} geboren, dan "
    return z + (f"staat {w['wat']} in huis {w['naar']} in plaats van huis {w['van']}." if w['soort'] == 'huis' else
                f"staat {w['wat']} in {w['naar']} in plaats van {w['van']}." if teken else
                f"is je Ascendant {w['naar']} in plaats van {w['van']}, en je chartheerser {w['chartheerser_naar']} in plaats van {w['chartheerser_van']}.")


def tijdnoot_tekst(tn):
    """Regel GEBOORTETIJD voor de feiten, met de wissels letterlijk zoals berekend (plus het levensgebied voor rij 9 van 08)."""
    if tn['zekerheid'] == 'onbekend':
        return 'GEBOORTETIJD: onbekend, de kaart is op 12:00 uur berekend (geen Ascendant, Midhemel en huizen).'
    marge = (f"±{tn['marge_min']} minuten voor huizen, ±{tn['marge_asc_min']} minuten voor het Ascendant-teken"
             if tn['marge_min'] != tn['marge_asc_min'] else f"±{tn['marge_min']} minuten")
    kop = f"GEBOORTETIJD: zekerheid {tn['zekerheid']}, gecontroleerd binnen {marge}. Berekende wissels:"
    zin = lambda w: _wissel_zin(w) + (f" (levensgebied {w['gebied_naar']} in plaats van {w['gebied_van']})" if w.get('gebied_naar') else '')
    return '\n'.join([kop] + ['  ' + zin(w) for w in tn['wissels']] if tn['wissels'] else [kop + ' geen.'])


def _heerser_wankel(f):
    """(van, naar) als de chartheerser binnen de marge wisselt en de geboortetijd ongeveer is (v4.9 D3), anders None."""
    tn = f['tijdnoot']
    for w in tn['wissels']:
        if tn['zekerheid'] == 'ongeveer' and w['soort'] == 'teken' and w.get('chartheerser_van') != w.get('chartheerser_naar'):
            return w['chartheerser_van'], w['chartheerser_naar']


# Velden die de kernzin bewust dragen (vaste opbouw: Voor, "in één zin", de zin om mee te nemen, Tot slot); alle andere velden
# kiezen een eigen beeld. Test 3: met de kernzin als "rode draad" in elke groep stond het beeld in 17 velden.
KERN_DRAGERS = {'A': ['voor'], 'B': ['overzicht.een_zin'], 'E': ['zin_mee', 'tot_slot[0]', 'tot_slot_quote', 'achterkant[0]']}   # achterkant: Elly herhaalt er de kern
GEEN_KERNBEELD = ('alle andere velden kiezen een eigen beeld en eigen woorden, uit hun eigen plaatsing of getal: herhaal het beeld van de kernzin '
                  'daar niet en neem er geen woordgroep van vier woorden uit over (de controle keurt dat af).')


def opdracht(groep, f, kern=None):
    # onbekende tijd: 12:00 is alleen de rekentijd; in prompt 01 zou een chatbot er alsnog huizen mee uitrekenen
    tijd = ('time of birth unknown' if LANG == 'en' else 'geboortetijd onbekend') if f.get('tijd_onbekend') else f['geboortetijd']
    vals = dict(FR, R=f['roepnaam'], geboortedatum=f['geboortedatum'], geboortetijd=tijd, geboorteplaats=f['geboorteplaats'],
                een_zin=FR['een_zin'].format(R=f['roepnaam']), ik_ben=FR['ik_ben'].format(R=f['roepnaam']), samengevat=FR['samengevat'].format(R=f['roepnaam']),
                shift1=FR['shifts'][0], shift2=FR['shifts'][1], shift3=FR['shifts'][2],
                **{k: ', '.join(FR[k]) for k in ('ritme', 'tikkun', 'gaven', 'rijen', 'bronnen')},
                naam_pre=' / '.join(f'"{x}"' for x in FR['naam_pre']), yod_zin=YOD_ZIN[yod_soort(f.get('verdieping'))])
    if groep in B_DELEN:   # A1/A2/B1/B2: de kopregel van de groep plus alleen de eigen velden
        kop, *regels = OPDRACHT[groep[0]].split('\n- ')
        eigen = [r for r in regels if re.match(r'(' + '|'.join(B_DELEN[groep]) + r')\b', r)]
        tekst = ('\n- '.join([kop + f' (deel {groep[1]} van 2: alleen de velden hieronder; de rest schrijft een andere aanroep tegelijk)'] + eigen)).format(**vals)
    else:
        tekst = OPDRACHT[groep].format(**vals)
    if f.get('tijd_onbekend'):
        tekst += ('\n- GEBOORTETIJD ONBEKEND (sectie 17 regel 17): geen Ascendant, geen huizen, geen levensgebieden, de kernzin zonder Ascendant. '
                  'Labels en bronnen noemen alleen planeet in teken. Velden die over de Ascendant of de Midhemel gaan, vul je met de Zon of laat je leeg waar dat staat.')
    hw = _heerser_wankel(f) if groep in ('K', 'A', 'A1', 'A2', 'B', 'B1', 'B2') else None
    if hw:   # v4.9 D3: bij een geboortetijd "ongeveer" mag dit niet alleen op de chartheerser rusten
        tekst += (f"\n- LET OP (geboortetijd bij benadering): de chartheerser is {hw[0]}, maar kan ook {hw[1]} zijn. "
                  + ('Laat de karakterstukken' if groep in ('K', 'A') else 'Laat de Tikkun')
                  + f" niet alleen op {hw[0]} als chartheerser rusten: onderbouw ze ook met plaatsingen die niet van de geboortetijd afhangen.")
    if kern and groep in ('A', 'A1') and kern.get('skelet'):   # A houdt de kern letterlijk aan (vormcontrole controleert dat)
        sk = kern['skelet']
        rij = lambda xs: '\n'.join(f"  {i + 1}. titel: {x['titel']} · label: {x['label']}" for i, x in enumerate(xs))
        tekst += (f"\n\nVASTGESTELD IN DE KERN (de andere groepen bouwen hierop). Neem titel en label van karakter en valkuilen letterlijk over, "
                  f"in deze volgorde, en schrijf er de tekst bij; valkuilen_pull letterlijk (tenzij een HERSTEL-melding hieronder juist dat veld afkeurt). "
                  f"Kernzin en groeizin zijn achtergrond: alleen voor gebruikt hun beeld; {GEEN_KERNBEELD}\nKernzin: {kern['kernzin']}\nGroeizin: {kern['groeizin']}\n"
                  f"Karakter:\n{rij(sk['karakter'])}\nValkuilen:\n{rij(sk['valkuilen'])}\nvalkuilen_pull: {sk['valkuilen_pull']}")
    thema = kern.get('thema') or f"{kern.get('kernzin', '')} / {kern.get('groeizin', '')}" if kern else ''
    kgroep = {'B2': 'B', 'A2': 'A'}.get(groep, groep)   # B2 draagt overzicht.een_zin, A2 voor
    if kern and groep == 'A2':   # voor draagt de kern- en groeizin
        tekst += f"\n\nKERN (voor draagt de kern- en groeizin, in eigen woorden; {GEEN_KERNBEELD})\nKernzin: {kern['kernzin']}\nGroeizin: {kern['groeizin']}"
    if kern and kgroep in KERN_DRAGERS and kgroep != 'A':   # B en E: het thema voor hun dragende velden, niet de zinnen zelf
        tekst += (f"\n\nTHEMA VAN DIT BOEK (in eigen woorden, niet citeren). Alleen {' en '.join(KERN_DRAGERS[kgroep])} "
                  f"{'draagt' if len(KERN_DRAGERS[kgroep]) == 1 else 'dragen'} dit thema, elk met eigen woorden en een eigen invalshoek; {GEEN_KERNBEELD}\nThema: {thema}")
    elif kern and groep in ('B1', 'C', 'D'):
        tekst += f"\n\nTHEMA: de rode draad van dit boek staat al elders; {GEEN_KERNBEELD}"
    if kern and kern.get('profiel') and groep == 'C':   # test 10: de getallen kleuren het profiel, ze spreken het niet tegen
        tekst += ("\n\nKADER VOOR DE GETALLEN: het profiel hieronder staat vast. Levenspad, Persoonlijk Jaar en naamgetallen kleuren het, "
                  "ze spreken het nooit tegen (staat er in het profiel \"eerst springen\", schrijf dan niet \"je bent niet de snelste starter\").")
    if kern and kern.get('profiel') and groep in ('C', 'D', 'E'):   # vastgesteld in de kern; alles hier sluit erop aan
        tekst += "\n\nPROFIEL (vastgesteld in de kern, als feit; prompts, reflectievragen, gedachten, schaduw en ankers spreken dit niet tegen):\n" + kern['profiel']
    if groep == 'D':   # 9: per prompt de plaatsing, deterministisch gekozen
        tekst += '\n\nPLAATSING PER PROMPT (verplicht, noem deze letterlijk in die prompt):\n' + '\n'.join(
            f'- prompt {i + 1}: {p}' for i, p in enumerate(prompt_plaatsingen(f, kern)))
    return tekst


def profiel(a):
    """Karakter en valkuilen uit groep A als feit voor C, D en E (prompts, reflectievragen, gedachten sluiten erop aan)."""
    r = lambda xs: '; '.join(f"{x.get('titel')} ({x.get('label')})" for x in xs or [])
    return f"Karakter in balans: {r(a.get('karakter'))}\nValkuilen uit balans: {r(a.get('valkuilen'))}\nKern van de valkuilen: {a.get('valkuilen_pull', '')}"


# Effort per aanroep: K, A t/m E en patch. BLUEPRINT_EFFORT="D=high,patch=low" past er één aan;
# BLUEPRINT_EFFORT=oud = het gedrag van vóór dec 2026 (alles high, afgekeurde groepen helemaal opnieuw).
EFFORT = dict(K='high', A='high', B='high', C='high', D='medium', E='medium', F='medium', patch='medium')   # B1 en B2 lopen op EFFORT['B']
_E = os.environ.get('BLUEPRINT_EFFORT', '').strip()
HEEL_OPNIEUW = _E == 'oud'
if HEEL_OPNIEUW:
    EFFORT = {k: 'high' for k in EFFORT}
elif _E:
    EFFORT.update(dict(x.split('=', 1) for x in _E.replace(' ', '').split(',') if '=' in x))
LAGER = {'max': 'xhigh', 'xhigh': 'high', 'high': 'medium', 'medium': 'low'}


# Geen prompt-cache. Het JSON-schema zit in het gecachte voorvoegsel (test 3: geschreven tokens stegen mee met de schemagrootte)
# en elke aanroep heeft een eigen schema, dus er wordt vrijwel nooit gelezen. Run 3: 11 aanroepen schreven samen 224k tokens
# (1,25x de invoerprijs) en lazen 0; zonder cache is dat ongeveer $0,11 per run goedkoper. De tokenlog per aanroep blijft.
TOTAAL, _LOCK = Counter(), threading.Lock()
# Grootste schema dat de API in run 2 accepteerde (groep B, NL en EN): geen schema mag groter of dieper zijn.
MAX_SCHEMA = dict(eigenschappen=35, enums=1, anyOf=0, diepte=5, tekens=2009)


def schema_maat(s, d=1):
    """{eigenschappen, enums, anyOf, diepte, tekens} van een JSON-schema."""
    m = dict(eigenschappen=len(s.get('properties', {})), enums=int('enum' in s),
             anyOf=sum(len(s.get(k, [])) for k in ('anyOf', 'oneOf', 'allOf')), diepte=d, tekens=len(json.dumps(s)))
    for c in list(s.get('properties', {}).values()) + ([s['items']] if 'items' in s else []) + s.get('anyOf', []):
        k = schema_maat(c, d + 1)
        for x in ('eigenschappen', 'enums', 'anyOf'):
            m[x] += k[x]
        m['diepte'] = max(m['diepte'], k['diepte'])
    return m


def past_maat(s):
    m = schema_maat(s)
    return all(m[k] <= v for k, v in MAX_SCHEMA.items())


def _verzoek(sch, feiten, tekst, effort):
    return dict(model=MODEL, max_tokens=64000,
                system=[{'type': 'text', 'text': SYSTEEM}],
                messages=[{'role': 'user', 'content': [{'type': 'text', 'text': feiten}, {'type': 'text', 'text': tekst}]}],
                output_config={'effort': effort, 'format': {'type': 'json_schema', 'schema': sch}},
                betas=['server-side-fallback-2026-07-01'], extra_body={'fallbacks': 'default'})


def tokenregel():
    """Eindregel per run: aanroepen en tokens (invoer = niet uit de cache)."""
    t = TOTAAL
    return (f"schrijflaag totaal: {t['aanroepen']} aanroepen · invoer {t['invoer']} · cache gelezen {t['gelezen']} · "
            f"cache geschreven {t['geschreven']} · uitvoer {t['uitvoer']}")


class Afgekapt(RuntimeError):
    """Antwoord eindigde op max_tokens (denkwerk telt mee in de 64k): nooit stil op dezelfde manier opnieuw."""


def _call(client, groep, f, feiten, kern=None, effort='high', extra=None, log=print, sch=None):
    """Eén aanroep. groep = K, A t/m E of 'patch:<G>'; extra = herstelopdracht; sch = eigen schema (patch), anders schema(groep)."""
    g = groep.split(':')[-1]
    sch = sch or api_schema(g, f)
    tekst = opdracht(g, f, kern) + (('\n\n' + extra) if extra else '')
    import anthropic, time
    t0 = time.time()
    for poging in range(5):   # de SDK herhaalt geen fout die midden in een stream komt (api_error/overloaded) → zelf doen
        try:
            with client.beta.messages.stream(**_verzoek(sch, feiten, tekst, effort)) as stream:
                msg = stream.get_final_message()
            break
        except (anthropic.APIConnectionError, anthropic.APIStatusError) as e:
            status = getattr(e, 'status_code', None)
            if poging >= 3 or (status is not None and 400 <= status < 500 and status not in (408, 409, 429)):
                raise
            log(f'schrijflaag {groep}: API-fout ({e.__class__.__name__} {status}), poging {poging + 2} over {30 * (poging + 1)}s')
            time.sleep(30 * (poging + 1))
    u = msg.usage
    tel = dict(aanroepen=1, invoer=u.input_tokens or 0, gelezen=u.cache_read_input_tokens or 0,
               geschreven=getattr(u, 'cache_creation_input_tokens', 0) or 0, uitvoer=u.output_tokens or 0)
    with _LOCK:
        TOTAAL.update(tel)
    log(f"schrijflaag {groep} ({effort}, {time.time() - t0:.0f}s, {msg.stop_reason}): in {tel['invoer']} (cache gelezen {tel['gelezen']}, "
        f"cache geschreven {tel['geschreven']}) · uit {tel['uitvoer']}")
    if msg.stop_reason == 'refusal':
        raise RuntimeError(f'schrijflaag {groep}: geweigerd ({getattr(msg, "stop_details", None)})')
    if msg.stop_reason == 'max_tokens':
        raise Afgekapt(f'schrijflaag {groep}: afgekapt op max_tokens bij effort {effort} (uit {u.output_tokens} tokens)')
    return json.loads(''.join(b.text for b in msg.content if b.type == 'text')), u


def _schrijf_een(client, groep, f, feiten, kern, effort, extra=None, log=print, sch=None):
    """Afgekapt = fout: één keer opnieuw op een lagere effort (gelogd), daarna niet meer."""
    try:
        return _call(client, groep, f, feiten, kern, effort, extra, log, sch)
    except Afgekapt as e:
        if effort not in LAGER:
            raise
        log(f'{e}; één keer opnieuw met effort {LAGER[effort]}')
        return _call(client, groep, f, feiten, kern, LAGER[effort], extra, log, sch)


# ---------- herschrijfronde: alleen de afgekeurde velden ----------
def _tokens(pad):
    return [int(t[1:-1]) if t.startswith('[') else t for t in re.findall(r'\[\d+\]|[^.\[\]]+', pad)]


def _haal(d, pad):
    for t in _tokens(pad) if isinstance(pad, str) else pad:
        d = d[t]
    return d


def _subschema(s, pad):
    for t in _tokens(pad):
        s = s['items'] if isinstance(t, int) else s['properties'][t]
    return s


def _past(s, v):
    """Klopt v met het JSON-schema s (object/array/string/enum, zoals in schema())?"""
    if s.get('type') == 'object':
        return isinstance(v, dict) and set(v) == set(s['properties']) and all(_past(s['properties'][k], v[k]) for k in v)
    if s.get('type') == 'array':
        return isinstance(v, list) and all(_past(s['items'], x) for x in v)
    return isinstance(v, str) and ('enum' not in s or v in s['enum'])


# = worker.CLAIMS (audit.py, RONDE 3): meldingen zonder citaat; het veld volgt uit waar het woord staat
AUDIT_CLAIMS = {'zeldzaam/uniek': r'\b(zeldzaam|zeldzame|uniek|rare|unique)\b', 'causaal': r'verklaart waarom|bewijst|is de reden dat|zorgt ervoor dat|explains why|proves that|is the reason that|ensures that',
                'medisch': r'\b(diagnose|ziekte|stoornis|diagnosis|disease|disorder|illness)\b', 'em-dash': r'—', 'u/uw': r'\b(uw|U)\b [a-zà-ÿ]', 'Szinn': r'\bSzinn\b'}


def paden_voor(melding, c):
    """Welke velden van groep c horen bij deze melding: het pad vooraan ("karakter[2].tekst: ..."), anders de velden waarin
    een geciteerd stuk ("...") of een em-dash staat. Leeg = niet toe te wijzen (dan de hele groep opnieuw)."""
    m = re.match(r'^([A-Za-z_][A-Za-z0-9_]*(?:\[\d+\])?(?:\.[A-Za-z_][A-Za-z0-9_]*(?:\[\d+\])?)*)', melding)
    if m:
        pad = m.group(1)
        if re.fullmatch(r'integratie\.maanden\[\d+\]', pad) and re.search(r'transit|maan|moon|datum|date', melding[m.end():], re.I):
            pad += '.transits'   # test 3: hele maandkaart (titel, vraagt, transits) ging terug voor één ontbrekende transit
        try:
            _haal(c, pad)
            return [pad] if not pad.startswith('kern') else []
        except (KeyError, IndexError, TypeError):
            pass
    norm = lambda t: ' '.join(re.findall(r"[a-zà-ÿ0-9']+", t.lower()))
    claim = next((rx for lab, rx in AUDIT_CLAIMS.items() if melding.startswith(lab)), None)
    if claim:   # test 8: audit-meldingen zonder citaat ("zeldzaam/uniek: 2×"): de velden waar het woord staat
        return [pad for pad, t in _teksten(c, ('kern',)) if re.search(claim, t, re.I)][:12]
    stukken = [' '.join(norm(s.rstrip('…')).split()[:8]) for s in re.findall(r'"([^"]{3,})"', melding)]
    uit = []
    for pad, t in _teksten(c, ('kern',)):   # de kern ligt vast na K: nooit een pad daaronder
        nt = f' {norm(t)} '
        if ('—' in melding and '—' in t) or any(s and f' {s} ' in nt for s in stukken):
            uit.append(pad)
    return uit[:12]


def _in_schema(g, pad):
    try:
        _subschema(schema(g), pad)
        return not pad.startswith('kern')
    except (KeyError, IndexError, TypeError):
        return False


def patch_schema(g, paden):
    """Klein schema voor een herschrijving: per gevraagd pad een sleutel v0, v1, ... met het deelschema uit schema(g)."""
    s = schema(g)
    return obj(**{f'v{i}': _subschema(s, p) for i, p in enumerate(paden)})


def pas_patch(c, patch, paden, s):
    """Voegt een patch {v0: waarde, ...} (v_i = paden[i]) samen in een kopie van groep c. Alleen de gevraagde paden, bestaand, met
    het juiste type en de juiste velden volgens schema s. Anders ValueError en niets toegepast."""
    nieuw = json.loads(json.dumps(c))
    if not isinstance(patch, dict) or set(patch) != {f'v{i}' for i in range(len(paden))}:
        raise ValueError(f'patch: verwacht precies de sleutels v0..v{len(paden) - 1}, kreeg {sorted(patch) if isinstance(patch, dict) else type(patch).__name__}')
    for i, pad in enumerate(paden):
        w = patch[f'v{i}']
        try:
            oud, ss = _haal(nieuw, pad), _subschema(s, pad)
        except (KeyError, IndexError, TypeError):
            raise ValueError(f'patch: onbekend pad {pad!r}')
        if type(w) is not type(oud) or not _past(ss, w):
            raise ValueError(f'patch: {pad} heeft het verkeerde type of de verkeerde velden')
        *ouder, laatste = _tokens(pad)
        _haal(nieuw, ouder)[laatste] = w
    return nieuw


HERSTEL_UITLEG = [   # (melding, regel in gewone woorden met een voorbeeld dat wél voldoet)
    (r'zonder korte betekenis-zin|zonder betekeniszin',
     'direct na de zin met de datum volgt een korte betekeniszin met kan, kun, mag, zou of nodigt (EN can, could, may, might, invites). '
     'De transitzin is meestal goed: schrijf vooral de betekeniszin erachter. Voorbeeld: "Op 21 april steunt Jupiter je Ascendant, voor de derde keer. '
     'Je zelfvertrouwen kan dan wat langer blijven hangen."'),
    (r'ontbreekt of de datum klopt niet|items voor|ontbreekt$',
     'elke transit uit de lijst hieronder krijgt een eigen zin met precies die datum, in dezelfde volgorde; voeg nooit twee transits samen.'),
    (r'richtlengte', 'houd je aan de lengte; schrap herhaling, niet de feiten (geen transit weglaten).'),
]


def uitleg(melding):
    return next((u for rx, u in HERSTEL_UITLEG if re.search(rx, melding)), '')


def lengteband(g, pad):
    """Test 7: de richtlengte (LENGTE) van een veld, voor de patch-opdracht (een patch maakte een kaart 57 woorden)."""
    for pat, lo, hi in LENGTE.get(g, []):
        rx = '^' + re.escape(pat).replace(r'\[\]', r'\[\d+\]') + '$'
        if re.match(rx, pad):
            return lo, hi
    return None


def herstel_opdracht(meldingen, c, g, f=None):
    """(extra opdracht, paden) voor de afgekeurde velden van groep g; (None, []) als niets toe te wijzen is of als het
    patch-schema groter zou worden dan de bekende-goede maat (dan de hele groep opnieuw, met het gewone groepsschema)."""
    per, los = {}, []
    for m in meldingen:
        ps = paden_voor(m, c)
        for p in ps:
            per.setdefault(p, []).append(m)
        if not ps:
            los.append(m)
    # een pad onder een ander gevraagd pad valt weg (dat zit er al in); een pad dat niet in het groepsschema staat ook
    paden = [p for p in per if not any(q != p and p.startswith((q + '.', q + '[')) for q in per) and _in_schema(g, p)]
    los += [m for p in per if p not in paden and not any(p.startswith((q + '.', q + '[')) for q in paden) for m in per[p]]
    if not paden or not past_maat(patch_schema(g, paden)):
        return None, []
    regels = [f"- v{i} = {p}\n  melding: {' | '.join(per[p] + [m for q in per if q != p and q.startswith((p + '.', p + '[')) for m in per[q]])}\n"
              + (f"  lengte: {band[0]} tot {band[1]} woorden (houd je hieraan, ook als je iets toevoegt)\n" if (band := lengteband(g, p)) else '')
              + ''.join(f"  regel: {h}\n" for h in dict.fromkeys(uitleg(m) for m in per[p]) if h)
              + (f"  transits van deze maand (elk een eigen zin met precies deze datum, dan een betekeniszin):\n{transit_lijst(f['maanden'][int(mm.group(1))])}\n"
                 if (mm := re.match(r'integratie\.maanden\[(\d+)\]', p)) and f and int(mm.group(1)) < len(f['maanden']) else '')
              + f"  huidige waarde: {json.dumps(_haal(c, p), ensure_ascii=False)}" for i, p in enumerate(paden)]
    if f and any(p.startswith('integratie.maanden') for p in paden):   # de kalenderregels staan in de opdracht van F, niet van D
        regels.append('REGELS VOOR DE KALENDER (uit de opdracht van de kalender):\n' + opdracht('F', f).split('\n', 1)[1])
    tekst = ('HERSTEL. De controle keurde alleen de velden hieronder af; de rest van deze groep blijft staan. '
             'Lever per veld de volledige nieuwe waarde onder de sleutel v0, v1, ... (zie het schema), met dezelfde vorm als de huidige waarde. '
             'Herschrijf de betreffende zinnen vanuit de feiten (niet alleen een woord vervangen), houd je aan de regels van de opdracht '
             'hierboven en laat wat goed is staan.\n' + '\n'.join(regels))
    if los:
        tekst += '\nAlgemene melding over deze groep (houd er in de velden hierboven rekening mee):\n- ' + '\n- '.join(los)
    return tekst, paden


ALLES_OPGEGEVEN = False
POGINGEN = {}   # (groep, pad, melding zonder citaat) -> eerdere waarden van dat veld; leeg bij een nieuwe run (ronde 1)


def _sleutel(g, pad, melding):
    return (g, pad, re.sub(r'"[^"]*"', '""', melding))


def herstel_met_geheugen(meldingen, c, g, f, log=print):
    """herstel_opdracht plus geheugen (test 4: vier keer dezelfde patch op dezelfde melding). Komt een melding op hetzelfde veld
    voor de tweede keer terug, dan één keer escaleren: effort high en de mislukte poging(en) erbij. De derde keer geeft de schrijflaag
    het op voor die melding (logregel; de melding blijft open in het rapport). Geeft (extra, paden, effort); (None, None, None) als
    er voor deze groep niets meer te herschrijven valt."""
    nieuw, escalatie, opgegeven = [], {}, []
    for m in meldingen:
        ps = [p for p in paden_voor(m, c) if _in_schema(g, p)] or ['']
        n = max(len(POGINGEN.get(_sleutel(g, p, m), [])) for p in ps)
        if n >= 2 or (n >= 1 and 'kaarten beginnen met' in m):   # test 10: openers nooit escaleren (één patch, daarna accepteren)
            opgegeven.append(m)
            continue
        if n == 1 and all(p and POGINGEN[_sleutel(g, p, m)][-1] != json.dumps(_haal(c, p), ensure_ascii=False)[:1500] for p in ps):
            # test 9: alleen een label. Veld aangepast en dezelfde melding terug: mogelijk vals alarm, maar we escaleren nog één keer
            # (de patch landt sinds test 8 op één veld, dus dat kost geen herschrijving van een hele groep meer).
            log(f'schrijflaag {g}: vermoedelijk vals alarm (veld aangepast, melding komt terug); toch één escalatie: {m[:160]}')
        nieuw.append(m)
        if n == 1:
            for p in ps:
                escalatie[p] = POGINGEN[_sleutel(g, p, m)]
    for m in [x for x in opgegeven if x]:
        log(f'schrijflaag {g}: geeft het op na twee herschrijvingen (blijft open): {m[:160]}')
    if not nieuw:
        return None, None, None
    extra, paden = herstel_opdracht(nieuw, c, g, f)
    for m in nieuw:
        for p in [p for p in paden_voor(m, c) if _in_schema(g, p)] or ['']:
            POGINGEN.setdefault(_sleutel(g, p, m), []).append(json.dumps(_haal(c, p), ensure_ascii=False)[:1500] if p else '')
    eff = EFFORT['patch']
    if escalatie:
        eff = 'high'
        log(f'schrijflaag {g}: dezelfde melding opnieuw op {", ".join(p or "de groep" for p in escalatie)}; één keer met effort high en de vorige poging erbij')
        if extra:
            extra += '\nLET OP: deze melding kwam terug na een eerdere herschrijving. De vorige poging, die opnieuw werd afgekeurd:\n' + \
                '\n'.join(f'- {p}: {w[-1]}' for p, w in escalatie.items() if p) + '\nPak nu de regel zelf aan in plaats van anders te formuleren.'
    return extra, paden, eff


def kalender_herstel(client, res, f, feiten, kern, log=print):
    """Ontbreekt in een maandkaart van F een item (of mist een datum of betekeniszin), dan gaat precies die maand één keer
    terug naar F, met de transits uit de feiten erbij. Datums staan niet in het schema; ze worden hier afgedwongen."""
    ms = res.get('maanden') or []
    fout = {i: kalender_fouten(m, f['maanden'][i]) for i, m in enumerate(ms) if i < len(f['maanden'])}
    fout = {i: x for i, x in fout.items() if x}
    if not fout:
        return res
    paden = [f'maanden[{i}]' for i in fout]
    extra = ('HERSTEL. Kalender: lever alleen deze maanden opnieuw (sleutels v0, v1, ...), elk met PRECIES één item per transit, in deze volgorde:\n'
             + '\n'.join(f'- v{k} = maand {i + 1} ({f["maanden"][i]["naam"]}): {"; ".join(fout[i])}\n{transit_lijst(f["maanden"][i])}' for k, i in enumerate(fout)))
    log(f'kalender: maand {", ".join(str(i + 1) for i in fout)} terug naar F ({"; ".join(sum(fout.values(), []))[:200]})')
    try:
        p, _ = _schrijf_een(client, 'patch:F', f, feiten, kern, EFFORT['F'], extra, log, patch_schema('F', paden))
        res = pas_patch(res, p, paden, schema('F'))
    except (ValueError, RuntimeError) as e:   # nooit vallen: de vormcontrole meldt wat er nog mist
        log(f'kalender: herstel van F geweigerd ({e})')
    return res


def skelet(a):
    """Titel en label van karakter en valkuilen plus valkuilen_pull: wat de kern vastlegt en A letterlijk overneemt."""
    tl = lambda xs: [{'titel': x.get('titel', ''), 'label': x.get('label', '')} for x in xs or []]
    return {'karakter': tl(a.get('karakter')), 'valkuilen': tl(a.get('valkuilen')), 'valkuilen_pull': a.get('valkuilen_pull', '')}


def schrijf(f, intake=None, groepen=GROEPEN, vorige=None, correcties=None, log=print, client=None):
    """Ronde 1 (geen vorige): eerst de korte kernaanroep K (kern- en groeizin + PROFIEL), daarna A t/m E tegelijk.
    Herschrijfronde (vorige/correcties = {groep: json} / {groep: [meldingen]}): per groep alleen de afgekeurde velden als patch,
    allemaal tegelijk, met de kern uit de vorige ronde; een groep zonder toe te wijzen veld gaat helemaal opnieuw.
    intake wordt niet gebruikt (v7.1 §5)."""
    if client is None:
        import anthropic
        client = anthropic.Anthropic(api_key=os.environ.get('ANTHROPIC_API_KEY') or os.environ.get('CLAUDE_API_KEY'))
    feiten = feiten_tekst(f)
    vorige, correcties, out = vorige or {}, dict(correcties or {}), {}
    if not vorige:
        POGINGEN.clear()
    groepen = list(groepen)
    if vorige.get('F'):   # test 7: kalendermeldingen (audit of vormcontrole over integratie.maanden) gaan naar F, op de betekeniszin
        blijft = []
        for m in correcties.get('D', []):
            if re.match(r'(integratie\.maanden|kalender|calendar)', m) or 'maanden[' in m:
                pad = kalender_pad(m, f, vorige['F']) or 'maanden'
                correcties.setdefault('F', []).append(f'{pad}: {m}')
            else:
                blijft.append(m)
        if correcties.get('F'):
            correcties['D'] = blijft
            if not blijft and 'D' in groepen:
                groepen.remove('D')
            if 'F' not in groepen:
                groepen.append('F')
    a = vorige.get('A') or {}
    if a.get('kern'):
        kern = dict(a['kern'], profiel=profiel(a), skelet=a['kern'].get('skelet') or skelet(a))
    else:
        k, _ = _schrijf_een(client, 'K', f, feiten, None, EFFORT['K'], log=log)
        kern = dict(k['kern'], profiel=profiel(k), skelet=skelet(k))
    taken = {}
    for g in groepen:
        extra, paden = None, []
        if not HEEL_OPNIEUW and g in vorige:
            try:   # een onverwachte melding of een onverwacht pad mag de run nooit laten vallen: dan de hele groep opnieuw
                extra, paden, effort_g = herstel_met_geheugen(correcties.get(g, []), vorige[g], g, f, log)
                if extra is None and paden is None:   # alles opgegeven: deze groep niet meer herschrijven
                    continue
            except Exception as e:  # noqa: BLE001
                log(f'schrijflaag {g}: herstel niet per veld ({e.__class__.__name__}: {e}); hele groep opnieuw')
                extra, paden = None, []
        if g in vorige and not extra and not HEEL_OPNIEUW:
            log(f'schrijflaag {g}: geen veld te vinden bij de meldingen; hele groep opnieuw')
        if extra:
            taken[g] = ('patch', extra, paden, effort_g)
        elif g in vorige:
            taken[g] = ('volledig', 'De controle vond deze problemen in de vorige versie van deze groep:\n- ' + '\n- '.join(correcties.get(g, []))
                        + '\nVorige versie:\n' + json.dumps(vorige[g], ensure_ascii=False)
                        + '\nSchrijf de volledige JSON van deze groep opnieuw met alle correcties en laat de rest zo goed mogelijk staan.', None, EFFORT[g])
        else:
            taken[g] = ('volledig', None, None, EFFORT[g])
    global ALLES_OPGEGEVEN
    ALLES_OPGEGEVEN = bool(vorige) and not taken   # herschrijfronde waarin elke melding al twee keer terugkwam
    if taken.get('D', ('',))[0] == 'volledig' and 'F' not in taken:   # D zonder maanden: de kalender schrijft F, tegelijk
        taken['F'] = ('volledig', taken['D'][1], None, EFFORT['F'])
    for g0, (d1, d2) in DELEN.items():   # A en B in twee aanroepen, tegelijk; samengevoegd tot de vorm van de groep
        if taken.get(g0, ('',))[0] == 'volledig':
            _, ex_, _, eff_ = taken.pop(g0)
            taken[d1], taken[d2] = ('volledig', ex_, None, eff_), ('volledig', ex_, None, eff_)
    with ThreadPoolExecutor(max(1, len(taken))) as ex:
        futs = {g: ex.submit(_schrijf_een, client, ('patch:' + g) if soort == 'patch' else g, f, feiten, kern,
                             eff, extra, log, patch_schema(g, paden) if soort == 'patch' else None)
                for g, (soort, extra, paden, eff) in taken.items()}
        for g, fu in futs.items():
            soort, _, paden, _ = taken[g]
            res, _ = fu.result()
            if g == 'F':   # F blijft F-content; D.maanden wordt hieronder uit F gebouwd
                if soort == 'patch':
                    try:
                        out['F'] = pas_patch(vorige['F'], res, paden, schema('F'))
                    except ValueError as e:
                        log(f'schrijflaag F: patch geweigerd ({e})')
                else:
                    out['F'] = kalender_herstel(client, res, f, feiten, kern, log)
                continue
            if g in ('A2', 'B2'):
                continue
            if g in ('A1', 'B1'):   # A = A1 + A2, B = B1 + B2, in de volgorde van schema()
                res = {k: {**res, **futs[g[0] + '2'].result()[0]}[k] for k in schema(g[0])['properties']}
                soort = taken[g][0]
                g = g[0]
                taken[g] = (soort, None, None, None)
            if g == 'D' and soort == 'volledig':
                res['integratie']['maanden'] = []   # wordt hieronder uit F gevuld
            if soort == 'patch':
                try:
                    out[g] = pas_patch(vorige[g], res, paden, schema(g))
                except ValueError as e:   # geweigerd: de groep blijft zoals hij was, de volgende controle vindt het opnieuw
                    log(f'schrijflaag {g}: patch geweigerd ({e})')
            elif _past(schema(g), res):
                out[g] = res
            else:
                raise RuntimeError(f'schrijflaag {g}: antwoord past niet in het schema')
    if 'F' in out or ('D' in out and vorige.get('F')):   # de kalendertekst altijd uit F + de vaste feitzinnen
        d_ = out.get('D') or json.loads(json.dumps(vorige['D']))
        d_['integratie']['maanden'] = kalender_naar_d(out.get('F') or vorige['F'], f, log)
        out['D'] = d_
    if 'A' in out:   # kern- en groeizin komen uit K (of de vorige ronde); A houdt ze letterlijk aan
        out['A']['kern'] = {'kernzin': kern['kernzin'], 'groeizin': kern['groeizin'],
                            'skelet': skelet(out['A']) if 'A' in vorige else kern['skelet']}   # herschreven titel = nieuw kernstuk
    return out


# ---------- eigen vormcontrole vóór het bouwen (aantallen, vaste vormen, verboden woorden) ----------
AANTAL = {'A': [('karakter', 6), ('valkuilen', 6), ('talenten', 6), ('elementen.kaarten', 4), ('elementen.verdeling', 2), ('introductie', 2)],
          'B': [('opvalt', 5), ('patroonkaarten', 2), ('knopen', 2), ('tikkun', 4), ('overzicht.rijen', 9)],
          'C': [('num.lp', 2), ('num.pj', 2), ('flow.kaarten', 3), ('flow.vragen', 5), ('reflectie', 10), ('ritme.kaarten', 6)],
          'D': [('integratie.gaven', 6), ('integratie.praktijken', 7), ('integratie.prompts', 6), ('integratie.maanden', 6)],
          'E': [('schaduw', 3), ('permissions', 8), ('bijzonderheden.punten', 5), ('tot_slot', 2), ('inspiratie', 8), ('achterkant', 2), ('gedachten', 7)]}


STOP = set("""ander zijn wordt worden heeft hebben kunnen zoals omdat terwijl wanneer waarin welke andere anderen altijd eigen eerst samen tussen zonder
steeds misschien daarna vooral echt jezelf iemand niets alles niemand dingen ergens waardoor waarom zodat ieder iedere elke eigenlijk binnen buiten
about their there these those which would could should because while where other others always first every thing things being yourself without
between something someone nothing everything really often where through still might maybe""".split())


KORT_TEL = set("diep rust mild stil warm trouw zorg deep calm soft kind slow care safe".split())   # korte beeldwoorden die anders door de telling glippen
KALENDER_FORMULE = r"\b(nodigt je uit|dit mag je|je mag nu|invites you|you get to)\b"   # P7: hooguit 3x in de kalender


def _pad(d, pad):
    for k in pad.split('.'):
        d = d[k]
    return d


def _rx(woorden):
    return re.compile(r'\b(' + '|'.join(woorden) + r')\b', re.I)


if LANG == 'en':
    VAKTAAL = re.compile(r'\b(manifestation\w*|polarit\w*|archetyp\w*|transformative\w*|resonat\w*|integrat(e|es|ed|ing)|paradigm\w*|essence|catalyst\w*)\b', re.I)
    TECHNIEK = re.compile(r"\d+\s?°|\d+'|\bhouse \d|\bRx\b|\bretrograde\b|\bconjunct(ion)?s?\b|\bsextiles?\b|\btrines?\b|\boppositions?\b|\borbs?\b|"
                          r"\bPlacidus\b|\bcusps?\b|\bstellium\b|\bmodalit\w+|\b(cardinal|fixed|mutable) signs?\b|\bT-square\b|\bgrand (cross|trine)\b|"
                          r"\bmystic rectangle\b|\b(AC|MC)\b(?! ?\))")
    VOORZICHTIG = _rx(['maybe', 'perhaps', 'may', 'might', 'can', 'often'])
    CLAIM = _rx(['rare', 'unique', 'only you', 'yours alone', 'explains?', 'proves?', 'therefore', 'ensures that', 'is the reason that', 'diagnosis', 'disease', 'disorder', 'illness', r'\d+(?= ?%)', 'Hz'])
    TEKORT = r'(missing|lacks?|lacking|you miss)'
    EL_WOORD = {'vuur': 'fire', 'lucht': 'air', 'water': 'water', 'aarde': 'earth'}
else:
    VAKTAAL = re.compile(r'\b(manifestatie\w*|polariteit\w*|archetypisch\w*|transformatie[fv]\w*|resoner\w*|integreer\w*|integreren|paradigma\w*|essentie|katalysator\w*)\b', re.I)
    TECHNIEK = re.compile(r"\d+\s?°|\d+'|\bhuis \d|\bRx\b|\bretrograde?\b|\bconjun(ct|ctie)s?\b|\bsextiel(en)?\b|\bvierkant(en)?\b|\bdriehoek(en)?\b|"
                          r"\boppositie(s)?\b|\borbs?\b|\bPlacidus\b|\bcusps?\b|\bstellium\b|\bmodaliteit\w*|\bhoofdteken\w*|\b(vaste|veranderlijke) tekens?\b|"
                          r"\bT-kruis\b|\bgroot kruis\b|\bgrote driehoek\b|\bmystieke rechthoek\b|\b(AC|MC)\b(?! ?\))")
    VOORZICHTIG = _rx(['misschien', 'kan', 'mogelijk', 'vaak', 'waarschijnlijk'])
    CLAIM = _rx(['zeldzaam', 'zeldzame', 'uniek', 'unieke', 'alleen jij', 'alleen van jou', 'alleen jou', 'verklaart', 'bewijst', 'daarom', 'zorgt ervoor dat', 'is de reden dat', 'diagnose', 'ziekte',
                 'stoornis', r'\d+(?= ?%)', 'Hz'])
    TEKORT = r'(ontbre\w+|mist|mis je|je mist|bijna niet|nauwelijks)'
    EL_WOORD = {e: e for e in ('vuur', 'lucht', 'water', 'aarde')}
PLANEET_RX = re.compile(r'\b(' + '|'.join(sorted({*PLANETEN, 'Ascendant', *map(nm, PLANETEN)}, key=len, reverse=True)) + r')\b')
MAX_ZIN = 30   # woorden; Elly's eigen tekst (test 5): gemiddeld 20,6, mediaan 18, 80e percentiel ±28, 90e ±36 (incl. tabelresten)
# Velden zonder vormregels voor lopende tekst (kern = alleen intern; prompts en mail mogen langer)
NIET_PROZA = ('kern', 'element', 'bron', 'label', 'plaatsing', 'bijzonder_waarde', 'zuidknoop_label', 'noordknoop_label')
# v7.1 §6.3: uitzonderingen op de telling van voorzichtige woorden
VOORZICHTIG_VRIJ = ('voor', 'tot_slot_quote', 'patroon', 'kracht', 'transits')   # transits: audit.py eist per transit een voorzichtige betekeniszin


def _teksten(d, overslaan=NIET_PROZA, pad=''):
    if isinstance(d, str):
        yield pad, d
    elif isinstance(d, dict):
        for k, v in d.items():
            if k not in overslaan:
                yield from _teksten(v, overslaan, f'{pad}.{k}'.lstrip('.'))
    elif isinstance(d, list):
        for i, v in enumerate(d):
            yield from _teksten(v, overslaan, f'{pad}[{i}]')


def leesbaarheid(c):
    """B1-controle (regel 10): vaktaal en te lange zinnen, met de vindplaats erbij."""
    p = []
    for pad, t in _teksten(c):
        if pad.startswith(('integratie.prompts', 'mail', 'integratie.maanden')):   # kalender: vaste zinnen; het AI-deel toetst kalender_fouten
            continue
        p += [f'{pad}: vaktaal "{w}"; zeg het in gewone woorden' for w in dict.fromkeys(m.group(0) for m in VAKTAAL.finditer(t))]
        for zin in re.split(r'(?<=[.!?])\s+', re.sub(r'\([^)]*\)', '', t)):
            n = len(re.findall(r"[\wà-ÿ']+", zin))
            if n > MAX_ZIN:
                p.append(f'{pad}: zin van {n} woorden ("{zin[:60]}…"); knip op in zinnen van hooguit {MAX_ZIN} woorden')
    return p[:8]


def _ontdaan(d):
    if isinstance(d, str):
        return re.sub(r'["“”]', '', d)
    if isinstance(d, dict):
        return {k: _ontdaan(v) for k, v in d.items()}
    if isinstance(d, list):
        return [_ontdaan(v) for v in d]
    return d


def zonder_aanhalingstekens(groepen):
    """Er is geen intake en dus geen citaat (v7.1 §5): aanhalingstekens halen we zelf weg i.p.v. een dure herschrijfronde.
    Het bouwscript zet ze waar ze horen (de zin van 08)."""
    for g in list(groepen):
        groepen[g] = _ontdaan(groepen[g])


def _woorden(t):
    return len(re.findall(r"[\wÀ-ÿ'’-]+", t))


def _begint(p, pad, tekst, met):
    if not tekst.startswith(met):
        p.append(f'{pad} moet beginnen met "{met}"')


RUIM_YOD = 'wide yod' if LANG == 'en' else 'ruime yod'


def yod_soort(verdieping):
    """'yod', 'ruim' of 'geen' uit de regels van VERDIEPING ("Aspectpatroon: yod: ...", "ruime yod:"; EN "wide yod:")."""
    v = ' '.join(map(str, verdieping or []))
    return 'yod' if re.search(r'(?<!ruime )(?<!wide )\byod:', v) else 'ruim' if re.search(r'\b(ruime|wide) yod:', v) else 'geen'


def _yod_fout(opvalt, verdieping):
    """Elly 12: de yod wordt bij iedereen benoemd. De uitleg (wel of geen yod, wat een yod is) is een vaste zin van het
    bouwscript (szinn_vast.YOD_ZIN); de AI schrijft alleen het persoonlijke deel en alleen als er een (ruime) yod is."""
    t, soort = ' '.join(opvalt), yod_soort(verdieping)
    if soort == 'geen':
        return ['opvalt: je kaart heeft geen yod; noem de yod niet (de vaste zin daarover zet het bouwscript)'] if re.search(r'\byod\b', t, re.I) else []
    if re.search(r'\b(geen|no) yod\b', t, re.I):
        return ['opvalt: je kaart heeft wel een yod (zie VERDIEPING); schrap de zin dat er geen yod is']
    yod = next((x for x in opvalt if re.search(r'\byod\b', x, re.I)), opvalt[3] if len(opvalt) > 3 else '')
    if re.search(r'\b(wijs|wijst|wijzen|wees|wezen|points?|pointing)\b', yod, re.I):   # de vaste zinnen noemen de drie punten al
        return ['opvalt[3]: de yod-alinea noemt zelf waar de yod naar wijst; de vaste zinnen ervoor doen dat al met alle drie de punten. '
                'Schrijf alleen wat het voor deze persoon betekent, zonder "wijzen"']
    return []


def _gebied_fout(permissions, f):
    """Elly 12: een levensgebied in permissions[].uitleg hoort bij de planeet die daar genoemd wordt (bij Lucht stonden ze verwisseld).
    Herkent alleen de vaste benamingen uit de FEITEN (datalaag.GEBIED, per stuk tussen komma's en "en"), en pas bij twee stukken van
    hetzelfde gebied, van een andere planeet in hetzelfde element: liever een gemiste fout dan een valse. Overgeslagen: onbekende
    geboortetijd, Ascendant of Midhemel in de uitleg."""
    if f.get('tijd_onbekend'):
        return []
    tekens = ['Ram', 'Stier', 'Tweelingen', 'Kreeft', 'Leeuw', 'Maagd', 'Weegschaal', 'Schorpioen', 'Boogschutter', 'Steenbok', 'Waterman', 'Vissen']
    element = {nm(t): ['vuur', 'aarde', 'lucht', 'water'][i % 4] for i, t in enumerate(tekens)}
    pl = {p: v for p, v in f['planeten'].items() if v.get('gebied')} | ({'Zuidknoop': f['zuidknoop']} if f['zuidknoop'].get('gebied') else {})
    stuk = {p: {s.strip().lower() for s in re.split(r',| en | and ', v['gebied']) if s.strip()} | ({v['gebied_kort'].lower()} if v.get('gebied_kort') else set())
            for p, v in pl.items()}
    p = []
    for k, x in enumerate(permissions):
        u = x.get('uitleg', '')
        if re.search(rf"\b({nm('Ascendant')}|{nm('Midhemel')})\b", u):
            continue
        genoemd = [q for q in pl if re.search(rf'\b{re.escape(nm(q))}\b', u)]
        if not genoemd:
            continue
        eigen = set().union(*(stuk[q] for q in genoemd))
        for q in pl:
            if q in genoemd or pl[q]['huis'] in {pl[g]['huis'] for g in genoemd} or element.get(pl[q].get('teken')) != x.get('element'):
                continue
            vreemd = [s for s in stuk[q] - eigen if re.search(rf'(?<!\w){re.escape(s)}(?!\w)', u, re.I)]
            if len(vreemd) >= 2 or (pl[q].get('gebied_kort') or '').lower() in [x.lower() for x in vreemd]:
                wie = genoemd[0]
                p.append(f'permissions[{k}].uitleg: "{vreemd[0]}" is het levensgebied van {nm(q)} ({pl[q].get("gebied_kort") or pl[q]["gebied"]}), niet van {nm(wie)}; '
                         f'bij {nm(wie)} hoort "{pl[wie].get("gebied_kort") or pl[wie]["gebied"]}" (zie FEITEN)')
                break
    return p


# v7.1 dec (beoordeling eerste echte generatie): lengte per veld naar Elly's bandbreedte, gecontroleerd met 25% speling
LENGTE = {'A': [('karakter[].tekst', 26, 36), ('valkuilen[].tekst', 22, 34), ('talenten[].tekst', 16, 24), ('introductie[]', 55, 65)],
          'B': [('knopen[]', 70, 95), ('chiron', 85, 105), ('tikkun[].tekst', 55, 80), ('overzicht.een_zin', 32, 45)],
          'C': [('num.lp[0]', 95, 115), ('num.pj[]', 35, 55), ('num.samengevat', 105, 125), ('flow.alinea', 75, 95)],
          'E': [('patroon', 110, 135), ('zin_mee', 35, 50), ('bijzonderheden.punten[].tekst', 30, 50)],
          'D': [('integratie.maanden[].transits', 70, 190), ('integratie.adem.tekst', 12, 28)]}
LENGTE_STIL = (15, 90)   # kalendermaand zonder transits: kort, geen opvulling (beoordeling run 2)
TEKENS_ALLE = ['Ram', 'Stier', 'Tweelingen', 'Kreeft', 'Leeuw', 'Maagd', 'Weegschaal', 'Schorpioen', 'Boogschutter', 'Steenbok', 'Waterman', 'Vissen']
# 7: een plaatsing of getal uit de FEITEN in een AI-prompt ("Zuidknoop in Vissen", "Ram-Zon", "Levenspad 1", "Zielenurge 11")
_PUNT = '|'.join(sorted({nm(x) for x in PLANETEN + ['Ascendant', 'Midhemel', 'Zuidknoop']} | set(PLANETEN + ['Ascendant', 'Midhemel', 'Zuidknoop']), key=len, reverse=True))
_TEKEN = '|'.join(sorted({nm(x) for x in TEKENS_ALLE} | set(TEKENS_ALLE), key=len, reverse=True))
PLAATSING_RX = re.compile(rf"\b({_PUNT})\b[^.?!]{{0,40}}\b({_TEKEN})\b|\b({_TEKEN})-({_PUNT})\b|\b(Levenspad|Life Path|Persoonlijk Jaar|Personal Year|Uitdrukking|Expression|Zielenurge|Soul Urge|Persoonlijkheid|Personality|Geboortedag|Birth Day) \d+"
                          # test 9: een stellium ("drie planeten in Ram") en een aspect in woorden ("Jupiter schuurt met Pluto", "yod naar Chiron")
                          rf"|\b(\w+ planeten|\w+ planets) in ({_TEKEN})\b"
                          rf"|\b({_PUNT})\b (?:\w+ )?(?:steunt|schuurt met|staat tegenover|valt samen met|supports|rubs against|is opposite|meets) (?:(?:je|jouw|mijn|my|your) )?(?:eigen |own )?({_PUNT})\b"
                          rf"|\byod\b[^.?!]{{0,30}}\b({_PUNT})\b")
TELTAAL = re.compile(r'telt niet|apart moment|niet mee(ge)?teld|in de telling|does not count|doesn.t count|separate moment|in the count', re.I)
WOORD_GRENS = 28   # Elly's eigen boeken: "voelt" 33-39, "laten" 28, "gevoel" 25 (A4, hele boek); zie de zelftest


def _lengte(c, pad):
    """'karakter[].tekst' -> [(pad, tekst)] per element; 'num.lp[0]' -> één veld; 'chiron' -> één veld."""
    m = re.match(r'^([\w.]+)\[(\d*)\](?:\.(\w+))?$', pad)
    if not m:
        return [(pad, _pad(c, pad))]
    lijst, i, sub = _pad(c, m.group(1)), m.group(2), m.group(3)
    idx = [int(i)] if i else range(len(lijst))
    return [(f'{m.group(1)}[{k}]' + (f'.{sub}' if sub else ''), lijst[k][sub] if sub else lijst[k]) for k in idx if k < len(lijst)]


def vormcontrole(groepen, f, leesbaar=True):
    """Geeft {groep: [problemen]} terug; leeg = in orde. leesbaar=False slaat de B1-controle, twee voorzichtige woorden per
    alinea en de roepnaamtelling over (die mogen de oplevering niet blokkeren)."""
    R = f['roepnaam']
    fouten = {}
    F_raw = groepen.get('F')
    groepen = {g: c for g, c in groepen.items() if g != 'F'}
    for k, m in enumerate((F_raw or {}).get('maanden') or []):   # test 7: kalender al in ronde 1 tegen de feiten, op de betekeniszin
        if k < len(f.get('maanden') or []):
            for x in kalender_fouten(m, f['maanden'][k]):
                j = re.search(r'betekeniszin (\d+)', x)
                fouten.setdefault('F', []).append(f'maanden[{k}]' + (f'.betekenis[{int(j.group(1)) - 1}]' if j else '') + f': {x}')
    el_aantal = {k['element']: k['aantal'] for k in f['el_kaarten']}
    for g, c in groepen.items():
        p = [f'{pad}: {len(_pad(c, pad))} in plaats van precies {n}' for pad, n in AANTAL[g] if len(_pad(c, pad)) != n]
        if '—' in json.dumps(c, ensure_ascii=False):
            p.append('em-dash (—) gebruikt; herschrijf die zinnen zonder em-dash')
        if leesbaar:
            p += leesbaarheid(c)
        if LANG == 'nl' and re.search(r'\bwellicht\b', json.dumps(c, ensure_ascii=False), re.I):   # Elly gebruikt het nooit
            p.append('het woord "wellicht" gebruikt; schrijf "misschien", "kan" of zeg het zonder voorbehoud')
        if leesbaar:   # 12: lengte per veld naar Elly's bandbreedte (25% speling)
            for pat, lo, hi in LENGTE.get(g, []):
                try:
                    velden = _lengte(c, pat)
                except (KeyError, IndexError, TypeError):
                    continue
                for pad, t in velden:
                    n = _woorden(str(t))
                    mi = re.match(r'integratie\.maanden\[(\d+)\]', pad)
                    lo_, hi_ = LENGTE_STIL if mi and int(mi.group(1)) < len(f['maanden']) and not f['maanden'][int(mi.group(1))]['transits'] else (lo, hi)
                    if mi and int(mi.group(1)) < len(f['maanden']) and f['maanden'][int(mi.group(1))]['transits']:   # test 4: 7 transits = 250 woorden
                        hi_ = max(hi_, 40 + 30 * len(f['maanden'][int(mi.group(1))]['transits']))
                    if not lo_ * 0.75 <= n <= hi_ * 1.25:
                        p.append(f'{pad}: {n} woorden; richtlengte {lo_} tot {hi_}')
        for pad, t in _teksten(c, ('kern',)):   # ook labels en bronnen: geen techniek, geen verboden claims (v7.1 §6.5)
            tech = [m.group(0) for m in TECHNIEK.finditer(t)]
            if tech:
                p.append(f'{pad}: techniektaal "{tech[0]}"; schrijf het in gewone woorden (levensgebied, steunt, schuurt met)')
            claim = [m.group(0) for m in CLAIM.finditer(t)]
            if claim:
                p.append(f'{pad}: verboden woord "{claim[0]}"')
            if LANG == 'nl' and re.search(r'\b(u|uw|U|Uw)\b [a-zà-ÿ]', t):
                p.append(f'{pad}: u/uw gebruikt; schrijf je/jij/jouw')
        for pad, t in _teksten(c):
            if t.count(R) > 1 and not pad.startswith(('integratie.prompts', 'mail')):
                p.append(f'{pad}: de roepnaam staat {t.count(R)} keer in één alinea; hooguit één keer')
            n = len(VOORZICHTIG.findall(t))
            if not pad.split('.')[-1].split('[')[0] in VOORZICHTIG_VRIJ and not pad.startswith('integratie.prompts') and (n > 2 or (leesbaar and n == 2)):
                p.append(f'{pad}: {n} voorzichtige woorden in één alinea; hooguit één, laat de ruimte met een vraag aan het eind')
            for e, w in EL_WOORD.items():   # v7.1 §6.7.3: "ontbreekt" en "mist" alleen bij 0 planeten
                if el_aantal.get(e, 0) > 0 and re.search(rf'\b{w}\b[^\w.:;!?]+(?:\w+[^\w.:;!?]+){{0,3}}{TEKORT}\b|\b{TEKORT}\b[^\w.:;!?]+(?:\w+[^\w.:;!?]+){{0,3}}{w}\b', re.sub(r'\b(geen (enkel )?element ontbreekt|no element is missing)\b', '', t, flags=re.I), re.I):
                    p.append(f'{pad}: {w} heeft {el_aantal[e]} planeet/planeten; schrijf "{"weinig" if el_aantal[e] == 1 else "het minst"}" in plaats van een woord voor tekort')
                    break
        if g == 'A':
            sk = (c.get('kern') or {}).get('skelet')
            if sk:   # A houdt de kern letterlijk aan: C, D en E kregen dit PROFIEL al mee
                for lijst in ('karakter', 'valkuilen'):
                    for i, (x, y) in enumerate(zip(c[lijst], sk[lijst])):
                        p += [f'{lijst}[{i}].{k} moet letterlijk "{y[k]}" zijn (vastgesteld in de kern; groep C, D en E bouwen erop)'
                              for k in ('titel', 'label') if x.get(k, '').strip() != y[k].strip()]
                if c['valkuilen_pull'].strip() != sk['valkuilen_pull'].strip():
                    p.append(f'valkuilen_pull moet letterlijk "{sk["valkuilen_pull"]}" zijn (vastgesteld in de kern)')
            if sorted(k['element'] for k in c['elementen']['kaarten']) != ['aarde', 'lucht', 'vuur', 'water']:
                p.append('elementen.kaarten: elk element precies één keer')
            if not c['voor'].rstrip().endswith(FR['herken_slot']):
                p.append(f'voor moet eindigen op "{FR["herken_slot"]}"')
            if len(c['talenten']) == 6 and c['talenten'][5]['titel'].strip() != FR['gave_titel']:
                p.append(f'talenten[5].titel moet precies "{FR["gave_titel"]}" zijn')
            for pad, t in (('karakter[0].tekst', (c['karakter'] or [{'tekst': ''}])[0]['tekst']), ('introductie[0]', (c['introductie'] or [''])[0]),
                           ('talenten_intro', c['talenten_intro'])):
                _begint(p, pad, t, f'{R}, ')
        if g == 'B':
            _begint(p, 'overzicht.een_zin', c['overzicht']['een_zin'], FR['een_zin'].format(R=R))
            for pad, t in (('opvalt[0]', (c['opvalt'] or [''])[0]), ('knopen[0]', (c['knopen'] or [''])[0]),
                           ('tikkun[0].tekst', (c['tikkun'] or [{'tekst': ''}])[0]['tekst']), ('deel2_quote', c['deel2_quote'])):
                _begint(p, pad, t, f'{R}, ')
            p += _yod_fout(c['opvalt'], f.get('verdieping'))
            if yod_soort(f.get('verdieping')) != 'geen' and not re.search(r'\byod\b', c['overzicht']['bijzonder_waarde'] + ' ' + ' '.join(c['overzicht']['rijen'][7:8]), re.I):
                p.append('overzicht.bijzonder_waarde: je kaart heeft een yod; noem de yod in de rij Bijzonder ("yod naar [planeet]")')
            for n in PLANETEN:   # 6: "Een generatielaag." alleen bij Uranus, Neptunus en Pluto
                if n not in ('Uranus', 'Neptunus', 'Pluto') and c['planeten'][n].lstrip().startswith(FR['generatie']):
                    p.append(f'planeten.{n}: {nm(n)} is geen generatieplaneet; begin niet met "{FR["generatie"]}" (dat is alleen voor Uranus, Neptunus en Pluto)')
            for n, pre in (('Uranus', FR['generatie']), ('Neptunus', FR['generatie']), ('Pluto', FR['generatie']), ('Noordknoop', FR['groeirichting']),
                           ('Chiron', FR['gevoelig'])) + ((('Midhemel', FR['mc']),) if not f.get('tijd_onbekend') else ()):
                _begint(p, f'planeten.{n}', c['planeten'][n], pre)
            if f.get('tijd_onbekend') and (c['planeten']['Ascendant'].strip() or c['planeten']['Midhemel'].strip()):
                p.append('planeten.Ascendant en planeten.Midhemel zijn leeg bij een onbekende geboortetijd')
            if FR['concrete_stap'] not in c['noordknoop_kaart']:
                p.append(f'noordknoop_kaart moet "{FR["concrete_stap"]}" bevatten')
            if len(c['tikkun']) == 4:
                _begint(p, 'tikkun[1].tekst', c['tikkun'][1]['tekst'], FR['herhaling'])
                _begint(p, 'tikkun[2].tekst', c['tikkun'][2]['tekst'], FR['groei'])
            rij = c['overzicht']['rijen']
            if len(rij) == 9:
                if PLANEET_RX.search(rij[4]):
                    p.append(f'overzicht.rijen[4] ({FR["rijen"][4]}) gaat alleen over Levenspad en Persoonlijk Jaar, niet over planeten')
                if re.search(r'Levenspad|Life Path', rij[5]):
                    p.append(f'overzicht.rijen[5] ({FR["rijen"][5]}) gaat over de naamgetallen, niet over het Levenspad')
                if rij[8].strip():
                    p.append('overzicht.rijen[8] (Geboortetijd) moet een lege string zijn: het bouwscript vult die rij')
        if g == 'C':
            for pad, t in (('num.lp[0]', (c['num']['lp'] or [''])[0]), ('num.pj[0]', (c['num']['pj'] or [''])[0]), ('flow.alinea', c['flow']['alinea']),
                           ('ritme.alinea', c['ritme']['alinea']), ('deel3_quote', c['deel3_quote'])):
                _begint(p, pad, t, f'{R}, ')
            _begint(p, 'num.samengevat', c['num']['samengevat'], FR['samengevat'].format(R=R))
            for k, x in enumerate(c['ritme']['kaarten']):   # 11: geen lege bron (ook Seizoen niet)
                if not str(x.get('bron') or '').strip():
                    p.append(f'ritme.kaarten[{k}].bron is leeg; noem de plaatsing of het getal (Seizoen: de Persoonlijke Jaren)')
            mis = [str(n) for n in (f.get('groei') or {}).get('missing') or [] if not re.search(rf'(?<!\d){n}(?!\d)', c['num']['untrained'])]
            if mis:   # 11: elk getal uit de kop komt in de omschrijving terug
                p.append(f'num.untrained: noem elk ontbrekend getal uit de kop, ook {", ".join(mis)}')
            labels = {x.lower() for x in FR['ritme']}
            if any(x['titel'].strip().lower() in labels for x in c['ritme']['kaarten']):
                p.append('ritme.kaarten: titel is een eigen korte kop (bv. "Eerst landen"), niet het label zelf')
        if g == 'D':
            i = c['integratie']
            _begint(p, 'integratie.lagen', i['lagen'], f'{R}, ')
            pr = i['prompts']
            if pr:
                _begint(p, 'integratie.prompts[0].tekst', pr[0]['tekst'], FR['ik_ben'].format(R=R) + ' (')
                p += [f'integratie.prompts[{k}].tekst moet beginnen met "{FR["ik_ben"].format(R=R)}"' for k, x in enumerate(pr)
                      if not x['tekst'].startswith(FR['ik_ben'].format(R=R))]
            for k, x in enumerate(pr):   # 7: zoals Elly noemt elke prompt minstens één plaatsing of getal uit de FEITEN
                if not PLAATSING_RX.search(x['tekst']):
                    try:   # test 9: het voorbeeld is de toegewezen bron van deze prompt, uit de feiten van deze klant
                        bron_ = prompt_plaatsingen(f, (groepen.get('A') or {}).get('kern'))[k]
                    except (IndexError, KeyError, TypeError):
                        bron_ = ''
                    p.append(f'integratie.prompts[{k}].tekst noemt geen plaatsing of getal uit de FEITEN'
                             + (f'; noem de toegewezen bron "{bron_}" (zie PLAATSING PER PROMPT)' if bron_ else '; noem er minstens één uit PLAATSING PER PROMPT'))
            if len(pr) == 6 and not (FR['drama'] in pr[5]['tekst'] and all(s in pr[5]['tekst'] for s in FR['shifts'])):
                p.append(f'integratie.prompts[5] noemt de {FR["drama"]} en de verschuiving naar {", ".join(FR["shifts"])}')
            for k, (m, x) in enumerate(zip(f['maanden'], i['maanden'])):
                t = x['transits']
                for tr in m['transits']:
                    datum = tr.split(' · ')[0]
                    if datum not in t:
                        p.append(f'integratie.maanden[{k}]: de transit van {datum} ontbreekt of de datum klopt niet (precies zoals in de lijst)')
                exact = any('· exact ·' in tr for tr in m['transits'])
                if re.search(r'\bexact\b', t, re.I) and not exact:
                    p.append(f'integratie.maanden[{k}]: "exact" alleen bij een transit met "· exact ·" in de lijst; anders "{FR["dicht"]}"')
                if TELTAAL.search(t):   # 10: geen interne teltaal
                    p.append(f'integratie.maanden[{k}]: interne taal ("{TELTAAL.search(t).group(0)}"); zeg alleen wat de planeet doet, niet hoe er geteld wordt')
                jaren = {m.get('jaar')} - {None} | {int(j) for r in (m.get('reeksen') or []) if r for x in r['momenten'] for j in re.findall(r'\d{4}', x)}
                if re.search(r'\b(dit jaar|this year)\b', t, re.I) and len(jaren) > 1:   # 10: "dit jaar" alleen binnen één kalenderjaar
                    p.append(f'integratie.maanden[{k}]: "dit jaar" terwijl de momenten in {", ".join(map(str, sorted(jaren)))} vallen; schrijf het jaartal alleen in de reeks ("na september 2026"), nooit bij de datum vooraan ("Op 8 mei", niet "Op 8 mei 2027")')
                if any('bijna exact' in tr for tr in m['transits']) and FR['dicht'] not in t:
                    p.append(f'integratie.maanden[{k}]: bij een bijna exacte transit schrijf je dat de planeet er {FR["dicht"]} bij komt en omkeert')
        if g == 'E':
            _begint(p, 'patroon', c['patroon'], FR['patroon_open'])
            if not re.match(FR['tot_slot_rx'], c['tot_slot_quote'].strip()):
                p.append(f'tot_slot_quote moet precies de vorm {FR["tot_slot_vorm"]} hebben')
            if c['tot_slot']:
                _begint(p, 'tot_slot[0]', c['tot_slot'][0], f'{R}, ')
                if not c['tot_slot'][-1].rstrip().endswith(FR['signatuur']):
                    p.append(f'tot_slot[1] moet eindigen op "{FR["signatuur"]}"')
            for pad, t in (('zin_mee', c['zin_mee']), ('bijzonderheden.intro', c['bijzonderheden']['intro']), ('achterkant[0]', (c['achterkant'] or [''])[0])):
                _begint(p, pad, t, f'{R}, ')
            pt = c['bijzonderheden']['punten']
            if len(pt) == 5 and (pt[3]['kop'].strip() != FR['knopenas'] or pt[4]['kop'].strip() != FR['moment']):
                p.append(f'bijzonderheden.punten: kop 4 is precies "{FR["knopenas"]}" en kop 5 precies "{FR["moment"]}"')
            n = sum(_woorden(x) for x in c['achterkant'])
            if not 45 <= n <= 80:
                p.append(f'achterkant: {n} woorden; de twee alinea\'s samen 45 tot 80 woorden')
            p += [f'permissions[{k}] moet beginnen met "{FR["permissie"]}"' for k, x in enumerate(c['permissions']) if not x['tekst'].startswith(FR['permissie'])]
            p += _gebied_fout(c['permissions'], f)
            for k, x in enumerate(c['permissions']):   # 9a: de korte benaming, nooit de ruwe gebiedslijst
                if any(v.get('gebied') and v['gebied'].lower() in x.get('uitleg', '').lower() for v in list(f['planeten'].values()) + [f['zuidknoop']]):
                    p.append(f'permissions[{k}].uitleg: de lange gebiedslijst; schrijf "in het huis van [korte benaming]" (zie PLANETEN)')
            bron = lambda u: tuple(sorted(set(PLANEET_RX.findall(u))))
            for k in range(0, len(c['permissions']) - 1, 2):   # 9b: twee kaarten van één element, twee verschillende bronnen
                a_, b_ = (bron(c['permissions'][k].get('uitleg', '')), bron(c['permissions'][k + 1].get('uitleg', '')))
                if a_ and a_ == b_:
                    p.append(f'permissions[{k + 1}].uitleg: zelfde bron als de kaart ervoor ({", ".join(a_)}); kies een ander punt in dat element of het element zelf (zie INNER PERMISSIONS PER ELEMENT)')
            kort = {str(v.get('gebied_kort', '')).lower() for v in list(f['planeten'].values()) + [f.get('zuidknoop') or {}] if v.get('gebied_kort')}
            for k, x in enumerate(c['permissions']):   # 8: levensgebied altijd als "in het huis van ..."
                u = x.get('uitleg', '').lower()
                if any(g_ and g_ in u for g_ in kort) and not re.search(r'in (het huis van|the house of)', u) or re.search(r', je (zingeving|verborgen leven)\b', u):
                    p.append(f'permissions[{k}].uitleg: noem het levensgebied in de vorm "in het huis van [korte benaming]" (EN "in the house of ...")')
            if [x['element'] for x in c['permissions']] != ['vuur', 'vuur', 'aarde', 'aarde', 'lucht', 'lucht', 'water', 'water']:
                p.append('permissions: twee per element, in de volgorde vuur, vuur, aarde, aarde, lucht, lucht, water, water')
        if p:
            fouten[g] = p
    if leesbaar and set(groepen) == set(GROEPEN):   # refrein: dezelfde 5 woorden op meer dan 4 plekken in het boek
        vast = ('integratie.prompts', 'integratie.maanden', 'permissions', 'kern', 'mail')
        # vaste titels tellen niet als refrein (Elly noemt ze ook vaker): de Levenspad-titel, namen van getallen en tekens
        lp_titel = (f.get('lp_titel') or '').lower()
        VASTE_TITEL = re.compile(r'\b(levenspad|life path|persoonlijke? (jaar|maand)|personal (year|month)|uitdrukking|expression|zielenurge|soul urge|'
                                 r'persoonlijkheid|personality|geboortedag|birth day|meestergetal|master number|'
                                 + '|'.join(re.escape(nm(t).lower()) for t in TEKENS_ALLE) + r')\b'
                                 + (rf'|{re.escape(lp_titel)}' if lp_titel else ''))
        plek = {}
        for g, c in groepen.items():
            for pad, t in _teksten(c):
                if pad.startswith(vast):
                    continue
                w = re.findall(r"[a-zà-ÿ']+", t.lower())
                for i in range(len(w) - 4):
                    plek.setdefault(' '.join(w[i:i + 5]), set()).add((g, pad))
        for ng, waar in sorted(plek.items(), key=lambda x: -len(x[1])):
            if len(waar) > 4 and R.lower() not in ng and not any(ng in v.lower() for v in FR.values() if isinstance(v, str)) and not VASTE_TITEL.search(ng):
                g = Counter(g for g, _ in waar).most_common(1)[0][0]   # één groep (de meeste plekken) herschrijft, niet allemaal
                fouten.setdefault(g, []).append(f'"{ng}" staat op {len(waar)} plekken in het boek; zeg het daar met een ander beeld of voorbeeld')
                break
    kz = ((groepen.get('A') or {}).get('kern') or {}).get('kernzin', '')
    if leesbaar and kz and set(groepen) == set(GROEPEN):   # 12: het beeld van de kernzin (2+ eigen woorden in één zin) in hooguit 4 velden
        weg = STOP | {R.lower(), 'maar', 'naar', 'zoekt', 'leven', 'jouw', 'your', 'with', 'from', 'want', 'have'} | set(EL_WOORD) | set(EL_WOORD.values()) \
            | {x.lower() for x in PLANETEN + TEKENS_ALLE + [nm(y) for y in PLANETEN + TEKENS_ALLE]}
        kw = {w for w in re.findall(r"[a-zà-ÿ']+", kz.lower()) if len(w) >= 4 and w not in weg}
        dragers = {p for ps in KERN_DRAGERS.values() for p in ps}
        hits = [(g, pad) for g, c in groepen.items() for pad, t in _teksten(c) if pad not in dragers
                and any(len(set(re.findall(r"[a-zà-ÿ']+", z.lower())) & kw) >= 2 for z in re.split(r'(?<=[.!?])\s+', t))]
        for g, pad in hits[2:]:   # buiten de dragende velden hooguit 2 (toeval), de rest kiest een eigen beeld
            fouten.setdefault(g, []).append(f'{pad} herhaalt het beeld van de kernzin (buiten de vaste plekken al in {len(hits)} velden, hooguit 2); kies hier een eigen beeld')
    if leesbaar and set(groepen) == set(GROEPEN):   # stopwoord: hetzelfde inhoudswoord te vaak in het hele boek
        tel, waar = Counter(), {}
        eigen = {R.lower()} | {w.lower() for w in re.findall(r'[A-ZÀ-Ý][a-zà-ÿ]+', ' '.join(t for c in groepen.values() for _, t in _teksten(c)))}
        for g, c in groepen.items():
            for pad, t in _teksten(c):
                if pad.startswith(('integratie.prompts', 'integratie.maanden', 'permissions', 'kern', 'mail')):
                    continue
                for w in re.findall(r"(?<![\w-])[a-zà-ÿ]{4,}(?![\w-])", t):
                    if (len(w) > 4 or w in KORT_TEL) and w not in STOP and w not in eigen:
                        tel[w] += 1; waar.setdefault(w, Counter())[g] += 1
        for w, n in tel.most_common(4):
            if n > WOORD_GRENS:
                g, ng = waar[w].most_common(1)[0]
                fouten.setdefault(g, []).append(f'het woord "{w}" staat {n} keer in het boek (hooguit {WOORD_GRENS}), {ng} keer in deze groep; gebruik hier andere woorden en beelden')
    for g, xs in _telfout(groepen, f).items():   # telling per teken al hier, niet pas in de audit na het bouwen
        fouten.setdefault(g, []).extend(xs)
    for g, xs in _vaste_vormen(groepen, f).items():
        fouten.setdefault(g, []).extend(xs)
    for g, xs in verwijs_fouten(groepen, f).items():
        fouten.setdefault(g, []).extend(xs)
    for g, xs in feit_fouten(groepen, f).items():   # test 6: nabijheid, aspectwoord bij transits, reductie
        fouten.setdefault(g, []).extend(xs)
    for g, xs in naam_fouten(groepen, f).items():   # test 10: voornaam alleen als aanspreekvorm
        fouten.setdefault(g, []).extend(xs)
    for g, xs in huis_groep_fouten(groepen, f).items():   # test 7: één huis voor een groep planeten in verschillende huizen
        fouten.setdefault(g, []).extend(xs)
    a7 = groepen.get('A') or {}
    for sect in ('karakter', 'valkuilen'):   # test 7: de eerste zin leest het label niet voor (twee of meer plaatsingen uit het label)
        for k, x in enumerate(a7.get(sect) or []):
            lab = set(PLANEET_RX.findall(x.get('label', '')))
            z1 = (_zinnen(x.get('tekst', '')) or [''])[0]
            if len(lab & set(PLANEET_RX.findall(z1))) >= 2:
                fouten.setdefault('A', []).append(f'{sect}[{k}].tekst: de eerste zin herhaalt de plaatsingen uit het label; begin bij de situatie, het label noemt de plaatsing al')
    if leesbaar and set(groepen) >= set(GROEPEN):   # 6: dezelfde beeldspraak hooguit twee keer in het boek
        for beeld, n in sorted(beeld_herhaling(groepen, roepnaam=R).items(), key=lambda x: -x[1])[:4]:
            waar = [(g, pad) for g, c in groepen.items() for pad, t in _teksten(c, ('kern', 'mail')) if beeld in ' '.join(re.findall(r"[a-zà-ÿ']+", t.lower()))]
            for g, pad in waar[2:]:
                fouten.setdefault(g, []).append(f'{pad}: het beeld "{beeld}" staat {n} keer in het boek (hooguit 2); kies hier een eigen beeld')
    # P8: "[planeet] in [teken]" moet kloppen met de FEITEN (reviews vonden "Jupiter in Leeuw" bij Jupiter in Tweelingen).
    # Kalender en lagen overslaan: daar staan lopende planeten (transits) in een ander teken.
    TEKENS = ['Ram', 'Stier', 'Tweelingen', 'Kreeft', 'Leeuw', 'Maagd', 'Weegschaal', 'Schorpioen', 'Boogschutter', 'Steenbok', 'Waterman', 'Vissen']
    echt = {p: {v['teken']} for p, v in f['planeten'].items()}
    if f.get('maan_wissel'):
        echt['Maan'] = set(f['maan_wissel']['tekens'])
    if not f.get('tijd_onbekend'):
        echt['Ascendant'], echt['Midhemel'] = {f['asc']['teken']}, {f['mc']['teken']}
    echt['Zuidknoop'] = {f['zuidknoop']['teken']}
    p_rx = '|'.join(re.escape(nm(p)) for p in echt)
    t_rx = '|'.join(re.escape(nm(t)) for t in TEKENS)
    terug = {nm(p).lower(): p for p in echt} | {nm(t).lower(): t for t in TEKENS}
    for g, c in groepen.items():
        for pad, t in _teksten(c):
            if pad.startswith(('integratie.maanden', 'integratie.lagen')):
                continue
            for m in re.finditer(rf'\b({p_rx})\s+(?:in|is in|staat in)\s+({t_rx})\b', t):
                p, tk = terug[m.group(1).lower()], terug[m.group(2).lower()]
                if tk not in echt[p]:
                    fouten.setdefault(g, []).append(f'{pad}: "{m.group(0)}" klopt niet: {nm(p)} staat in {nm(" of ".join(sorted(echt[p])))} (zie FEITEN)')
    # P9: nieuwe/volle maan "vlak bij je X" alleen als de KALENDER bij die maanfase "conjunct X" zegt
    if 'D' in groepen:
        for i, mk in enumerate(groepen['D'].get('integratie', {}).get('maanden', [])):
            fasen = f['maanden'][i]['maanfasen'] if i < len(f.get('maanden', [])) else []
            for z in re.split(r'(?<=[.!?])\s+', mk.get('transits', '')):
                if not re.search(r'\b(nieuwe maan|volle maan|new moon|full moon)\b', z, re.I):
                    continue
                for m in re.finditer(rf'\b(?:vlak bij|dicht bij|dichtbij|samen met|valt samen met|close to|near|meets)\s+(?:je|jouw|your)\s+(?:eigen\s+|own\s+)?({p_rx})\b', z, re.I):
                    p = terug[m.group(1).lower()]
                    if not any(f'conjunct {p}' in x for x in fasen):
                        fouten.setdefault('D', []).append(f'integratie.maanden[{i}]: "{m.group(0)}" bij een maanfase klopt niet: in de KALENDER staat bij die maanfase geen "conjunct {p}". Noem dan alleen het teken van de maanfase')
    if leesbaar and set(groepen) == set(GROEPEN):   # P8: samenvattende velden mogen elkaar niet napraten
        velden = {}
        for g, c in groepen.items():
            for pad, t in _teksten(c):
                if re.match(r'(voor|overzicht\.een_zin|zin_mee|tot_slot|achterkant|integratie\.lagen|deel\d_quote|introductie)', pad):
                    velden.setdefault(pad.split('[')[0], (g, set()))[1].update(
                        ' '.join(w[i:i + 5]) for w in [re.findall(r"[a-zà-ÿ']+", t.lower())] for i in range(len(w) - 4))
        astro = {x.lower() for k in list(echt) + TEKENS + ['Levenspad', 'Persoonlijk', 'Jaar', 'Life', 'Path', 'Personal', 'Year', 'Node', 'Moon', 'Sun']
                 for x in nm(k).split() + k.split()}
        namen = sorted(velden)
        for i, a in enumerate(namen):
            for b in namen[i + 1:]:
                gedeeld = sorted(x for x in velden[a][1] & velden[b][1]
                                 if R.lower() not in x and not astro & set(x.split()) and sum(len(w) > 3 and w not in STOP for w in x.split()) >= 2)
                if gedeeld:   # één melding per paar, bij de groep van het tweede veld (die herschrijft)
                    fouten.setdefault(velden[b][0], []).append(f'{b} herhaalt "{gedeeld[0]}" uit {a}; geef elk samenvattend veld een eigen invalshoek en eigen woorden')
    if leesbaar and 'D' in groepen:   # P7: de kalender leest als sjabloon als elke transit met dezelfde formule eindigt
        kal = ' '.join(t for pad, t in _teksten(groepen['D']) if pad.startswith('integratie.maanden'))
        n = len(re.findall(KALENDER_FORMULE, kal, re.I))
        if n > 3:
            fouten.setdefault('D', []).append(f'integratie.maanden: "nodigt je uit" / "mag" staat {n} keer in de kalender (hooguit 3); '
                                              'wissel af met "kun je", "kan", "is een goed moment om", "zou", en begin elke betekeniszin anders')
    for g, c in groepen.items():   # Engelse editie: geen Nederlandse rolnamen; overal hooguit twee getallen per zin
        for pad, t in _teksten(c):
            if LANG == 'en' and re.search(r'\b(Maker|Uitdager|Aanklager|Slachtoffer|Redder)\b', t):
                fouten.setdefault(g, []).append(f'{pad}: Nederlandse rolnaam in de Engelse tekst; gebruik Creator, Challenger, Coach, Victim, Persecutor, Rescuer')
            if leesbaar and not pad.startswith(('integratie.prompts', 'kern', 'mail', 'num.cyclus', 'num.untrained')):
                for z in re.split(r'(?<=[.!?])\s+', t):
                    if len(re.findall(r'(?<![\d:])\b(?:[1-9]|[12]\d|3[0-3])\b(?![\d:])', z)) > 2:
                        fouten.setdefault(g, []).append(f'{pad}: meer dan twee getallen in één zin ("{z[:60]}…"); hooguit twee, elk met de betekenis erbij')
                        break
    if leesbaar and set(groepen) == set(GROEPEN):   # v7.1 §6.4: roepnaam 30 tot 50 keer, minder dan 25 = te weinig
        totaal = sum(t.count(R) for c in groepen.values() for _, t in _teksten(c))
        if totaal < 25:
            for g in ('A', 'C', 'E'):
                fouten.setdefault(g, []).append(f'de roepnaam {R} staat {totaal} keer in het hele boek; richtwaarde 30 tot 50. '
                                                'Gebruik hem vaker in een vraag aan het eind ("Herken je dat, {R}?"), nooit twee keer in één alinea'.replace('{R}', R))
    return fouten


if __name__ == '__main__':
    # zelftest zonder API: toonblok gelijk aan lib/tone-of-voice.js, schema's en opdrachten compleet, vormcontrole werkt
    js = open(os.path.join(HERE, '..', 'lib', 'tone-of-voice.js'), encoding='utf-8').read()
    for naam, t in (('TONE_NL', TOON_NL), ('TONE_EN', TOON_EN)):
        assert f'const {naam} = `{t}`;' in js, f'{naam} in lib/tone-of-voice.js wijkt af van writer.py'
    assert BLOK17.startswith('Je schrijft de persoonlijke teksten') and 'Remember who you are.' in BLOK17 and '__' not in BLOK17
    for g in GROEPEN:
        s = schema(g)
        for pad, _ in AANTAL[g]:
            d = s
            for k in pad.split('.'):
                d = d['properties'][k]
            assert d['type'] == 'array', pad
    f = dict(roepnaam='Sanne', geboortedatum='14 maart 1985', geboortetijd='07:42', geboorteplaats='Haarlem', tijdnoot={'zekerheid': 'exact', 'wissels': []},
             planeten={'Zon': {'teken': 'Vissen'}}, asc={'teken': 'Leeuw'}, mc={'teken': 'Ram'}, zuidknoop={'teken': 'Maagd'},
             tijdnoot_nodig=True, el_kaarten=[dict(element='vuur', aantal=4), dict(element='water', aantal=3), dict(element='aarde', aantal=2), dict(element='lucht', aantal=1)],
             maanden=[dict(transits=['21 november · Uranus conjunct natale Chiron · exact · transit', '11 december · x · bijna exact, komt tot op 14\''], maanfasen=[])] * 6)
    for g in GROEPEN:
        assert '{' not in opdracht(g, f).replace('{R}', ''), g
    # yod (Elly 12): exacte yod, ruime yod en geen yod, zoals de regels in VERDIEPING staan
    yv = ['Aspectpatroon: yod: Zon en Jupiter wijzen samen naar Mars (het gevoel van een eigen opdracht, via Mars)']
    rv = ['Aspectpatroon: ruime yod: Zon en Jupiter wijzen samen naar Chiron, met iets meer speling (het gevoel van een eigen opdracht, via Chiron)']
    assert yod_soort(yv) == 'yod' and yod_soort(rv) == 'ruim' and yod_soort(rv + yv) == 'yod' and yod_soort([]) == 'geen'
    assert not _yod_fout(['x'], yv) and not _yod_fout(['x'], []) and 'noem de yod niet' in _yod_fout(['Je kaart heeft geen yod.'], [])[0]
    assert _yod_fout(['x', 'x', 'x', 'Bij jou wijst de yod naar Mars.'], yv) and _yod_fout(['The yod points to Mars.'], rv)
    assert not _yod_fout(['x', 'x', 'x', 'Dat voelt als een eigen opdracht.'], yv)
    assert 'wel een yod' in _yod_fout(['Je kaart heeft geen yod.'], yv)[0]
    assert 'vinger van God' in YOD_ZIN['geen'] or LANG == 'en'
    # test 3, punt 1: generatiezin alleen over de generatieplaneten, direct na de opsomming (Elly 12)
    from szinn_vast import retro_alinea, yod_wie, yod_label, geboortetijd_rij
    from datalaag import yod_uit
    rt = 'Bij jouw geboorte gingen Venus, Saturnus en Pluto achteruit. Liefde zoek je eerst vanbinnen.'
    deel = 'You share' if LANG == 'en' else 'deel je met iedereen'
    assert retro_alinea(rt, ['Pluto']).split('. ')[1].startswith('You share Pluto' if LANG == 'en' else 'Pluto deel je')
    r3 = retro_alinea(rt, ['Venus', 'Saturnus', 'Pluto'])
    assert deel in r3.split('. ')[1] and 'Venus' not in r3.split('. ')[1] and r3.endswith('Liefde zoek je eerst vanbinnen.'), r3
    assert retro_alinea(rt, ['Venus']) == rt and retro_alinea('Alle planeten liepen vooruit.', []) == 'Alle planeten liepen vooruit.'
    assert retro_alinea(rt, ['Uranus', 'Pluto']).split('. ')[1].startswith(('You share Uranus and Pluto', 'Uranus en Pluto deel je'))
    # test 6: nabijheid, aspectwoord (geboorte en transit, alle vijf soorten) en reductie, tegen de berekening
    l = lambda t, g_: dict(teken=t, graad=f"{g_}°00'")
    f6 = dict(f, planeten={'Mars': l('Ram', 29), 'Venus': l('Ram', 22), 'Maan': l('Ram', 22), 'Zon': l('Kreeft', 22), 'Saturnus': l('Weegschaal', 22),
                           'Jupiter': l('Leeuw', 22), 'Mercurius': l('Tweelingen', 22), 'Pluto': l('Waterman', 4)}, asc=l('Ram', 17), mc=l('Steenbok', 1),
              zuidknoop=l('Schorpioen', 20),
              maanden=[dict(transits=[f"1 januari · Pluto {a_} natale Pluto · exact · transit", f"3 april · Saturnus {a_} natale Ascendant · exact · transit"])
                       for a_ in ('vierkant',)])
    T = lambda t: feit_fouten({'B': {'x': t}}, f6).get('B', [])
    nl_ = LANG == 'nl'
    if nl_:
        assert T('Mars staat aan het eind van Ram, vlak bij je Ascendant.') and not T('Venus staat vlak bij je Mars.')
        assert T('Mercurius, Venus en Mars staan in Ram, vlak bij je Ascendant.') and not T('Venus en Maan staan samen, vlak bij je Mars.')
        for w_, goed_hoek in (('valt samen met', 'Maan'), ('steunt', 'Mercurius'), ('schuurt met', 'Zon'), ('steunt', 'Jupiter'), ('staat tegenover', 'Saturnus')):
            assert not T(f'Je Venus {w_} je {goed_hoek}.'), (w_, goed_hoek, T(f'Je Venus {w_} je {goed_hoek}.'))
        for w_, fout_hoek in (('valt samen met', 'Zon'), ('steunt', 'Saturnus'), ('schuurt met', 'Jupiter'), ('staat tegenover', 'Maan')):
            assert T(f'Je Venus {w_} je {fout_hoek}.'), (w_, fout_hoek)
        assert T('Rond 1 januari keert Pluto exact terug op zijn eigen plek.') and not T('Rond 1 januari schuurt Pluto met zijn eigen plek.')
        assert T('In april staat Saturnus tegenover je Ascendant.')
        assert T('Het meestergetal 11 is sterk, voor het terugvalt naar 1.') and not T('Het meestergetal 11 valt terug naar 2.')
    # test 5: geen verwijswoord direct na een vaste zin (generatielaag, retrograde, yod)
    vg = dict(f, retrograde=['Venus', 'Pluto'], yod=dict(soort='yod', a='Neptunus', b='Pluto', apex='Chiron'))
    g5 = {'B': {'planeten': {'Uranus': FR['generatie'] + (' For you that colours your beliefs.' if LANG == 'en' else ' Bij jou kleurt dat je geloof.'),
                             'Neptunus': FR['generatie'] + (' Dreams of meaning, in the area of work.' if LANG == 'en' else ' Dromen over zin, in het gebied van werk.')},
                'retrograde': 'x gingen achteruit. ' + ('That touches your longing.' if LANG == 'en' else 'Bij jou raakt dat vooral je verlangen.'),
                'opvalt': ['a', 'b', 'c', 'Dat voelt als een opdracht.', 'e']}}
    vf = verwijs_fouten(g5, vg)['B']
    assert len(vf) == 3 and any('planeten.Uranus' in x for x in vf) and not any('Neptunus' in x for x in vf), vf
    g5['B']['retrograde'] = 'x gingen achteruit. Persoonlijker is waar Venus staat.'
    g5['B']['opvalt'][3] = 'Chiron staat bij jou voor je stem.'
    assert len(verwijs_fouten(g5, vg).get('B', [])) == 1
    assert not verwijs_fouten(g5, dict(vg, retrograde=['Venus'], yod=None)).get('B', [None])[1:]
    # punt 2: de yod met alle drie de punten, ook een hoek of knoop als poot
    yd = yod_uit(['Aspectpatroon: ruime yod: Pluto en Midhemel wijzen samen naar Chiron, met iets meer speling (x)',
                  'Aspectpatroon: yod: Neptunus en Pluto wijzen samen naar Chiron (x)'])
    assert yd == dict(soort='yod', a='Neptunus', b='Pluto', apex='Chiron'), yd
    w = yod_wie(yd, {'Neptunus': 'Steenbok', 'Pluto': 'Schorpioen', 'Chiron': 'Tweelingen'})
    assert all(nm(x) in w for x in ('Neptunus', 'Pluto', 'Chiron', 'Tweelingen')), w
    w = yod_wie(dict(soort='ruim', a='Pluto', b='Midhemel', apex='Noordknoop'), {'Pluto': 'Ram', 'Midhemel': 'Ram', 'Noordknoop': 'Maagd'})
    assert w.count(nm('Ram')) == 1 and ('your Midheaven' in w and 'your North Node' in w if LANG == 'en' else 'je Midhemel' in w and 'je Noordknoop' in w), w
    assert nm('Midhemel') in yod_label(dict(soort='ruim', a='Pluto', b='Midhemel', apex='Chiron')) and yod_uit(['Aspectpatroon: groot kruis: x']) is None
    # punt 3: rij Geboortetijd met de planeet erbij
    wis = [dict(wat='Venus', soort='huis', van=1, naar=12, minuten=9, richting='later'), dict(wat='Saturnus', soort='huis', van=8, naar=7, minuten=2, richting='later'),
           dict(wat='Maan', soort='teken', van='Ram', naar='Stier', minuten=12, richting='eerder')]
    gr = geboortetijd_rij(wis)
    assert gr.startswith('Two minutes later Saturn' if LANG == 'en' else 'Twee minuten later staat Saturnus') and nm('Venus') in gr and nm('Maan') not in gr, gr
    # levensgebied bij de juiste planeet (Inner Permissions): goed, verwisseld, geen huizen (gebieden = datalaag.GEBIED huis 7 en 11)
    g7, g11 = (('relationships and working together, the other person', 'friends, groups, your picture of the future') if LANG == 'en' else
               ('relaties en samenwerking, de ander', 'vrienden, groepen, je toekomstbeeld'))
    fg = dict(planeten={'Mercurius': dict(huis=7, gebied=g7, teken=nm('Weegschaal')), 'Venus': dict(huis=11, gebied=g11, teken=nm('Waterman')),
                        'Zon': dict(huis=7, gebied=g7, teken=nm('Weegschaal'))}, zuidknoop=dict(huis=1, gebied='x', teken=nm('Ram')))
    goed, fout = ((f"For {nm('Mercurius')} in Libra, in relationships and working together.", f"For {nm('Venus')} in Aquarius, with friends and groups.")
                  if LANG == 'en' else ('Voor Mercurius in Weegschaal, in relaties en samenwerking.', 'Voor Venus in Waterman, bij vrienden en groepen.'))
    perm = lambda *u: [dict(element='lucht', tekst='t', uitleg=x) for x in u]
    assert not _gebied_fout(perm(goed, fout), fg), _gebied_fout(perm(goed, fout), fg)
    wissel = perm(goed.replace(g7.split(' and ')[0].split(' en ')[0], 'friends and groups' if LANG == 'en' else 'vrienden en groepen'))
    assert len(_gebied_fout(wissel, fg)) == 1 and nm('Venus') in _gebied_fout(wissel, fg)[0] and g7 in _gebied_fout(wissel, fg)[0], _gebied_fout(wissel, fg)
    assert not _gebied_fout(wissel, dict(fg, tijd_onbekend=True))   # geen huizen: overslaan
    assert not _gebied_fout([dict(wissel[0], element='vuur')], fg)   # Venus is lucht, de permission vuur: niet melden
    assert not _gebied_fout(perm(goed.replace('relaties en samenwerking', 'vrienden').replace('relationships and working together', 'friends')), fg)   # één stuk: niet melden
    # 9a: met de korte benaming ("in het huis van relaties") werkt dezelfde controle
    kort = ('relationships', 'community') if LANG == 'en' else ('relaties', 'gemeenschap')
    fk = dict(fg, planeten={k: dict(v, gebied_kort=kort[v['huis'] == 11]) for k, v in fg['planeten'].items()})
    huis = 'in the house of' if LANG == 'en' else 'in het huis van'
    assert not _gebied_fout(perm(f"{goed.split(',')[0]}, {huis} {kort[0]}."), fk)
    assert len(_gebied_fout(perm(f"{goed.split(',')[0]}, {huis} {kort[1]}."), fk)) == 1
    assert '{' not in opdracht('K', f).replace('{R}', '')
    # telling per teken al in de vormcontrole (audit ving "vier planeten in Ram" bij drie pas na het bouwen)
    ft = dict(f, planeten={'Zon': {'teken': 'Ram'}, 'Mars': {'teken': 'Ram'}, 'Venus': {'teken': 'Ram'}, 'Maan': {'teken': 'Vissen'}})
    tz = ('Four planets in Aries is your strongest colour. Three planets in Aries. One planet in Pisces. Three planets in Pisces and Scorpio.' if LANG == 'en' else
          'Met vier planeten in Ram is dat je sterkste kleur. Drie planeten in Ram. Eén planeet in Vissen. Met drie planeten in Vissen en Schorpioen.')
    tf = _telfout({'A': {'voor': tz}}, ft)['A']
    assert len(tf) == 2 and any(x in tf[0] for x in ('"four planets in aries"', '"vier planeten in ram"')) and any(x in tf[1] for x in ('"three planets in pisces"', '"drie planeten in vissen"')), tf
    assert ('three planets in Aries' if LANG == 'en' else 'drie planeten in Ram') in telling_tekst(ft)
    # beoordeling run 2: vaste zinnen niet zelf schrijven, kleine letter bij maanfasen
    en = LANG == 'en'
    vv = _vaste_vormen({'C': {'num': {'pj': ['x.', 'Begint. See it as a theme.' if en else 'Begint. Zie het als een thema.']}},
                        'B': {'retrograde': 'Pluto went backwards for everyone then.' if en else 'Pluto liep toen voor bijna iedereen achteruit.'},
                        'D': {'integratie': {'adem': {'tekst': 'Breathe in for four counts.' if en else 'Adem rustig in, tel tot vier.'},
                                             'maanden': [{'transits': 'On 24 December the Full Moon falls.' if en else 'Op 24 december valt de Volle maan.'}]}}}, f)
    assert len(vv['C']) == 1 and len(vv['B']) == 1 and len(vv['D']) == (2 if en else 3), vv
    # 4: adem-bijzin; alleen het betrouwbare geval meldt een ontbrekend onderwerp
    adem = lambda t: [x for x in _vaste_vormen({'D': {'integratie': {'adem': {'tekst': t}}}}, f).get('D', []) if 'onderwerp' in x]
    if not en:
        assert adem('je gevoelens eerst wegstopt?') and not adem('je je gevoelens eerst wegstopt?') and not adem('je alles binnenhoudt, of dat je gedachten wegdrijven?')
        assert not adem('je gedachten niet stilstaan?') and _vaste_vormen({'D': {'integratie': {'adem': {'tekst': 'Merk je dat je x?'}}}}, f)
    assert _yod_fout(['x', 'x', 'x', 'Bij jou wijst de yod naar Chiron: Neptunus en Pluto wijzen er samen naartoe.'], ['Aspectpatroon: yod: Neptunus, Pluto -> Chiron'])
    assert CLAIM.search('een opdracht die alleen van jou is' if not en else 'something only you can do')
    if LANG == 'en':
        print('writer ok (en: schema, opdrachten en toonblok)')
        sys.exit(0)
    assert CLAIM.search('dat is 50% zeker') and CLAIM.search('Dit verklaart veel')
    stuk = dict(titel='t', label='l', tekst='Sanne, je gaat. Herken je dat?')
    A = dict(kern=dict(kernzin='k', groeizin='g'), voor='Wat mag groeien: rust. Misschien herken je jezelf hierin.', deel1_quote='Sanne: x.',
             karakter=[stuk] * 6, valkuilen=[stuk] * 6, valkuilen_pull='x', talenten_intro='Sanne, dit breng je mee.',
             talenten=[stuk] * 5 + [dict(stuk, titel='Je gave is je richting')],
             elementen=dict(titel='x', kaarten=[dict(element=e, tag='t', tekst='x') for e in ('vuur', 'water', 'aarde', 'lucht')], verdeling=['a', 'b'], pull='x'),
             herkenning_quote='x', introductie=['Sanne, je Zon staat in Vissen, huis 12.', 'b'])
    fout = vormcontrole({'A': A}, f, leesbaar=False).get('A', [])
    assert any('techniektaal "huis 1' in x for x in fout) and len(fout) == 1, fout
    A['introductie'][0] = 'Sanne, lucht ontbreekt bij jou. Misschien kan dat vaak zo zijn.'
    fout = vormcontrole({'A': A}, f, leesbaar=False)['A']
    assert any('lucht heeft 1' in x for x in fout) and any('voorzichtige woorden' in x for x in fout), fout
    D = dict(integratie=dict(lagen='Sanne, x.', gaven=[dict(tekst='x', bron='b')] * 6, adem=dict(tekst='you x?' if LANG == 'en' else 'je x?', bron='b'), praktijken=[dict(titel='t', tekst='x', bron='b')] * 7,
                             prompts=[dict(onderwerp='o', tekst='Ik ben Sanne (14 maart 1985, 07:42, Haarlem). Mijn Zon staat in Vissen.')] + [dict(onderwerp='o', tekst='Ik ben Sanne, met Levenspad 4. x')] * 4
                             + [dict(onderwerp='o', tekst='Ik ben Sanne, Ram-Ascendant, Zuidknoop in Maagd, Zon in Vissen. Het reactiepatroon uit de dramadriehoek: naar Maker, Uitdager of Coach.')],
                             maanden=[dict(titel='t', vraagt='v', transits='Op 21 november valt Uranus samen met je Chiron. Dat mag iets openen. Op 11 december komt Saturnus heel dicht bij je Jupiter. Dat zou rust geven.')] * 6))
    assert not vormcontrole({'D': D}, f, leesbaar=False), vormcontrole({'D': D}, f, leesbaar=False)
    assert 'yod' not in str(vormcontrole({'A': dict(A, introductie=['Sanne, je kaart heeft een yod: twee planeten wijzen samen naar een derde.', 'b'])}, f, leesbaar=False))
    # 6, 7, 9b, 10, 11, 12, 13: nieuwe vormcontroles op een minimale groep
    gf = dict(f, verdieping=[], planeten={n: dict(teken='Ram', huis=1, gebied='x y z', gebied_kort='identiteit en lichaam') for n in PLANETEN},
              zuidknoop=dict(teken='Weegschaal', huis=7, gebied='relaties en samenwerking, de ander', gebied_kort='relaties'), groei=dict(missing=[3, 6]))
    B = dict(deel2_quote='Sanne, x', planeten={**{n: 'x' for n in PLANETEN + ['Ascendant']}, 'Saturnus': 'Een generatielaag. x', 'Uranus': 'Een generatielaag. x',
             'Neptunus': 'Een generatielaag. x', 'Pluto': 'Een generatielaag. x', 'Noordknoop': 'Je groeirichting: x', 'Chiron': 'Een gevoelige plek: x', 'Midhemel': 'Je richting in de wereld: x'},
             opvalt=['Sanne, x'] * 5, patroonkaarten=[], knopen=['Sanne, x'], zuidknoop_label='', zuidknoop_kaart='', noordknoop_label='', noordknoop_kaart='Een concrete stap: x',
             chiron='x', tikkun=[dict(titel='t', tekst='Sanne, x')], retrograde='x', overzicht=dict(een_zin='Sanne, jij x', bijzonder_waarde='x', rijen=['x'] * 9))
    fb = vormcontrole({'B': B}, gf, leesbaar=False)['B']
    assert any('planeten.Saturnus' in x and 'generatieplaneet' in x for x in fb) and not any('planeten.Uranus' in x for x in fb), fb
    assert any('noem de yod in de rij' in x for x in vormcontrole({'B': B}, dict(gf, verdieping=yv), leesbaar=False)['B'])
    D2 = json.loads(json.dumps(D)); D2['integratie']['prompts'][3]['tekst'] = 'Ik ben Sanne. Ik wacht graag af.'
    D2['integratie']['maanden'][0]['transits'] = 'Op 21 november valt Uranus samen met je Chiron, dus dit telt niet als een apart moment. Op 11 december komt Saturnus heel dicht bij je Jupiter, dit jaar.'
    fd = vormcontrole({'D': D2}, dict(f, maanden=[dict(m, jaar=2026, reeksen=[dict(k=1, n=2, momenten=['mei 2027'])]) for m in f['maanden']]), leesbaar=False)['D']
    assert any('prompts[3]' in x and 'plaatsing' in x for x in fd) and not any('prompts[0]' in x for x in fd), fd
    assert any('interne taal' in x for x in fd) and any('"dit jaar"' in x for x in fd), fd
    assert PLAATSING_RX.search('Ik ben Harm, met mijn Zuidknoop in Vissen in het gebied van relaties.') and PLAATSING_RX.search('Ram-Zon, Leeuw-Maan, Levenspad 1')
    assert vormcontrole({'A': dict(A, introductie=['Sanne, dat is wellicht zo.', 'b'])}, f, leesbaar=False)['A'][0].startswith('het woord "wellicht"')
    perm2 = [dict(element=e, tekst='Ik geef mezelf toestemming om x', uitleg=u) for e, u in
             (('vuur', 'Voor Mars in Ram.'), ('vuur', 'Voor je Mars in Ram, je enige vuur.'), ('aarde', 'Voor je Maan in Steenbok, relaties en samenwerking, de ander.'),
              ('aarde', 'Voor je Midhemel in Steenbok.'), ('lucht', 'x'), ('lucht', 'y'), ('water', 'z'), ('water', 'w'))]
    E = dict(schaduw=[], patroon=FR['patroon_open'], permissions=perm2, zin_mee='Sanne, x', integratie_quote='x', bijzonderheden=dict(intro='Sanne, x', punten=[]),
             tot_slot=['Sanne, x Remember who you are.'], inspiratie=[], tot_slot_quote='Misschien ben je a én b tegelijk.', achterkant=['Sanne, ' + 'woord ' * 50], mail='', dagfocus='', gedachten=[])
    fe = vormcontrole({'E': E}, gf, leesbaar=False)['E']
    assert any('permissions[1]' in x and 'zelfde bron' in x for x in fe) and any('permissions[2]' in x and 'lange gebiedslijst' in x for x in fe), fe
    C = dict(getal_quote='x', num=dict(uitdrukking='x', zielenurge='x', persoonlijkheid='x', returning='x', keynote='x', untrained_kop='x', untrained='De 3 ontbreekt.',
             samengevat='In gewone woorden, Sanne: x', lp=['Sanne, x'], pj=['Sanne, x'], cyclus_titel='x', cyclus='x'), deel3_quote='Sanne, x',
             flow=dict(alinea='Sanne, x', kaarten=[], vragen=[]), reflectie=[], ritme=dict(alinea='Sanne, x', kaarten=[dict(titel='Eerst landen', tekst='x', bron='')]))
    fc = vormcontrole({'C': C}, gf, leesbaar=False)['C']
    assert any('ritme.kaarten[0].bron is leeg' in x for x in fc) and any('ook 6' in x for x in fc), fc
    # 12: lengte per veld (alleen met leesbaar=True) en de kernzin niet in meer dan 3 velden
    A2 = dict(A, karakter=[dict(stuk, tekst='Sanne, ' + 'woord ' * 70)] * 6)
    assert any('karakter[0].tekst: 71 woorden' in x for x in vormcontrole({'A': A2}, f).get('A', [])), vormcontrole({'A': A2}, f)
    beeld = 'Buiten vuur, vanbinnen stil en teer.'
    alles = {'A': dict(A, kern=dict(kernzin='Sanne, jij stapt met vuur naar voren, maar vanbinnen ben je stil en teer.', groeizin='g'), voor=beeld + ' ' + A['voor']),
             'B': dict(B, overzicht=dict(B['overzicht'], een_zin='Sanne, jij x. ' + beeld)), 'C': dict(C, deel3_quote='Sanne, ' + beeld), 'D': dict(D, integratie=dict(D['integratie'], lagen='Sanne, ' + beeld)),
             'E': dict(E, zin_mee='Sanne, ' + beeld, integratie_quote=beeld, achterkant=['Sanne, ' + beeld + ' woord' * 40])}
    # voor, overzicht.een_zin, zin_mee en achterkant[0] dragen de kernzin; deel3_quote, integratie_quote en lagen niet: 3 > 2, één melding
    assert sum('beeld van de kernzin' in x for xs in vormcontrole(alles, gf).values() for x in xs) == 1, vormcontrole(alles, gf)
    print('writer ok')
