# -*- coding: utf-8 -*-
"""SZINN · audit vóór oplevering (drievoudige controle, zie masterprompt sectie 9).
Gebruik:
  python3 audit.py klant_chart.json klant_print.html "Volledige Geboortenaam" DD MM JJJJ [--andere MAP] [--intake intake.txt]
  --andere  map met eerder opgeleverde Blueprints (.pdf/.html/.txt) om overgenomen persoonlijke tekst en andermans namen te vinden
  --intake  de intake-antwoorden van deze klant als tekst; elk citaat in het document moet daar letterlijk in staan
  --schrijftekst  content.json van de schrijflaag; de overname-controle kijkt dan alleen naar die geschreven tekst
                  (vaste en berekende tekst met de feiten van de klant is geen overname en kan niet herschreven worden);
                  derde persoon en kleine letters worden dan ook alleen in die geschreven tekst gezocht
  --facts     facts.json van de datalaag; nodig voor de geboortetijdnoot-controle van v4.9 B (veld 'tijdnoot')
  --kalender  JJJJ-MM, startmaand van de kalender (zonder: afgeleid uit de eerste maandkaart)
  --tz        IANA-tijdzone van de WOONPLAATS voor de kalendercontrole (zonder: Europe/Amsterdam, met waarschuwing)
  --pdf       de PDF van deze editie (paginatal, boek ÷ 4, paginanummers in de inhoudsopgave)
  --editie    digitaal|boek (v7.1 §7.1: boek compleet, digitaal schoon)
  --edities   de _print.html van alle vier de edities: de kerntekst moet woord voor woord gelijk zijn (v7.1 §15)
Eindigt op 'OK, klaar voor oplevering' of op het aantal problemen. Bij problemen: niet opleveren, bron aanpassen, opnieuw bouwen."""
import sys, os, json, re, html, argparse, glob, unicodedata, subprocess, itertools
import swisseph as swe
from szinn_numerologie import *
from szinn_vast import *
import szinn_vast
from szinn_taal import LANG, t as label, nm as vertaal, MAANDEN as _MND
HERE=os.path.dirname(os.path.abspath(__file__)); swe.set_ephe_path(os.path.join(HERE,'..','assets','ephe'))
ap=argparse.ArgumentParser(); ap.add_argument('chart'); ap.add_argument('html'); ap.add_argument('naam'); ap.add_argument('d',type=int); ap.add_argument('m',type=int); ap.add_argument('j',type=int)
ap.add_argument('--andere'); ap.add_argument('--intake'); ap.add_argument('--voornaam', default=''); ap.add_argument('--schrijftekst')
ap.add_argument('--facts'); ap.add_argument('--kalender'); ap.add_argument('--tz')
ap.add_argument('--pdf'); ap.add_argument('--editie', choices=('digitaal','boek')); ap.add_argument('--edities', nargs='+'); a=ap.parse_args()
ch=json.load(open(a.chart)); H=open(a.html).read(); H=re.sub(r'data:[^)"]+','',H); H=re.sub(r'<style.*?</style>','',H,flags=re.S)  # CSS (paginavoet, fontpaden) is geen documenttekst
def plain(x): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',x)))
T=plain(H); fout=[]
T2=plain(re.sub(r'<svg.*?</svg>|<table class="toc">.*?</table>|<div class="kicker">.*?</div>|<h[123][^>]*>.*?</h[123]>','',H,flags=re.S))
def fail(msg): fout.append(msg); print('   ✗',msg)
def sectie(t): print('\n'+t)
def teksten(x): return [plain(x)] if isinstance(x,str) else [t for v in (x.values() if isinstance(x,dict) else x if isinstance(x,list) else []) for t in teksten(v)]
def zinsdelen(t): return [z for z in re.split(r'(?<=[.!?])\s+',t) if z.strip()]
FACTS=json.load(open(a.facts)) if a.facts else None
AI=teksten(json.load(open(a.schrijftekst))) if a.schrijftekst else None   # alleen wat de schrijflaag schreef
EN=LANG=='en'
NOOT_LAB='Birth time note' if EN else 'Geboortetijdnoot'
# lopende tekst: zonder kalender-transits (eigen controle 1f, huis = transithuis) en zonder geboortetijdnoot (andere huizen mogen daar)
H_lopend=re.sub(r'<div class="mr"><div class="lab">[^<]*</div><p>.*?</p>','',H,flags=re.S)
H_lopend=re.sub(r'<p[^>]*>(?:(?!</p>).)*?'+NOOT_LAB+r'(?:(?!</p>).)*</p>','',H_lopend,flags=re.S)
T_lopend=plain(re.sub(r'<svg.*?</svg>','',H_lopend,flags=re.S))
ORDW=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth']

# ============ RONDE 1 · BEREKENINGEN (drie keer, drie manieren) ============
sectie('RONDE 1 · BEREKENINGEN')
S=['Ram','Stier','Tweelingen','Kreeft','Leeuw','Maagd','Weegschaal','Schorpioen','Boogschutter','Steenbok','Waterman','Vissen']
P=[('Zon',0),('Maan',1),('Mercurius',2),('Venus',3),('Mars',4),('Jupiter',5),('Saturnus',6),('Uranus',7),('Neptunus',8),('Pluto',9),('Noordknoop',swe.TRUE_NODE),('Chiron',swe.CHIRON)]
if 'jd_ut' in ch:
    jd=ch['jd_ut']; inv=ch['invoer']
    # 1a · opnieuw rekenen met Swiss Ephemeris
    mx=max(abs(((swe.calc_ut(jd,p)[0][0])-ch['pos'][n]['lon']+180)%360-180)*60 for n,p in P)
    print(f'1a opnieuw berekend (Swiss Ephemeris): max verschil {mx:.3f} boogminuut'); mx>0.01 and fail('datalaag wijkt af van herberekening')
    # 1b · onafhankelijk planeetmodel (Moshier, zonder bestanden; Chiron niet beschikbaar)
    mx=max(abs(((swe.calc_ut(jd,p,swe.FLG_MOSEPH)[0][0])-ch['pos'][n]['lon']+180)%360-180)*60 for n,p in P[:11])
    print(f'1b onafhankelijk model (Moshier): max verschil {mx:.2f} boogminuut'); mx>1 and fail('onafhankelijk model wijkt meer dan 1 boogminuut af')
    # 1c · huizen opnieuw + gevoeligheid (±2 min, ±0,01° coördinaten)
    c,am=swe.houses(jd,inv['lat'],inv['lon'],b'P')
    d=abs((am[0]-ch['asc']+180)%360-180)*60; print(f'1c Ascendant opnieuw: verschil {d:.3f} boogminuut'); d>0.01 and fail('Ascendant wijkt af')
    def house(l,cs):
        for i in range(12):
            s,e=cs[i],cs[(i+1)%12]
            if (l-s)%360<(e-s)%360: return i+1
    wankel=set()
    for dt in (-2/1440,2/1440):
        for dl in (-0.01,0.01):
            cs=swe.houses(jd+dt,inv['lat']+dl,inv['lon']+dl,b'P')[0]
            for n in ch['pos']:
                if house(ch['pos'][n]['lon'],cs)!=ch['pos'][n]['house']: wankel.add(n)
    print('   huisplaatsing gevoelig voor ±2 minuten geboortetijd:', sorted(wankel) or 'geen')
    if not (FACTS and 'tijdnoot' in FACTS):   # oude regel (v4.8), alleen zonder de v4.9-gegevens uit de datalaag
        FACTS is not None and print('   ! facts.json heeft geen veld "tijdnoot": geboortetijdnoot v4.9 B niet gecontroleerd, oude regel (±2 min) gebruikt')
        for n in wankel:
            if not any(k in T for k in (('eboortetijdnoot','eboortetijd') if LANG=='nl' else ('irth time note','irth time'))): fail(f'{n} wisselt van huis bij ±2 min, maar er staat geen geboortetijdnoot')
else:
    print('   (oude chart.json zonder jd_ut: draai chart.py opnieuw voor ronde 1a–1c)')
