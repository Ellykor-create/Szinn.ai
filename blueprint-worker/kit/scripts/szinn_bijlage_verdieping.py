# -*- coding: utf-8 -*-
"""SZINN Alignment Blueprint · Bijlage · Verdieping onder alle lagen (masterprompt v7.1, 9.3), Nederlands.
Legenda, inspiratiebronnen en bibliografie verbatim uit de v7.1-voorbeelden. Engels: szinn_bijlage_verdieping_en.py
(dezelfde namen), gekozen via BLUEPRINT_LANG zoals szinn_vast."""
import re

BIJLAGE_KICKER = 'Bijlage'
BIJLAGE_TITEL = 'Bijlage · Verdieping onder alle lagen'
BIJLAGE_INTRO = """<h2>Hoe kan je meer verdieping creëren en nog meer jezelf gaan herinneren onder alle lagen?</h2>
<p>Je Blueprint is een startpunt. Misschien merk je dat één laag je meer raakt dan de rest: je elementen, je getallen, je Tikkun of de stilte achter de mandala. Daar begint je verdieping. Niet bij alles tegelijk, maar bij wat nu roept.</p>
<p>Kies één laag, één leraar en één boek. Leg je Blueprint ernaast en kijk wat er terugkomt. Wat je in twee of drie bronnen opnieuw tegenkomt, is vaak het spoor dat de moeite waard is om te volgen.</p>
<p>Onder alle systemen ligt één laag die geen kaart nodig heeft: de stille aanwezigheid die alles opmerkt. Astrologie, getallen en Kabbalah kunnen je ernaartoe wijzen. Herinneren gebeurt daar, in stilte, in je adem, in een gewoon moment waarop je jezelf weer voelt.</p>
<div class="note"><p>Al deze wegen zijn symbolische en spirituele talen, geen bewezen wetenschap. Gebruik je eigen onderscheidingsvermogen. Jij bent de enige expert op jezelf.</p></div>
"""

