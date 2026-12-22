# -*- coding: utf-8 -*-
"""SZINN Alignment Blueprint v7.1 · gedeelde opmaak (CSS per formaat), beelden en kleine HTML-helpers.
Maten, kleuren en fonts: kit/LAYOUT_V71.md (nagemeten uit Elly's v7.1-voorbeelden) en masterprompt v7.1 §10.
css(travel) geeft de CSS voor A4 (travel=False) of A5 Travel Edition (travel=True); de opmaakregels van §10.1
(maandkaarten heel, flow-vragen bij elkaar, pull nooit los, kapitaallabels niet afbreken, colofon zonder voetregel)
en de paginanummers van de inhoudsopgave (§7.4) staan hier, voor beide formaten."""
import os
from pathlib import Path
from string import Template

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.abspath(os.path.join(HERE, '..', 'assets'))
FONTDIR = os.path.join(ASSETS, 'fonts')


def _uri(*p):
    return Path(ASSETS, *p).as_uri()


# Vaste beelden v7.1 (§9.2, besluit Elly 16 november 2026): het donkere verloop zit al in de pixels, nooit CSS eroverheen.
COVER_PAD = os.path.join(ASSETS, 'img', 'v71', 'cover_piramide.jpg')
COVER_BG = _uri('img', 'v71', 'cover_piramide.jpg')
LOGO = _uri('img', 'v71', 'logo_szinn.png')
IMG = {k: _uri('img', 'v71', v + '.jpg') for k, v in dict(
    voor='natuur_1_paardenbloem', deel1='natuur_2_zonnebloem', herk='natuur_3_vetplant', deel2='natuur_4_sterrenstelsel',
    getallen='natuur_5_dennenappel', deel3='natuur_6_waterring', integ='natuur_7_stapel_stenen', slot='natuur_8_luchtballonnen').items()}


# ---------- helpers (ook gebruikt door szinn_vast en szinn_schaduw) ----------
def sec(kicker, title, lead=None, body='', id=None, cls=''):
    l = f'<p class="lead">{lead}</p>' if lead else ''
    i = f' id="{id}"' if id else ''
    return f'<section class="sec {cls}"{i}><div class="kicker">{kicker}</div><h1>{title}</h1>{l}{body}</section>'


def full(img, kicker, title, text, gouden_zin=None, id=None):
    """Fotopagina (deelopener): kicker, deeltitel, vaste tekst en de persoonlijke zin in goud."""
    i = f' id="{id}"' if id else ''
    gz = f'<p class="gz">{gouden_zin}</p>' if gouden_zin else ''
    return (f'<section class="full"{i} style="background-image:url(\'{img}\')"><div class="ov">'
            f'<div class="fk">{kicker}</div>{"<h1>" + title + "</h1>" if title else ""}<p>{text}</p>{gz}</div></section>')


def quotepage(img, kicker, text):
    return (f'<section class="full" style="background-image:url(\'{img}\')"><div class="ov q">'
            f'<div class="fk">{kicker}</div><p class="qt">{text}</p></div></section>')


def cards(items, cols=2, cls='card', eq=False):
    out = f'<div class="grid c{cols}{" eq" if eq else ""}">'
    for it in items:
        out += f'<div class="{cls}">{it}</div>'
    return out + '</div>'


def h3(t, sub=None):
    return f'<h3>{t}</h3>' + (f'<div class="sub">{sub}</div>' if sub else '')


def pull(text, label):
    return f'<div class="pull"><p>{text}</p><div class="plabel">{label}</div></div>'