# 1d · elke graad, elk huis, elk aspect in de tekst tegen de datalaag
def f(l): d=l%30; return f"{int(d)}°{int((d-int(d))*60):02d}'"
ok={f(v['lon']) for v in ch['pos'].values()}|{f(ch['asc']),f(ch['mc']),f(ch['sn'])}|{f(x) for x in ch['cusps']}
g=re.findall(r"\d{1,2}°\d{2}'",re.sub(r"(positie als|position such as) \d{1,2}°\d{2}'",'',T)); bad=sorted(set(x for x in g if x not in ok))
print(f'1d graden in de tekst: {len(g)} vermeldingen'); bad and fail(f'graden die niet in de datalaag staan: {bad}')
# huizen (v4.9 C4): elke "planeet … huis N" in de lopende tekst, ook opsommingen ("Zon, Mercurius en Neptunus in huis 11")
# en reeksen ("huis 10 en 11": elke genoemde planeet moet in een van die huizen staan). Kalender en geboortetijdnoot tellen niet mee.
AW_NAMEN=['conjunct','conjunctie','conjunction','sextiel','sextile','vierkant','square','driehoek','trine','oppositie','opposition','tegenover','opposite']
HUIS_V={n:v['house'] for n,v in ch['pos'].items()}; HUIS_V['Zuidknoop']=ch.get('sn_house')
namen={vertaal(n):n for n in HUIS_V if HUIS_V[n]}; NM_RX='|'.join(map(re.escape,sorted(namen,key=len,reverse=True)))
HM=re.compile(r"\b(?:huis|huizen|house|houses) (\d{1,2}(?:(?:,| en| and| of| or)(?: huis| house)? \d{1,2})*)\b|\b("+'|'.join(ORDW)+r"|\d{1,2}(?:st|nd|rd|th)) house\b")
hb=[]; nh=0; vorige=0
for mm in HM.finditer(T_lopend):
    seg=T_lopend[vorige:mm.start()]; vorige=mm.end()
    seg=re.split(r'[.;:()·!?]',seg)[-1][-120:]
    seg=re.split(r'\b(?:naar|met|with|to|toward|towards|stellium|'+'|'.join(AW_NAMEN)+r')\b',seg)[-1]   # "Neptunus en Pluto wijzen naar Venus, huis 12": alleen Venus
    # ponytail: rekent alle planeetnamen in het zinsdeel vóór "huis N" tot dat huis; zinsdelen over heerserschap,
    # transits of progressies slaan we over (daar is het huis niet de geboorteplaatsing). Vangt geen "huis 8, waar Jupiter staat".
    if re.search(r'(?i)heers|ruler|rules|transit|progress|geprogresseerd|vanuit|cusp|grens|boundary',seg): continue
    hs={int(x) for x in re.findall(r'\d{1,2}',mm.group(1))} if mm.group(1) else {ORDW.index(mm.group(2))+1 if mm.group(2) in ORDW else int(re.sub(r'\D','',mm.group(2)))}
    gev=list(re.finditer(r'\b('+NM_RX+r')\b',seg))
    if not gev or re.search(r'\b(en|and)\b',seg[gev[-1].end():]) or len(seg)-gev[-1].end()>45: continue   # huis hoort bij iets anders ("…Pluto, and three planets in Cancer and my twelfth house")
    for n in (g.group(1) for g in gev):
        nh+=1
        if HUIS_V[namen[n]] not in hs: hb.append(f'{n} (huis {HUIS_V[namen[n]]}): "{(seg+mm.group(0)).strip()}"')
# v7.1: een huis heet in de tekst een levensgebied ("Voor Mars in Ram, hoe je binnenkomt", "Chiron in Tweelingen, in het huis van relaties").
# Herkend: planeet (of rijtje planeten) in teken, dan direct het levensgebied; of "planeet staat in het levensgebied van ...". Stukken die bij
# meer huizen horen ("werk": 6 en 10) gelden voor al die huizen. ponytail: alleen deze twee zinsvormen; vrije omschrijvingen vangt hij niet.
GEB={}
for h,(lang,kort) in ((FACTS or {}).get('gebieden') or {}).items():
    for st in [kort]+[x for x in re.split(r',| en | and ',lang)]+[lang]:
        st=st.strip().lower()
        if len(st)>=4: GEB.setdefault(st,set()).add(int(h))
if GEB:
    GEB_RX='|'.join(map(re.escape,sorted(GEB,key=len,reverse=True)))
    TK_ALL='|'.join(map(re.escape,sorted({vertaal(x) for x in S}|set(S),key=len,reverse=True)))
    PL_LIJST=r'((?:'+NM_RX+r')(?:(?:, | en | and )(?:je |jouw |your )?(?:'+NM_RX+r'))*)'
    VORMEN=[PL_LIJST+r' (?:staat |staan |is |are |stands )?in (?:'+TK_ALL+r'),? (?:in |with |at |around )?(?:(?:het |the )?(?:levensgebied|gebied|huis|area|house) (?:van |of )(?:je |jouw |your )?)?('+GEB_RX+r')\b',
            PL_LIJST+r' (?:staat |staan |is |are |stands |ligt |lies )?in (?:het |the )?(?:levensgebied|huis|area|house) (?:van |of )(?:je |jouw |your )?('+GEB_RX+r')\b']
    for rx in VORMEN:
        for mm in re.finditer(rx,T_lopend,flags=re.I):
            hs=GEB[mm.group(2).lower()]
            for n in re.findall(NM_RX,mm.group(1)):
                if n not in namen: continue
                nh+=1
                if HUIS_V[namen[n]] not in hs: hb.append(f'{n} (huis {HUIS_V[namen[n]]}) in het levensgebied van huis {"/".join(map(str,sorted(hs)))}: "{mm.group(0)}"')
print(f'   huisvermeldingen gecontroleerd: {nh}')
for x in dict.fromkeys(hb): fail(f'huis klopt niet met de datalaag: {x}')
pts={n:v['lon'] for n,v in ch['pos'].items()}; pts.update(Ascendant=ch['asc'],Midhemel=ch['mc'],Zuidknoop=ch['sn'])
pts.update({vertaal(k):v for k,v in list(pts.items())})
A={'conjunct':0,'sextiel':60,'vierkant':90,'driehoek':120,'oppositie':180,'sextile':60,'square':90,'trine':120,'opposition':180}; na=0
for mm in re.finditer(r"<tr><td>([\w ]+?) (conjunct|sextiel|vierkant|driehoek|oppositie|sextile|square|trine|opposition) ([\w ]+?)</td><td>([\d.,]+)°</td>",H):
    x,tp,y,o=mm.groups(); na+=1; real=abs(abs((pts[x]-pts[y]+180)%360-180)-A[tp])
    if abs(real-float(o.replace(',','.')))>0.06: fail(f'aspect {x} {tp} {y}: tekst {o}°, werkelijk {real:.2f}°')
print(f'   aspecten in de tabel gecontroleerd: {na}')
# orbgrens (v4.9 C5): elk aspect dat in de duiding genoemd wordt ("Mercurius sextiel Jupiter", "Maan in een driehoek met je Mercurius")
# valt binnen de grens. ponytail: 5° = de tabelgrens van 3.1 en de grens die de tekst zelf noemt; 3.1 staat tot 6° toe voor de berekening,
# Elly keurde 5,2° en 5,5° af (Karin). Zet ORB_GRENS op 6.0 als 3.1 zo bedoeld is.
ORB_GRENS=5.0
AW={'conjunct':0,'conjunctie':0,'conjunction':0,'sextiel':60,'sextile':60,'vierkant':90,'square':90,'driehoek':120,'trine':120,'oppositie':180,'opposition':180}
PT_RX='|'.join(map(re.escape,sorted(pts,key=len,reverse=True))); AW_RX='|'.join(AW)
no=0; ob=[]
for mm in re.finditer(r'\b('+PT_RX+r')\b(?:[^.;:()·]{0,40}?\b(?:een|an?|in)\b)?\s*('+AW_RX+r')\b\s*(?:(?:met|with|to|tot)\s+)?(?:(?:je|jouw|your)\s+)?(?:(?:natale|natal)\s+)?('+PT_RX+r')\b',T_lopend):
    x,tp,y=mm.groups()
    if x==y or vertaal(x)==vertaal(y): continue
    no+=1; real=abs(abs((pts[x]-pts[y]+180)%360-180)-AW[tp])
    if real>ORB_GRENS+0.05: ob.append(f'{x} {tp} {y}: orb {real:.1f}° (grens {ORB_GRENS:g}°) in "{mm.group(0)}"')
# v7.1: aspecten staan in woorden ("Je Maan steunt ook je Mars", "Neptunus staat tegenover je Maan"). Het aspect moet in de kaart bestaan
# (orb tot 6°, de grens van ALLE ASPECTEN in de feiten). Zinnen met een datum of over transits (kalender, lagen) gaan over lopende planeten.
WOORD={'valt samen met':(0,),'staat op':(0,),'steunt':(60,120),'werkt mee met':(60,120),'schuurt met':(90,180),'botst met':(90,180),'wringt met':(90,180),
      'staat tegenover':(180,),'meets':(0,),'sits on':(0,),'supports':(60,120),'works with':(60,120),'rubs against':(90,180),'clashes with':(90,180),'is opposite':(180,)}
WOORD_RX='|'.join(map(re.escape,WOORD)); MND_RX='|'.join(x.lower() for x in _MND[LANG])
NM={**{p:p for p in pts},**{vertaal(p):p for p in pts}}; NM_RX='|'.join(map(re.escape,sorted(NM,key=len,reverse=True)))
for z in zinsdelen(T_lopend):
    if re.search(r'\b('+MND_RX+r'|transit\w*|diezelfde dag|that same day|nu|now|dit jaar|this year|halfjaar|half year|komende maanden|coming months)\b',z,flags=re.I): continue
    for mm in re.finditer(r'\b('+NM_RX+r')\b(?: (?!en\b|and\b)\w+)? ('+WOORD_RX+r')\b(?: (?:ook|bijna|also|nearly|almost))?(?: (?:je|jouw|your))?(?: (?:eigen|own|natale|natal))? ('+NM_RX+r')\b',z):
        x,w,y=mm.groups(); x,y=NM[x],NM[y]
        if x==y or vertaal(x)==vertaal(y): continue
        no+=1; real=abs((pts[x]-pts[y]+180)%360-180)
        if min(abs(real-h) for h in WOORD[w])>6.05: ob.append(f'{x} {w} {y}: zo\'n aspect staat niet in de kaart (hoek {real:.1f}°) in "{mm.group(0)}"')