# ---------- Legenda · alleen begrippen die in deze Blueprint voorkomen (filter: legenda()) ----------
LEGENDA_KOP = 'Legenda · wat de woorden betekenen'
LEGENDA_INTRO = 'In deze Blueprint kom je woorden tegen uit verschillende tradities. Hieronder staat in gewone taal wat ze betekenen. Welke weg je kiest, is helemaal aan jou.'
BIJLAGE_LEGENDA_TERMEN = [
    ('Alignment', 'Engels voor: op één lijn staan; hier: leven op een manier die past bij wie je bent.'),
    ('Paradigma', 'een manier van kijken; het kader van waaruit je iets begrijpt.'),
    ('Conditionering', 'wat je van jongs af aan is aangeleerd en wat je daardoor nu vanzelfsprekend vindt.'),
    ('Resoneren', 'meetrillen; hier: iets raakt je of voelt waar.'),
    ('Archetype', 'een oerbeeld: een patroon dat mensen overal herkennen, zoals de moeder, de held of de wijze.'),
    ('Blueprint', 'Engels voor blauwdruk; hier: dit boek.'),
    ('Schaduwkant', 'een kracht die doorschiet.'),
    ('Flow', 'Engels voor stroom; de toestand waarin dingen vanzelf lijken te gaan.'),
    ('Sin · Sinn · Zin', 'de symbolische taal van SZINN voor doen (Sin), ontvangen (Sinn) en creëren (Zin).'),
    ('Masculien en feminien', 'mannelijk en vrouwelijk; hier: de namen van twee energieën, doen (Sin) en ontvangen (Sinn).'),
    ('Trilling, vibratie en frequentie', 'in dit boek beeldspraak voor de energie of sfeer die je uitstraalt en aanvoelt.'),
    ('Dierenriem en tekens', 'de dierenriem is een cirkel aan de hemel, verdeeld in twaalf gelijke delen: de tekens, van Ram tot en met Vissen. Van de aarde uit gezien bewegen de Zon, de Maan en de planeten langs die cirkel. In de mandala staan de tekens als symbool in de buitenste ring: ♈ Ram, ♉ Stier, ♊ Tweelingen, ♋ Kreeft, ♌ Leeuw, ♍ Maagd, ♎ Weegschaal, ♏ Schorpioen, ♐ Boogschutter, ♑ Steenbok, ♒ Waterman en ♓ Vissen.'),
    ('Elementen', 'vuur, aarde, lucht en water; elk teken hoort bij één element.'),
    ('Ascendant (AC)', 'het punt van de dierenriem dat op het moment van je geboorte opkwam aan de oostelijke horizon; het teken waarin het ligt, is je rijzende teken. Het wordt gelezen als de manier waarop je de wereld binnenkomt. Recht ertegenover ligt de Descendant (DC).'),
    ('Midhemel (MC)', 'MC staat voor Medium Coeli, Latijn voor het midden van de hemel. Het is het punt van de dierenriem dat op het moment van je geboorte zijn hoogste stand van die dag bereikte, halverwege tussen opkomen en ondergaan. Het wordt gelezen als je roeping en je richting in de wereld. Recht ertegenover ligt het Imum Coeli (IC), Latijn voor het onderste van de hemel.'),
    ('Huizen en Placidus', 'de twaalf huizen verdelen je kaart in levensgebieden. Placidus is de rekenmethode waarmee wordt bepaald waar elk huis begint; daarvoor zijn je exacte geboortetijd en geboorteplaats nodig.'),
    ('Graden en boogminuten', "de dierenriem is een cirkel van 360 graden, en elk teken beslaat 30 graden. Een positie als 23°37' betekent 23 graden en 37 boogminuten; een boogminuut is een zestigste deel van een graad. Afgekapt betekent dat de boogseconden zijn weggelaten en er niet naar boven is afgerond."),
    ('Aspect', 'de hoek tussen twee planeten in je kaart. Sommige hoeken worden gelezen als steun, andere als schuren.'),
    ('Retrograde', 'van de aarde uit gezien lijkt een planeet soms een tijd achteruit te lopen. In de astrologie wordt dat gelezen als een kracht die meer naar binnen werkt. In de tekening van de mandala staat het afgekort als Rx.'),
    ('Generatielaag', 'de traagste planeten (Uranus, Neptunus en Pluto) staan jarenlang in hetzelfde teken, dus iedereen van jouw generatie deelt die stand.'),
    ('Chiron', 'een klein hemellichaam met een baan tussen Saturnus en Uranus. In de astrologie heet het de gewonde genezer: de plek van een gevoelige wond die een gave kan worden.'),
    ('Ecliptica', 'de baan die de Zon in de loop van een jaar langs de hemel lijkt af te leggen.'),
    ('Maansknopen', 'twee punten waar de baan van de Maan de baan van de Zon kruist. De Zuidknoop staat voor wat vertrouwd is, de Noordknoop voor de groeirichting.'),
    ('Knopenas', 'de lijn tussen je Zuidknoop en je Noordknoop, die altijd recht tegenover elkaar staan.'),
    ('Ware knoop', 'de maansknopen kunnen op twee manieren worden berekend: als gemiddelde (gemiddelde knoop) of als hun exacte plek op het moment van je geboorte (ware knoop). Deze Blueprint gebruikt de ware knoop.'),
    ('Swiss Ephemeris', 'het astronomische rekenprogramma waarmee de posities van de planeten op het moment van je geboorte zijn berekend.'),
    ('UT en UTC', 'UT staat voor Universal Time (wereldtijd), UTC voor Coordinated Universal Time (gecoördineerde wereldtijd): de standaardkloktijd van de wereld, waarnaar lokale tijden voor de berekening worden omgerekend. Een notatie als UTC+1 betekent één uur later dan die tijd.'),
    ('Stroming', 'een school of manier van lezen binnen één systeem. Dezelfde kaart kan per stroming een andere vraag beantwoorden.'),
    ('Psychologische astrologie', 'astrologie die kijkt naar karakter, gevoel en gedrag, vaak via de vier elementen vuur, aarde, lucht en water.'),
    ('Evolutionaire astrologie', 'astrologie die de kaart leest als de groeiweg van de ziel, met Pluto en de maansknopen als kern.'),
    ('Tropisch en siderisch', 'twee manieren om de dierenriem te meten. Westerse astrologie rekent tropisch, vanaf het begin van de lente; Vedische astrologie rekent siderisch, vanaf de sterrenbeelden.'),
    ('Jyotish', 'de Indiase, Vedische astrologie.'),
    ('Progressies en transits', 'progressies laten je kaart symbolisch meegroeien met je leeftijd; transits zijn de planeten van nu ten opzichte van je geboortekaart.'),
    ('Levenspad', 'het getal dat uit je geboortedatum wordt berekend; gelezen als het hoofdthema van je leven.'),
    ('Uitdrukking, Zielenurge en Persoonlijkheid', 'de drie getallen uit je geboortenaam: Uitdrukking uit alle letters (hoe je je talenten inzet), Zielenurge uit de klinkers (wat je vanbinnen verlangt) en Persoonlijkheid uit de medeklinkers (hoe anderen je ervaren).'),
    ('Persoonlijk Jaar', 'het getal uit je geboortedag, je geboortemaand en het lopende jaar; het thema van dat jaar binnen een cyclus van negen jaar. Een 9-jaar is een jaar met het getal 9, een 1-jaar een jaar met het getal 1, enzovoort.'),
    ('Persoonlijke Maand', 'het getal van je Persoonlijk Jaar plus het nummer van de kalendermaand, gereduceerd; het thema van die maand binnen je jaar.'),
    ('Reduceren', 'de cijfers van een getal bij elkaar optellen tot er één cijfer overblijft; de meestergetallen 11, 22 en 33 blijven staan.'),
    ('Pythagoras-numerologie', 'het getallensysteem waarin elke letter een getal van 1 tot 9 krijgt. Deze Blueprint gebruikt dit systeem.'),
    ('Meestergetal', '11, 22 of 33: getallen die niet verder worden opgeteld en een verhoogde versie van hun basisgetal dragen.'),
    ('Kabbalah', 'de mystieke traditie binnen het jodendom over hoe het goddelijke zich in de wereld uitdrukt.'),
    ('Tikkun', 'Hebreeuws voor herstel of heelmaking: wat de ziel volgens deze traditie in dit leven komt helen.'),
    ('Levensboom en sefirot', 'de kaart van de Kabbalah: tien sefirot, of kwaliteiten, verbonden door paden, van het hoogste bewustzijn tot de tastbare wereld.'),
    ('Hermetiek', "de leer die wordt toegeschreven aan Hermes Trismegistus, met de zeven wetten zoals beschreven in The Kybalion (1908), zoals 'zo boven, zo beneden'."),
    ('The Kybalion', 'een boek uit het begin van de twintigste eeuw dat de zeven hermetische wetten beschrijft.'),
    ('I Ching', 'het oude Chinese Boek der Veranderingen, met 64 hexagrammen: figuren van zes lijnen.'),
    ('Human Design', "een systeem dat astrologie, de I Ching, de Kabbalah en de chakra's combineert tot een kaart van hoe je energie werkt en hoe je beslist."),
    ('Gene Keys', 'een systeem van 64 sleutels, gebaseerd op de I Ching, waarin elke sleutel loopt van schaduw naar gave naar het hoogste potentieel.'),
    ('Contemplatie', 'aandachtig en rustig bij een vraag of tekst blijven, zonder die meteen te willen oplossen.'),
    ('Sacred geometry', 'heilige geometrie: vormen en verhoudingen die in veel tradities als bouwstenen van de natuur worden gezien.'),
    ('Flower of Life', 'een patroon van overlappende cirkels met een zesvoudige symmetrie.'),
    ("Metatron's Cube", 'een figuur van dertien verbonden cirkels waarin volgens de overlevering de vijf platonische lichamen te vinden zijn.'),
    ('Merkaba', 'twee in elkaar geschoven driehoekige piramides, een ster; een symbool voor beweging tussen hemel en aarde.'),
    ('Platonische lichamen', 'de vijf regelmatige ruimtelijke vormen: viervlak, kubus, achtvlak, twaalfvlak en twintigvlak.'),
    ('Zelfonderzoek', "de vraag 'wie ben ik?' stellen en kijken wat overblijft als je gedachten en rollen loslaat."),
    ("Chakra's", 'energiecentra in het lichaam volgens de yogatraditie.'),
    ('Mandala', 'een cirkelvormig beeld om naar te kijken en stil bij te worden; hier: je geboortekaart als tekening.'),
    ('Fractaal', 'een patroon dat zich in het klein en in het groot herhaalt, zoals de vertakkingen van een boom.'),
    ('Manifestatie', 'het zichtbaar of tastbaar worden van iets.'),
    ('Journaling', 'schrijven voor jezelf, om je gedachten en gevoelens helder te krijgen.'),
    ('AI', 'kunstmatige intelligentie (artificial intelligence): een computerprogramma waarmee je in gewone taal kunt praten, zoals Claude of ChatGPT.'),
    ('Prompt', 'een vraag of opdracht die je aan een AI-hulp geeft.'),
]
# Elly 12 (dec): deze begrippen staan in alle decembervoorbeelden, ook als ze nergens anders in het boek voorkomen.
ALTIJD = {'Jyotish', 'Hermetiek', 'The Kybalion', 'I Ching', 'Contemplatie', "Chakra's", 'Fractaal'}
# Extra zoekstammen naast de delen van de term zelf (masterprompt 9.3: STAM_NL / STAM_EN).
STAM = {'Reduceren': ['gereduceerd', 'reductie'], 'Stroming': ['stroming'], 'Dierenriem en tekens': ['teken'], 'Graden en boogminuten': ['°'], 'Retrograde': ['rx'], 'Maansknopen': ['noordknoop', 'zuidknoop', 'knopen'], 'Persoonlijke Maand': ['maandgetal', 'persoonlijke maand'], 'Journaling': ['journaling'], 'Prompt': ['prompt'], 'Pythagoras-numerologie': ['pythagor'], 'Meestergetal': ['meestergetal'], 'Uitdrukking, Zielenurge en Persoonlijkheid': ['uitdrukking', 'zielenurge'], 'Sin · Sinn · Zin': ['sinn']}