# ---------- maten per formaat (A4 · A5 Travel Edition), LAYOUT_V71 §3–§13 ----------
MATEN = {
    False: dict(W=210, H=297, MT=22, MB=20, MI=18, MO=18, BODY=10.4, H1=26, H2=16, H3=14, H3P=13.5, LAB=7.6, FOOT=8, CARD=9.6, SMALL=9,
                LEAD=12.5, TAB=9.6, TH=7.6, CALN=26, CALT=12, CALX=8.9, TOC=9.8, TOCP=13, TOCS=9.3, FL=22, FB=27, FK=8, FH1=40, FP=14.5, FQ=19,
                MAND=150, NUM=30, COLS=2, HYPH='manual', CVK=199.5, CVN=205, CVR=241, CVL=252.2, CVM=256, CVD=280, CVNAAM=40, CVKL=9, CVMETA=8.3,
                CVX=22, CVW=166, BRIEFX=24, BRT=27, BRP=13, BRA=14.5, BRQ=15, BRN=17, BRS=13.5, BRLOGO=12, BACKIN=13, BACKLOGO=21, BACKI=20,
                BACKV=15.5, BACKR=19, BACKF=8.6, COLLOGO=22, COLQ=14, COLT=8.2, LIJN=8.6, CALW=44,
                NOTET=9.8, NOTEI=13, PROMPT=9.4, H3N=14, HPERM=13.5, BIB=8.4),
    True: dict(W=148, H=210, MT=16, MB=17, MI=17, MO=12, BODY=9.5, H1=22, H2=15, H3=12.5, H3P=12.5, LAB=6.9, FOOT=6.6, CARD=8.8, SMALL=8.2,
               LEAD=11.8, TAB=8.6, TH=6.9, CALN=24, CALT=11.5, CALX=8.3, TOC=8.6, TOCP=11.5, TOCS=8.7, FL=15.5, FB=20, FK=6.8, FH1=30, FP=12.5,
               FQ=15.5, MAND=78, NUM=26, COLS='auto', HYPH='auto', CVK=139.4, CVN=144, CVR=171, CVL=176.1, CVM=179.4, CVD=197.7, CVNAAM=30, CVKL=7.2,
               CVMETA=6.8, CVX=15.5, CVW=117, BRIEFX=15, BRT=19, BRP=9.6, BRA=11, BRQ=11.5, BRN=12.5, BRS=10, BRLOGO=8.5, BACKIN=9, BACKLOGO=15,
               BACKI=14.5, BACKV=11.4, BACKR=14, BACKF=6.8, COLLOGO=16, COLQ=11, COLT=6.6, LIJN=8.4, CALW=0,
               NOTET=9.0, NOTEI=12.2, PROMPT=8.7, H3N=13, HPERM=12.5, BIB=8.4),
}