print(f'   aspecten in de lopende tekst gecontroleerd: {no}')
for x in dict.fromkeys(ob): fail(f'aspect buiten de orbgrens: {x}')
# 1f · kalender tegen een nieuwe run van transits.py (v4.9 A en C1): elke datum, elk "exact" en elk huis
MND=[x.lower() for x in _MND[LANG]]; MRX='|'.join(MND)
kaarten=re.findall(r'<div class="mk"[^>]*><div class="ml"><div class="lab">([^<]+)</div>.*?<div class="mr"><div class="lab">[^<]*</div><p>(.*?)</p>',H,flags=re.S)
if kaarten:
    if a.kalender: y0,m0=map(int,a.kalender.split('-'))
    else:
        mk=re.match(r'\s*(\w+)\s+(\d{4})',plain(kaarten[0][0]).lower()); m0=MND.index(mk.group(1))+1; y0=int(mk.group(2))
    a.tz=a.tz or (FACTS or {}).get('woonplaats_tz')
    tz=a.tz or 'Europe/Amsterdam'
    a.tz or print('   ! geen --tz opgegeven: kalender gecontroleerd in Europe/Amsterdam (geef de tijdzone van de woonplaats)')
    r=subprocess.run([sys.executable,os.path.join(HERE,'transits.py'),a.chart,f'{y0}-{m0:02d}',str(len(kaarten)),tz],capture_output=True,text=True)
    TR=[]; LU=[]
    for l in r.stdout.splitlines():
        mt=re.match(r"\s+(\d\d)-(\d\d)-(\d{4}) \S+\s+(\w+) (\w+) natale (\w+) · (exact|bijna exact)[^·]*· transit .*?, huis (\d+)",l)
        bo=re.search(r"komt tot op (\d+)'",l)
        if mt: dd,mo,yy,tn,asp,nn,ex,hu=mt.groups(); TR.append(((int(yy),int(mo),int(dd)),tn,asp,nn,ex=='exact',int(hu),bo and int(bo.group(1))))
        mt=re.match(r"\s+(\d\d)-(\d\d)-(\d{4}) \S+\s+(Nieuwe|Volle) maan · (\d+)°\d\d' \w+ · huis (\d+)",l)
        if mt: dd,mo,yy,k,gr,hu=mt.groups(); LU.append(((int(yy),int(mo),int(dd)),k,int(gr),int(hu)))
    if r.returncode or not (TR or LU): fail(f'kalendercontrole: transits.py faalde ({(r.stderr or r.stdout)[-300:].strip()})')
    print(f'1f kalender {y0}-{m0:02d}, {len(kaarten)} maanden, tijdzone {tz}: transits.py gaf {len(TR)} transits en {len(LU)} lunaties')
    TP={vertaal(n):n for n in ('Jupiter','Saturnus','Uranus','Neptunus','Pluto','Chiron')}
    NP={vertaal(n):n for n in list(ch['pos'])+['Ascendant','Midhemel']}
    TP_RX='|'.join(map(re.escape,sorted(TP,key=len,reverse=True))); NP_RX='|'.join(map(re.escape,sorted(NP,key=len,reverse=True)))
    ASPW={'conjunct':'conjunct','conjunctie':'conjunct','conjunction':'conjunct','conjuncts':'conjunct','meets':'conjunct',
          'sextiel':'sextiel','sextile':'sextiel','sextiles':'sextiel','vierkant':'vierkant','square':'vierkant','squares':'vierkant',
          'driehoek':'driehoek','trine':'driehoek','trines':'driehoek','oppositie':'oppositie','tegenover':'oppositie','opposes':'oppositie','opposition':'oppositie','opposite':'oppositie',
          # v7.1 §4.3: de kalender gebruikt woorden, geen aspectnamen
          'valt samen':'conjunct','samen met':'conjunct','steunt':('sextiel','driehoek'),'schuurt':'vierkant','supports':('sextiel','driehoek'),'rubs against':'vierkant'}
    DATUM=(r'\b(\d{1,2}) ('+MRX+r')\b|\b('+MRX+r') (\d{1,2})\b') if EN else (r'\b(\d{1,2}) ('+MRX+r')\b')
    def jaar(mo): return y0 if mo>=m0 else y0+1   # ponytail: kalender is korter dan 12 maanden, dus dag+maand wijst één datum aan
    def nl_d(d): return f"{d[2]} {MND[d[1]-1]}"
    def huis_in(s):
        h=re.search(r'\b(?:huis|house) (\d{1,2})\b',s) or re.search(r'\b('+'|'.join(ORDW)+r') house\b',s)
        return None if not h else int(h.group(1)) if h.group(1).isdigit() else ORDW.index(h.group(1))+1
    # v5.0 #16: elke transit krijgt een voorzichtige betekenis-zin; #17: nooit "nadert" zonder aspect
    HEDGE=r'\b(can|could|may|might|perhaps|possibly|invites?)\b' if EN else r'\b(kan|kun|kunt|kunnen|mag|mogen|misschien|mogelijk|wellicht|zou|zouden|nodigt)\b'
    NADERT=r'\b(nadert|naderen|komt tot op|tot op|approaches|comes within|within)\b'
    BOOGMIN=r"(?<![°\d])(\d{1,2})(?:\s*(?:boogminuten|boogminuut|arcminutes?|arc minutes?|minutes of arc)\b|')"
    nk=0; huizen={}
    for _,tekst in kaarten:
        d=None; zs=zinsdelen(plain(tekst))
        for i,z in enumerate(zs):
            zl=z.lower(); dm=re.search(DATUM,zl)
            if dm:
                dag,mn=(dm.group(1),dm.group(2)) if dm.group(1) else (dm.group(4),dm.group(3)); mo=MND.index(mn)+1; d=(jaar(mo),mo,int(dag))
            if d is None: continue
            q=f'"{z[:110]}"'; hu=huis_in(z)
            lk=re.search(r'\b(nieuwe maan|volle maan|new moon|full moon)\b',zl)
            if lk:
                k='Nieuwe' if lk.group(1) in ('nieuwe maan','new moon') else 'Volle'; nk+=1
                hit=[x for x in LU if x[1]==k and x[0]==d]
                if not hit:
                    echt=[nl_d(x[0]) for x in LU if x[1]==k and x[0][1]==d[1]]
                    fail(f'kalender: {k.lower()} maan op {nl_d(d)} staat niet in transits.py (wel: {", ".join(echt) or "geen"}) in {q}'); continue
                if hu and hu!=hit[0][3]: fail(f'kalender: {k.lower()} maan {nl_d(d)} in huis {hu}, transits.py zegt huis {hit[0][3]} in {q}')
                g=re.search(r'(\d{1,2})°',z)
                if g and int(g.group(1))!=hit[0][2]: fail(f'kalender: {k.lower()} maan {nl_d(d)} op {g.group(1)}°, transits.py zegt {hit[0][2]}° in {q}')
                continue
            # transitplaneet = eerste planeetnaam die niet na "je/your" staat; natale punt = de naam na "je (eigen)/your (natal)"
            tps=[m for m in re.finditer(r'\b('+TP_RX+r')\b',z) if not re.search(r'\b(je|jouw|your|eigen|own|natale|natal)\s+$',z[:m.start()])]
            nat=re.search(r'\b(?:je|jouw|your)\s+(?:(?:eigen|own|natale|natal)\s+)?('+NP_RX+r')\b',z)
            if not tps or not nat: continue
            tn,nn=TP[tps[0].group(1)],NP[nat.group(1)]; nk+=1
            aw=re.search(r'\b('+'|'.join(ASPW)+r')\b',zl); asp=ASPW[aw.group(1)] if aw else None
            if asp is None and (dm or re.search(NADERT,zl)): fail(f'kalender: transit {vertaal(tn)} → {vertaal(nn)} zonder aspect (conjunct, sextiel, vierkant, driehoek of oppositie) in {q}')
            volgende=zs[i+1].lower() if i+1<len(zs) else ''
            if dm and not re.search(HEDGE,zl) and not (volgende and not re.search(DATUM,volgende) and re.search(HEDGE,volgende)):
                fail(f'kalender: transit {vertaal(tn)} → {vertaal(nn)} {nl_d(d)} zonder korte betekenis-zin erbij in {q}')
            kand=[x for x in TR if x[1]==tn and x[3]==nn and (asp is None or x[2] in (asp if isinstance(asp,tuple) else (asp,)))]
            naam=f'{vertaal(tn)} {"/".join(map(vertaal,asp)) if isinstance(asp,tuple) else vertaal(asp) if asp else "→"} {vertaal(nn)}'
            if not kand: fail(f'kalender: {naam} staat niet in de uitvoer van transits.py in {q}'); continue
            hit=[x for x in kand if x[0]==d]
            if not hit: fail(f'kalender: {naam} op {nl_d(d)}, transits.py zegt {" / ".join(nl_d(x[0]) for x in kand)} in {q}')
            from datetime import date as _d
            x=hit[0] if hit else min(kand,key=lambda x:abs((_d(*x[0])-_d(*d)).days))   # bij een verkeerde datum: exact/huis tegen de dichtstbijzijnde
            # test 7: "zonder exact te worden", "niet exact", "keert om" zijn juist de bijna-exact-formulering, geen "exact"
            if re.search(r'\bexact',zl) and not re.search(r'\b(bijna|nearly|almost)\b|\b(zonder|niet|nooit|never|not|without)\s+(\w+\s+)?exact|keert (\w+ ){0,2}om\b|turns? (\w+ )?(back|around)',zl) and not x[4]:
                fail(f'kalender: {naam} {nl_d(d)} heet "exact", maar transits.py zegt bijna exact in {q}')
            if hu and hu!=x[5]: fail(f'kalender: {naam} {nl_d(d)} vanuit huis {hu}, transits.py zegt huis {x[5]} in {q}')
            if hu: huizen.setdefault((x[1],x[2],x[3]),set()).add(hu)
            bm=re.search(BOOGMIN,z)
            if bm and x[6] is not None and int(bm.group(1))!=x[6]: fail(f"kalender: {naam} {nl_d(d)} tot op {bm.group(1)}', transits.py zegt {x[6]}' (letterlijk overnemen, afgekapt) in {q}")
    for (tn,asp,nn),hs in huizen.items():   # v5.0 #19: één huis per transit, overal hetzelfde
        len(hs)>1 and fail(f'kalender: {vertaal(tn)} {vertaal(asp)} {vertaal(nn)} staat in de ene maand in huis {min(hs)} en in de andere in huis {max(hs)}')
    print(f'   kalendervermeldingen gecontroleerd: {nk}')
