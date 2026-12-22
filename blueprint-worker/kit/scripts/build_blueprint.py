# -*- coding: utf-8 -*-
"""SZINN Alignment Blueprint · bouwscript standaard v7.1 (masterprompt v7.1 §7–§13). Eén build, vier edities:
  SZINN_FORMAAT=A4|A5           A5 = Travel Edition (label op de voorkant, gespiegelde marges, eigen maten)
  SZINN_EDITIE=digitaal|boek    boek = welkomstbrief, schrijfpagina's na Deel I en II, Reflections tot het totaal ÷ 4
  BLUEPRINT_LANG=nl|en          taal van de vaste tekst en de labels (szinn_vast / szinn_vast_en)
Leest uit de klantmap BP_JOB: facts.json (datalaag.py), content.json (schrijflaag, contract kit/CONTENT_V71.md) en
klant_chart.json (chart.py). Schrijft in de huidige map <base>_print.html en <base>.pdf, met
base = SZINN_Alignment_Blueprint_<Voornaam>_<Achternaam>_v7_<editie> (§7.2).
De schrijflaag rekent niets: elke graad, elk huis en elk getal hieronder komt uit facts/chart."""
import sys, os, json, math, re, unicodedata, html as _html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from szinn_common import css, sec, full, quotepage, cards, h3, pull, IMG, LOGO, COVER_BG, COVER_PAD
from szinn_vast import *  # noqa: F401,F403  (vaste tekst v7.1, taal via BLUEPRINT_LANG)
import szinn_schaduw as SCH
import szinn_bijlage_verdieping as BIJ
import mandala
from szinn_taal import nm, LANG

FORMAAT = os.environ.get('SZINN_FORMAAT', 'A4').upper()
EDITIE = os.environ.get('SZINN_EDITIE', 'digitaal').lower()
assert FORMAAT in ('A4', 'A5') and EDITIE in ('digitaal', 'boek'), (FORMAAT, EDITIE)
TRAVEL = FORMAAT == 'A5'
BOEK = EDITIE == 'boek'
EN = LANG == 'en'

JOB = os.environ['BP_JOB']
F = json.load(open(os.path.join(JOB, 'facts.json')))
C = json.load(open(os.path.join(JOB, 'content.json')))
CH = json.load(open(os.path.join(JOB, 'klant_chart.json')))

# Labels van het bouwscript die niet in szinn_vast staan (gelijk in de v7.1-voorbeelden)
X = dict(
    jaren='Your years: the {pj} of {j1}, the {pj2} of {j2}' if EN else 'Jouw jaren: de {pj} van {j1}, de {pj2} van {j2}',
    meester='· master number' if EN else '· meestergetal', of=' or ' if EN else ' of ', en=' and ' if EN else ' en ',
    grondtoon='keynote' if EN else 'grondtoon', geen='None' if EN else 'Geen', tijd_onbekend='Birth time unknown' if EN else 'Geboortetijd onbekend',
    mandala_open='{plaats}, {datum}, {tijd}.', mandala_open_onbekend='{plaats}, {datum}.',
    kal_een='{roepnaam}, during these six months you are in your Personal Year {pj}.' if EN else '{roepnaam}, in deze zes maanden loop je in je Persoonlijk Jaar {pj}.',
    ondertoon=('Beneath your Life Path {lp} sounds a {getal}: adding up all the digits of your birth date in one go ({som}) gives the master number {getal}, {naam}.'
               if EN else 'Onder je Levenspad {lp} klinkt een {getal}: wie alle cijfers van je geboortedatum in één keer optelt ({som}), vindt het meestergetal {getal}, {naam}.'),
    rx=', retrograde', zon_in='Sun in' if EN else 'Zon in', maan_in='Moon in' if EN else 'Maan in', asc_in='Ascendant in',
    regio='Dutch time' if EN else 'Nederlandse tijd', lokaal='local time' if EN else 'lokale tijd',
)
# Jaarzin in 13 (Elly 12, dec): lidwoord en "jaar"/"meesterjaar" horen bij de waarde. Bevestigd in de decembervoorbeelden:
# NL 3, 4, 5, 6, 11 en EN 1, 2, 3, 9, 11; de overige jaren houden het oude themawoord in dit patroon.
PJ_THEMA = ({1: 'a year of beginning', 2: 'a year of cooperation', 3: 'a year of expression', 4: 'a year of building', 5: 'a year of movement',
             6: 'a year of care', 7: 'a year of reflection', 8: 'a year of harvest', 9: 'a year of completion', 11: 'a master year of intuition',
             22: 'a master year of building', 33: 'a master year of service'} if EN else
            {1: 'een jaar van beginnen', 2: 'een jaar van samenwerken', 3: 'een jaar van expressie', 4: 'een jaar van fundament leggen',
             5: 'een jaar van beweging', 6: 'een jaar van zorg', 7: 'een jaar van inkeer', 8: 'een jaar van oogst', 9: 'een jaar van afronden',
             11: 'een meesterjaar van intuïtie', 22: 'een meesterjaar van bouwen', 33: 'een meesterjaar van dienstbaarheid'})
EL_NAAM = dict(zip(('vuur', 'lucht', 'aarde', 'water'), KOP['ip_elementen']))
KLEUR = ['#B8862B', '#6E7B5A', '#8B5E3C', '#5B6E8A', '#7A4E6B', '#4E7A6E']
V = '︎'
GLYPH = {'Zon': '☉', 'Maan': '☽', 'Mercurius': '☿', 'Venus': '♀', 'Mars': '♂', 'Jupiter': '♃', 'Saturnus': '♄', 'Uranus': '♅',
         'Neptunus': '♆', 'Pluto': '♇', 'Noordknoop': '☊', 'Zuidknoop': '☋', 'Chiron': '⚷'}
TIEN = ['Zon', 'Maan', 'Mercurius', 'Venus', 'Mars', 'Jupiter', 'Saturnus', 'Uranus', 'Neptunus', 'Pluto']


def e(t):
    """Persoonlijke tekst veilig in HTML (platte tekst volgens het contract)."""
    return _html.escape(str(t or '').strip(), quote=False)


def ps(alineas):
    return ''.join(f'<p>{e(a)}</p>' for a in alineas if str(a).strip())


def gl(n):
    return f'<span class="g">{GLYPH[n]}</span>'   # zonder U+FE0E: daarmee valt WeasyPrint/Pango voor ♀ en ♂ terug op een emoji-font