_CSS = Template(r"""
@font-face{font-family:'Cormorant Garamond';src:url('$FD/CormorantGaramond.ttf');font-weight:300 700}
@font-face{font-family:'Cormorant Garamond';src:url('$FD/CormorantGaramond-Italic.ttf');font-weight:300 700;font-style:italic}
@font-face{font-family:'Inter';src:url('$FD/Inter.ttf');font-weight:100 900}
@font-face{font-family:'Inter';src:url('$FD/Inter-Italic.ttf');font-weight:100 900;font-style:italic}
@font-face{font-family:'DejaVu Sans';src:url('$FD/DejaVuSans.ttf')}
:root{--gold:#9A7B2E;--goldl:#C9A96E;--ink:#0D0A07;--cream:#FBF7F0;--muted:#6B6259;--line:#E8DCC4}
@page{size:${W}mm ${H}mm;margin:${MT}mm ${MO}mm ${MB}mm ${MI}mm;
  @bottom-center{content:"__FOOT__" counter(page);font-family:Inter;font-size:${FOOT}pt;letter-spacing:.12em;color:#9A7B2E}}
@page :left{margin-left:${MO}mm;margin-right:${MI}mm}
@page :right{margin-left:${MI}mm;margin-right:${MO}mm}
@page full{margin:0;@bottom-center{content:none}}
@page cover{margin:0;@bottom-center{content:none}}
@page brief{margin:0;background:#FBF7F0;@bottom-center{content:none}}
@page back{margin:0;@bottom-center{content:none}}
@page colofon{@bottom-center{content:none}}
@page opvul{@bottom-center{content:none}}
*{box-sizing:border-box}
html{font-family:Inter,'DejaVu Sans',sans-serif}
body{font-family:Inter,'DejaVu Sans',sans-serif;font-size:${BODY}pt;line-height:1.55;color:var(--ink);margin:0;hyphens:${HYPH}}
h1,h2,h3,h4{font-family:'Cormorant Garamond',serif;font-weight:400;margin:0;hyphens:manual;break-after:avoid}
h1{font-size:${H1}pt;line-height:1.15;margin:4pt 0 10pt}
h1 em,h1 i{font-style:italic;color:var(--gold)}
h2{font-size:${H2}pt;margin:16pt 0 6pt}
h3{font-size:${H3}pt;margin:12pt 0 2pt;line-height:1.25}
p{margin:0 0 8pt}
.g{font-family:'DejaVu Sans',sans-serif}
.kicker,.sub,.plabel,.lab{font-family:Inter;font-size:${LAB}pt;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);hyphens:manual !important;line-height:1.45}
.sub{margin-bottom:4pt}
.lead{font-family:'Cormorant Garamond';font-style:italic;font-size:${LEAD}pt;line-height:1.55;color:var(--muted);margin-bottom:12pt}
.sec{break-before:page}
.grid{margin:8pt -10pt 2pt 0;orphans:1;widows:1}
.grid>*{display:inline-block;vertical-align:top;margin:0 10pt 10pt 0}
.grid.c2>*,.travel .grid.c3>*{width:calc(50% - 10pt)}
.grid.c3>*{width:calc(33.333% - 10pt)}
.grid.eq{display:flex;flex-wrap:wrap;margin-right:0;gap:10pt}
.grid.eq>*{display:block;margin:0}
.grid.eq.c2>*{width:calc(50% - 5pt)}
.travel .grid.eq{display:block;margin-right:-10pt}
.travel .grid.eq>*{display:inline-block;margin:0 10pt 10pt 0;width:calc(50% - 10pt)}
.grid.cols{display:flex;margin-right:0;gap:0 16pt}
.grid.cols>*{display:block;margin:0;width:calc(50% - 8pt)}
.travel .grid.cols{display:block}
.travel .grid.cols>*{width:100%}
.card,.note,.prompt{background:var(--cream);border:.6pt solid var(--line);break-inside:avoid}
.card{padding:12pt 13pt;font-size:${CARD}pt}
.card h3{font-size:${H3}pt;margin-top:2pt}
.card p{margin:0 0 5pt}
.card .lab,.note .lab,.prompt .lab{color:var(--gold)}
.plain{padding:0 6pt 0 0;break-inside:avoid}
.plain h3{font-size:${H3P}pt}
.stuk{break-inside:avoid}
.stuk h3{font-size:${H3P}pt;margin-top:12pt}
.stuk .sub{margin-bottom:5pt}
.pull{border-left:1.8pt solid var(--gold);padding:6pt 0 4pt 14pt;margin:14pt 0;break-inside:avoid;break-before:avoid}
.pull p{font-family:'Cormorant Garamond';font-style:italic;font-size:${NOTEI}pt;line-height:1.4;margin-bottom:4pt}
.bar{height:1.1mm;background:var(--line);margin:5pt 0 7pt}.bar i{display:block;height:1.1mm;background:var(--gold)}
.cardhead{display:flex;justify-content:space-between;align-items:baseline}
.cardhead h3{margin:0}
.small{font-size:${SMALL}pt;color:var(--muted)}
.small b{color:var(--ink);font-weight:700}
table{width:100%;border-collapse:collapse;font-size:${TAB}pt}
td,th{padding:6pt 6pt;vertical-align:top;border-bottom:.5pt solid var(--line);text-align:left}
th{font-family:Inter;font-size:${TH}pt;letter-spacing:.18em;text-transform:uppercase;color:var(--gold);font-weight:500}
thead{display:table-header-group}
tr{break-inside:avoid}
table.ptab td:nth-child(1),table.ptab td:nth-child(2){white-space:nowrap;hyphens:manual}
.travel table.ptab td:nth-child(2){white-space:normal}
.ptabw{break-inside:avoid}
table.ptab td{padding:5pt 6pt}
.ptabw p.small{margin-top:3pt;break-inside:avoid}
.travel .ptabw{break-inside:auto}
td.k{color:var(--gold);width:24%}
.num{font-family:'Cormorant Garamond';font-size:${NUM}pt;color:var(--gold);line-height:1}
.note{padding:12pt 14pt;margin:10pt 0}
.note p{font-family:'Cormorant Garamond';font-style:italic;font-size:${NOTEI}pt;line-height:1.4}
.note.t p,.note.sh p,.note.d30 p{font-family:Inter;font-style:normal;font-size:${NOTET}pt;line-height:1.55}
.note h3{margin-top:2pt;font-size:${H3N}pt}
.note.d30 h3{font-size:15pt}
.stuk[data-n="valkuilen"] h3,[data-n="praktijk"] h3{font-size:${H3N}pt}
ol.q{padding-left:0;list-style:none;counter-reset:q;break-inside:avoid}
ol.q li{counter-increment:q;display:flex;gap:12pt;margin-bottom:9pt;break-inside:avoid}
ol.q li:before{content:counter(q);font-family:'Cormorant Garamond';font-size:16pt;color:var(--gold);min-width:18pt;line-height:1.1}
.prompt{padding:10pt 12pt;margin:0 0 10pt;font-size:${PROMPT}pt}
.prompt .lab{display:block;margin-bottom:4pt}
.copy{display:none}
.kh{border-left:1.8pt solid var(--gold);padding:2pt 0 0 10pt;margin:6pt 0 12pt}
.kh p{margin:0}
.kal h2{margin-top:0}
.mk{display:flex;border:.6pt solid var(--line);border-top:3pt solid var(--gold);background:#fff;margin:0 0 12pt;font-size:${CALX}pt;break-inside:avoid !important}
.mk .ml{width:${CALW}mm;flex:none;padding:10pt 10pt 10pt 11pt}
.mk .mr{flex:1;padding:1pt 11pt;border-left:.5pt solid var(--line);margin:9pt 0}
.mk .num{font-size:${CALN}pt;margin:3pt 0 1pt}
.mk .mt{font-family:'Cormorant Garamond';font-style:italic;font-size:${CALT}pt;margin:0 0 3pt}
.mk p{margin:2pt 0 0}
.travel .mk{display:block}
.travel .mk .ml{width:auto;padding:9pt 10pt 4pt}
.travel .mk .mr{border-left:0;border-top:.5pt solid var(--line);margin:4pt 10pt 0;padding:7pt 0 9pt}
.perm{border:.8pt dashed var(--goldl);padding:11pt 13pt;break-inside:avoid;font-size:${CARD}pt}
.perm .lab{font-family:'Cormorant Garamond';letter-spacing:.25em;font-size:9pt}
.perm h3{font-size:${HPERM}pt;margin:4pt 0 4pt;line-height:1.3}
.perm .sig{display:flex;justify-content:space-between;border-top:.5pt solid var(--line);margin-top:10pt;padding-top:5pt;font-size:8.5pt;color:var(--muted)}
.grid.eq>.perm{position:relative;padding-bottom:32pt}
.grid.eq>.perm .sig{position:absolute;left:13pt;right:13pt;bottom:11pt;margin:0}
/* A4: kop, intro en de acht kaarten op één pagina zoals bij Elly (flex-raster breekt niet; test 3 schoof het naar de volgende pagina) */
.a4 .perm{padding:8pt 12pt}
.a4 .perm h3{margin:2pt 0 3pt;line-height:1.25}
.a4 .grid.eq>.perm{padding-bottom:25pt}
.a4 .grid.eq>.perm .sig{bottom:8pt;left:12pt;right:12pt}
.a4 .note.zinmee{break-before:page}   /* De zin om mee te nemen op een eigen pagina, zoals in drie van Elly's vier NL A4-voorbeelden */
.full{page:full;width:${W}mm;height:${H}mm;background-size:cover;background-position:center;position:relative;break-before:page;break-after:page}
.full .ov{position:absolute;left:${FL}mm;right:${FL}mm;bottom:${FB}mm;color:#F5EFE3}
.full .fk{font-size:${FK}pt;letter-spacing:.3em;text-transform:uppercase;color:var(--goldl);border-bottom:.6pt solid var(--goldl);display:inline-block;padding-bottom:4pt;margin-bottom:8pt;hyphens:manual}
.full h1{font-size:${FH1}pt;color:#fff;margin:0 0 8pt}
.full p{font-family:'Cormorant Garamond';font-style:italic;font-size:${FP}pt;line-height:1.4;color:#F5EFE3;hyphens:manual}
.full p.gz{font-style:normal;color:var(--goldl);margin-top:4pt}
.full .qt{font-size:${FQ}pt}
.full .qt b{font-style:normal;font-weight:400;color:var(--goldl)}
.full p.lr{font-size:${FP}pt}
.cover{page:cover;width:${W}mm;height:${H}mm;position:relative;background-size:cover;background-position:center;color:#F5EFE3;break-after:page}
.cover>div{position:absolute;left:${CVX}mm;width:${CVW}mm}
.cover .ck,.cover .rw{font-size:${CVKL}pt;letter-spacing:.25em;text-transform:uppercase;color:var(--goldl);line-height:1}
.cover .ck{top:${CVK}mm}
.cover .cn{top:${CVN}mm;font-family:'Cormorant Garamond';font-weight:500;font-size:${CVNAAM}pt;line-height:1.05;color:#fff}
.cover .rw{top:${CVR}mm}
.cover .cl{top:${CVL}mm;border-top:.6pt solid var(--goldl)}
.cover .cm{top:${CVM}mm;font-size:${CVMETA}pt;line-height:1.95;letter-spacing:.03em;color:#F5EFE3}
.cover .cm b{font-weight:500;color:#fff;text-transform:uppercase;letter-spacing:.12em}
.cover .cd{top:${CVD}mm;font-size:${CVMETA}pt;letter-spacing:.03em;color:#F5EFE3}
.cover .travel-label{left:0;width:100%;top:11.8mm;text-align:center}
.cover .travel-label span{display:inline-block;width:34mm;height:5.5mm;line-height:5.5mm;border:.6pt solid #B9A783;font-size:6.4pt;letter-spacing:.35em;color:#fff;padding-left:.35em}
.brief{page:brief;width:${W}mm;height:${H}mm;position:relative;color:#1F1A15;font-family:'Cormorant Garamond';break-before:page;break-after:page}
.brief .bk-top{position:absolute;top:16mm;left:0;width:100%;text-align:center}
.brief .bk-top img,.brief .bk-bot img{height:${BRLOGO}mm}
.brief .bl{font-size:12pt;letter-spacing:.45em;padding-left:.45em;margin-top:2mm}
.brief .bt{font-style:italic;font-size:9.5pt;letter-spacing:.3em;color:#9A7B2E}
.brief .bk-body{position:absolute;left:${BRIEFX}mm;right:${BRIEFX}mm;top:calc(16mm + ${BRLOGO}mm + 16mm)}
.brief h1{font-family:'Cormorant Garamond';font-weight:500;font-size:${BRT}pt;line-height:1.15;margin:0 0 6mm;color:#1F1A15}
.brief p{font-size:${BRP}pt;line-height:1.4;margin:0 0 3.2mm}
.brief p.ba{font-size:${BRA}pt}
.brief p.brief-q{font-style:italic;font-size:${BRQ}pt}
.brief p.bn{font-weight:500;font-size:${BRN}pt}
.brief .bk-bot{position:absolute;bottom:12mm;left:0;width:100%;text-align:center}
.brief .bk-bot hr{width:18mm;border:0;border-top:.3mm solid #9A7B2E;margin:0 auto 4mm}
.brief .bk-bot p.bs{font-style:italic;font-size:${BRS}pt;line-height:1.35;margin:0 0 5mm}
.refl{break-before:page}
.opvul{page:opvul}
.lijnen div{height:${LIJN}mm;border-bottom:.8pt solid #A8884A}
.refl .rv{font-size:9pt;color:var(--muted);margin:0 0 2mm}
.colofonpag{page:colofon;break-before:page;height:calc(${H}mm - ${MT}mm - ${MB}mm);position:relative}
.colofonpag .cf{position:absolute;bottom:0;left:0;width:100%;text-align:center}
.colofonpag img{width:${COLLOGO}mm}
.colofonpag .cq{font-family:'Cormorant Garamond';font-style:italic;font-size:${COLQ}pt;margin:3mm 0 4mm}
.colofonpag .ct{font-size:${COLT}pt;line-height:1.7;color:var(--muted);margin:0}
.back{page:back;width:${W}mm;height:${H}mm;position:relative;break-before:page;text-align:center;font-family:'Cormorant Garamond'}
.back .fr{position:absolute;top:${BACKIN}mm;left:${BACKIN}mm;right:${BACKIN}mm;bottom:${BACKIN}mm;border:.7pt solid var(--goldl)}
.back .bi{position:absolute;top:calc(${BACKIN}mm + 30mm);left:calc(${BACKIN}mm + 24mm);right:calc(${BACKIN}mm + 24mm)}
.back img{height:${BACKLOGO}mm}
.back .bl{font-size:12.5pt;letter-spacing:.45em;padding-left:.45em;margin:4mm 0 1mm}
.back .bb{font-family:Inter;font-size:${LAB}pt;letter-spacing:.25em;text-transform:uppercase;color:var(--gold)}
.back .bin{font-style:italic;font-size:${BACKI}pt;line-height:1.35;margin:10mm 0 8mm}
.back hr{width:20mm;border:0;border-top:.3mm solid #9A7B2E;margin:0 auto 8mm}
.back .bv{font-size:${BACKV}pt;line-height:1.45;margin:0 0 3mm}
.back .br{font-style:italic;font-size:${BACKR}pt;color:var(--gold);margin-top:8mm}
.back .bf{position:absolute;left:0;right:0;bottom:calc(${BACKIN}mm + 12mm);font-family:Inter;font-size:${BACKF}pt;letter-spacing:.2em;text-transform:uppercase;color:var(--muted)}
.back{hyphens:manual}
.travel .back .bi{top:calc(9mm + 17mm);left:calc(9mm + 15.5mm);right:calc(9mm + 15.5mm)}
.travel .back .bl{font-size:9pt}
.travel .back .bb{font-size:6.6pt}
.travel .back .bf{font-size:6.4pt}
.toc td{border-bottom:.5pt dotted #D9CDB5;padding:2.3pt 6pt;font-size:${TOC}pt;line-height:1.3}
.toc .part{font-family:'Cormorant Garamond';font-size:${TOCP}pt;color:var(--gold);padding-top:8pt;border:0}
.travel .toc td{padding:1.4pt 4pt;line-height:1.2}
.travel .toc .part{padding-top:5pt}
.travel h1{margin-bottom:7pt}
.toc .n{color:var(--gold);width:9%}
.toc .subi{padding-left:12pt;color:var(--muted);font-size:${TOCS}pt}
.toc td.pg{width:9%;text-align:right;color:var(--gold);vertical-align:bottom}
.toc td.pg a{color:var(--gold);text-decoration:none}
.toc td.pg a::after{content:target-counter(attr(href), page)}
.mand{text-align:center;margin:6pt 0}
.mand svg{width:${MAND}mm;height:${MAND}mm}
.legend{display:flex;flex-wrap:wrap;gap:3pt 14pt;font-size:8.8pt;justify-content:center;margin-top:6pt}
.travel .legend{font-size:7.6pt;gap:2pt 10pt}
.legend span b{font-weight:500;color:var(--gold)}
.mo{font-size:8.2pt;color:var(--muted);text-align:center;margin:8pt 0 0}
.mo .rood{color:#B5523B}.mo .blauw{color:#3E6E9E}
.src p{border-left:1.5pt solid var(--goldl);padding-left:10pt;margin-bottom:6pt;font-size:${CARD}pt;hyphens:manual;break-inside:avoid}
.src b{font-weight:500}
.bib p{font-size:${BIB}pt}
.bib{columns:${COLS};column-gap:5mm}
.travel .bib p{margin-bottom:3pt}
.travel .bib+.note{margin:5pt 0 0;padding:7pt 12pt 5pt}
.travel .bib+.note p{margin-bottom:3pt;line-height:1.3;font-size:11.5pt}
p.inl{break-after:avoid}
.avoid{break-inside:avoid}
.travel .mp2 .pull{margin:6pt 0}
.travel .mp2 .note{margin:4pt 0;padding:9pt 12pt}
.gold{color:var(--gold)}
""")


def css(travel=False, foot=''):
    m = dict(MATEN[bool(travel)], FD=Path(FONTDIR).as_uri())
    return _CSS.substitute(m).replace('__FOOT__', foot)


CSS = css(False)   # A4 (oude naam)