else:
    print('   ! geen maandkaarten gevonden: kalendercontrole niet uitgevoerd')
# 1g · geboortetijdnoot volgens v4.9 B: elke wissel binnen de marge staat in de noot (punt, huis/teken, minuten, chartheerser)
def getal_woorden(n):
    if EN:
        e=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen']
        w=e[n] if n<20 else ['','','twenty','thirty','forty','fifty'][n//10]+('-'+e[n%10] if n%10 else ''); return {w,w.replace('-',' ')}
    e=['nul','een','twee','drie','vier','vijf','zes','zeven','acht','negen','tien','elf','twaalf','dertien','veertien','vijftien','zestien','zeventien','achttien','negentien']
    if n<20: return {e[n],'één'} if n==1 else {e[n]}
    u=e[n%10]; return {(u+('ën' if u.endswith('e') else 'en') if n%10 else '')+['','','twintig','dertig','veertig','vijftig'][n//10]}
if FACTS and 'tijdnoot' in FACTS:
    tn_=FACTS['tijdnoot']; mn=re.search(r'<p[^>]*>((?:(?!</p>).)*?'+NOOT_LAB+r':(?:(?!</p>).)*)</p>',H,flags=re.S); noot=plain(mn.group(1)) if mn else ''   # met dubbele punt: niet de technische regel onder de titel
    print(f"1g geboortetijdnoot: zekerheid {tn_.get('zekerheid')} · nodig {tn_.get('nodig')} · wissels {len(tn_.get('wissels') or [])} · noot {'aanwezig' if noot else 'ontbreekt'}")
    for w in tn_.get('wissels') or []: print(f"   {w['wat']} {w['soort']} {w['van']} → {w['naar']} bij {w['minuten']} min {w.get('richting','')}"+(f" · chartheerser {w['chartheerser_van']} → {w['chartheerser_naar']}" if w.get('chartheerser_naar') else ''))
    if tn_.get('nodig') and not noot: fail('geboortetijdnoot ontbreekt, terwijl de datalaag hem verplicht stelt (v4.9 B)')
    elif noot and tn_.get('zekerheid')!='onbekend':
        for w in tn_.get('wissels') or []:
            pn=vertaal(w['wat']); zin=' '.join(z for z in zinsdelen(noot) if re.search(r'\b'+re.escape(pn)+r'\b',z))
            mins=r'\b('+'|'.join([str(w['minuten'])]+sorted(getal_woorden(w['minuten'])))+r')\s*(minuten|minuut|min|minutes|minute)\b'
            mist=[]
            if not zin: mist.append(pn)
            RANG_NL=['eerste','tweede','derde','vierde','vijfde','zesde','zevende','achtste','negende','tiende','elfde','twaalfde']   # v7.1: "je zevende huis"
            if w['soort']=='huis' and not re.search(r'\b(huis|house) '+str(w['naar'])+r'\b|\b'+ORDW[w['naar']-1]+r' house\b|\b'+RANG_NL[w['naar']-1]+r' huis\b',zin): mist.append(f"huis {w['naar']}")
            if w['soort']=='teken' and not re.search(r'\b'+re.escape(vertaal(w['naar']))+r'\b',zin): mist.append(vertaal(w['naar']))
            if w.get('chartheerser_naar') and w['chartheerser_naar']!=w.get('chartheerser_van') and not re.search(r'\b'+re.escape(vertaal(w['chartheerser_naar']))+r'\b',noot): mist.append(f"chartheerser {vertaal(w['chartheerser_naar'])}")
            if not re.search(mins,zin.lower()): mist.append(f"{w['minuten']} minuten")
            mist and fail(f"geboortetijdnoot noemt de wissel {pn} {w['van']} → {w['naar']} ({w['minuten']} min {w.get('richting','')}) niet goed, mist: {', '.join(mist)}")
elif a.facts: pass   # melding staat al bij 1c
else: print('   ! geen --facts: geboortetijdnoot v4.9 B niet gecontroleerd')
# 1e · numerologie met twee onafhankelijke rekenwijzen
def red2(n):
    while n>9 and n not in (11,22,33): n=sum(map(int,str(n)))
    return n
lp1=lp(a.d,a.m,a.j)[0]; lp2=red2(red2(a.d)+red2(a.m)+red2(a.j))
print(f'1e Levenspad {lp1} / controle {lp2} · vlak {red2(sum(map(int,f"{a.d}{a.m}{a.j}")))} · geboortedag {reduceer(a.d)}')
lp1!=lp2 and fail('Levenspad verschilt tussen de twee rekenwijzen')
for jr in (a.j and 2026, 2027):
    p1=lp(a.d,a.m,jr)[0]; p2=red2(red2(a.d)+red2(a.m)+red2(jr)); print(f'   Persoonlijk Jaar {jr}: {p1} / controle {p2}'); p1!=p2 and fail(f'PJ {jr} verschilt')
L2={c:(ord(c)-65)%9+1 for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'}
for w in ('uitdrukking','zielenurge','persoonlijkheid'):
    r1=naamgetal(a.naam,w)[0]; print(f'   {w}: {r1}  {naamgetal(a.naam,w)[1]}')
gg=groeigetallen(a.naam,a.d,a.m,a.j)
print('   groeigetallen: samengesteld',gg['samengesteld'],'· returning',gg['returning'] or 'geen','· keynote',gg['keynote'],'×',gg['keynote_count'],'· untrained',gg['missing'] or 'geen')
for k,v in gg['returning'].items():
    if str(v) not in T: fail(f'returning number {v} ({k}) staat niet in het document')
if not gg['returning'] and re.search(r'Returning numbers\s+(13|14|16|19)\b',T): fail('document noemt een returning number dat niet bestaat')

# ============ RONDE 2 · NIETS OVERGENOMEN VAN ANDERE BLUEPRINTS ============
sectie('RONDE 2 · OVERGENOMEN TEKST EN ANDERMANS GEGEVENS')
def zinnen(t): return [z.strip() for z in re.split(r'(?<=[.!?])\s+',t) if len(z.split())>=9]
vast=set()
for k in dir(szinn_vast):
    v=getattr(szinn_vast,k)
    if isinstance(v,str): vast.update(zinnen(plain(v)))
std=[l.strip() for l in open(os.path.join(HERE,'standaardzinnen_en.txt' if LANG=='en' else 'standaardzinnen.txt')) if l.strip() and not l.startswith('#')]
def is_std(z): return z in vast or any(x in z for x in std) or z.count(' · ')>=3 or re.match(r'^\W*(0\d|1[0-3]) ',z)
eigen=[z for z in zinnen(T2) if not is_std(z)]
T_eigen=' '.join(eigen)
blokken=[b for b in (plain(x) for x in re.split(r'</p>|</div>|</li>|</td>|</h[1-6]>|<br>|</section>|<p[ >]|<div[ >]',re.sub(r'<svg.*?</svg>|<table class="toc">.*?</table>','',H,flags=re.S))) if len(b.split())>=9]
def woorden(t): return re.findall(r"[a-zà-ÿ0-9']+",unicodedata.normalize('NFC',t.lower()))
FAIL_N, WARN_N = 14, 9   # 14+ woorden letterlijk gelijk = overname (fout); 9-13 = sjabloonzin (waarschuwing)
eerste=a.naam.split()[0]
# Vaste beginwoorden en sjabloonzinnen met voor iedereen gelijke feiten tellen niet als overname: het begin van elke permission, de vaste
# prompt-opening en een lunatie ("op 24 december is er een volle maan in kreeft in ..."): die datum en dat teken heeft elke klant van die maand.
MND_A='|'.join(x.lower() for x in _MND[LANG]); TK_A='|'.join(vertaal(x).lower() for x in S)
SJABLOON=re.compile(r"ik geef mezelf toestemming om|i give myself permission to|ik ben \w+|i am \w+|"
    r"(?:op |on )?(?:\d{1,2} (?:"+MND_A+r")|(?:"+MND_A+r") \d{1,2})(?: is| valt| falls| brings| there is)?(?: er)?(?: een| a| de| the)? (?:nieuwe|volle|new|full) (?:maan|moon)(?: (?:in|valt in|vlak bij|bij|close to|near))?(?: (?:"+TK_A+r"))?(?: in| into)?|"
    # vaste omschrijving van een Persoonlijk Jaar ("persoonlijk jaar 9, een jaar van afronden en loslaten"): die heeft elke klant met dat jaar
    r"(?:(?:vanaf|from) (?:"+MND_A+r") \d{4} )?(?:begint |begins )?(?:is )?(?:je |your |een |a )?(?:persoonlijke? jaar|personal year) \d+(?: is)?(?: een| a)?(?: (?:jaar|year) (?:van|of))? \w+(?: (?:en|and) \w+)?")
def sjabloon_rest(r): return len(SJABLOON.sub(' ',r).split())
TEST_BESTAND=re.compile(r'_(?:Test|TEST)_|_TEST-|Blueprint_Test\b')   # testorders in het corpus doen niet mee
def runs(own, other_ng, excl, n):
    out=[]; i=0
    while i<=len(own)-n:
        g=tuple(own[i:i+n])
        if g in other_ng and g not in excl:
            j=i
            while j<=len(own)-n and tuple(own[j:j+n]) in other_ng and tuple(own[j:j+n]) not in excl: j+=1
            out.append(' '.join(own[i:j+n-1])); i=j+n-1
        else: i+=1
    return out
if a.andere and os.path.isdir(a.andere):
    import pymupdf
    namen=set(); bestanden=sorted(fp for fp in glob.glob(os.path.join(a.andere,'*')) if not TEST_BESTAND.search(os.path.basename(fp)))
    anoniem={fp:f'eerdere Blueprint #{i+1}' for i,fp in enumerate(bestanden)}   # nooit voornaam of ordernummer van een andere klant in rapport of log
    schrijf=[woorden(t) for t in teksten(json.load(open(a.schrijftekst)))] if a.schrijftekst else None
    base_txt=' '.join(plain(getattr(szinn_vast,k)) for k in dir(szinn_vast) if isinstance(getattr(szinn_vast,k),str))+' '+' '.join(std)
    for fp in bestanden:
        base=anoniem[fp]
        mt=re.search(r'Blueprint_([A-Za-zÀ-ÿ]+)',os.path.basename(fp))
        if mt and mt.group(1)!=eerste: namen.add(mt.group(1))
        if fp.lower().endswith('.pdf'): tx=' '.join(p.get_text() for p in pymupdf.open(fp))
        elif fp.lower().endswith(('.html','.htm','.txt','.md')): tx=plain(open(fp,errors='ignore').read())
        else: continue
        tx=re.sub(r'-\s+','',tx); ow=woorden(tx); bw=woorden(base_txt); base6={tuple(bw[i:i+6]) for i in range(len(bw)-5)}
        for n,soort in ((FAIL_N,'fout'),(WARN_N,'waarschuwing')):
            other={tuple(ow[i:i+n]) for i in range(len(ow)-n+1)}; excl={tuple(bw[i:i+n]) for i in range(len(bw)-n+1)}
            if schrijf is not None: other&={tuple(w[i:i+n]) for w in schrijf for i in range(len(w)-n+1)}   # alleen wat de schrijflaag schreef
            for r in [r for blok in blokken for r in runs(woorden(blok),other,excl,n)]:
                rw=r.split(); cov=[False]*len(rw)
                for i in range(len(rw)-5):
                    if tuple(rw[i:i+6]) in base6:
                        for k in range(i,i+6): cov[k]=True
                if sum(cov)>=0.8*len(rw): continue   # vrijwel volledig vaste/sjabloontekst
                if sum(w.isdigit() or len(w)==1 for w in rw)>=0.5*len(rw): continue   # rekentabel van de eigen naam/datum, geen tekst
                if sjabloon_rest(r)<n: continue   # zonder vaste beginwoorden of lunatie-sjabloon blijft er te weinig over
                if soort=='fout': fail(f'{len(r.split())} woorden letterlijk gelijk aan {base}: "{r[:120]}…"')
                elif len(r.split())<FAIL_N: print(f'   ! sjabloonzin ook in {base} (herschrijf bij voorkeur): "{r}"')
    print(f'   vergeleken met {len(bestanden)} eerdere Blueprints (testorders niet meegeteld)')
    for n in sorted(namen):
        if re.search(r'\b'+re.escape(n)+r'\b',base_txt): continue   # naam uit de vaste tekst (de facilitator), geen andere klant
        if re.search(r'\b'+re.escape(n)+r'\b',T): fail(f'naam van een andere klant in het document ({len(n)} letters, begint met {n[0]})')
else:
    print('   geen --andere map opgegeven: overname-controle NIET uitgevoerd (verplicht vóór oplevering)'); fail('overname-controle niet uitgevoerd')
# andere voornamen dan de klant in persoonlijke tekst
print(f'   voornaam klant: {eerste} · komt {T.count(eerste)} keer voor')

# ============ RONDE 3 · NIETS VERZONNEN ============
sectie('RONDE 3 · NIETS VERZONNEN')
cit=[c for c in re.findall(r'["“]([^"”]{6,200})["”]',T)]
vastcit=set(re.findall(r'["“]([^"”]{6,200})["”]',' '.join(plain(getattr(szinn_vast,k)) for k in dir(szinn_vast) if isinstance(getattr(szinn_vast,k),str))))
ROEP=(FACTS or {}).get('roepnaam') or a.voornaam
eigen_cit=[c for c in cit if c not in vastcit and not c.startswith(eerste) and not (a.voornaam and c.startswith(a.voornaam)) and not (ROEP and c.startswith(ROEP)) and 'Remember who you are' not in c]
if a.intake:
    it=re.sub(r'\s+',' ',open(a.intake).read())
    for c in eigen_cit:
        if c.strip(' .') not in it: fail(f'citaat staat niet letterlijk in de intake: "{c[:90]}"')
    print(f'   citaten gecontroleerd tegen de intake: {len(eigen_cit)}')
    # v5.0 #3: citaat in een andere taal dan de Blueprint: letterlijk, met de vertaling tussen haakjes erachter
    SW={'nl':{'de','het','een','ik','je','niet','van','dat','met','voor','op','mijn','maar','wat','zijn','naar','ook','wil','heel'},
        'en':{'the','and','i','you','not','of','that','with','for','on','my','but','what','are','to','it','me','want','really'}}
    for c in eigen_cit:
        w=re.findall(r"[a-zà-ÿ']+",c.lower()); sc={k:sum(x in v for x in w) for k,v in SW.items()}; ander='nl' if LANG=='en' else 'en'
        if sc[ander]>=2 and sc[ander]>sc[LANG] and not re.search(re.escape(c)+r'["”]\s*\(',T):
            print(f'   ! citaat in een andere taal dan de Blueprint zonder vertaling tussen haakjes erachter: "{c[:90]}"')
else:
    print(f'   geen intake: citaten buiten de vaste teksten horen er niet in · gevonden: {len(eigen_cit)}')
    for c in eigen_cit:
        if ' · ' in c: continue
        fail(f'citaat zonder intake (verzonnen?): "{c[:90]}"')
# derde persoon over de klant (v4.9 C2) en kleine letters bij planeetnamen (C3): alleen in geschreven tekst, nooit in vaste tekst
bron=AI if AI is not None else eigen
if EN:
    PRON=r"\b(she|her|hers|herself|he|him|his|himself)\b"; TWEEDE=r"(?i:\b(you|your|yours|yourself|me|my|mine|myself)\b)|\bI\b"
    ANDER=r"\b(mother|father|mum|mom|dad|parents?|partner|husband|wife|ex|boyfriend|girlfriend|sons?|daughters?|child|children|sisters?|brothers?|friends?|boss|colleagues?|people|others?|grand\w+|aunt|uncle)\b"
else:
    PRON=r"\b(ze|zij|haar|zijzelf)\b"; TWEEDE=r"(?i)\b(je|jij|jou|jouw|jezelf|ik|mij|me|mijn|mezelf)\b"
    ANDER=r"\b(moeder|vader|ouders?|partner|ex|vriend|vriendin|vrienden|zoon|dochter|kind|kinderen|zus|zussen|broer|oma|opa|tante|oom|collega'?s?|mensen|ander|andere|anderen)\b"
ENKEL={'is','heeft','wil','kan','zal','mag','moet','was','had','wordt','durft','gaat','doet','staat','komt','voelt','weet','denkt','zegt','vindt','ziet','houdt','blijft','werkt','leert','draagt'}
def meervoud(z,m):
    # NL "ze/zij" is ook meervoud ("ze veranderen je"): meervoud als het zinsdeel erna op een -en-vorm leunt en geen enkelvoudig werkwoord heeft
    if EN or m.group(1).lower() not in ('ze','zij'): return False
    w=re.split(r'[,.;:()!?]',z[m.end():])[0].split()
    return bool(w) and not ENKEL&{x.lower() for x in w} and (w[0].lower().endswith('en') or w[-1].lower().endswith('en'))
# ponytail: heuristiek, bewust conservatief. Een zin telt als derde persoon over de klant als hij ze/zij/haar/zijzelf (EN she/her/he/his/him)
# bevat en NIET: (1) ook je/jij/jouw/ik/mijn (EN you/your/I/my) noemt, (2) een ander noemt (moeder, partner, mensen, ander …),
# (3) direct volgt op zo'n zin over een ander, (4) NL: in een tekstblok staat waar Maan of Venus (vrouwelijk: "haar eigen teken") buiten
# haakjes voorkomt, (5) NL ze/zij meervoud lijkt. Citaten tussen aanhalingstekens tellen niet. Mist dus "je bent iemand die ze …";
# wil je strenger, laat (1) vallen voor bijzinnen met "iemand die".
derde=[]
# EN: een voornaamwoordgroep (he/him/his of she/her) die minstens twee keer in een zin met "you/your" staat, gaat in dit document over een ander
# (Theresa: "he will not choose you") en telt dan niet als derde persoon over de klant ("The pattern with him").
GROEP={'he':'m','him':'m','his':'m','himself':'m','she':'v','her':'v','hers':'v','herself':'v'}
ander_groep={g for g in 'mv' if EN and sum(1 for b in bron for z in zinsdelen(b) if re.search(TWEEDE,z) and any(GROEP[m.group(1).lower()]==g for m in re.finditer(PRON,z,flags=re.I)))>=2}
for blok in bron:
    blok=re.sub(r'["“][^"”]*["”]','',blok)
    if not EN and re.search(r'\b(Maan|Venus|venus)\b|\b(je|jouw) maan\b',re.sub(r'\([^)]*\)','',blok)): continue
    vorige_ander=False; vorige_naam=False
    for z in zinsdelen(blok):
        hits=[m for m in re.finditer(PRON,z,flags=re.I) if not meervoud(z,m) and not (EN and GROEP[m.group(1).lower()] in ander_groep)]
        ander=bool(re.search(TWEEDE,z) or re.search(ANDER,z,flags=re.I))
        zelf=re.search(r'\bzijzelf\b',z,flags=re.I) and not re.search(TWEEDE,z)   # "zijzelf" gaat altijd over de klant
        # test 7/8: alleen als het echt over de klant kan gaan; bij twijfel niet melden ("het stelt haar alleen uit" = de wond,
        # "details ... op het moment dat ze nuttig zijn" = meervoud). Afkeuren bij: de voornaam in de zin; of zij/ze/she/he als
        # onderwerp met een enkelvoudig werkwoord direct na een zin met de voornaam; of (EN) een zin die met She/He/Her/His begint.
        # test 10: de voornaam alleen als aanspreekvorm ("Sanne, …", "…, Sanne, …", "…, Sanne?"); elders (onderwerp, na een voorzetsel,
        # bezittelijk "Sannes") is het derde persoon, ook zonder ze/haar
        naam=bool(a.voornaam and re.search(r'\b'+re.escape(a.voornaam)+r'\b',z))
        if a.voornaam and any(not (re.search(r'\b(ik ben|i am)\s*$',z[:m.start()],flags=re.I) or ((not z[:m.start()].strip() or z[:m.start()].rstrip()[-1:] in ',;:(') and (m.group(0)==a.voornaam) and (not z[m.end():].strip() or z[m.end():].lstrip()[:1] in ',?!.:;')))
                              for m in re.finditer(r"\b"+re.escape(a.voornaam)+r"(?:'?s)?\b",z)):
            derde.append(z); vorige_naam=True; continue
        ev=re.search(r'\b(zij|ze)\s+(is|was|heeft|had|kan|kon|wil|zal|zou|mag|moet|wordt|werd|\w+t)\b(?!\s+(?:zijn|worden|hebben))',z,flags=re.I) if not EN else \
            re.search(r'\b(she|he)\s+(is|was|has|had|can|could|will|would|may|might|must|should|does|did|\w+s)\b',z,flags=re.I)
        begin=EN and re.match(r'\s*(She|He|Her|His)\b',z)
        if hits and (zelf or ((naam or (ev and vorige_naam) or begin) and not ander and not vorige_ander)): derde.append(z)
        vorige_ander=bool(hits) and ander; vorige_naam=naam
for z in dict.fromkeys(derde): fail(f'derde persoon over de klant: "{z[:120]}"')
print(f'   derde persoon over de klant: {len(derde)} zin(nen) in {len(bron)} geschreven tekstblokken')
if EN: KL=r"\b(?:(?:your|natal)\s+(sun|moon|mars|mercury)|(venus|jupiter|saturn|uranus|neptune|pluto|chiron|ascendant|midheaven|north node|south node))\b"
else:  KL=r"\b(?:(?:je|jouw|natale|eigen|geprogresseerde)\s+(zon|maan|mars)|(mercurius|venus|jupiter|saturnus|uranus|neptunus|pluto|chiron|ascendant|midhemel|noordknoop|zuidknoop))\b"
kl=[m.group(0) for blok in bron for m in re.finditer(KL,blok)]   # hoofdlettergevoelig: "Venus" telt niet, "venus" wel; "volle maan" en "zonlicht" niet
print(f'   planeetnamen met kleine letter: {len(kl)}' + (f' · ! waarschuwing, schrijf met hoofdletter: {sorted(set(kl))}' if kl else ''))
# feiten in de geschreven tekst (controle van 19 okt 2026): alleen in wat de schrijflaag schreef, citaten tellen niet
EL_VAN={s:e for e,ts in (('vuur',S[0::4]),('aarde',S[1::4]),('lucht',S[2::4]),('water',S[3::4])) for s in ts}
TKL={vertaal(s).lower():s for s in S}; TK_RX='|'.join(map(re.escape,sorted(TKL,key=len,reverse=True)))
ELW={'fire':'vuur','earth':'aarde','air':'lucht','water':'water'} if EN else {e:e for e in EL_VAN.values()}
TELW={w:i for i,w in enumerate(('zero','one','two','three','four','five','six','seven','eight','nine','ten') if EN else ('nul','één','twee','drie','vier','vijf','zes','zeven','acht','negen','tien'))}; TELW['een']=1
ZWAK=r'almost|barely|hardly|little|scarcely' if EN else r'bijna|nauwelijks|weinig'
NUL=[vertaal(e) for e,v in ch.get('elementen',{}).items() if v==0]
KRUIS=any(re.search(r'groot kruis|grand cross',v) for v in (FACTS or {}).get('verdieping',[]))
nf=0
NABIJ=re.compile(r'vlak ?bij|dicht ?bij|naast elkaar|naast je|op je (?:ascendant|midhemel)|samen met je|close to|close together|right next to|next to your|side by side|on your (?:ascendant|midheaven)|together with your')
NABIJ_ORB=8   # conjunctie-orb voor "vlak bij" (Elly: samen = conjunctie; 3.1 rekent conjuncties tot 6-8°)
NM={**{p:p for p in pts},**{vertaal(p):p for p in pts}}; NM_RX='|'.join(map(re.escape,sorted(NM,key=len,reverse=True)))
for z in (z for b in bron for z in zinsdelen(re.sub(r'["“][^"”]*["”]','',b))):
    zl=z.lower(); q=f'"{z[:110]}"'; nf+=1
    if re.search(r'verjaardag|birthday',zl) and re.search(r'persoonlijke? jaar|personal year',zl):   # v5.0 #4
        fail(f'Persoonlijk Jaar gekoppeld aan de verjaardag (het wisselt op 1 januari) in {q}')
    for m in re.finditer(r'\b(fire|earth|air|water)[- ]signs?\b' if EN else r'\b(vuur|aarde|lucht|water)-?tekens?\b',zl):   # v5.0 #5
        tk=sorted((abs(t.start()-m.start()),TKL[t.group(1)]) for t in re.finditer(r'\b('+TK_RX+r')\b',zl))
        if tk and tk[0][0]<=60 and EL_VAN[tk[0][1]]!=ELW[m.group(1)]: fail(f'{vertaal(tk[0][1])} hoort bij {vertaal(EL_VAN[tk[0][1]])}, niet bij {m.group(1)} in {q}')
    for m in re.finditer(r'\b(\d+|'+'|'.join(TELW)+r') (?:planeten|planets) (?:staan |stand |are )?in ('+TK_RX+r')\b',zl):   # v5.0 #6
        n=int(m.group(1)) if m.group(1).isdigit() else TELW[m.group(1)]; s_=TKL[m.group(2)]
        tel={sum(ch['pos'][p]['sign']==s_ for p,_ in P[:10]),sum(v['sign']==s_ for v in ch['pos'].values())}
        n not in tel and fail(f'"{m.group(0)}", maar de datalaag geeft {min(tel)} planeten in {vertaal(s_)} in {q}')
    for w in NUL:   # v5.0 #7
        if re.search(rf'\b{w}\w*\b[^.;:,]{{0,40}}\b({ZWAK})\b|\b({ZWAK})\b[^.;:,]{{0,40}}\b{w}\b',zl): fail(f'{w} heeft 0 planeten: schrijf "ontbreekt", niet "bijna/nauwelijks/weinig" in {q}')
    if KRUIS and re.search(r't-kruis|t-square',zl): fail(f'de datalaag geeft een groot kruis, de tekst noemt het T-kruis in {q}')   # v5.0 #8
    if re.search(r'zware plane(et|ten)|heavy planets?',zl) and re.search(r'\b(Mars|Venus|Mercurius|Mercury|Zon|Sun|Maan|Moon)\b',z):   # v5.0 #9
        fail(f'"zware planeet" in een zin met een persoonlijke planeet (zwaar = Jupiter t/m Pluto): {q}')   # test 6: feitelijk onjuist = afkeuring
    if NABIJ.search(zl) and not re.search(r'\b(niet|geen|not|no longer)\s+(\w+\s+)?('+NABIJ.pattern+')',zl) and not re.search(r'maan valt|volle maan|nieuwe maan|full moon|new moon|transit|natale|natal|keert (dan )?om|turns? (back|around)|diezelfde dag|that same day|\b('+'|'.join(x.lower() for x in _MND[LANG])+r')\b|in de komende|halfjaar|half year',zl):   # kalender/transits: lopende planeet   # v5.0 #10 (alleen de geboortekaart)
        ns=list(dict.fromkeys(NM[m.group(1)] for m in re.finditer(r'\b('+NM_RX+r')\b',z)))
        doel=re.search(r'(?:vlak ?bij|dicht ?bij|naast|op|samen met|close to|next to|on|together with) (?:je|jouw|your) ('+NM_RX+r')\b',z,flags=re.I)
        if doel and NM.get(doel.group(1)) in ns:   # "A, B en C vlak bij je X": elk ander punt tegen X
            X_=NM[doel.group(1)]; af=sorted(((abs((pts[x]-pts[X_]+180)%360-180),x,X_) for x in ns if x!=X_),reverse=True)
        else:
            af=sorted((abs((pts[x]-pts[y]+180)%360-180),x,y) for x,y in itertools.combinations(ns,2))
        if af and af[0][0]>NABIJ_ORB:   # test 6: "Mars vlak bij je Ascendant" bij 12° is een feitfout
            x=af[0][1]; wel=[vertaal(y) for y in pts if y!=x and abs((pts[x]-pts[y]+180)%360-180)<=NABIJ_ORB]
            fail(f'"{NABIJ.search(zl).group(0)}" bij {af[0][0]:.0f}° afstand tussen {vertaal(af[0][1])} en {vertaal(af[0][2])} (alleen binnen {NABIJ_ORB}°; '
                 f'vlak bij {vertaal(x)} staat {", ".join(wel) or "niets"}) in {q}')
    if re.search(r'\b(sextiel|driehoek|sextile|trine)\b',zl) and re.search(r'\b(scherp\w*|gespannen|spanning|botsing|botst|wrijving|sharp|tense|tension|clash\w*|friction)\b',zl):   # v5.0 #15
        fail(f'sextiel/driehoek is harmonisch, niet scherp of gespannen: {q}')   # test 6: feitelijk onjuist = afkeuring
    # test 6: "X valt terug naar Y" moet kloppen met de reductie (11 -> 2, nooit 11 -> 1)
    for mr in re.finditer(r'\b(\d{1,2})\b[^.;:]{0,80}?\b(?:valt terug naar|terugvalt naar|wordt dan|reduces to|falls back to)\s+(?:een\s+|a\s+)?(\d{1,2})\b',z):
        x_,y_=int(mr.group(1)),int(mr.group(2)); keten=[x_]
        while keten[-1]>9: keten.append(sum(map(int,str(keten[-1]))))
        if y_ not in keten[1:]: fail(f'getal: {x_} valt terug naar {keten[-1]}, niet naar {y_} in {q}')
print(f'   feitencontrole geschreven tekst (verjaardag/PJ, element, telling, ontbrekend element, groot kruis): {nf} zinnen')
# test 6: een transit buiten de kalender ("Het moment", lagen) met een aspectwoord moet kloppen met transits.py van dit halfjaar:
# "keert terug op zijn eigen plek" alleen bij een conjunctie, "tegenover" bij een oppositie, "steunt" bij sextiel/driehoek, "schuurt" bij vierkant/oppositie
_c=json.load(open(a.schrijftekst)) if a.schrijftekst else {}
KAL_ZIN={plain(z).strip() for m in ((_c.get('integratie') or {}).get('maanden') or []) for z in zinsdelen(plain(str(m.get('transits',''))))}
TWOORD=[(r'(?<!niet )(?<!verder niet )keert (?:\w+ ){0,3}terug op|terugkeert op|op (?:zijn|haar) eigen plek|return(?:s|ing)? to its own|valt (?:\w+ ){0,2}samen|staat (?:\w+ ){0,2}op (?:je|jouw|zijn)|meets|sits on','conjunct'),
        (r'staat (?:\w+ ){0,2}tegenover|tegenover|opposite|opposes','oppositie'),(r'steunt|werkt mee|supports|works with','sextiel driehoek'),(r'schuurt|botst|wringt|rubs|clash','vierkant oppositie')]
nt=0
if 'TR' in dir() and TR:
    TPN={**{p:p for p in ('Jupiter','Saturnus','Uranus','Neptunus','Pluto','Chiron')},**{vertaal(p):p for p in ('Jupiter','Saturnus','Uranus','Neptunus','Pluto','Chiron')}}
    for z in (z for b in bron for z in zinsdelen(b)):
        if not re.search(r'\b(transit\w*|'+MND_RX+r'|dit halfjaar|this half year|terug op|keert)\b',z,flags=re.I): continue
        if plain(z).strip() in KAL_ZIN: continue   # test 7: kalenderzin: die controleert 1f al tegen transits.py
        tps=list(re.finditer(r'\b('+'|'.join(TPN)+r')\b',z))
        for i_,mt in enumerate(tps):
            # test 10: elk aspectwoord hoort bij de transitplaneet van zijn eigen deelzin: van het einde van de vorige transitplaneet
            # tot het begin van de volgende ("valt Saturnus samen met je Ascendant, … en Jupiter steunt die plek")
            stuk=z[(tps[i_-1].end() if i_ else 0):(tps[i_+1].start() if i_+1<len(tps) else len(z))]
            tp=mt.group(1); tn=TPN[tp]; eigen=re.search(r'eigen plek|own place|eigen '+re.escape(tp)+r'|own '+re.escape(tp)+r'|its own',stuk,flags=re.I)
            nat=[NM[m] for m in re.findall(r'\b(?:je|jouw|your)\s+(?:eigen\s+|own\s+)?('+NM_RX+r')\b',stuk)]
            doel=tn if eigen else (nat[0] if nat else None)
            echt={x[2] for x in TR if x[1]==tn and x[3]==doel}
            if not doel or not echt: continue
            for rx,soort in TWOORD:
                if re.search(rx,stuk,flags=re.I):
                    nt+=1
                    if not echt & set(soort.split()): fail(f'transit {vertaal(tn)} → {vertaal(doel)}: de tekst zegt {soort.split()[0]}, transits.py geeft {", ".join(sorted(echt))} in "{z[:110]}"')
                    break
print(f'   aspectwoorden bij transits buiten de kalender gecontroleerd: {nt}')
# naam zoals op de akte (v5.0 #14): overal met dezelfde hoofdletters
nw=a.naam.split()
for x in [a.naam]+[' '.join(nw[i:i+2]) for i in range(len(nw)-1) if nw[i][:1].isupper() and nw[i+1][:1].isupper()]:
    for v in sorted({m.group(0) for m in re.finditer(r'\b'+re.escape(x)+r'\b',T,flags=re.I)}-{x}): fail(f'naam wijkt af van de geboortenaam: "{v}" in plaats van "{x}"')
# geboortegegevens overal gelijk
inv=ch.get('invoer',{})
if inv:
    y,mo,dd=inv['datum'].split('-'); maanden=[m.lower() for m in _MND[LANG]]
    datum_nl=f"{int(dd)} {maanden[int(mo)-1]} {y}"
    print(f'   geboortedatum "{datum_nl}" komt {T.lower().count(datum_nl)} keer voor; tijd {inv["tijd"]} {T.count(inv["tijd"])} keer')
    T.lower().count(datum_nl)==0 and fail('geboortedatum staat niet in het document')
    for mm in re.finditer(r'\b(\d{1,2}) ('+'|'.join(maanden)+r') (19\d\d|20[01]\d)\b',T.lower()):
        if mm.group(0)!=datum_nl: fail(f'andere geboortedatum in het document: {mm.group(0)}')
# verboden claims en vormen
tx=[('em-dash in proza',r'[a-z,] — [a-z]'),('u/uw',r'\b(uw|U)\b [a-zà-ÿ]'),('Hz',r'\bHz\b'),('oude handelsnaam',r'(?i)\b1\s?1\s?0\s+L\w*\s*(&|and|en)\s*B'),('oude signatuur','nooit verloren'),
    ('permission slips','ermission slip'),('Waarneming als gave',r'Gave 0\d Waarneming'),('Szinn',r'\bSzinn\b'),('zeldzaam/uniek',r'\b(zeldzaam|zeldzame|uniek)\b'),
    ('causaal',r'verklaart waarom|bewijst|is de reden dat|zorgt ervoor dat'),('medisch',r'\b(diagnose|ziekte|stoornis)\b'),('percentages/frequentie',r'\b\d+ ?(procent|%) van (alle|de) (mensen|kaarten)')]
if LANG=='en':   # dezelfde controles, Engelse woorden
    tx=[('em-dash in proza',r'[a-z,] — [a-z]'),('Hz',r'\bHz\b'),('oude signatuur','never lost'),('permission slips','ermission slip'),('Szinn',r'\bSzinn\b'),
        ('zeldzaam/uniek',r'\b(rare|unique)\b'),('causaal',r'explains why|proves that|is the reason that|ensures that'),('medisch',r'\b(diagnosis|disease|disorder|illness)\b'),
        ('percentages/frequentie',r'\b\d+ ?(percent|%) of (all|the) (people|charts)')]
for lab,rx in tx:
    n=len(re.findall(rx,T_eigen if lab in ('medisch','zeldzaam/uniek','causaal','percentages/frequentie') else T)); print(f'   {lab}: {n}'); n and fail(f'{lab}: {n}×')
# v7.1 §8: vaste aantallen (data-n en klassen uit build_blueprint.py)
VAST_N={'karakter':('data-n="karakter"',6),'valkuilen':('data-n="valkuil"',6),'talenten':('data-n="talent"',6),'elementkaarten':('data-n="element"',4),
        'schaduwkaarten':('class="note sh"',3),'praktijken':('data-n="praktijk"',7),'prompts':('class="prompt"',6),'reflectievragen':('data-n="reflectie"',10),
        'kalendermaanden':('data-n="maand"',6),'Inner Permissions':('class="perm"',8)}
cnt={k:H.count(m) for k,(m,_) in VAST_N.items()}
print('   aantallen (§8):',' · '.join(f'{k} {v}' for k,v in cnt.items()))
for k,(_,n) in VAST_N.items():
    cnt[k]!=n and fail(f'{k}: {cnt[k]} in plaats van {n}')

# ============ RONDE 4 · EDITIES, INHOUDSOPGAVE, GEEN QR (v7.1 §7, §15) ============
sectie('RONDE 4 · EDITIES, INHOUDSOPGAVE, GEEN QR')
# geen QR, nergens; "QR-code van jouw ziel" is beeldspraak in de vaste mandalatekst (§19)
T_qr=T
for z in zinnen(plain(MANDALA_P2)): T_qr=T_qr.replace(z,'')
n_qr=len(re.findall(r'\bQR\b',T_qr))+len(re.findall(r'<img[^>]+(qr|QR)',H))
print(f'   QR-codes: {n_qr}'); n_qr and fail(f'QR-code of verwijzing naar een QR-code in het document ({n_qr}×)')
# inhoudsopgave: elk anker bestaat precies één keer (§7.4)
toc=re.search(r'<table class="toc">.*?</table>',H,flags=re.S)
ankers=re.findall(r'<a href="#([^"]+)"',toc.group(0)) if toc else []
print(f'   inhoudsopgave: {len(ankers)} regels met paginanummer'); toc or fail('inhoudsopgave ontbreekt')
for x in ankers:
    k=len(re.findall(rf'\bid="{re.escape(x)}"',H)); k!=1 and fail(f'inhoudsopgave: anker "{x}" komt {k} keer voor')
boek='<section class="brief' in H if a.editie is None else a.editie=='boek'
refl_regel=any(plain(r).strip()=='Reflections' for r in re.findall(r'<tr>.*?</tr>',toc.group(0) if toc else '',flags=re.S))
if boek:
    nb=H.count('<section class="brief'); nd=H.count('<section class="refl bk"'); nr=H.count('<section class="refl bk rl"')
    print(f'   boek: brief {nb} · schrijfpagina\'s Deel I/II {nd-1} · Reflections aan het eind {1+nr}')
    nb!=1 and fail('boek: welkomstbrief ontbreekt'); nd!=5 and fail(f'boek: {nd-1} schrijfpagina\'s na Deel I en II in plaats van 4')
    nr+1<3 and fail(f'boek: {1+nr} Reflections-pagina\'s aan het eind, minimaal 3'); refl_regel or fail('boek: inhoudsopgave mist de regel Reflections')
else:
    SCHRIJF=r'schrijf hieronder|op de lijnen|in dit boek (op)?schrijven|write below|on the lines|write (it )?in this book'
    vuil=[x for x,c in (('welkomstbrief','<section class="brief' in H),('schrijfpagina\'s','class="refl' in H),('regel Reflections',refl_regel),
                        ('verwijzing naar schrijven in het boek',bool(re.search(SCHRIJF,T,flags=re.I)))) if c]
    print(f'   digitaal schoon: {"ja" if not vuil else ", ".join(vuil)}')
    for x in vuil: fail(f'digitaal: {x} hoort alleen in het boek')
cv=re.search(r'<section class="cover".*?</section>',H,flags=re.S); cvt=plain(cv.group(0)) if cv else ''
print(f'   voorkant: {cvt[:90].strip()}…')
cv or fail('voorkant ontbreekt')
if cv:
    '°' in cvt and fail('voorkant: graden op de voorkant (v7.1 §10.3: zonder graden)')
    re.search(r'SZINN Alignment Blueprint\s+\S',cvt) or fail('voorkant: "SZINN Alignment Blueprint" staat niet boven de naam')
    travel='class="travel' in H
    ('TRAVEL EDITION' in cvt)!=travel and fail('voorkant: label TRAVEL EDITION ' + ('ontbreekt op A5' if travel else 'hoort niet op A4'))
if a.pdf:
    import pymupdf
    D=pymupdf.open(a.pdf); n=D.page_count
    print(f'   PDF: {n} pagina\'s')
    boek and n%4 and fail(f'boek: {n} pagina\'s, niet deelbaar door 4')
    tp=next((p for p in D if label('Wat je in dit document vindt') in p.get_text() or KOP['inhoud_titel'] in p.get_text()),None)
    if tp:
        w=tp.get_text('words'); nums=[int(x[4]) for x in sorted(w,key=lambda x:(round(x[1]),x[0])) if x[4].isdigit() and x[0]>tp.rect.width*0.8 and x[1]<tp.rect.height*0.92]
        print(f'   paginanummers inhoudsopgave: {nums}')
        len(nums)!=len(ankers) and fail(f'inhoudsopgave: {len(nums)} paginanummers voor {len(ankers)} regels')
        any(b<a_ for a_,b in zip(nums,nums[1:])) and fail(f'inhoudsopgave: paginanummers lopen niet op: {nums}')
        any(x>n for x in nums) and fail('inhoudsopgave: paginanummer voorbij het einde')
    else: fail('inhoudsopgave niet gevonden in de PDF')
if a.edities:   # §15: kerntekst van de vier edities woord voor woord gelijk (brief, schrijfpagina's, Reflections, inhoudsopgave tellen niet)
    def kern(fp):
        x=open(fp).read()
        x=re.sub(r'<style.*?</style>|<svg.*?</svg>|<table class="toc">.*?</table>|<section class="(refl|brief) bk.*?</section>|<div class="travel-label">.*?</div>','',x,flags=re.S)
        return plain(x).split()
    ref=kern(a.edities[0]); verschil=[]
    for fp in a.edities[1:]:
        k=kern(fp)
        if k!=ref:
            i=next((j for j,(p,q) in enumerate(zip(ref,k)) if p!=q),min(len(ref),len(k)))
            verschil.append(f'{os.path.basename(fp)} wijkt af bij woord {i}: "{" ".join(ref[i:i+8])}" / "{" ".join(k[i:i+8])}"')
    print(f'   edities gelijk: {len(a.edities)} vergeleken, {len(ref)} woorden' + (f', {len(verschil)} verschil(len)' if verschil else ''))
    for v in verschil: fail(f'edities niet gelijk: {v}')

print('\n'+('RESULTAAT: OK, klaar voor oplevering' if not fout else f'RESULTAAT: {len(fout)} probleem/problemen · NIET opleveren'))
# logboek: elke controle wordt vastgelegd, per versie van het document
import hashlib, datetime
h=hashlib.sha256(open(a.html,'rb').read()).hexdigest()[:12]
log=os.path.splitext(a.html)[0].replace('_print','')+'_controlelog.txt'
with open(log,'a') as L:
    L.write(f"{datetime.datetime.now():%Y-%m-%d %H:%M} · versie {h} · {'OK' if not fout else str(len(fout))+' problemen'} · andere={bool(a.andere)} · intake={bool(a.intake)}\n")
ok_runs=[l for l in open(log) if f'versie {h} · OK' in l]
print(f'Controlelog: {log} · deze versie ({h}) is {len(ok_runs)} keer OK gecontroleerd' + ('' if len(ok_runs)>=3 else f' · nog {3-len(ok_runs)} keer nodig vóór oplevering'))