def bron(tekst, b):
    return e(tekst) + (f' ({e(b)})' if str(b or '').strip() else '')


# ---------- naam en kerngegevens ----------
def weergavenaam(naam):
    """Voornaam + achternaam (tussenvoegsels mee), zonder de tweede voornamen: "Sanne Lotte Verbeek" -> "Sanne Verbeek"."""
    w = naam.split()
    if len(w) < 3:
        return naam
    i = next((k for k in range(1, len(w)) if w[k].islower()), len(w) - 1)
    return ' '.join([w[0]] + w[i:])


NAAM = weergavenaam(F['naam'])
R = F['roepnaam']
ONB = bool(F.get('tijd_onbekend'))
PL, ASC, MC, ZK = F['planeten'], F['asc'], F['mc'], F['zuidknoop']
NK = PL['Noordknoop']
MW = F.get('maan_wissel') or {}
MAAN_TEKEN = X['of'].join(MW['tekens']) if ONB and MW.get('tekens') else PL['Maan']['teken']
FOOT = f'SZINN · Alignment Blueprint · {NAAM} · '
AMS = (F.get('woonplaats_tz') or 'Europe/Amsterdam') == 'Europe/Amsterdam'
M0, M5 = F['maanden'][0], F['maanden'][-1]
TWEE_JAREN = M5['jaar'] != M0['jaar']


def tz_tekst():
    tz = F['tz']; u = f"UTC{'+' if tz >= 0 else '-'}{abs(tz):g}"
    if F.get('zomertijd'):
        return f'{u}, {"summer time" if EN else "zomertijd"}'
    if tz != 1:
        return u
    if F['jaar'] < 1977:   # ponytail: NL-regel (zomertijd pas sinds 1977); voor andere CET-landen klopt het jaar niet altijd
        return f'{u}, {"no summer time in " + str(F["jaar"]) if EN else "in " + str(F["jaar"]) + " zonder zomertijd"}'
    return f'{u}, {"Central European Time" if EN else "Midden-Europese tijd"}'


parts = []


def add(html, boek_alleen=False):
    if BOEK or not boek_alleen:
        parts.append(html)


# ---------- [B] schrijfpagina's (§10.5, §10.6) ----------
LIJNEN = dict(deel=(17, 20) if TRAVEL else (22, 27), eind=17 if TRAVEL else 24, vol=20 if TRAVEL else 27)


def lijnen(n):
    return '<div class="lijnen">' + '<div></div>' * n + '</div>'


def schrijfpaginas(kicker, vraag, id=None):
    i = f' id="{id}"' if id else ''
    return (f'<section class="refl bk"{i}><div class="kicker">{kicker}</div><h1>{KOP["refl_titel"]}</h1><p class="rv">{vraag}</p>{lijnen(LIJNEN["deel"][0])}</section>'
            f'<section class="refl bk">{lijnen(LIJNEN["deel"][1])}</section>')


LIJNPAGINA = f'<section class="refl bk rl">{lijnen(LIJNEN["vol"])}</section>'
OPVULPAGINA = LIJNPAGINA.replace('refl bk rl"', 'refl bk rl opvul"')   # aanvulling tot ÷ 4: zonder paginavoet

# ---------- 1 · voorkant (§10.3) ----------
from PIL import Image  # noqa: E402  (pixelcontrole §10.3)
_w, _h = Image.open(COVER_PAD).size
assert _w >= 2480 and _h >= 3508, f'hoofdbeeld te klein: {_w}x{_h} (minimaal 2480x3508)'
nw = NAAM.split()
knip = len(nw) - 1                  # achternaam op regel 2, tussenvoegsels (kleine letter) gaan mee
while knip > 1 and nw[knip - 1].islower():
    knip -= 1
naam_h = ' '.join(nw[:knip]) + '<br>' + ' '.join(nw[knip:]) if len(nw) > 1 else NAAM
regel1 = f"{F['geboortedatum']} · {X['tijd_onbekend']}" if ONB else f"{F['geboortedatum']} · {F['geboortetijd']} · {e(F['geboorteplaats'])}"
regel2 = f"{X['zon_in']} {PL['Zon']['teken']} · {X['maan_in']} {MAAN_TEKEN}" + ('' if ONB else f" · {X['asc_in']} {ASC['teken']}")
regel3 = f"{KOP['levenspad']} {F['levenspad']} · {KOP['geboortedag']} {F['geboortedag']} · {KOP['persoonlijk_jaar']} {F['pj']} ({F['pj_jaar']})"
add(f"""<section class="cover" style="background-image:url('{COVER_BG}')">
{'<div class="travel-label"><span>TRAVEL EDITION</span></div>' if TRAVEL else ''}
<div class="ck">{KOP['cover_boven']}</div><div class="cn">{naam_h}</div><div class="rw">{KOP['cover_onder']}</div><div class="cl"></div>
<div class="cm"><b>{regel1}</b><br>{regel2}<br>{regel3}</div><div class="cd">{F['oplevering']}</div></section>""")

# ---------- 2 · [B] welkomstbrief (§10.4) ----------
titel = BRIEF_TITEL.replace('. ', '.<br>', 1)
add(f"""<section class="brief bk"><div class="bk-top"><img src="{LOGO}" alt="SZINN"><div class="bl">{BRIEF_LOGO}</div><div class="bt">{BRIEF_TAGLINE}</div></div>
<div class="bk-body"><h1>{titel}</h1><p class="ba">{BRIEF_AANHEF.format(roepnaam=R)}</p>{BRIEF_OPENING}{BRIEF_ALINEAS}<p class="bn">{BRIEF_PERSOONLIJK.format(roepnaam=R)}</p>{BRIEF_AFSLUITING}</div>
<div class="bk-bot"><hr><p class="bs">{BRIEF_SLOT}</p><div class="bl">{BRIEF_LOGO}</div><div class="bt">{BRIEF_TAGLINE}</div></div></section>""", boek_alleen=True)

# ---------- 3 · Voor [Roepnaam] ----------
add(quotepage(IMG['voor'], KOP['voor'].format(roepnaam=R), f"{e(C['voor'])} <b>{VOOR_SLOT_2}</b>"))

# ---------- 4 · inhoudsopgave (§7.4): ankers in dezelfde volgorde als INHOUD ----------
ANKERS = ['', 'lw', 's01', 'd1', 'ka', 'va', 'ta', 'el', 's02', 'd2', 's03', 's04', 's05', 's06', 's07', 's08', 'd3', 's09', 's10', 's11',
          's12', 'gav', 'dp', 'ai', 'kal', 'sch', 'ip', 's13', 'd30', 'bij', 'refl']