# ---------- Inspiratiebronnen om zelf te onderzoeken: vaste namen, volgorde, beschrijving en website; ----------
# per naam één persoonlijke zin uit de schrijflaag. standaard_zin: de zin die in alle v7.1-voorbeelden gelijk is.
INSPIRATIE_KOP = 'Inspiratiebronnen om zelf te onderzoeken'
INSPIRATIE_INTRO = 'Wil je verder lezen, luisteren of oefenen, dan zijn dit leraren en denkers om zelf op onderzoek uit te gaan. Kijk wat jou aanspreekt en wat niet.'
MEER = 'Meer via'
INSPIRATIEBRONNEN = [
    {'naam': 'Sri Sri Ravi Shankar', 'beschrijving': 'grondlegger van Art of Living en de Sudarshan Kriya-ademtechniek.', 'web': 'artofliving.org/nl-nl en srisriravishankar.org', 'standaard_zin': None},
    {'naam': 'Napoleon Hill', 'beschrijving': 'schrijver van Think and Grow Rich (1937), over een helder doel, doorzetten en de kracht van je overtuiging.', 'web': 'naphill.org', 'standaard_zin': None},
    {'naam': 'Debra Silverman', 'beschrijving': 'astrologie en psychologie via de vier elementen, in gewone en warme taal; het herkenningsdeel van dit boek is in die geest geschreven.', 'web': 'debrasilvermanastrology.com', 'standaard_zin': None},
    {'naam': 'Michael Singer', 'beschrijving': 'over loslaten en overgave, in The Untethered Soul en The Surrender Experiment.', 'web': 'untetheredsoul.com', 'standaard_zin': None},
    {'naam': 'Robert Edward Grant', 'beschrijving': 'onderzoekt getal, geometrie en muziek in samenhang.', 'web': 'robertedwardgrant.com', 'standaard_zin': 'Interessant als je de mandala in dit boek verder wilt verkennen.'},
    {'naam': 'Joe Dispenza', 'beschrijving': 'over meditatie en het loslaten van oude gewoonten en zelfbeelden, onder meer in Breaking the Habit of Being Yourself (2012).', 'web': 'drjoedispenza.com', 'standaard_zin': None},
    {'naam': 'David Emerald', 'beschrijving': 'schrijver van The Power of TED* (*The Empowerment Dynamic), over de stap uit de dramadriehoek van Stephen Karpman naar Maker, Uitdager en Coach.', 'web': 'powerofted.com', 'standaard_zin': 'Sluit aan op Uit de loop stappen, bij je schaduwkanten.'},
    {'naam': 'Matias De Stefano', 'beschrijving': 'over herinnering en bewustzijn, onder meer in de serie Initiation.', 'web': 'matiasdestefano.org', 'standaard_zin': None},
    {'naam': 'Sean Clayton', 'beschrijving': 'spiritueel coach en strateeg voor leven en werk, over overvloed, bewustzijn, trilling en vergeving, onder meer in de podcast Science of Abundance: Daily Alchemy.', 'web': 'scienceofabundance.ai', 'standaard_zin': None},
]

