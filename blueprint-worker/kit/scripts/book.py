# -*- coding: utf-8 -*-
"""SZINN Blueprint · drukbestanden voor Print&Bind (masterprompt v7.1 §12), uit de Boek-editie van build_blueprint.py.
  binnenwerk: de Boek-HTML zonder voor- en achterkant, 5 mm afloop (TrimBox/BleedBox), aangevuld met Reflections-lijnpagina's
              tot een veelvoud van 4 (de Boek-PDF zelf is ÷ 4 mét omslag, dus zonder omslag komen er twee bij)
  omslag:     één spread achterkant | rug | voorkant met 3 mm afloop; de foto loopt door over de rug; rugtekst
              "SZINN ALIGNMENT BLUEPRINT | NAAM [| TRAVEL EDITION]", wit met de naam in goud
Gebruik (in de map met de Boek-HTML): SZINN_FORMAAT=A5|A4 python3 book.py [rug_mm]
Zonder rugbreedte een schatting; de echte waarde komt van Print&Bind (rugbreedte-run van de worker).
Namen: A5 (Travel Edition) <stam>_BOEK_binnenwerk.pdf / _BOEK_omslag.pdf (de edge-function zoekt daarop), A4 _BOEK_A4_…"""
import glob, os, re, sys
import weasyprint

FORMAAT = os.environ.get('SZINN_FORMAAT', 'A5').upper()
A5 = FORMAAT == 'A5'
SPINE = float(sys.argv[1]) if len(sys.argv) > 1 else None
pat = '*_v7_A5_Travel_Edition_Bo*k*_print.html' if A5 else '*_v7_A4_Bo*k*_print.html'
bron = max(glob.glob(pat), key=os.path.getmtime)
H = open(bron).read()
stam = bron.split('_v7_')[0] + '_v7' + ('' if A5 else '_A4')
W, HH = (148, 210) if A5 else (210, 297)

cover = re.search(r'<section class="cover".*?</section>', H, re.S).group(0)
back = re.search(r'<section class="back">.*?</section>', H, re.S).group(0)
naam = re.search(r'<div class="cn">(.*?)</div>', cover, re.S).group(1).replace('<br>', ' ')
lijnpagina = re.findall(r'<section class="refl bk rl">.*?</section>', H, re.S)[-1].replace('refl bk rl"', 'refl bk rl opvul"', 1)   # aanvulling: zonder paginavoet
style = re.search(r'<style>(.*?)</style>', H, re.S).group(1)

# ---- binnenwerk ----
BLEED = """@page{bleed:5mm}
.full{width:calc(var(--w) + 10mm);height:calc(var(--h) + 10mm);margin:-5mm}
.full .ov{margin:0 5mm 5mm}
.brief{margin:0}
"""
binnen = H.replace(cover, '').replace(back, '').replace('</style>', f':root{{--w:{W}mm;--h:{HH}mm}}{BLEED}</style>', 1)
open(stam + '_BOEK_binnenwerk.html', 'w').write(binnen)
doc = weasyprint.HTML(filename=stam + '_BOEK_binnenwerk.html').render()
extra = (-len(doc.pages)) % 4
if extra:   # Reflections-lijnpagina's erbij vóór het colofon, nooit lege pagina's
    binnen = binnen.replace('<section class="colofonpag">', lijnpagina * extra + '<section class="colofonpag">', 1)
    open(stam + '_BOEK_binnenwerk.html', 'w').write(binnen)
    doc = weasyprint.HTML(filename=stam + '_BOEK_binnenwerk.html').render()
n = len(doc.pages)
assert n % 4 == 0, f'binnenwerk {n} pagina\'s, niet ÷ 4'
doc.write_pdf(stam + '_BOEK_binnenwerk.pdf')
print('binnenwerk', n, "pagina's")

# ---- omslag ----
if SPINE is None:   # ponytail: schatting (≈0,11 mm per vel); Print&Bind geeft de echte rugbreedte, die komt via de rug-run
    SPINE = round(n / 2 * 0.11 + 0.5, 1)
SW = 2 * W + SPINE
travel = ' | TRAVEL EDITION' if A5 else ''
rug_txt = (f'<div class="spt">SZINN ALIGNMENT BLUEPRINT | <span>{naam.upper()}</span>{travel}</div>' if SPINE >= 6 else '')
voor = cover.replace('class="cover"', 'class="cover vk"', 1)
voor = re.sub(r'style="background-image:url\([^)]*\)"', '', voor, count=1)
bg = re.search(r"background-image:url\('([^']+)'\)", cover).group(1)
OMSLAG = f"""
@page{{size:{SW}mm {HH}mm;margin:0;bleed:3mm;@bottom-center{{content:none}}}}
@page :left{{margin:0}} @page :right{{margin:0}}
.spread{{position:relative;width:{SW}mm;height:{HH}mm}}
.spread .back{{position:absolute;left:0;top:0;break-before:auto;page:auto}}
.foto{{position:absolute;left:{W}mm;right:-3mm;top:-3mm;bottom:-3mm;background:url('{bg}') right center/cover no-repeat}}
.spread .vk{{position:absolute;left:{W + SPINE}mm;top:0;page:auto;break-after:auto;background:none}}
.rug{{position:absolute;left:{W}mm;top:0;width:{SPINE}mm;height:{HH}mm}}
.spt{{position:absolute;left:50%;top:50%;width:{HH - 20}mm;transform:translate(-50%,-50%) rotate(90deg);text-align:center;
  font-family:Inter;font-size:{min(8, SPINE * 1.1):.1f}pt;letter-spacing:.25em;color:#fff;white-space:nowrap}}
.spt span{{color:#C9A96E}}
"""
chtml = (f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>{style}{OMSLAG}</style></head><body class="{"travel" if A5 else "a4"}">'
         f'<div class="spread"><div class="foto"></div>{back}<div class="rug">{rug_txt}</div>{voor}</div></body></html>')
open(stam + '_BOEK_omslag.html', 'w').write(chtml)
weasyprint.HTML(filename=stam + '_BOEK_omslag.html').write_pdf(stam + '_BOEK_omslag.pdf')
print('omslag', SW, 'x', HH, 'mm + 3 mm afloop · rug', SPINE, 'mm')