assert len(ANKERS) == len(INHOUD), 'INHOUD en ANKERS lopen niet gelijk'
toc = f'<section class="sec"><div class="kicker">{KOP["inhoud_kicker"]}</div><h1>{KOP["inhoud_titel"]}</h1><table class="toc">'
for (nr, lab, soort), a in zip(INHOUD, ANKERS):
    if soort == 'boek' and not BOEK:
        continue
    pg = f'<td class="pg"><a href="#{a}"></a></td>' if a else '<td class="pg"></td>'
    if soort in ('kop', 'deel'):
        toc += f'<tr><td class="part" colspan="2">{lab}</td>{pg}</tr>'
    elif soort == 'sub':
        toc += f'<tr><td class="n"></td><td class="subi">{lab}</td>{pg}</tr>'
    else:
        toc += f'<tr><td class="n">{nr}</td><td>{lab}</td>{pg}</tr>'
add(toc + '</table></section>')

# ---------- 5 · Leeswijzer en 01 Visie & Missie ----------
add(sec(KOP['leeswijzer_kicker'], KOP['leeswijzer_titel'], None, LEESWIJZER, id='lw'))
add(sec(KOP['visie_kicker'], KOP['visie_titel'], None, VISIE_01 + KAARTJES_01, id='s01'))

# ---------- 6 · Deel I · Herkenning ----------
add(full(IMG['deel1'], KOP['deel1_kicker'], KOP['deel1_titel'], DEEL1_TEKST, e(C['deel1_quote']), id='d1'))


def stukken(lijst, soort, kolommen=True):
    s = [f'<div class="stuk" data-n="{soort}">{h3(e(x["titel"]), e(x["label"]))}<p>{e(x["tekst"])}</p></div>' for x in lijst]
    if not kolommen:
        return ''.join(s)
    return f'<div class="grid cols"><div>{"".join(s[:3])}</div><div>{"".join(s[3:])}</div></div>'


add(sec(KOP['karakter_kicker'], KOP['karakter_titel'], KARAKTER_LEAD, stukken(C['karakter'], 'karakter'), id='ka'))
add(sec(KOP['valkuilen_kicker'], KOP['valkuilen_titel'], VALKUILEN_LEAD,
        stukken(C['valkuilen'], 'valkuil', kolommen=False) + pull(e(C['valkuilen_pull']), KOP['valkuilen_pull']), id='va'))
talenten = [dict(x) for x in C['talenten']]
talenten[-1]['titel'] = KOP['talent_laatste']
add(sec(KOP['talenten_kicker'], KOP['talenten_titel'], e(C['talenten_intro']), stukken(talenten, 'talent'), id='ta'))

EC = C['elementen']
ektekst = {k['element']: k for k in EC['kaarten']}
ekaarten = ''.join(
    f'<div class="card" data-n="element"><div class="cardhead"><h3>{EL_NAAM[k["element"]]}</h3><span class="lab">{e(ektekst[k["element"]]["tag"])}</span></div>'
    f'<div class="bar"><i style="width:{k["pct"]}%"></i></div><p class="small">{k["wie_v7"]}</p><p>{e(ektekst[k["element"]]["tekst"])}</p></div>'
    for k in F['el_kaarten'])
add(sec(KOP['elementen_kicker'], KOP['elementen_titel'] + e(EC['titel']), F['el_lead_v7'],
        f'<div class="grid eq c2">{ekaarten}</div><h2>{KOP["elementen_verdeling"]}</h2>' + ps(EC['verdeling']) + pull(e(EC['pull']), KOP['elementen_pull']), id='el'))
add(quotepage(IMG['herk'], KOP['herkenning_quote'], e(C['herkenning_quote'])))
add(sec(KOP['intro_kicker'], KOP['intro_titel'], None, INTRO_02 + ps(C['introductie']) + NOTE_02, id='s02'))
add(schrijfpaginas(KOP['refl_deel1_kicker'], REFLECTIONS_VRAAG_DEEL1), boek_alleen=True)

# ---------- 7 · Deel II · Helderheid ----------
add(full(IMG['deel2'], KOP['deel2_kicker'], KOP['deel2_titel'], DEEL2_TEKST, e(C['deel2_quote']), id='d2'))

# 03 Astrologie
noot = str(F.get('geboortetijdnoot_v7') or '').strip()
if ONB:
    tech = ASTRO_TECH_ONBEKEND.format(datum=F['geboortedatum'], tz_naam=X['regio'] if AMS else X['lokaal'], ut=F.get('ut_tijd', ''))
else:
    tech = ASTRO_TECH.format(datum=F['geboortedatum'], tijd=F['geboortetijd'], plaats=e(F['geboorteplaats']), tz=tz_tekst(), noot=ASTRO_TECH_NOOT if noot else '')
kop = KOP['tabel_kop_onbekend'] if ONB else KOP['tabel_kop']
rijen = []
for n in TIEN + ['Noordknoop', 'Chiron']:
    p = PL[n]
    pos = (MAAN_TEKEN if (ONB and n == 'Maan') else p['txt']) + (f' {KOP["tabel_rx"]}' if p['rx'] and n != 'Noordknoop' else '')
    rijen.append([f'{gl(n)} {nm(n)}', pos] + ([] if ONB else [str(p['huis'])]) + [e(C['planeten'][n])])
if not ONB:
    rijen += [[KOP['tabel_ac'], f"{ASC['teken']} {ASC['graad']}", '—', e(C['planeten']['Ascendant'])],
              [KOP['tabel_mc'], f"{MC['teken']} {MC['graad']}", '—', e(C['planeten']['Midhemel'])]]
breedte = ('15%', '22%', '52%') if ONB else ('15%', '20.5%', '7.5%', '57%')
ptab = ('<div class="ptabw"><table class="ptab"><colgroup>' + ''.join(f'<col style="width:{b}">' for b in breedte) + '</colgroup><thead><tr>'
        + ''.join(f'<th>{k}</th>' for k in kop) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rijen)
        + '</tbody></table>' + (TABEL_NOOT_ONBEKEND if ONB else TABEL_NOOT) + '</div>')