# ---------- Bibliografie · waar dit boek op steunt (A4 in twee kolommen) ----------
BIBLIO_KOP = 'Bibliografie · waar dit boek op steunt'
BIBLIO_INTRO = 'De berekeningen en duidingen in dit boek staan op de schouders van de werken hieronder. Waar SZINN die werken combineert of bewerkt, staat dat erbij. De boeken staan hier zodat je zelf verder kunt kijken; het is geen leesopdracht.'
BIBLIO = [
    ('Berekening', 'Astrodienst AG (Dieter Koch en Alois Treindl), Swiss Ephemeris, astro.com/swisseph: planeetposities, huizen en transits. Huizensysteem van Placidus, naar Placido de Titi, Primum Mobile (1657). Tropische dierenriem, ware knoop.'),
    ('De elementen', 'Debra Silverman, The Missing Element: Inspiring Compassion for the Human Condition (Findhorn Press, 2016). Stephen Arroyo, Astrology, Psychology and the Four Elements (CRCS Publications, 1975).'),
    ('Huizen, knopen en Chiron', "Howard Sasportas, The Twelve Houses (Aquarian Press, 1985). Martin Schulman, Karmic Astrology, Volume 1: The Moon's Nodes and Reincarnation (Samuel Weiser, 1975). Melanie Reinhart, Chiron and the Healing Journey (Arkana, 1989)."),
    ('Transits en maanfasen', 'Robert Hand, Planets in Transit: Life Cycles for Living (Para Research, 1976). Dane Rudhyar, The Lunation Cycle (1967).'),
    ('Numerologie', 'De Pythagorische lettertabel, met de meestergetallen 11, 22 en 33 heel gelaten. Matthew Oliver Goodwin, Numerology: The Complete Guide (Newcastle Publishing, 1981).'),
    ('Kabbalah en Tikkun', 'Gershom Scholem, Major Trends in Jewish Mysticism (Schocken Books, 1941), over de Levensboom en over Tikkun in de leer van Isaac Luria. De verbinding tussen Tikkun, de knopen en het Levenspad is de SZINN-bewerking.'),
    ('Heilige geometrie', "Drunvalo Melchizedek, The Ancient Secret of the Flower of Life, Volume 1 (Light Technology Publishing, 1999): Flower of Life, Metatron's Cube en de Merkaba. De plaatsing van je planeten en knopen in de mandala is de SZINN-bewerking."),
    ('Schaduwkanten', 'Stephen B. Karpman, Fairy Tales and Script Drama Analysis, Transactional Analysis Bulletin 7 (26), 1968, pagina 39 tot 43. David Emerald, The Power of TED* (*The Empowerment Dynamic) (Polaris Publishing, herziene editie 2009).'),
    ('De zes gaven en de integratielaag', 'Napoleon Hill, Think and Grow Rich (The Ralston Society, 1937), over verbeelding en het onderbewuste. Bob Proctor, You Were Born Rich (1984), over de zes mentale vermogens.'),
    ('SZINN', 'De opbouw in Herkenning, Helderheid en Integratie, Sin · Sinn · Zin, de reflectievragen, de praktijken en de manier waarop deze lagen samen worden gelezen: © Elly Elizabeth Korving · Alterego BV.'),
]
# Geboortetijd onbekend: geen huizen berekend, geen huizenboek.
BIBLIO_TIJD_ONBEKEND = [
    ('Berekening', 'Astrodienst AG (Dieter Koch en Alois Treindl), Swiss Ephemeris, astro.com/swisseph: planeetposities en transits. Tropische dierenriem, ware knoop. Omdat je geboortetijd niet bekend is, zijn er geen huizen berekend.'),
    ('De elementen', 'Debra Silverman, The Missing Element: Inspiring Compassion for the Human Condition (Findhorn Press, 2016). Stephen Arroyo, Astrology, Psychology and the Four Elements (CRCS Publications, 1975).'),
    ('Knopen en Chiron', "Martin Schulman, Karmic Astrology, Volume 1: The Moon's Nodes and Reincarnation (Samuel Weiser, 1975). Melanie Reinhart, Chiron and the Healing Journey (Arkana, 1989)."),
    ('Transits en maanfasen', 'Robert Hand, Planets in Transit: Life Cycles for Living (Para Research, 1976). Dane Rudhyar, The Lunation Cycle (1967).'),
    ('Numerologie', 'De Pythagorische lettertabel, met de meestergetallen 11, 22 en 33 heel gelaten. Matthew Oliver Goodwin, Numerology: The Complete Guide (Newcastle Publishing, 1981).'),
    ('Kabbalah en Tikkun', 'Gershom Scholem, Major Trends in Jewish Mysticism (Schocken Books, 1941), over de Levensboom en over Tikkun in de leer van Isaac Luria. De verbinding tussen Tikkun, de knopen en het Levenspad is de SZINN-bewerking.'),
    ('Heilige geometrie', "Drunvalo Melchizedek, The Ancient Secret of the Flower of Life, Volume 1 (Light Technology Publishing, 1999): Flower of Life, Metatron's Cube en de Merkaba. De plaatsing van je planeten en knopen in de mandala is de SZINN-bewerking."),
    ('Schaduwkanten', 'Stephen B. Karpman, Fairy Tales and Script Drama Analysis, Transactional Analysis Bulletin 7 (26), 1968, pagina 39 tot 43. David Emerald, The Power of TED* (*The Empowerment Dynamic) (Polaris Publishing, herziene editie 2009).'),
    ('De zes gaven en de integratielaag', 'Napoleon Hill, Think and Grow Rich (The Ralston Society, 1937), over verbeelding en het onderbewuste. Bob Proctor, You Were Born Rich (1984), over de zes mentale vermogens.'),
    ('SZINN', 'De opbouw in Herkenning, Helderheid en Integratie, Sin · Sinn · Zin, de reflectievragen, de praktijken en de manier waarop deze lagen samen worden gelezen: © Elly Elizabeth Korving · Alterego BV.'),
]
BIBLIO_SLOT = """<div class="note"><p>Er zijn zoveel paden om je te herinneren wie je bent. Iedereen heeft hierin een eigen weg. Begin klein, blijf nieuwsgierig, en keer steeds terug naar jezelf.</p><p>Remember who you are.</p></div>"""