noot_html = ''
if noot:
    noot_html = f'<p class="small"><b>{KOP["geboortetijdnoot"]}:</b> {e(noot)}' + (f' {GEBOORTETIJDNOOT_SLOT_ONBEKEND}' if ONB else '') + '</p>'
Y = F.get('yod')   # de drie punten van de yod (datalaag), deterministisch in de tekst; oudere facts: uit VERDIEPING
if 'yod' not in F:
    for _s, _rx in (('yod', r'(?<!ruime )\byod: (\w+) en (\w+) wijzen samen naar (\w+)'), ('ruim', r'\bruime yod: (\w+) en (\w+) wijzen samen naar (\w+)')):
        _m = next((m for m in (re.search(_rx, str(v)) for v in F.get('verdieping') or []) if m), None)
        if _m and not Y:
            Y = dict(soort=_s, a=_m.group(1), b=_m.group(2), apex=_m.group(3))
for x in C['patroonkaarten']:   # patroonkaart over de yod: label met de drie punten
    if Y and re.search(r'\byod\b', x['label'], re.I):
        x['label'] = yod_label(Y)
pkaarten = cards([f'<div class="lab">{e(x["label"])}</div>{h3(e(x["titel"]))}<p>{e(x["tekst"])}</p>' for x in C['patroonkaarten']], eq=True)
# Yod (Elly 12): vaste uitlegzin vóór het persoonlijke deel van de AI; zonder yod alleen de vaste zin aan het eind van alinea 4.
_v = ' '.join(map(str, F.get('verdieping') or []))
YOD = 'yod' if re.search(r'(?<!ruime )(?<!wide )\byod:', _v) else 'ruim' if re.search(r'\b(ruime|wide) yod:', _v) else 'geen'
opvalt = [str(x).strip() for x in C['opvalt'] if str(x).strip()]
_tk = lambda p: F['asc']['teken'] if p == 'Ascendant' else F['mc']['teken'] if p == 'Midhemel' else F['zuidknoop']['teken'] if p == 'Zuidknoop' else F['planeten'][p]['teken']
_wijs = re.compile(r'\b(wijs|wijst|wijzen|point|points)\b', re.I)
_eigen = re.compile(r'\b(heeft|has) (geen |no )?(een |a )?(ruime |wide )?yod\b|\bstaat (er )?(geen|een) (ruime )?yod\b|\b(geen|no) yod\b', re.I)   # eigen uitleg van de AI
for i, x in enumerate(opvalt):
    if re.search(r'\byod\b', x, re.I):
        opvalt[i] = ' '.join(z for z in re.split(r'(?<=[.!?])\s+', x) if not _eigen.search(z))
k = next((i for i, x in enumerate(opvalt) if re.search(r'\byod\b', x, re.I)), None)
if YOD == 'geen':
    k = min(3, len(opvalt) - 1) if k is None else k
    opvalt[k] = (opvalt[k] + ' ' + YOD_ZIN['geen']).strip()
else:
    k = min(3, len(opvalt) - 1) if k is None else k
    if Y:   # eigen "wijst de yod naar"-zin van de AI vervalt: de vaste zin noemt alle drie de punten
        # een eigen "wijst de yod naar X: [betekenis]"-zin houdt alleen de betekenis na de dubbele punt
        _bet = lambda z: (lambda r: r[:1].upper() + r[1:])(z.split(':', 1)[1].strip()) if ':' in z else ''
        opvalt[k] = ' '.join(_bet(z) if (_wijs.search(z) and re.search(r'\byod\b', z, re.I)) else z
                             for z in re.split(r'(?<=[.!?])\s+', opvalt[k])).strip()
    opvalt[k] = (YOD_ZIN[YOD] + ' ' + (yod_wie(Y, {p: _tk(p) for p in (Y['a'], Y['b'], Y['apex'])}) + ' ' if Y else '') + opvalt[k]).strip()
add(sec(KOP['astro_kicker'], KOP['astro_titel'].format(naam=NAAM), tech,
        ASTRO_INTRO + (TIJD_ONBEKEND_ZIN if ONB else f'<h2>{KOP["huizen_kop"]}</h2>' + HUIZEN) + ASPECT_INTRO + ptab
        + f'<h2>{KOP["opvalt_kop"]}</h2>' + ps(opvalt[:-1]) + '<div class="avoid">' + ps(opvalt[-1:]) + noot_html + pkaarten + '</div>', id='s03'))

# 04 Noord- & Zuidknoop
CHI = PL['Chiron']
add(sec(KOP['knopen_kicker'], KOP['knopen_titel'].format(zk=ZK['teken'], nk=NK['teken']), None, KNOPEN_INTRO + ps(C['knopen'])
        + cards([f'<div class="lab">{KOP["zk_lab"]}</div>{h3(e(C["zuidknoop_label"]))}<p>{e(C["zuidknoop_kaart"])}</p>',
                 f'<div class="lab">{KOP["nk_lab"]}</div>{h3(e(C["noordknoop_label"]))}<p>{e(C["noordknoop_kaart"])}</p>'], eq=True)
        + f'<div class="avoid"><h2>{KOP["chiron_kop"].format(teken=CHI["teken"])}</h2><p>{CHIRON_INTRO} {e(C["chiron"])}</p></div>', id='s04'))

# tussenbeeld getallen
add(quotepage(IMG['getallen'], KOP['getallen_kicker'], f'{GETALLEN_QUOTE}</p><p class="gz">{e(C["getal_quote"])}'))

# 05 Numerologie
N, NG, G = C['num'], F['naamgetallen'], F['groei']
kern = cards([
    f'<div class="lab">{KOP["levenspad"]}</div><div class="num">{F["levenspad"]}</div><p class="small">{F["lp_stappen"]}</p>',
    f'<div class="lab">{KOP["persoonlijk_jaar"]} {F["pj_jaar"]}</div><div class="num">{F["pj"]}</div><p class="small">{F["pj_stappen"]}</p>',
    f'<div class="lab">{KOP["geboortedag"]}</div><div class="num">{F["geboortedag"]}</div><p class="small">{F["gd_stappen"]}</p>',
    f'<div class="lab">{KOP["persoonlijk_jaar"]} {F["pj2_jaar"]}</div><div class="num">{F["pj2"]}</div><p class="small">{F["pj2_stappen"]}</p>'], eq=True)
cijfers = f"{F['dag']:02d}{F['maand']:02d}{F['jaar']}"
def _kort(n):   # optellen tot één cijfer, meestergetallen blijven staan
    while n > 9 and n not in (11, 22, 33):
        n = sum(map(int, str(n)))
    return n
_som = sum(map(int, cijfers))
# de vaste zin "en dus ook op {lp}" klopte niet als de som een ander getal geeft (28-08-2000: 20 → 2, Levenspad 11)
lp_controle = f'<p class="small">{(LP_CONTROLE if _kort(_som) == F["levenspad"] else LP_CONTROLE_ANDERS).format(datum=f"{F["dag"]:02d}-{F["maand"]:02d}-{F["jaar"]}", som=_som, kort=_kort(_som), lp=F["levenspad"])}</p>'
OT = F.get('ondertoon')
ondertoon = f'<p class="small">{X["ondertoon"].format(lp=F["levenspad"], getal=OT["getal"], som=OT["som"], naam=OT["naam"])}</p>' if OT else ''
from szinn_numerologie import normaliseer, som as lettersom, naamdelen  # noqa: E402
totaal = lettersom(normaliseer(''.join(naamdelen(F['geboortenaam']))))
ncards = cards([f'<div class="lab">{KOP[w]}</div><div class="num">{NG[w]["getal"]}</div><p class="small">'
                + (f'{KOP["klinkers"]} · ' if w == 'zielenurge' else f'{KOP["medeklinkers"]} · ' if w == 'persoonlijkheid' else '')
                + f'{NG[w]["stappen"]}</p><p>{KOP[w + "_zin"]} {e(N[w])}</p>' for w in ('uitdrukking', 'zielenurge', 'persoonlijkheid')], 3)
KL = {k: KOP[k] for k in ('geboortedag', 'levenspad', 'uitdrukking', 'zielenurge', 'persoonlijkheid')}
def opsom(xs):   # Elly 12: "6, 7 en 8", "2, 3, 6 and 8"
    xs = [str(x) for x in xs]
    return ', '.join(xs[:-1]) + X['en'] + xs[-1] if len(xs) > 1 else ''.join(xs)
# Elly 12: "19 · in je Levenspad", "13 en 16 · in je Uitdrukking en je Zielenurge" (EN "in your Life Path and your Expression")
_je = 'your ' if EN else 'je '
# komma's en één "en": "14, 13 en 19 · in je Geboortedag, je Levenspad, je Uitdrukking en je Persoonlijkheid" (elk getal één keer)
ret_kop = (opsom(dict.fromkeys(G['returning'].values())) + ' · in ' + opsom([_je + KL[k] for k in G['returning']])) if G['returning'] else X['geen']
voor_stap = ' · '.join(f'{KL[k]} {v}' for k, v in G['samengesteld'].items())
key = opsom(G['keynote'])
gcards = cards([
    f'<div class="lab">{KOP["groei_returning"]}</div>{h3(ret_kop)}<p>{e(N["returning"])}</p><p class="small">{KOP["groei_voor_laatste"]} {voor_stap}.</p>',
    f'<div class="lab">{KOP["groei_keynote"]}</div>{h3(key)}<p>{e(N["keynote"])}</p>',
    f'<div class="lab">{KOP["groei_untrained"]}</div>{h3(opsom(G["missing"]) + " · " + e(N["untrained_kop"]) if G["missing"] else X["geen"])}<p>{e(N["untrained"])}</p>'], 3)
pj_alineas = [str(x).strip() for x in N['pj']]
if PJ_SLOT and pj_alineas and not pj_alineas[0].endswith(PJ_SLOT):   # vaste slotzin (Elly 12); een eigen uitnodigingszin van de AI vervalt
    zs = re.split(r'(?<=[.!?])\s+', pj_alineas[0])
    if len(zs) > 1 and re.search(r'uitnodiging', zs[-1], re.I):
        zs = zs[:-1]
    pj_alineas[0] = ' '.join(zs + [PJ_SLOT])
if PJ2_SLOT and len(pj_alineas) > 1 and not pj_alineas[1].endswith(PJ2_SLOT):   # idem tweede alinea; een eigen disclaimer van de AI vervalt
    zs = [z for z in re.split(r'(?<=[.!?])\s+', pj_alineas[1]) if not re.search(r'voorspelling|thema om mee te leven', z, re.I)]
    pj_alineas[1] = ' '.join(zs + [PJ2_SLOT])
add(sec(KOP['num_kicker'], KOP['num_titel'].format(naam=NAAM), NUM_TECH.format(datum=F['geboortedatum'], geboortenaam=e(F['geboortenaam'])),
        NUM_INTRO + NUMCARDS + NUM_MEESTER + kern + lp_controle + ondertoon
        + f'<h2>{KOP["naamgetallen_kop"]}</h2><p>{NAAM_REKEN.format(geboortenaam=e(F["geboortenaam"]), totaal=totaal)}</p>' + ncards
        + GROEI_INTRO + f'<h2>{KOP["groei_kop"]}</h2>' + gcards + f'<p>{e(N["samengevat"])}</p>'
        + f'<h2>{KOP["levenspad_kop"].format(n=F["levenspad"], titel=F.get("lp_titel") or LP_NAAM[F["levenspad"]])}</h2>' + ps(N['lp'])
        + f'<h2>{X["jaren"].format(pj=F["pj"], j1=F["pj_jaar"], pj2=F["pj2"], j2=F["pj2_jaar"])}</h2>' + ps(pj_alineas)
        + f'<div class="note t"><div class="lab">{KOP["cyclus_lab"]}</div><h3>{e(N["cyclus_titel"])}</h3><p>{e(N["cyclus"])}</p></div>', id='s05'))

# 06 Kabbalah & Tikkun
tk = ''.join(f'<div class="note t"><div class="lab">{lab}</div><h3>{e(x["titel"])}</h3><p>{e(x["tekst"])}</p></div>'
             for lab, x in zip(KOP['tikkun_labels'], C['tikkun']))
add(sec(KOP['tikkun_kicker'], KOP['tikkun_titel'].format(naam=NAAM), None, TIKKUN_INTRO_ZONDER_INTAKE + tk
        + f'<h2>{KOP["retro_kop"]}</h2><p>{e(retro_alinea(C["retrograde"], F.get("retrograde")))}</p>', id='s06'))