def _stammen(term):
    delen = re.split(r',| en | and | · |\(|\)', term.lower())
    return [s.strip() for s in delen if s.strip()] + STAM.get(term, [])

def legenda(tekst):
    """De begrippen die in de tekst vóór de bijlage voorkomen (9.3) plus ALTIJD, in vaste volgorde, als HTML-regels."""
    laag = re.sub(r'<[^>]+>', ' ', tekst).lower()
    return ''.join(f'<p><b>{t}</b> · {u}</p>' for t, u in BIJLAGE_LEGENDA_TERMEN
                   if t in ALTIJD or any(re.search(r'(?<![\w])' + re.escape(s), laag) for s in _stammen(t)))

def inspiratiebronnen(zinnen):
    """zinnen: {naam: persoonlijke zin} (één per naam, uit de schrijflaag; anders standaard_zin)."""
    return ''.join(f'<p><b>{r["naam"]}</b> · {r["beschrijving"]} {zinnen.get(r["naam"]) or r["standaard_zin"] or ""} {MEER} {r["web"]}.</p>'.replace('  ', ' ')
                   for r in INSPIRATIEBRONNEN)

def bibliografie(tijd_onbekend=False):
    rows = BIBLIO_TIJD_ONBEKEND if tijd_onbekend else BIBLIO
    return ''.join(f'<p><b>{k}</b> · {v}</p>' for k, v in rows)

if __name__ == '__main__':
    h = legenda('<p>Ascendant · Mandala</p>')
    assert h.count('<p>') == 2 + len(ALTIJD) and 'Ascendant (AC)' in h and '<b>Mandala</b>' in h, h
    assert len(INSPIRATIEBRONNEN) == 9 and len(BIBLIO) == len(BIBLIO_TIJD_ONBEKEND)
    assert 'Remember who you are' not in inspiratiebronnen({})
    print('ok', len(BIJLAGE_LEGENDA_TERMEN))

from szinn_taal import LANG as _LANG
if _LANG == 'en':
    from szinn_bijlage_verdieping_en import *  # noqa: F401,F403