# 07 Sacred Geometry · De Mandala (§4.4)
mandala.ch = CH
CH['pos']['Noordknoop']['rx'] = False
mandala.pos, mandala.cusps, mandala.MC, mandala.SN = CH['pos'], CH['cusps'], CH['mc'], CH['sn']
mandala.ASC = 0.0 if ONB else CH['asc']      # zonder geboortetijd: Ram links
svg, coords = mandala.build(animate=False, aspecten=True, tijd_onbekend=ONB)
mm_mand = 138 if (ONB and not TRAVEL) else (78 if TRAVEL else 150)
svg = svg.replace('<svg ', f'<svg style="width:{mm_mand}mm;height:{mm_mand}mm" ', 1)
leg = [(f'{gl(n)} {nm(n)}', (PL[n]['teken'] if ONB and n == 'Maan' else f"{PL[n]['graad']} {PL[n]['teken']}") + (X['rx'] if PL[n]['rx'] and n != 'Noordknoop' else ''))
       for n in TIEN + ['Noordknoop']]
leg += [(f'{gl("Zuidknoop")} {nm("Zuidknoop")}', f"{ZK['graad']} {ZK['teken']}"),
        (f'{gl("Chiron")} Chiron', f"{CHI['graad']} {CHI['teken']}" + (X['rx'] if CHI['rx'] else ''))]
if not ONB:
    leg += [(KOP['tabel_ac'], f"{ASC['graad']} {ASC['teken']}"), (KOP['tabel_mc'], f"{MC['graad']} {MC['teken']}")]
legend = ''.join(f'<span><b>{a}</b> {b}</span>' for a, b in leg)
ond = MANDALA_ONDERSCHRIFT_ONBEKEND if ONB else MANDALA_ONDERSCHRIFT
ond2 = re.sub(r'\b(rood|red)\b', r'<span class="rood">\1</span>', ond[1])
ond2 = re.sub(r'\b(blauw|blue)\b', r'<span class="blauw">\1</span>', ond2)
opening = (X['mandala_open_onbekend'] if ONB else X['mandala_open']).format(plaats=e(F['geboorteplaats']), datum=F['geboortedatum'], tijd=F['geboortetijd'])
if F.get('hemel'):   # Elly 12: de hemel op dat moment (dagdeel, zon, maan), berekend in datalaag.hemel()
    _dd, _hz = hemelzin(F['hemel'])
    opening = opening[:-1] + f', {_dd}. {_hz}'
add(sec(KOP['mandala_kicker'], KOP['mandala_titel'].format(naam=NAAM),
        opening + ' ' + (MANDALA_LEAD_ONBEKEND if ONB else MANDALA_LEAD).format(nk=NK['teken'], zk=ZK['teken']),
        f'<div class="mand">{svg}</div><div class="legend">{legend}</div><p class="mo">{ond[0]}<br>{ond2}</p>', id='s07'))
add(sec(KOP['mandala_kicker'], KOP['mandala2_titel'], None, MANDALA_P2, cls='mp2'))

# 08 Overzicht & Samenvatting
O = C['overzicht']
NGv = {w: NG[w]['getal'] for w in NG}
waarden = [
    ' · '.join(f"{nm(k['element'])} {k['aantal']}" for k in F['el_kaarten']),
    f"{nm('Zon')} {PL['Zon']['teken']}" + ('' if ONB else f" · Ascendant {ASC['teken']}"),
    f"{nm('Maan')} {MAAN_TEKEN}",
    f"{nm('Noordknoop')} {NK['teken']}",
    f"{KOP['levenspad']} {F['levenspad']} · {KOP['persoonlijk_jaar']} {F['pj']}",
    f"{NGv['uitdrukking']} · {NGv['zielenurge']} · {NGv['persoonlijkheid']} · {X['grondtoon']} {key}",
    None, e(re.sub(r'\b(ruime |wide )?yod (naar|to) [\w ]+?(?=$| ·)', lambda m: yod_label(Y)[0].lower() + yod_label(Y)[1:], O['bijzonder_waarde'], flags=re.I)
            if Y else O['bijzonder_waarde']), None]
O['rijen'] = list(O['rijen'])
if len(O['rijen']) > 8:   # rij Geboortetijd: vaste tekst uit de wissels van de geboortetijdnoot, met de planeet erbij (Elly 12)
    O['rijen'][8] = geboortetijd_rij(F['tijdnoot']['wissels'], ONB) if (F.get('tijdnoot_nodig') or ONB) else ''
ovt = '<table class="ovt">' + ''.join(
    f'<tr><td class="k">{lab}' + (f'<br><span class="small">{w}</span>' if w else '') + f'</td><td>{e(txt)}</td></tr>'
    for lab, w, txt in zip(KOP['overzicht_labels'], waarden, O['rijen']) if str(txt).strip()) + '</table>'
add(sec(KOP['overzicht_kicker'], KOP['overzicht_titel'].format(naam=NAAM), None,
        f'<div class="note"><p>"{e(O["een_zin"])}"</p></div>' + OVERZICHT_P + ovt, id='s08'))
add(schrijfpaginas(KOP['refl_deel2_kicker'], REFLECTIONS_VRAAG_DEEL2), boek_alleen=True)

# ---------- 8 · Deel III · Integratie ----------
add(full(IMG['deel3'], KOP['deel3_kicker'], KOP['deel3_titel'], DEEL3_TEKST, e(C['deel3_quote']), id='d3'))
FL = C['flow']
add(sec(KOP['flow_kicker'], KOP['flow_titel'], None, FLOW_INTRO + f'<p>{e(FL["alinea"])}</p>'
        + cards([f'<div class="lab">{lab}</div>{h3(e(x["plaatsing"]))}<p>{e(x["tekst"])}</p>' for lab, x in zip(KOP['flow_labels'], FL['kaarten'])], 3, eq=True)
        + f'<h2>{KOP["flow_vragen_kop"]}</h2><ol class="q">' + ''.join(f'<li>{e(q)}</li>' for q in FL['vragen']) + '</ol>', id='s09'))
add(sec(KOP['refl10_kicker'], KOP['refl10_titel'], None, REFLECT_INTRO
        + '<ol class="q">' + ''.join(f'<li data-n="reflectie">{e(q)}</li>' for q in C['reflectie']) + '</ol>', id='s10'))
RT = C['ritme']
add(sec(KOP['ritme_kicker'], KOP['ritme_titel'], RITME_LEAD, RITME_INTRO + RITME_P2 + f'<p>{e(RT["alinea"])}</p>'
        + '<div class="avoid">' + cards([f'<div class="lab">{lab}</div>{h3(e(x["titel"]))}<p>{bron(x["tekst"], x["bron"])}</p>' for lab, x in zip(KOP['ritme_labels'], RT['kaarten'])], 3) + '</div>',
        id='s11'))

# 12 Integratie
I = C['integratie']


def adem_open(t):   # vaste opening "Merk je dat" + de bijzin van de AI (oudere tekst met de opening er al in blijft goed)
    t = t.strip()
    return t if t.lower().startswith(ADEM_OPEN.lower()) else f'{ADEM_OPEN} {t}'
gaaf = [f'<div class="lab">{KOP["gave_lab"].format(n=i + 1)}</div>{h3(naam)}<p>{bron(x["tekst"], x["bron"])}</p>'
        for i, (naam, x) in enumerate(zip(KOP['gaven'], I['gaven']))]
# kop nooit los onderaan een pagina: kop + eerste rij samen (twee grids lezen als één)
gaven = f'<div class="avoid"><h2>{KOP["gaven_kop"]}</h2>' + cards(gaaf[:2], 2, cls='plain') + '</div>' + cards(gaaf[2:], 2, cls='plain')
practs = ''.join(f'<div class="avoid" data-n="praktijk"><div class="lab">{KOP["praktijk_lab"].format(n=i + 1)}</div>{h3(e(x["titel"]))}<p>{bron(x["tekst"], x["bron"])}</p></div>'
                 for i, x in enumerate(I['praktijken']))
prom = ''.join(f'<div class="prompt"><span class="lab">{KOP["prompt_lab"].format(n=i + 1, soort=KOP["prompt_astro"] if i < 3 else KOP["prompt_schaduw"], onderwerp=PROMPT_ONDERWERP.get(i + 1) or e(x["onderwerp"]))}</span>{e(x["tekst"])}</div>'
               for i, x in enumerate(I['prompts']))
maanden = ''
for i, (m, x) in enumerate(zip(F['maanden'], I['maanden'])):
    lab = KOP['kalender_maand'].format(n=m['pm']) + (' ' + KOP['kalender_nieuw_jaar'].format(n=m['pj']) if m.get('nieuw_pj') else '') + (f' {X["meester"]}' if m['pm'] in (11, 22) else '')
    maanden += (f'<div class="mk" data-n="maand" style="border-top-color:{KLEUR[i % 6]}"><div class="ml"><div class="lab">{m["naam"]}</div>'
                f'<div class="num" style="color:{KLEUR[i % 6]}">{m["pm"]}</div><div class="mt">{e(x["titel"])}</div><div class="lab">{lab}</div><p>{e(x["vraagt"])}</p></div>'
                f'<div class="mr"><div class="lab">{KOP["kalender_transits"]}</div><p>{e(x["transits"])}</p></div></div>')
mnd = (lambda m: m['naam'].lower()) if not EN else (lambda m: m['naam'])
k1, k_rest = KALENDER_INTRO.split('. ', 1)
kal_intro = ((k1 + '.') if TWEE_JAREN else X['kal_een']).format(roepnaam=R, pj=M0['pj'], pj_volgend=M5['pj']) + ' ' + \
    k_rest.format(tijd=X['regio'] if AMS else X['lokaal'])
add(sec(KOP['integratie_kicker'], KOP['integratie_titel'], None,
        f'<div class="note t"><div class="lab">{KOP["vier_lagen_lab"]}</div><p>{e(I["lagen"])}</p></div>' + INTEGRATIE_VAST_A
        + f'<div id="gav"></div>' + ZES_GAVEN + gaven
        + f'<h2>{KOP["adem_kop"]}</h2><p>{bron(adem_open(I["adem"]["tekst"]) + " " + ADEM_OEFENING, I["adem"]["bron"])}</p>' + INTEGRATIE_VAST_B
        + f'<h2 id="dp">{KOP["praktijken_kop"]}</h2>' + practs + '<div id="ai"></div>' + PROMPT_INTRO + prom
        + f'<div class="kal" id="kal"><h2>{KOP["kalender_kop"].format(van=mnd(M0), tot=mnd(M5))}</h2><p>{kal_intro}</p><div class="kh">{KALENDER_HERINNERING}</div>{maanden}</div>',
        id='s12'))

# Schaduwkanten + ankers (§9.1)
S_ = SCH._t(LANG)
sch = ''.join(SCH.kaart(i + 1, e(x['titel']), e(x['eruitzien']), e(x['themas']), e(x['kracht']), e(x['anker'])) for i, x in enumerate(C['schaduw']))
add(sec(S_['kicker'], S_['titel'], S_['lead'], sch + SCH.blok(e(C['patroon'])), id='sch'))

# Inner Permissions
perm = cards([f'<div class="lab">{EL_NAAM[x["element"]]}</div>{h3(e(x["tekst"]))}<p class="small">{e(x["uitleg"])}</p>'
              f'<div class="sig"><span>{KOP["ip_handtekening"]}</span><span>{KOP["ip_datum"]}</span></div>' for x in C['permissions']], 2, cls='perm', eq=True)
add(sec(KOP['ip_kicker'], KOP['ip_titel'], INNER_PERMISSIONS_INTRO,
        perm + f'<div class="note zinmee"><div class="lab">{KOP["ip_zin_lab"]}</div><p>{e(C["zin_mee"])}</p></div>', id='ip'))
add(quotepage(IMG['integ'], KOP['integratie_quote'], e(C['integratie_quote'])))

# 13 Verdieping
BZ = C['bijzonderheden']
punten = ''.join(f'<p><b>{e(x["kop"])}</b> {e(x["tekst"])}</p>' for x in BZ['punten'])
jz = jaarzin(PJ_THEMA[M0['pj']], PJ_THEMA[M5['pj']] if TWEE_JAREN and M5['pj'] != M0['pj'] else None)
add(sec(KOP['verdieping_kicker'], KOP['verdieping_titel'], None,
        verdieping_intro(jz) + DERTIG_DAGEN + VERDIEPING_OPTIES + VERDIEPING_VIER
        + f'<h2>{KOP["bijzonder_kop"]}</h2><p>{e(BZ["intro"])}</p>' + punten + f'<p>{BIJZONDER_SLOT}</p>'
        + f'<div class="avoid"><h2>{KOP["tot_slot"]}</h2>' + ps(C['tot_slot']) + '</div>' + BRONNEN, id='s13'))

# ---------- 9 · Bijlage (§9.3): legenda alleen met woorden uit de tekst ervoor ----------
voor_bijlage = re.sub(r'<svg.*?</svg>', '', '\n'.join(parts), flags=re.S)
zinnen = dict(zip([r['naam'] for r in BIJ.INSPIRATIEBRONNEN if r['naam'] != 'David Emerald'], C['inspiratie']))
add(sec(BIJ.BIJLAGE_KICKER, BIJ.BIJLAGE_TITEL, None, BIJ.BIJLAGE_INTRO
        + f'<h2>{BIJ.LEGENDA_KOP}</h2><p>{BIJ.LEGENDA_INTRO}</p><div class="src">{BIJ.legenda(voor_bijlage)}</div>'
        + f'<h2>{BIJ.INSPIRATIE_KOP}</h2><p class="inl">{BIJ.INSPIRATIE_INTRO}</p><div class="src">{BIJ.inspiratiebronnen({k: e(v) for k, v in zinnen.items()})}</div>'
        + f'<h2>{BIJ.BIBLIO_KOP}</h2><p class="inl">{BIJ.BIBLIO_INTRO}</p><div class="src bib">{BIJ.bibliografie(ONB)}</div>' + BIJ.BIBLIO_SLOT, id='bij'))

# ---------- 10 · Tot slot (§9.4) ----------
add(f'<section class="full" style="background-image:url(\'{IMG["slot"]}\')"><div class="ov q"><div class="fk">{KOP["tot_slot"]}</div>'
    f'<p class="qt">{e(C["tot_slot_quote"])}</p><p class="lr">{TOT_SLOT_LEESREGEL}</p><p class="qt"><b>{SLOTREGEL}</b></p></div></section>')

# ---------- 11 · [B] Reflections (§10.6): minimaal 3, aangevuld tot het totaal ÷ 4 ----------
add(f'<section class="refl bk" id="refl"><div class="kicker">{KOP["refl_kicker"]}</div><h1>{KOP["refl_titel"]}</h1>{lijnen(LIJNEN["eind"])}</section>'
    + LIJNPAGINA * 2 + '<!--EXTRA_REFL-->', boek_alleen=True)

# ---------- 12 · colofon (§10.7) en 13 · achterkant (§10.8) ----------
cf = COLOFON
add(f'<section class="colofonpag"><div class="cf"><img src="{LOGO}" alt="SZINN"><p class="cq">{cf[0]}</p>'
    f'<p class="ct">{cf[1].format(naam=NAAM, geboortedatum=F["geboortedatum"], plaats=e(F["geboorteplaats"]))}<br>{cf[2].format(maand_jaar=F["oplevering"])}<br>'
    f'{cf[3].format(jaar=F["oplevering"].split()[-1])}<br>{cf[4]}</p></div></section>')
ak = [str(a).strip() for a in C['achterkant'] if str(a).strip()]
if ak and not ak[-1].endswith(ACHTERKANT_SLOT):
    ak[-1] += ' ' + ACHTERKANT_SLOT
add(f'<section class="back"><div class="fr"></div><div class="bi"><img src="{LOGO}" alt="SZINN"><div class="bl">{ACHTERKANT_KOP[0]}</div>'
    f'<div class="bb">{ACHTERKANT_KOP[1]}</div><p class="bin">{ACHTERKANT_INTRO}</p><hr>' + ''.join(f'<p class="bv">{e(a)}</p>' for a in ak)
    + f'<p class="br">{SLOTREGEL}</p></div><div class="bf">{ACHTERKANT_VOET.format(roepnaam=NAAM)}</div></section>')

# ---------- HTML, controles en PDF ----------
html_print = (f'<!DOCTYPE html><html lang="{LANG}"><head><meta charset="utf-8"><title>SZINN Alignment Blueprint · {NAAM}</title>'
              f'<style>{css(TRAVEL, FOOT)}</style></head><body class="{"travel" if TRAVEL else "a4"} {EDITIE}">' + '\n'.join(parts) + '</body></html>')
for a in re.findall(r'<a href="#([^"]+)"', html_print):   # §7.4: een anker dat niet bestaat stopt de build
    n = len(re.findall(rf'\bid="{re.escape(a)}"', html_print))
    if n != 1:
        sys.exit(f'inhoudsopgave: anker "{a}" komt {n} keer voor (verwacht 1)')
maxerr = 0
for n, (x, y, rr) in coords.items():
    phi = math.degrees(math.atan2(-(y - mandala.CY), x - mandala.CX)); lon = (phi - 180 + mandala.ASC) % 360
    true = mandala.pos[n]['lon'] if n in mandala.pos else mandala.SN
    maxerr = max(maxerr, abs((lon - true + 180) % 360 - 180) / 360 * 2 * math.pi * rr)
assert maxerr <= 2, f'mandala wijkt {maxerr:.2f} px af (max 2)'

SUFFIX = {('A4', 'digitaal'): 'A4_Digitaal', ('A5', 'digitaal'): 'A5_Travel_Edition_Digitaal', ('A4', 'boek'): 'A4_Boek', ('A5', 'boek'): 'A5_Travel_Edition_Boek'}
SUFFIX_EN = {('A4', 'digitaal'): 'A4_Digital_EN', ('A5', 'digitaal'): 'A5_Travel_Edition_Digital_EN', ('A4', 'boek'): 'A4_Book_EN', ('A5', 'boek'): 'A5_Travel_Edition_Book_EN'}
STAM = 'SZINN_Alignment_Blueprint_' + re.sub(r'[^A-Za-z0-9]+', '_', unicodedata.normalize('NFKD', NAAM).encode('ascii', 'ignore').decode()).strip('_') + '_v7'
base = f"{STAM}_{(SUFFIX_EN if EN else SUFFIX)[(FORMAAT, EDITIE)]}"

if __name__ == '__main__':
    import weasyprint

    def render(h):
        open(base + '_print.html', 'w').write(h)
        return weasyprint.HTML(filename=base + '_print.html').render(presentational_hints=True)

    doc = render(html_print)
    n = len(doc.pages)
    if BOEK:   # §10.6: render, tel, vul aan met lijnpagina's, render opnieuw
        extra = (-n) % 4
        if extra:
            html_print = html_print.replace('<!--EXTRA_REFL-->', OPVULPAGINA * extra)
            doc = render(html_print); n = len(doc.pages)
        if n % 4:
            sys.exit(f'boek: {n} pagina\'s, niet deelbaar door 4')
    doc.write_pdf(base + '.pdf')
    print(f'pdf ok {base} · {n} pagina\'s · mandala {maxerr:.3f} px')
