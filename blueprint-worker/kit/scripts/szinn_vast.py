# -*- coding: utf-8 -*-
"""SZINN Alignment Blueprint · vaste teksten, standaard v7.1 (masterprompt v7.1, 16-19 november 2026).
Nagebouwd uit de v7.1-voorbeeld-PDF's (A4 Digitaal en A4 Boek): tekst die woord voor woord gelijk is in alle
voorbeelden is hier verbatim opgenomen. Nooit samenvatten, inkorten of herschrijven (masterprompt 1).
Placeholders: {roepnaam}, {naam} (voornaam + achternaam), {datum}, {tijd}, {plaats}, {tz}, {pj}, {pj_volgend},
{jaarzin}, {maand_jaar}, {jaar}. Overzicht per variabele: kit/VAST_V71.md.
Engelse editie: dezelfde namen in szinn_vast_en.py, gekozen via BLUEPRINT_LANG (zie onderaan en szinn_taal.py)."""
from szinn_common import cards, h3, quotepage, IMG
from szinn_schaduw import NL as _SCHADUW

# ---------- koppen en labels (kicker = kleine kapitalen boven de kop) ----------
KOP = {
    'cover_boven': 'SZINN Alignment Blueprint', 'cover_onder': 'Remember who you are',
    'voor': 'Voor {roepnaam}',
    'inhoud_kicker': 'Inhoud', 'inhoud_titel': 'Wat je in dit document vindt',
    'leeswijzer_kicker': 'Voordat je begint', 'leeswijzer_titel': 'Lees deze Blueprint als een spiegel',
    'visie_kicker': '01 — Visie &amp; Missie', 'visie_titel': 'Jij bent <i>de blauwdruk.</i>',
    'deel1_kicker': 'Deel I · Wie ben ik?', 'deel1_titel': 'Herkenning',
    'karakter_kicker': 'Herkenning · Karakter', 'karakter_titel': 'Wie je bent als je in balans bent',
    'valkuilen_kicker': 'Herkenning · Valkuilen', 'valkuilen_titel': 'Wat er gebeurt als je uit balans raakt',
    'valkuilen_pull': 'De kern van je valkuilen · verder bij Schaduwkanten + ankers',
    'talenten_kicker': 'Herkenning · Talenten', 'talenten_titel': 'Wat je meebrengt dat de wereld nodig heeft',
    'talent_laatste': 'Je gave is je richting',
    'elementen_kicker': 'Herkenning · De elementen', 'elementen_titel': 'Het recept erachter: ',
    'elementen_buiten': 'buiten de telling:', 'elementen_verdeling': 'Wat de verdeling zegt',
    'elementen_pull': 'De kern van je elementen',
    'herkenning_quote': 'Herkenning',
    'intro_kicker': '02 — Introductie', 'intro_titel': 'Een nieuw paradigma van zelfherkenning.',
    'refl_deel1_kicker': 'Reflections · Deel I', 'refl_deel2_kicker': 'Reflections · Deel II', 'refl_kicker': 'Reflections',
    'refl_titel': 'Ruimte voor <i>jouw</i> woorden',
    'deel2_kicker': 'Deel II · Wat wil ik? Waar komt het vandaan?', 'deel2_titel': 'Helderheid',
    'astro_kicker': '03 — Astrologie', 'astro_titel': 'De <i>geboortekaart</i> van {naam}',
    'planeten_kop': 'Wat de planeten betekenen', 'huizen_kop': 'De twaalf huizen', 'aspect_kop': 'Hoe je planeten met elkaar praten',
    'tabel_kop': ('Planeet', 'Positie', 'Huis', 'Kwaliteit'), 'tabel_kop_onbekend': ('Planeet', 'Positie', 'Kwaliteit'),
    'tabel_ac': 'Ascendant (AC)', 'tabel_mc': 'Midhemel (MC)', 'tabel_rx': '· retrograde',
    'opvalt_kop': 'Wat opvalt in jouw kaart', 'geboortetijdnoot': 'Geboortetijdnoot',
    'knopen_kicker': '04 — Noord- &amp; Zuidknoop', 'knopen_titel': 'Van <i>{zk}</i> naar {nk}',
    'zk_lab': 'Zuidknoop · oorsprong', 'nk_lab': 'Noordknoop · groeirichting', 'chiron_kop': 'Chiron in {teken}',
    'getallen_kicker': 'Deel II · Helderheid',
    'num_kicker': '05 — Numerologie', 'num_titel': 'De <i>getallen</i> van {naam}',
    'kerngetallen_kop': 'De kerngetallen uit je geboortedatum', 'naamgetallen_kop': 'De drie naamgetallen',
    'levenspad': 'Levenspad', 'geboortedag': 'Geboortedag', 'persoonlijk_jaar': 'Persoonlijk Jaar',
    'uitdrukking': 'Uitdrukking', 'zielenurge': 'Zielenurge', 'persoonlijkheid': 'Persoonlijkheid',
    'klinkers': 'Klinkers', 'medeklinkers': 'Medeklinkers',
    'uitdrukking_zin': 'Hoe je je talenten inzet:', 'zielenurge_zin': 'Wat je vanbinnen verlangt:', 'persoonlijkheid_zin': 'Hoe je overkomt:',
    'groei_kop': 'Wat dit voor jou betekent', 'groei_returning': 'Returning numbers', 'groei_keynote': 'Jouw grondtoon',
    'groei_untrained': 'Untrained muscles', 'groei_voor_laatste': 'Vóór de laatste stap:', 'groei_gewoon': 'In gewone woorden:',
    'levenspad_kop': 'Levenspad {n} · {titel}', 'cyclus_lab': 'De cyclus van dit halfjaar',
    'tikkun_kicker': '06 — Kabbalah &amp; Tikkun', 'tikkun_titel': 'De <i>zielstaak</i> van {naam}',
    'tikkun_labels': ('Kernthema', 'Herhalingspatroon', 'Groei', 'Zielstaak'), 'retro_kop': 'Planeten die naar binnen werken',
    'mandala_kicker': '07 — Sacred Geometry', 'mandala_titel': 'De <i>Mandala</i> van {naam}',
    'mandala2_titel': 'Een <i>frequentie</i> om te herkennen',
    'overzicht_kicker': '08 — Overzicht &amp; Samenvatting', 'overzicht_titel': '{naam} in <i>één zin</i>',
    'overzicht_labels': ('Elementen', 'Kernidentiteit', 'Emotioneel kompas', 'Zielrichting', 'Levensthema', 'Naamgetallen', 'Tikkun', 'Bijzonder', 'Geboortetijd'),
    'deel3_kicker': 'Deel III · Waar ga ik heen? Hoe leef ik dit?', 'deel3_titel': 'Integratie',
    'flow_kicker': '09 — Leven vanuit flow', 'flow_titel': 'Sin · Sinn · Zin',
    'flow_labels': ('Sin · masculien', 'Sinn · feminien', 'Zin · creatie'), 'flow_vragen_kop': 'Vijf reflectievragen over jouw flow',
    'refl10_kicker': '10 — Reflectievragen', 'refl10_titel': '10 journaling-vragen',
    'ritme_kicker': '11 — Werken met de energie', 'ritme_titel': 'Jouw <i>ritme</i>',
    'ritme_labels': ('Ochtend', 'Focus', 'Lichaam &amp; ritme', 'Hart &amp; verbinding', 'Avond &amp; herstel', 'Seizoen'),
    'integratie_kicker': '12 — Integratie', 'integratie_titel': 'Jouw persoonlijke <i>upgrade-plan</i>',
    'vier_lagen_lab': 'Jouw vier lagen op dit moment',
    'gaven_kop': 'Hoe jouw zes gaven oplichten in je kaart', 'gave_lab': 'Gave 0{n}',
    'gaven': ('Intuïtie', 'Verbeeldingskracht', 'Geheugen', 'Redeneren', 'Perceptie', 'Wilskracht'),
    'adem_kop': 'De adem als sleutel', 'praktijken_kop': 'Dagelijkse praktijken', 'praktijk_lab': 'Praktijk 0{n}',
    'prompt_lab': 'Prompt 0{n} — {soort} · {onderwerp}', 'prompt_astro': 'Astrologie', 'prompt_schaduw': 'Schaduwwerk',
    'kalender_kop': 'Persoonlijke kalender · {van} tot {tot}', 'kalender_maand': 'Persoonlijke maand {n}',
    'kalender_nieuw_jaar': '· nieuw Persoonlijk Jaar {n}', 'kalender_transits': 'Transits',
    'ip_kicker': 'Integratie · Inner Permissions', 'ip_titel': 'De toestemming die je jezelf mag geven',
    'ip_elementen': ('Vuur', 'Lucht', 'Aarde', 'Water'), 'ip_handtekening': 'Handtekening', 'ip_datum': 'Datum',
    'ip_zin_lab': 'De zin om mee te nemen', 'integratie_quote': 'Integratie',
    'verdieping_kicker': '13 — Verdieping', 'verdieping_titel': 'Waar ga je <i>vanaf hier</i> naartoe?',
    'verdieping_vier_kop': 'Hoe je hiervandaan verder gaat', 'bijzonder_kop': 'Jouw verdieping: de bijzonderheden van je kaart',
    'tot_slot': 'Tot slot', 'optie_lab': 'Optie 0{n}',
    'bijlage_kicker': 'Bijlage', 'bijlage_titel': 'Bijlage · Verdieping onder alle lagen',
}

# Inhoudsopgave (7.4): (nummer of '', titel, soort). soort: 'kop' tussenkop, 'deel' deelpagina, 'item', 'sub' ingesprongen, 'boek' alleen boek.
INHOUD = [('', 'Voordat je begint', 'kop'), ('', 'Leeswijzer', 'item'), ('01', 'Visie &amp; Missie', 'item'),
          ('', 'Deel I · Herkenning · Wie ben ik?', 'deel'), ('', 'Karakter: wie je bent in balans', 'item'),
          ('', 'Valkuilen: uit balans', 'item'), ('', 'Talenten: wat je meebrengt', 'item'),
          ('', 'De elementen: het recept erachter', 'item'), ('02', 'Introductie', 'item'),
          ('', 'Deel II · Helderheid · Wat wil ik? Waar komt het vandaan?', 'deel'), ('03', 'Astrologie', 'item'),
          ('04', 'Noord- &amp; Zuidknoop', 'item'), ('05', 'Numerologie', 'item'), ('06', 'Kabbalah &amp; Tikkun', 'item'),
          ('07', 'Sacred Geometry · De Mandala', 'item'), ('08', 'Overzicht &amp; Samenvatting', 'item'),
          ('', 'Deel III · Integratie · Waar ga ik heen? Hoe leef ik dit?', 'deel'), ('09', 'Leven vanuit flow', 'item'),
          ('10', 'Reflectievragen', 'item'), ('11', 'Werken met de energie', 'item'), ('12', 'Integratie', 'item'),
          ('', 'De zes gaven', 'sub'), ('', 'Dagelijkse praktijken (7)', 'sub'), ('', 'AI-prompts (6)', 'sub'),
          ('', 'Persoonlijke kalender · 6 maanden', 'sub'), ('', 'Schaduwkanten + ankers', 'item'),
          ('', 'Inner Permissions', 'item'), ('13', 'Verdieping', 'item'), ('', '30 dagen integreren', 'sub'),
          ('', 'Bijlage · Verdieping onder alle lagen', 'item'), ('', 'Reflections', 'boek')]

# ---------- [B] welkomstbrief (10.4, alleen boekedities) ----------
BRIEF_LOGO = 'SZINN.AI'
BRIEF_TAGLINE = 'remember who you are'
BRIEF_TITEL = 'Een bijzonder boek. Helemaal voor jou.'
BRIEF_TITEL_CADEAU = 'Een bijzonder cadeau. Helemaal voor jou.'
BRIEF_AANHEF = 'Welkom {roepnaam},'
BRIEF_OPENING = '<p>Voor je ligt jouw SZINN Alignment Blueprint. Een persoonlijk boek, samengesteld op basis van jouw geboortegegevens. Of je dit boek nu cadeau hebt gekregen of zelf hebt aangeschaft: het is een uitnodiging om tijd te nemen voor jezelf en te ontdekken wat jou eigen maakt.</p>'
# Cadeauversie: begint volgens 10.4 met "Iemand die jou dierbaar is, heeft dit cadeau voor je gekozen …"; de volledige
# alinea staat in geen enkel v7.1-voorbeeld. Niet zelf aanvullen: tot Elly de tekst levert de neutrale versie gebruiken.
BRIEF_OPENING_CADEAU = None
BRIEF_ALINEAS = """<p class="brief-q">Dit is niet zomaar een boek. Dit is jouw boek.</p>
<p>Astrologie, numerologie en Kabbalah komen hierin samen als een spiegel voor jouw kwaliteiten, patronen en mogelijkheden. Geen voorspelling en geen oordeel. Wel een nieuw perspectief op wat je misschien al ergens in jezelf herkent.</p>
<p>Je hoeft niets te worden en niets te bewijzen. Deze blauwdruk nodigt je uit om voorbij verwachtingen en de ruis van alledag te kijken. Naar wie jij bent, onder alle lagen.</p>
<p>Lees op jouw manier. Begin bij een bladzijde die je raakt. Leg het even weg en pak het later opnieuw op. Wat vandaag nog weinig zegt, kan op een ander moment iets in je wakker maken.</p>
"""
BRIEF_PERSOONLIJK = '{roepnaam}, dit boek is voor jou.'
BRIEF_AFSLUITING = """<p>Een uitnodiging om op jouw eigen tempo te ontdekken, te herkennen en te herinneren wie je bent.</p>
<p>We wensen je een mooie reis.</p>
<p>Met warmte,<br>Elly Elizabeth &amp; Morgan<br>SZINN</p>
"""
BRIEF_SLOT = 'Alles wat je zoekt, is al in je aanwezig.<br>Dit is je herinnering.'

# ---------- quotepagina Voor [Roepnaam] (8): persoonlijke tekst, dan deze vaste slotregel ----------
VOOR_SLOT = 'Misschien herken je jezelf hierin.'
VOOR_SLOT_2 = 'Deze Blueprint is je spiegel daarbij.'

# ---------- Voordat je begint · Leeswijzer ----------
LEESWIJZER = """<p>De geboortedatum en geboortetijd vormen de basis voor berekeningen van planeetstanden en getallen. De betekenis die astrologie, numerologie en Kabbalah daaraan geven, is een symbolische interpretatie. Zij kan je helpen om vragen te stellen, maar vertelt je niet met zekerheid wie je bent, wat je voelt of wat er zal gebeuren.</p>
<p>Neem wat je hier leest daarom niet zomaar voor waar aan. Raakt iets je of herken je jezelf erin? Sta erbij stil, onderzoek het in je eigen leven en bespreek het eventueel met iemand die je vertrouwt. Herken je iets niet, dan hoef je het niet passend te maken.</p>
<div class="note"><p>Dit is een mogelijke spiegel. Als iets je raakt of herkenning oproept, onderzoek dan zelf wat het voor jou betekent. Wat niet klopt, mag je laten liggen.</p></div>
<p>Jij bepaalt wat waar is voor jou. Deze Blueprint is een uitnodiging tot zelfonderzoek, geen oordeel of voorspelling.</p>
<p>Kom je een woord tegen dat je niet kent, zoals Ascendant, Noordknoop of Levenspad? In Deel II staat de uitleg, en in de bijlage achterin vind je een legenda met de woorden in gewone taal.</p>
"""

# ---------- 01 Visie & Missie ----------
VISIE_01 = """<h2>Visie</h2>
<p>Een wereld waarin mensen leven vanuit wie ze werkelijk zijn. Niet vanuit conditionering. Niet vanuit angst. Niet vanuit wat anderen van hen verwachten of wat het systeem van hen vraagt. Maar vanuit de unieke blauwdruk die elk mens bij geboorte meedraagt, de energetische handtekening van wie jij bent, los van alles wat er daarna bovenop is gestapeld.</p>
<p>Een mens die leeft vanuit zijn eigen blauwdruk verandert de wereld om zich heen. Niet via grote gebaren of revolutie van buiten, maar via de stille, fundamentele verschuiving die plaatsvindt wanneer iemand stopt met overleven en begint met leven. Een mens in lijn met zichzelf geeft anders, leidt anders, bemint anders, creëert anders. Vanuit overvloed in plaats van tekort. Vanuit bewustzijn in plaats van angst. Vanuit verbinding in plaats van behoefte.</p>
<div class="pull"><p>"Als genoeg mensen herinneren wie ze zijn, verandert de wereld om ons heen vanzelf."</p></div>
<h2>Missie</h2>
<p>SZINN bestaat om mensen te helpen zichzelf te herinneren. Niet leren. Niet worden. Herinneren, want wat jij in dit document tegenkomt is geen nieuwe informatie. Het is een spiegel die laat zien wat er al in jou zit, wat er altijd al is geweest, onder de conditionering, onder de patronen, onder het verhaal dat anderen over jou hebben gebouwd en dat jij op een gegeven moment als je eigen waarheid bent gaan dragen.</p>
<h2>De vier bewegingen</h2>
<p>SZINN begeleidt die herinnering via vier bewegingen die samen de kern vormen van alles wat deze Blueprint doet. Herkenning, het moment dat je een patroon ziet, niet als iets wat je overkomt maar als iets wat je draait. Zodra je ernaar kijkt in plaats van erin te staan, ontstaat er keuze. En keuze is het begin van vrijheid.</p>
<p>Helderheid, niet de helderheid van alle antwoorden weten, maar de helderheid van weten wie je bent. Los van wat je doet, los van wat anderen van je denken, los van de rollen die je draagt. Helderheid over jouw energie, jouw kwaliteiten, jouw schaduwkanten en de richting die jouw groei vraagt.</p>
<p>Richting, geen bestemming, maar een kompasrichting. Een gevoel van bewegen vanuit alignment in plaats van vanuit reactie. Wanneer je weet wie je bent en waar je staat, wordt de volgende stap vanzelf zichtbaar.</p>
<p>Integratie, het sluitstuk en tegelijkertijd het moeilijkste. Kennis is niet genoeg. Integratie is het moment dat inzicht daadwerkelijk gedrag verandert. Dat je niet alleen begrijpt maar leeft. Niet alleen weet maar belichaamt.</p>
<p>De naam SZINN draagt drie lagen die de kern van dit systeem vormen. Sin is de masculiene energie: richting, structuur, actie en kracht. Sinn is de feminiene energie: ontvangen, voelen, vertrouwen en loslaten. Zin is wat er ontstaat wanneer die twee in balans zijn en samen bewegen: spelen, creëren, de uitkomst. Sin, Sinn en Zin zijn onze symbolische taal voor doen, ontvangen en creëren. De werking van het autonome zenuwstelsel (het sympathische deel dat je in beweging zet, het parasympathische deel dat je laat herstellen) is daarbij een inspiratiebron, geen letterlijke medische indeling.</p>
<p>Deze Blueprint is geen voorspelling en geen oordeel. Het is een mogelijke spiegel. Hij kan laten zien welke patronen zich herhalen, welke krachten er liggen om bewuster in te zetten, en welke richting zich aandient. Of je dat herkent, bepaal jij.</p>
"""
KAARTJES_01 = cards(['<div class="lab">Herkenning</div>'+h3('Wie ben ik?')+'<p>Jouw kern, los van rollen en verwachtingen</p>','<div class="lab">Helderheid</div>'+h3('Wat wil ik?')+'<p>Jouw diepste verlangen, niet het aangeleerde</p>','<div class="lab">Richting</div>'+h3('Waar ga ik heen?')+'<p>De lijn die astrologie, numerologie en Kabbalah samen trekken</p>','<div class="lab">Integratie</div>'+h3('Hoe leef ik dit?')+'<p>Concreet, dagelijks, in jouw eigen tempo</p>','<div class="lab">Drie systemen</div>'+h3('Eén instrument')+'<p>Astrologie · Numerologie · Kabbalah/Tikkun</p>','<div class="lab">Jouw rol</div>'+h3('Enige expert')+'<p>Jij bent de enige expert op jouzelf. Dit is een uitnodiging, geen instructie.</p>'], 3) + '<p class="small">Dit document is vertrouwelijk en persoonlijk voor jou samengesteld. Het is geen astrologisch advies, geen psychologische diagnose en geen belofte. Het is een spiegel. Wat je erin ziet, bepaal je zelf.</p>'

# ---------- Deel I · Herkenning ----------
DEEL1_TEKST = 'Het moment dat je een patroon ziet, niet als iets wat je overkomt maar als iets wat je draait. Dit deel begint bij wie jij bent als je gewoon jezelf bent: in balans, uit balans, en wat je meebrengt. Daarna volgen de vier elementen als het recept erachter, en de persoonlijke introductie. Alles wat hier staat is een spiegel, geen oordeel. Wat resoneert, neem je mee. Wat niet klopt, laat je los.'
KARAKTER_LEAD = 'Deze lezing werkt met drie lagen: wie je bent als je in balans bent, wat er gebeurt als je uit balans raakt, en wat je meebrengt dat de wereld nodig heeft. Dit is de eerste laag.'
VALKUILEN_LEAD = 'Hier wordt het direct, maar nooit hard. Een valkuil is een talent dat te lang heeft aangestaan.'
TALENTEN_LEAD = '{roepnaam}, dit zijn de gaven die jij meeneemt, de dingen waar een ander echt iets aan heeft.'

# ---------- 02 Introductie ----------
INTRO_02 = """<p>Deze SZINN Alignment Blueprint is geen waarheid. Het is een spiegel, een reflectie. Wat resoneert, neem het mee. Wat niet klopt, laat het los. Beschouw niets hier als absolute waarheid. Ga zelf op onderzoek. Jij bent altijd de enige expert op jouzelf.</p>
<p>De meeste mensen leren zichzelf kennen via hoe anderen hen zien. Via hun rol in een familie, een baan, een vriendschap. Via wat er van hen verwacht wordt. SZINN gaat ervan uit dat er een dieper zelf is, niet gevormd door omstandigheden maar simpelweg aanwezig. En dat dat diepere zelf een handtekening heeft, zichtbaar in de momenten en patronen van je leven, als je weet waar je moet kijken.</p>
"""
NOTE_02 = """<div class="note"><p>Lees deze sectie niet als een oordeel. Lees haar als een uitnodiging om met iets meer nieuwsgierigheid dan gewoonlijk naar jezelf te kijken.</p></div>
"""

# ---------- [B] schrijfpagina's (10.5) ----------
REFLECTIONS_VRAAG_DEEL1 = 'Wat herken je van jezelf? Welke zin bleef hangen, en wat klopt er niet?'
REFLECTIONS_VRAAG_DEEL2 = 'Wat is je helderder geworden over waar je vandaan komt en wat je wilt? Wat neem je mee naar Deel III?'

# ---------- Deel II · Helderheid ----------
DEEL2_TEKST = 'Niet de helderheid van alle antwoorden weten, maar de helderheid van weten wie je bent. Hier staat de techniek: je geboortekaart met de berekeningen, je knopen, je getallen, je zielstaak en je mandala. Wat je in deel I misschien herkende, komt hier vandaan. Lees het niet in één keer. Eén sectie tegelijk is genoeg.'

# ---------- 03 Astrologie ----------
# Technische regel onder de titel. {tz} bv. "UTC+1, Midden-Europese tijd". Het stuk " · Geboortetijdnoot onder de tabel"
# alleen als de noot verplicht is (4.1).
ASTRO_TECH = 'Placidus huizensysteem · Swiss Ephemeris · Ware knoop · Berekend vanuit {datum}, {tijd}, {plaats} ({tz}) · Boogminuten afgekapt{noot} · Wat deze woorden betekenen, staat in de legenda in de bijlage'
ASTRO_TECH_NOOT = ' · Geboortetijdnoot onder de tabel'
# Geboortetijd onbekend: {tz_naam} bv. "Nederlandse tijd", {ut} bv. "11:00".
ASTRO_TECH_ONBEKEND = 'Swiss Ephemeris · Ware knoop · Berekend vanuit {datum}, 12:00 {tz_naam} ({ut} wereldtijd, UT), omdat de geboortetijd niet bekend is · Boogminuten afgekapt · Wat deze woorden betekenen, staat in de legenda in de bijlage'
ASTRO_INTRO = """<p>Een geboortekaart is geen voorspelling. Binnen deze traditie wordt ze gelezen als een energetische vingerafdruk, een momentopname van de hemel op het exacte moment dat jij aankwam op deze aarde, op die specifieke plek. De posities van de planeten op dat moment worden gezien als symbolische krachten die resoneren met wie jij bent en hoe jouw energie werkt. Denk eraan als een landkaart. De kaart bepaalt niet hoe je reist, maar hij laat wel zien welke bergen er zijn, waar de rivieren lopen en welke wegen er al bestaan. Jij bepaalt altijd hoe je beweegt.</p>
<p>Een geboortekaart bestaat uit drie lagen die je altijd samenleest. De planeten zijn de krachten, archetypen van menselijke ervaring. De tekens zijn de kwaliteit waarmee die krachten zich uitdrukken. De huizen zijn het terrein: ze vertellen je waar in je leven een energie speelt. De aspecten, de hoeken tussen planeten, beschrijven hoe die energieën in jou met elkaar in gesprek zijn. Een retrograde planeet werkt naar binnen in plaats van naar buiten: meer gericht op reflectie en verdieping dan op directe uiterlijke expressie.</p>
<p>Energie is neutraal. Ze is niet goed of slecht, ze wil alleen bewegen. De patronen die je onbewust hebt geleefd zijn als geulen waar het water vanzelf doorheen stroomt. Bewust worden betekent niet die geulen stoppen, maar kiezen welke bedding je vanaf nu wilt graven.</p>
<h2>Wat de planeten betekenen</h2>
<p>De Zon is wie je bent als je vrij bent, je levensdoel en je manier van stralen. De Maan is wat je vanbinnen nodig hebt, je emotionele natuur en hoe je je veilig voelt. De Ascendant is hoe je de wereld binnenkomt, hoe anderen je als eerste ervaren. Letterlijk is de Ascendant het punt van de dierenriem dat op het moment van je geboorte opkwam aan de oostelijke horizon; het teken waarin dat punt ligt, is je rijzende teken. In tabellen staat de afkorting AC. Mercurius is hoe je denkt en communiceert. Venus is wat je aantrekt en waar je je toe aangetrokken voelt. Mars is hoe je handelt en wat je drijft. Jupiter is waar je groeit en expandeert. Saturnus is waar je levenslessen zitten, wat structuur en geduld vraagt. Uranus, Neptunus en Pluto zijn generationele krachten die het grotere veld beschrijven. Chiron is de gewonde genezer: binnen deze traditie de plek van een gevoelige wond, en juist daar kun je misschien anderen helpen helen. De Midhemel is je roeping, wat je hier komt brengen in de wereld. Letterlijk is de Midhemel het punt van de dierenriem dat op het moment van je geboorte zijn hoogste stand van die dag bereikte, halverwege tussen opkomen en ondergaan. In tabellen staat de afkorting MC, van het Latijnse Medium Coeli: het midden van de hemel.</p>
"""
# Geboortetijd onbekend (4.1): letterlijk, vet, in 03 direct na ASTRO_INTRO; dan geen HUIZEN.
TIJD_ONBEKEND_ZIN = '<p><b>Je geboortetijd is onbekend. Daarom staan er in deze Blueprint geen Ascendant, Midhemel of huizen.</b></p>'
HUIZEN = cards([   # kop: KOP['huizen_kop']; niet bij onbekende geboortetijd
 '<div class="lab">Huis 1</div>'+h3('Identiteit &amp; lichaam')+'<p>Hoe je de wereld binnenkomt, hoe je verschijnt. Begint bij de Ascendant.</p>',
 '<div class="lab">Huis 2</div>'+h3('Waarden')+'<p>Wat je waardevol vindt en wat je nodig hebt om je veilig te voelen.</p>',
 '<div class="lab">Huis 3</div>'+h3('Communicatie')+'<p>Hoe je leert, spreekt en je directe omgeving ervaart.</p>',
 '<div class="lab">Huis 4</div>'+h3('Thuis &amp; wortels')+'<p>Je innerlijke fundament, je oorsprong, wat thuis voor je betekent.</p>',
 '<div class="lab">Huis 5</div>'+h3('Creativiteit')+'<p>Spel, plezier, romantiek en alles wat je vanuit vreugde maakt.</p>',
 '<div class="lab">Huis 6</div>'+h3('Werk &amp; gezondheid')+'<p>Hoe je werkt, hoe je voor je lichaam zorgt, de structuur van je dag.</p>',
 '<div class="lab">Huis 7</div>'+h3('Relaties')+'<p>Wat je aantrekt in een ander en hoe je leert verbinden en spiegelen.</p>',
 '<div class="lab">Huis 8</div>'+h3('Transformatie')+'<p>Gedeelde middelen, diepte, crisis als katalysator. Door de oppervlakte heen.</p>',
 '<div class="lab">Huis 9</div>'+h3('Zingeving')+'<p>Reizen, hogere kennis, het grotere verhaal. De zoektocht naar betekenis.</p>',
 '<div class="lab">Huis 10</div>'+h3('Roeping')+'<p>Je plek in de wereld en wat je hier komt bijdragen. Begint bij de Midhemel (MC).</p>',
 '<div class="lab">Huis 11</div>'+h3('Gemeenschap')+'<p>Vriendschappen, netwerken en de toekomst die je samen bouwt.</p>',
 '<div class="lab">Huis 12</div>'+h3('Het verborgen leven')+'<p>Spiritualiteit, het onbewuste, wat je zelden toont. De laag onder alle lagen.</p>'], 3, cls='plain')
ASPECT_INTRO = """<h2>Hoe je planeten met elkaar praten</h2>
<p>Planeten staan niet los van elkaar. Sommige steunen elkaar, als twee vrienden die elkaars zinnen afmaken. Andere schuren, als twee mensen die allebei het stuur willen. Geen van beide is goed of fout: steun laat dingen stromen, en schuren laat je groeien. In dit boek beschrijven we gewoon hoe die gesprekken in je leven kunnen voelen.</p>
"""
# Vaste noot direct onder de planeetentabel ("Zo lees je de tabel"); bij onbekende geboortetijd TABEL_NOOT_ONBEKEND.
TABEL_NOOT = """<p class="small"><b>Zo lees je de tabel</b> · Positie: het teken en de plek binnen dat teken, in graden (°) en boogminuten ('). Elk teken beslaat 30 graden; een boogminuut is een zestigste deel van een graad. Huis: het levensgebied (zie eerder: De twaalf huizen). Retrograde: van de aarde uit gezien leek de planeet achteruit te lopen toen je werd geboren. AC staat voor Ascendant, MC voor Midhemel (Medium Coeli). Ascendant en Midhemel hebben geen huisnummer: ze zijn zelf het begin van huis 1 en huis 10. In de mandala staan ook DC (Descendant, recht tegenover de Ascendant), IC (Imum Coeli, recht tegenover de Midhemel) en Rx (retrograde).</p>"""
TABEL_NOOT_ONBEKEND = """<p class="small"><b>Zo lees je de tabel</b> · Positie: het teken en de plek binnen dat teken, in graden (°) en boogminuten ('). Elk teken beslaat 30 graden; een boogminuut is een zestigste deel van een graad. Retrograde: van de aarde uit gezien leek de planeet achteruit te lopen toen je werd geboren. In de mandala staat ook Rx (retrograde).</p>"""
# Geboortetijdnoot: het berekende deel komt uit het script (4.1); deze slotzinnen zijn vast.
GEBOORTETIJDNOOT_SLOT = "Ken je je exacte tijd uit de geboorteakte, dan is het de moeite waard die na te gaan. Kleine verschillen van één boogminuut met andere programma's ontstaan doordat wij boogminuten afkappen."
GEBOORTETIJDNOOT_SLOT_ONBEKEND = "Ken je je exacte tijd en plaats uit de geboorteakte, dan kan de kaart worden aangevuld. Kleine verschillen van één boogminuut met andere programma's ontstaan doordat wij boogminuten afkappen."

# ---------- 04 Noord- & Zuidknoop ----------
KNOPEN_INTRO = """<p>De Noord- en Zuidknoop zijn geen planeten. Het zijn twee wiskundige punten waar de baan van de Maan de ecliptica kruist (de jaarlijkse baan van de Zon langs de hemel). Ze staan altijd exact tegenover elkaar, op 180 graden afstand: altijd een as, altijd een spanning tussen twee richtingen. De Zuidknoop laat zien waar je vandaan komt, wat je al weet, wat je bijna reflexmatig doet en wat veilig voelt. De Noordknoop laat zien waar je naartoe groeit, wat nieuw aanvoelt, soms ongemakkelijk, en precies daar kan de groei van dit leven liggen.</p>
<p>De bedoeling is niet om de Zuidknoop achter te laten. Zie de Zuidknoop als de wortels van een boom en de Noordknoop als de richting waarin de takken groeien. Zonder wortels kan een boom niet groeien; zonder groei hebben de wortels geen bestemming. De spanning die je voelt wanneer je richting je Noordknoop beweegt, betekent niet dat je de verkeerde kant op gaat. Vaak betekent het dat je een nieuwe versie van jezelf ontmoet.</p>
<p>Je herkent de Zuidknoop aan wat moeiteloos lijkt te gaan. Het voelt vertrouwd, je hoeft er nauwelijks over na te denken, en onder druk val je erop terug. De Zuidknoop is niet fout; veel van je natuurlijke kracht leeft hier. Je herkent de Noordknoop aan een gevoel van onzekerheid of weerstand. Het kan voelen als "dit ben ik niet" of "wie ben ik om dit te doen". Juist daarom is het zo waardevol: het wijst naar waar groei en vervulling plaatsvinden.</p>
"""
# Eerste zin van de Chiron-alinea; de rest van de alinea is persoonlijk.
CHIRON_INTRO = 'Een gevoelige plek kan juist een bron van wijsheid worden; in de astrologie wijst Chiron daarnaar.'

# ---------- tussenbeeld Deel II (getallen) en 05 Numerologie ----------
GETALLEN_QUOTE = 'Binnen deze symbolische taal geldt: getallen spiegelen, ze bewijzen niets.'
NUM_TECH = 'Pythagorisch systeem · Berekend vanuit {datum} en de geboortenaam {geboortenaam} · Meestergetallen niet gereduceerd'
# Sjabloonzinnen van de build (gelijk in alle v7.1-voorbeelden, getallen uit de datalaag):
LP_CONTROLE = 'Tel je alle cijfers van {datum} achter elkaar op, dan kom je op {som}, en dus ook op {lp}: beide rekenwijzen geven hetzelfde Levenspad.'
LP_CONTROLE_ANDERS = 'Tel je alle cijfers van {datum} achter elkaar op, dan kom je op {som} en uiteindelijk op {kort}. Wij rekenen dag, maand en jaar eerst apart uit, zodat een meestergetal zichtbaar blijft: zo kom je op {lp}.'
NAAM_REKEN = 'We rekenen met je volledige geboortenaam, {geboortenaam}, en tellen elk naamdeel apart op.'
NUM_INTRO = """<p>Numerologie is de studie van de symbolische en energetische betekenis van getallen. Het systeem dat wij gebruiken is vernoemd naar Pythagoras en sluit aan bij zijn idee dat getallen een eigen kwaliteit hebben: elk getal van 1 tot en met 9 draagt een eigen energie, een eigen karakter, een eigen beweging. Het voorspelt niet wat er gaat gebeuren; het maakt zichtbaar welke energieën en patronen actief zijn in jouw leven. Binnen deze symbolische taal geldt: getallen spiegelen, ze bewijzen niets.</p>
"""
NUMCARDS = cards([
 '<div class="lab">1 · Pionier</div>'+h3('Begin &amp; moed')+'<p>De moed om als eerste te gaan. Schaduw: eigenzinnigheid.</p>',
 '<div class="lab">2 · Diplomaat</div>'+h3('Verbinding')+'<p>Gevoeligheid en samenwerking. Schaduw: afhankelijkheid.</p>',
 '<div class="lab">3 · Schepper</div>'+h3('Expressie')+'<p>Creativiteit, vreugde, communicatie. Schaduw: verstrooiing.</p>',
 '<div class="lab">4 · Bouwer</div>'+h3('Structuur')+'<p>Fundament en betrouwbaarheid, bouwen wat blijft. Schaduw: rigiditeit.</p>',
 '<div class="lab">5 · Avonturier</div>'+h3('Vrijheid')+'<p>Avontuur, verandering, beweging. Schaduw: rusteloosheid.</p>',
 '<div class="lab">6 · Verzorger</div>'+h3('Harmonie')+'<p>Zorg en verantwoordelijkheid, geven vanuit liefde. Schaduw: jezelf verliezen.</p>',
 '<div class="lab">7 · Zoeker</div>'+h3('Diepte')+'<p>Wijsheid, zoeken, onderzoek. Schaduw: isolatie.</p>',
 '<div class="lab">8 · Manifestator</div>'+h3('Kracht')+'<p>Oogst, autoriteit, manifestatie. Schaduw: controle.</p>',
 '<div class="lab">9 · Weldoener</div>'+h3('Voltooiing')+'<p>Mededogen en overgave, loslaten. Schaduw: martelaarschap.</p>'], 3, cls='plain')
NUM_MEESTER = """<p>De meestergetallen 11 (de intuïtieve), 22 (de meesterbouwer) en 33 (de meesterleraar) dragen een verhoogde trilling van hun basisgetal. Ze brengen meer potentieel, maar vragen ook om meer bewustzijn en innerlijke ontwikkeling. In de berekening worden ze op geen enkele stap gereduceerd. In principe werken we met je officiële geboortenaam zoals geregistreerd op je geboorteakte, niet met een roepnaam of getrouwde naam: binnen deze traditie geldt die als de signatuur waarmee je dit leven bent gestart.</p>
<h2>De kerngetallen uit je geboortedatum</h2>
<p>Het Levenspad, berekend uit je geboortedatum, wordt gelezen als de centrale energie van dit leven, je hoofdthema en de les die je bent gekomen om te leren. Het verandert nooit. Het Persoonlijk Jaar, uit je geboortedag, geboortemaand en het huidige jaar, is de energie die dit jaar beschikbaar is, als deel van een negenjarige cyclus. Het Geboortedaggetal is een aanvullend talent dat je meebrengt.</p>
"""
GROEI_INTRO = """<h2>Jouw groeigetallen · wat je meedraagt</h2>
<p>Naast je Levenspad en je naamgetallen zitten er in je naam en je geboortedatum nog drie kleinere signalen. Een deel ervan heet in veel boeken karmagetallen. Dat woord klinkt zwaar, alsof je iets moet terugbetalen voor een vorig leven. Zo lezen we het in SZINN niet. Zie het als huiswerk dat je hebt meegenomen: thema's die in je leven vanzelf steeds terugkomen, net zo lang tot je ze oppakt. Niet als straf, maar als richting.</p>
<div class="note t"><div class="lab">1 · Returning numbers · wat steeds terugkomt</div>
<p>De meeste kerngetallen (je Levenspad, je geboortedag en je drie naamgetallen) worden teruggebracht tot één cijfer; de meestergetallen 11, 22 en 33 blijven volgens onze methode behouden. Vlak vóór die laatste reductiestap staat er een getal van twee cijfers. Is dat 13, 14, 16 of 19, dan draag je bij dat kerngetal een thema dat volgens deze traditie in je leven kan terugkeren. Herken je situaties die op dezelfde manier lijken te lopen? Dat kan een aanwijzing zijn, geen bewijs.</p>
<p><b>13</b> · de les van doorzetten: dingen afmaken, ook als het zwaar of saai wordt, in plaats van de kortere weg te nemen.<br>
<b>14</b> · de les van maat houden: vrijheid en genieten zonder jezelf te verliezen in te veel, te snel of te wisselvallig.<br>
<b>16</b> · de les van het ego loslaten: plannen of zekerheden die omvallen, zodat er iets echters kan ontstaan.<br>
<b>19</b> · de les van zelfstandigheid in balans: alles zelf kunnen, en toch leren hulp te vragen en te ontvangen.</p></div>
<div class="note t"><div class="lab">2 · Keynote · je grondtoon</div>
<p>Elke letter van je naam heeft een getal van 1 tot 9. Het getal dat het vaakst voorkomt, is je keynote: de toon die je naam het hardst speelt. Het is een kwaliteit die je vanzelf uitstraalt, vaak zonder dat je het merkt, en die anderen als eerste van je voelen.</p></div>
<div class="note t"><div class="lab">3 · Untrained muscles · wat je nog mag oefenen</div>
<p>Soms ontbreekt een getal helemaal in de letters van je naam. Dat is geen gebrek. Het is een kwaliteit die je niet vanzelf hebt meegekregen, zoals een spier die je nooit hebt gebruikt. Het leven biedt je steeds situaties aan waarin je hem kunt trainen, en elke keer dat je dat doet, wordt hij sterker.</p></div>
"""

# ---------- 06 Kabbalah & Tikkun (5.1: altijd de versie zonder intake) ----------
TIKKUN_INTRO_ZONDER_INTAKE = """<p>Tikkun is een Hebreeuws woord. Het betekent correctie, herstel, heelmaking. Binnen de Kabbalistieke traditie wordt het gelezen als de taak die jouw ziel in dit leven op zich zou hebben genomen: waarvoor is ze gekomen: om te helen, te leren en te transformeren? Het is geen straf en geen gebrek. Het is een richting, een keuze die je ziel volgens deze traditie maakte voordat je hier aankwam. Binnen deze traditie wordt het gezien als de reden waarom bepaalde patronen kunnen terugkeren, totdat je erdoorheen kijkt.</p>
<p>Binnen SZINN is dit geen aparte, op zichzelf staande Kabbalistieke berekening met eigen regels, zoals een geboortekaart of een Levenspad dat wel zijn. Het is een synthese: we lezen je Levenspad, de as van je maansknopen en de thema's uit je geboortenaam samen, en zoeken waar ze naar dezelfde plek wijzen. Waar numerologie je vertelt welke energie je meebrengt, en astrologie laat zien hoe die energie zich ontvouwt, voegt Tikkun daar een laag aan toe die vraagt: waarom ben je hier, op het niveau van de ziel?</p>
<p>Tikkun beschrijft drie dingen samen. De kernwond is het thema dat het diepst zit, dat het vroegst verscheen en dat het langst heeft doorgewerkt: de plek waar jouw pijn en jouw gave hetzelfde adres delen. Het herhalingspatroon laat zien welke thema's steeds terugkeren in relaties, werk en keuzes. En de zielstaak is de richting: wat je het hardst hebt moeten leren, is vaak precies wat je later het diepst kunt doorgeven. De bedoeling is niet om je Tikkun op te lossen, maar om ermee te leren dansen.</p>
"""
TIKKUN_INTRO = TIKKUN_INTRO_ZONDER_INTAKE   # oude naam; de intake-versie bestaat niet meer

GENERATIE = ('Uranus', 'Neptunus', 'Pluto')


def _opsom(xs, en=' en '):
    return ', '.join(xs[:-1]) + en + xs[-1] if len(xs) > 1 else ''.join(xs)


def _zinnen(t):
    import re
    return [z for z in re.split(r'(?<=[.!?])\s+', t.strip()) if z]


def retro_alinea(tekst, retro):
    """Planeten die naar binnen werken (Elly 12): de AI noemt in de eerste zin alle retrograde planeten en schrijft daarna alleen
    over de persoonlijke. Direct na de eerste zin, zoals bij Elly ("Dat deel je met iedereen die in die weken geboren is."),
    zegt deze vaste zin dat de generatieplaneten, bij naam, gedeeld worden; persoonlijke planeten krijgen hem nooit."""
    gen = [p for p in GENERATIE if p in (retro or [])]
    if not gen or not tekst.strip():
        return tekst
    zs = _zinnen(tekst)
    return ' '.join(zs[:1] + [f'{_opsom(gen)} deel je met iedereen die in die maanden geboren is.'] + zs[1:])


def yod_wie(y, teken):
    """Elly 12 (bijzonderheden): "Je Noordknoop in Maagd en Chiron in Schorpioen wijzen samen naar Saturnus in Ram." De drie punten
    uit datalaag (f['yod']), teken = {punt: teken}; twee poten in hetzelfde teken één keer."""
    a, b, c = y['a'], y['b'], y['apex']
    je = lambda p: ('je ' if p in ('Noordknoop', 'Zuidknoop', 'Ascendant', 'Midhemel') else '') + p
    poten = f'{je(a)} en {je(b)} in {teken[a]}' if teken[a] == teken[b] else f'{je(a)} in {teken[a]} en {je(b)} in {teken[b]}'
    return f'Bij jou wijzen {poten} samen naar {je(c)} in {teken[c]}.'


def yod_label(y):
    return f"{'Ruime yod' if y['soort'] == 'ruim' else 'Yod'}: {y['a']} en {y['b']} naar {y['apex']}"


# De adem als sleutel: vaste opening; de AI levert alleen de bijzin ("je alles binnenhoudt, of dat je gedachten wegdrijven?").
ADEM_OPEN = 'Merk je dat'


def geboortetijd_rij(wissels, onbekend=False):
    """Rij Geboortetijd in het overzicht (Elly 12): "Achtenhalve minuut eerder staat Uranus in een ander gebied, en vijfentwintig
    minuten eerder staat je Ascendant in Maagd." De eerste twee wissels uit de geboortetijdnoot, met de planeet erbij."""
    if onbekend:
        return 'Berekend op 12:00 uur, omdat de geboortetijd niet bekend is.'
    tal = ['nul', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien',
           'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien', 'twintig']
    delen = []
    for w in sorted(wissels or [], key=lambda w: w['minuten'])[:2]:
        m = tal[w['minuten']] if w['minuten'] < len(tal) else str(w['minuten'])
        m = f"{m} {'minuut' if w['minuten'] == 1 else 'minuten'} {w['richting']}"
        je = 'je ' if w['wat'] in ('Zon', 'Maan', 'Midhemel', 'Ascendant') else ''
        if w['wat'] == 'Noordknoop':
            delen.append(f'{m} verschuift je knopenas')
        elif w['soort'] == 'teken':
            delen.append(f"{m} staat {je}{w['wat']} in {w['naar']}")
        else:
            delen.append(f"{m} staat {je}{w['wat']} in een ander gebied")
    if not delen:
        return ''
    t = ', en '.join(delen) + '.'
    return t[0].upper() + t[1:]
# De adem als sleutel (12): de oefening is bij Elly telkens bijna gelijk (4 tellen in, 2 vasthouden, 6 uit, zeven keer); letterlijk uit
# een NL-voorbeeld. De AI schrijft alleen de persoonlijke opening ("Merk je dat ...?"); het bouwscript zet dit erachter.
ADEM_OEFENING = 'Ga staan, voel je voeten op de vloer. Adem vier tellen in door je neus, houd twee tellen vast en adem zes tellen uit door je mond. Doe dat zeven keer. Vraag jezelf daarna: wat wil ik nu?'

# ---------- 07 Sacred Geometry · De Mandala ----------
MANDALA_ONDERSCHRIFT = ("Ascendant links, tekens tegen de klok in · Flower of Life en Metatron's Cube in de binnencirkel · Merkaba op de ware knoop",
                        'Verbindingslijnen tussen je planeten: rood waar twee planeten schuren of tegenover elkaar staan, blauw waar planeten elkaar steunen')
MANDALA_ONDERSCHRIFT_ONBEKEND = ("Ram links, tekens tegen de klok in · Flower of Life en Metatron's Cube in de binnencirkel · Merkaba op de ware knoop",
                                 MANDALA_ONDERSCHRIFT[1])
# Inleiding van 07 na de persoonlijke openingszin (plaats, datum, moment van de dag); {nk}/{zk} = tekens van de knopen.
MANDALA_LEAD = 'Elke planeet staat op deze cirkel op de plek van dat moment. Midden in de cirkel ligt de Merkaba langs je knopenas, met goud naar je Noordknoop in {nk} en amethist naar je Zuidknoop in {zk}.'
MANDALA_LEAD_ONBEKEND = 'Je geboortetijd is niet bekend; daarom staat Ram links en zijn er geen huizen getekend. Elke planeet staat op deze cirkel op de plek van 12:00 uur; de Maan heeft geen verbindingslijnen, omdat de plek van de Maan van je geboortetijd afhangt. Midden in de cirkel ligt de Merkaba langs je knopenas, met goud naar je Noordknoop in {nk} en amethist naar je Zuidknoop in {zk}.'

# Yod in "Wat opvalt" (03): vaste uitlegzin in Elly's woorden. "de figuur die ook wel de vinger van God heet" staat letterlijk in een
# NL-voorbeeld zonder yod ("Een yod, de figuur die ook wel de vinger van God heet, komt in jouw kaart niet voor."); "de vinger van God"
# in twee NL-voorbeelden, "two planets point together at a third" in een EN-voorbeeld. De AI schrijft alleen het persoonlijke deel.
YOD_ZIN = dict(yod='Je kaart heeft een yod, de figuur die ook wel de vinger van God heet: twee planeten wijzen samen naar een derde.',
               ruim='In je kaart staat een ruime yod, de figuur die ook wel de vinger van God heet: twee planeten wijzen samen naar een derde, met iets meer speling.',
               geen='Een yod, de figuur die ook wel de vinger van God heet, komt in jouw kaart niet voor.')

# Persoonlijk Jaar (05, eerste alinea): slotzin letterlijk in alle drie de NL-decembervoorbeelden; het bouwscript zet hem erachter.
PJ_SLOT = 'Zie het als uitnodiging, niet als opdracht.'
# Tweede alinea (volgend jaar): slotzin letterlijk in twee van de drie NL-decembervoorbeelden ("Ook dit is een thema om mee te
# leven, geen voorspelling." in het derde); het bouwscript zet hem erachter, de AI schrijft geen eigen disclaimer.
PJ2_SLOT = 'Zie het als thema om mee te leven, niet als voorspelling.'

# Hemel op het geboortemoment (Elly 12, decembervoorbeelden): na "plaats, datum, tijd" het dagdeel en seizoen, dan zon en maan.
# Alle waarden berekend in datalaag.hemel(); zonder geboortetijd blijft het bij MANDALA_LEAD_ONBEKEND.
_RICHTING = ['noorden', 'noordoosten', 'oosten', 'zuidoosten', 'zuiden', 'zuidwesten', 'westen', 'noordwesten']
_TAL = ['nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien', 'vijftien']


def _dagen(d):
    """0,4 -> "minder dan een dag", 3,9 -> "bijna vier dagen", 2,3 -> "ruim twee dagen"."""
    if d < 1:
        return 'minder dan een dag'
    k, r = int(d), d - int(d)
    if r > 0.75:
        return f'bijna {_TAL[k + 1]} dagen'
    return f"ruim {_TAL[k]} {'dag' if k == 1 else 'dagen'}"


def hemelzin(h):
    """Dict uit datalaag.hemel() -> (dagdeel en seizoen, zinnen over zon en maan)."""
    dagdeel = ['nacht', 'ochtend', 'middag', 'avond'][h['uur'] // 6]
    if h.get('seizoen') is None:   # tropen (datalaag.hemel): geen seizoen
        seizoen = None
    else:
        seizoen = [('het vroege voorjaar', 'het late voorjaar'), ('de vroege zomer', 'de late zomer'),
                   ('de vroege herfst', 'de late herfst'), ('de vroege winter', 'de late winter')][h['seizoen']][h['laat']]
    r = lambda az: _RICHTING[int((az + 22.5) % 360 // 45)]
    za = h['zon_hoogte']
    if za >= 0:
        zon = f"Het was licht: de zon stond {'net boven de horizon' if za < 6 else 'laag' if za < 20 else 'hoog'} in het {r(h['zon_az'])}."
    elif za > -6:
        zon = 'Het schemerde: de zon stond net onder de horizon.'
    else:
        zon = f"Het was donker: de zon stond {'diep ' if za < -12 else ''}onder de horizon."
    e = h['elong'] % 360
    fasen = [(0, 'nieuwe maan'), (90, 'het eerste kwartier'), (180, 'volle maan'), (270, 'het laatste kwartier'), (360, 'nieuwe maan')]
    q, naam = fasen[int(e // 90)]   # de laatst gepasseerde fase ("bijna vier dagen na volle maan"), ...
    if (q + 90 - e) / 12.19 < 1.5:   # ... tenzij de volgende binnen anderhalve dag valt ("minder dan een dag voor nieuwe maan")
        q, naam = fasen[int(e // 90) + 1]
    d = (e - q) / 12.19   # de maan loopt ongeveer 12,19° per dag op de zon in
    ma = h['maan_hoogte']
    waar = 'onder de horizon' if ma < 0 else f"{'laag ' if ma < 15 else 'hoog ' if ma > 45 else ''}in het {r(h['maan_az'])}"
    if naam == 'nieuwe maan' and abs(d) < 1.5:
        maan = f"De maan stond vlak bij de zon, {_dagen(abs(d))} {'na' if d > 0 else 'voor'} nieuwe maan en onzichtbaar aan de hemel."
    elif naam == 'volle maan' and abs(d) < 1:
        maan = f'De maan was vol en stond {waar}.'
    else:
        maan = f"De maan, {'wassend' if e < 180 else 'afnemend'} en {_dagen(abs(d))} {'na' if d > 0 else 'voor'} {naam}, stond {waar}."
    if seizoen is None:
        return {'nacht': "'s nachts", 'ochtend': "'s ochtends", 'middag': "'s middags", 'avond': "'s avonds"}[dagdeel], f'{zon} {maan}'
    return f'een {dagdeel} in {seizoen}', f'{zon} {maan}'
MANDALA_P2 = """
<div class="note"><p>Dit patroon is als een QR-code van jouw ziel. Het is niet bedoeld om met het hoofd te begrijpen, maar om met het lichaam te voelen. Adem er rustig bij, in het ritme van de ademreeks hieronder. Kijk wat er beweegt.</p></div>
<p>Sacred geometry is niet iets wat je begrijpt. Het is iets wat je herkent. Jouw mandala is geen afbeelding om te ontcijferen, maar een frequentie om te herkennen. Kijk ernaar zoals je naar de zon kijkt: niet om te analyseren, maar om te ontvangen. Dit is symboliek uit een eeuwenoude traditie, geen wetenschappelijk vastgestelde eigenschap van materie.</p>
<p>De Flower of Life in het hart is, binnen deze traditie, het patroon waaruit alle vormen zouden ontstaan: negentien cirkels die elkaar overlappen en die volgens deze overlevering de bouwstenen van elke natuurlijke structuur dragen. Metatron's Cube, de lijnen die de dertien middelpunten verbinden, bevat volgens diezelfde overlevering de vijf platonische lichamen, de vormen waaruit volgens de oude geometrie alle materie zou zijn opgebouwd. De Merkaba, twee driehoeken in elkaar, is het symbool van beweging tussen hemel en aarde. In jouw mandala staat het gouden punt op je Noordknoop en het amethisten punt op je Zuidknoop: je groeirichting en je herkomst, in één vorm.</p>
<div class="pull"><p>Ademreeks 6 · 6 · 6 · 6: zes seconden in, zes seconden vasthouden, zes seconden uit, zes seconden stil.</p></div>
<p>Voor sommige mensen helpt deze rustige, ritmische ademhaling om tot stilte te komen. Hang de mandala op een plek waar je haar dagelijks ziet. Gebruik haar op momenten van keuze of twijfel, niet om een antwoord te vinden maar om terug te keren naar jezelf.</p>
"""

# ---------- 08 Overzicht & Samenvatting ----------
OVERZICHT_P = """<p>Je hebt je door drie systemen en de taal van sacred geometry bewogen, die elk vanuit een andere hoek hetzelfde kunnen beschrijven: wie je bent, wat je draagt en wat je hier misschien komt doen. Astrologie liet zien hoe jouw energie werkt. Numerologie gaf je de getallen die bij je geboorte aanwezig waren. Kabbalah bood een laag dieper: een mogelijk antwoord op waarom je hier bent. Sacred geometry gaf je een taal die je lichaam al kent. Vier talen, één mogelijke spiegel. Misschien is er in jou meer dan het verhaal dat je over jezelf vertelt, een richting die dieper gaat dan de doelen die je bewust nastreeft, en een gave die juist ligt waar het leven veel van je vroeg.</p>
"""

# ---------- Deel III · Integratie ----------
DEEL3_TEKST = 'Het sluitstuk en tegelijk het moeilijkste. Kennis is niet genoeg. Hier staat hoe je dit leeft: je flow, je reflectievragen, je ritme, je praktijken, je prompts, je kalender en de toestemming die je jezelf mag geven. Concreet, dagelijks, in jouw eigen tempo.'

# ---------- 09 Leven vanuit flow ----------
FLOW_INTRO = """<p>Hoe kan je leven vanuit flow? We staan continu aan. We zoeken bevestiging, richting en rust in wat er om ons heen gebeurt, terwijl de enige echte beweging van binnen naar buiten gaat. In SZINN werken we met een bewustzijnsreis die verloopt van het leven overkomt mij, naar het leven is voor mij, naar het leven stroomt door mij, naar ik creëer mijn leven. Elke fase begint met eerlijkheid over waar je nu werkelijk staat.</p>
<p>Creatie ontstaat in de beweging tussen twee energieën. De masculiene energie van richting, actie en focus, en de feminiene energie van ontvangen, vertrouwen en loslaten. Geen van beide is beter. Beide zijn nodig.</p>
<p>In de SZINN-methode noemen we dit Sin, Sinn en Zin. Sin is de masculiene energie van richting, actie en focus. Sinn is de feminiene energie van ontvangen, vertrouwen en loslaten. Zin is wat er ontstaat wanneer die twee in balans zijn en in beweging komen: spelen, creëren, de uitkomst.</p>
<p>Je werkt altijd met alle drie tegelijk. Sin is de laag van doen: je wil, je focus, je kracht om iets neer te zetten. Sinn is de laag van ontvangen: voelen, rusten, vertrouwen en laten komen. Zin is de laag van creëren: wat er in je leven ontstaat wanneer doen en ontvangen samenwerken, en je vanuit balans in beweging komt.</p>
"""

# ---------- 10 Reflectievragen ----------
REFLECT_INTRO = """<p>Geen informatie meer. Alleen jij en de vragen. Lees elke vraag langzaam en wacht op wat er als eerste opkomt, niet op wat logisch klinkt. Schrijf het op papier, niet in je hoofd. Er gebeurt iets anders als je schrijft.</p>
"""

# ---------- 11 Werken met de energie (maanfasen vast) ----------
RITME_LEAD = 'Jouw dagelijkse en seizoensritme op basis van jouw kaart.'
RITME_INTRO = """<p>Je bent geen machine. Een machine werkt elke dag hetzelfde, dezelfde input, dezelfde output, zonder ritme, zonder seizoen, zonder eb en vloed. Jij bent aarde, vuur, lucht en water. En water beweegt in cycli. Het stijgt en daalt, vult en trekt zich terug, is soms helder en soms troebel. Niet omdat er iets mis is, maar omdat dat de natuur is van levende energie.</p>
<h2>De maan als kompas</h2>
<p>Van alle cycli die het leven structureren is de maancyclus voor veel mensen de meest directe en meest persoonlijk voelbare, als terugkerend moment om bij jezelf in te checken. De cyclus duurt ongeveer negenentwintig en een halve dag en doorloopt vier hoofdfasen die je binnen deze symbolische taal elk een eigen kwaliteit kunt geven.</p>
""" + cards([
 '<div class="lab">Nieuwe maan</div>'+h3('Zaaien')+'<p>Het donkerste punt, met de meeste potentie. Een moment voor intentie, niet voor actie.</p>',
 '<div class="lab">Wassende maan</div>'+h3('Bouwen')+'<p>De energie wordt actiever en meer naar buiten gericht. Zichtbaar worden en stappen zetten.</p>',
 '<div class="lab">Volle maan</div>'+h3('Oogsten')+'<p>Alles staat in het licht, emoties dichter aan de oppervlakte. Niet pushen, maar oogsten.</p>',
 '<div class="lab">Afnemende maan</div>'+h3('Loslaten')+'<p>De energie trekt zich terug. Evalueren, integreren en loslaten wat niet mee mag.</p>'], 2, cls='plain') + """
"""
RITME_P2 = """<p>Werken met de maan betekent niet dat je alleen handelt bij wassende maan. Het betekent dat je patronen begint op te merken en leert bewegen met wat er al is in plaats van ertegen.</p>"""

# ---------- 12 Integratie ----------
INTEGRATIE_VAST_A = """<p>Dit is het moeilijkste deel. Niet omdat het ingewikkeld is, maar omdat het eerlijkheid vraagt. Kennis verandert niets. Herkenning verandert niets. Zelfs de diepste spirituele ervaring verandert niets als ze niet gevolgd wordt door één ding: een andere keuze. In een gewoon moment, op een gewone dag.</p>
<h2>De wereld is jouw spiegel</h2>
<p>Een van de meest directe spiegels die je hebt is de wereld om je heen: de mensen in je leven, de situaties die steeds terugkomen, de dingen die je irriteren, raken, bewonderen of afstoten. Wat je buiten jezelf ziet, kan soms iets zichtbaar maken over wat er ook in jou leeft. Onderzoek dat voor jezelf, in plaats van aan te nemen dat het gedrag van de ander iets over jouw karakter bewijst.</p>
<h2>Schaduwkanten als mogelijke spiegel</h2>
<p>Een sterke reactie op iemand anders, irritatie of bewondering, kan soms iets zichtbaar maken over je eigen ervaringen, behoeften of grenzen. Dat is geen vaste wet, eerder een uitnodiging: bij een oordeel over een ander kun je jezelf afvragen wat deze reactie jou zou kunnen laten zien over jezelf. Herken je hier niets in, dan hoeft dat ook niet.</p>
"""
ZES_GAVEN = """<h2>Jouw zes gaven</h2>
<p>Er is iets wat jou onderscheidt van alles om je heen: zes vermogens die jou in staat stellen om te stoppen, te kijken en anders te kiezen. Intuïtie is het weten dat er is voordat de redenering er is. Verbeeldingskracht is het vermogen om iets te zien dat er nog niet is. Geheugen is het vermogen om patronen te herkennen over tijd. Redeneren is het vermogen om verbanden te leggen. Perceptie is het vermogen om een situatie van een andere kant te bekijken, en hoe je het ziet bepaalt wat je ervaart. Wilskracht is het vermogen om te kiezen in plaats van automatisch te reageren. Deze zes gaven zijn altijd beschikbaar. Ze wachten niet op een goed moment.</p>
"""
# Na "Hoe jouw zes gaven oplichten" en "De adem als sleutel" (persoonlijk):
INTEGRATIE_VAST_B = """<h2>Integratie in zes bewegingen</h2>
<p>Zodra je weerstand voelt, stop. Niet wegrennen, niet doorzetten. Stop. En adem, rustig en bewust, met een uitademing die langer is dan de inademing. Voel wat er is, zonder oordeel. Kijk ernaar met de ogen van iemand die nieuwsgierig is in plaats van bang. Stilstaan bij wat je voelt en rustig doorademen kan ruimte geven om bewuster te reageren. En laat dan los wat zijn werk heeft gedaan. Stoppen, ademen, voelen, kijken, ervaren, laten. De adem loopt door alles heen.</p>
<h2>De mandala als dagelijks integratietool</h2>
<p>Je kunt je mandala zien als de geometrische spiegel van wie je bent. Op het moment dat je een patroon herkent, een irritatie of een reactie die meer energie vraagt dan de situatie rechtvaardigt, kijk je even naar je mandala en keer je terug naar jezelf, naar de frequentie die jij uitzendt als je bewust bent in plaats van reactief.</p>
<h2>AI als dagelijkse gesprekspartner</h2>
<p>Voer je Blueprint in bij een AI-hulp, dan kent die je achtergrond. AI kan je helpen de verbinding te maken tussen wat je hier hebt gelezen en wat je vandaag ervaart. Niet als therapeut, maar als gesprekspartner die jouw context kent en jou de vragen stelt die jij jezelf nog niet stelt. De kracht zit niet in de antwoorden, maar in het formuleren. Want wat je formuleert wordt zichtbaar, en wat zichtbaar is kun je kiezen.</p>
"""
PROMPT_INTRO = """<h2>Zes AI-prompts voor jouw kaart</h2>
<p>Een prompt is een vraag of opdracht die je geeft aan een AI-hulp, een computerprogramma waarmee je in gewone taal kunt praten. Deze prompts zijn klaar voor gebruik in Claude of ChatGPT. Ze zijn gebouwd op jouw specifieke kaartgegevens. Gebruik ze voor reflectie, voor keuzes of voor journaling. Neem ze over in een AI-hulp zoals Claude of ChatGPT.</p>
"""
# Vaste onderwerpen van prompt 01, 02 en 06 (Elly 12: de onderwerpen van 03, 04 en 05 zijn persoonlijk).
PROMPT_ONDERWERP = {1: 'Wie ik ben', 2: 'Mijn richting', 6: 'Uit de loop stappen'}
# Kalender (4.3). KALENDER_INTRO met {roepnaam}, {pj}, {pj_volgend}, {tijd} (bv. "Nederlandse tijd"); dit is de vorm bij
# oplevering in oktober t/m december (twee Persoonlijke Jaren in de zes maanden).
KALENDER_INTRO = '{roepnaam}, tot eind december loop je in je Persoonlijk Jaar {pj}, vanaf januari in je Persoonlijk Jaar {pj_volgend}. Elke maandkaart toont je maandgetal en de momenten waarop een trage planeet een punt uit je geboortekaart raakt. Soms komt een planeet er alleen heel dichtbij en keert dan om; dat staat er dan bij. Bij elk moment lees je wat het zou kunnen betekenen, en onderaan staan de nieuwe en de volle maan. Alle tijden zijn {tijd}.'
KALENDER_HERINNERING = """<p class="small">De berekende maanstanden en transits zijn astronomische gegevens. De thema's die we eraan verbinden zijn uitnodigingen tot reflectie, geen voorspellingen.</p>
"""
KALENDER_LEEG = 'Een maand zonder grote bewegingen op je kaart'   # uit 4.3 (geen voorbeeld-PDF heeft zo'n maand)

# ---------- Integratie · Schaduwkanten + ankers: zie szinn_schaduw.py ----------
# ---------- Integratie · Inner Permissions ----------
INNER_PERMISSIONS_INTRO = 'Inner Permissions zijn briefjes waarop staat wat je jezelf mag toestaan, omdat dit een toestemming is die alleen jij jezelf kunt geven. Lees ze hardop. Onderteken degene die het meest schuurt.'
IP_PREFIX = 'Ik geef mezelf toestemming om'

# ---------- 13 Verdieping ----------
# Masterprompt 6.7.10: verdieping_intro(jaarzin(...)), nooit zelf verzinnen.
VERDIEPING_INTRO = """<p>Deze Blueprint is een begin. Wat je hebt gelezen is een momentopname van de energetische signatuur die je vanaf je eerste ademhaling met je meedraagt. Het is niet compleet en kan dat ook nooit zijn. Het leven blijft lagen toevoegen.</p>
<p>Dit document is niet bedoeld om in één keer te begrijpen. Laat het op je inwerken. Kom er de komende maanden op terug. Wat nu abstract voelt, kan over drie maanden precies de zin zijn die je nodig hebt, {jaarzin}.</p>
"""
JAARZIN = 'juist nu je van {van} naar {naar} gaat'   # oplevering oktober t/m december
JAARZIN_EEN = 'juist nu je in {thema} staat'                      # oplevering januari t/m september (v4-vorm, geen v7.1-voorbeeld)
def jaarzin(thema, thema_volgend=None):
    return JAARZIN.format(van=thema, naar=thema_volgend) if thema_volgend else JAARZIN_EEN.format(thema=thema)
def verdieping_intro(zin):
    return VERDIEPING_INTRO.format(jaarzin=zin)
DERTIG_DAGEN = """<div class="note d30" id="d30"><div class="lab">Van lezen naar leven</div><h3>30 dagen integreren</h3>
<p>Lezen geeft inzicht. Integreren vraagt herhaling: elke dag één kleine stap. Daarvoor zijn de 30 dagen in je SZINN-dashboard, je persoonlijke online omgeving. Je kiest één eigen doel. Elke ochtend kies je één kleine stap, en elke avond kijk je erop terug, zonder oordeel. Het kost ongeveer vijf minuten per dag. Je plan wordt gebouwd op deze Blueprint: je kaart en je getallen.</p>
<p>De 30 dagen zijn een keuze, geen verplichting: een aanvulling op je Blueprint, tegen een kleine vergoeding. Je vindt de uitnodiging in je dashboard, onder Mijn Alignment.</p></div>
"""
VERDIEPING_OPTIES = cards([
 '<div class="lab">Optie 01</div>'+h3('Progressies en transits')+'<p>Als deze Blueprint resoneerde, is een volgende stap om naar je secundaire progressies en de huidige planeetstanden ten opzichte van je geboortekaart te kijken. Dit laat zien welke thema\'s nu geactiveerd worden, en kan laten zien in welke periodes bepaalde thema\'s misschien meer aandacht vragen.</p>',
 '<div class="lab">Optie 02</div>'+h3('Levensboom en 10 Sefirot')+'<p>De Kabbalah-laag in deze Blueprint raakt de oppervlakte. De Levensboom met de tien Sefirot biedt een diepere kaart van hoe jouw ziel door lagen van manifestatie werkt, van bewustzijn naar de tastbare werkelijkheid die je wilt vormgeven.</p>',
 '<div class="lab">Optie 03</div>'+h3('Human Design of Gene Keys')+'<p>Human Design en Gene Keys zijn aanvullende systemen die overlappen met maar ook verschillen van astrologie en numerologie. Ze geven een extra laag informatie over je energetische type en hoe je het beste beslissingen neemt.</p>'], 3)
VERDIEPING_VIER = """<h2>Hoe je hiervandaan verder gaat</h2>
<p>Dit document is een startpunt. Wat je ermee doet, elke dag, in kleine momenten, is de echte blauwdruk. Er zijn vier bewegingen die je kunt maken.</p>
<p><b>Handelen:</b> kies één praktijk uit je Blueprint en doe die vandaag. Niet morgen, niet als je je er klaar voor voelt. Vandaag, klein, concreet. Eén beweging richting je Noordknoop is meer waard dan tien inzichten die je niet leeft.</p>
<p><b>Contempleren</b> is niet hetzelfde als denken. Denken gaat over oplossen; contempleren gaat over aanwezig zijn met wat er is. Neem één vraag uit sectie 10, niet om haar te beantwoorden. Draag haar een week met je mee en laat het leven je het antwoord tonen.</p>
<p><b>Blijf jezelf de juiste vragen stellen:</b> de vragen in dit document zijn niet bedoeld om één keer te lezen. Een vraag die vandaag niets doet, kan over drie maanden precies de zin zijn die alles verschuift. Kom terug, lees opnieuw, kijk wat er nu resoneert.</p>
<p><b>Praat met een mens.</b> AI kan je spiegelen, maar een goed gesprek met iemand die je kent en je durft uit te dagen gaat verder: iemand die niet bevestigt wat je al weet, maar de vraag stelt die je liever vermijdt. De combinatie van dit document plus een levend gesprek is krachtiger dan elk van beide afzonderlijk.</p>
"""
# "Jouw verdieping: de bijzonderheden van je kaart": vaste opening en slot rond de persoonlijke punten.
BIJZONDER_INTRO = '{roepnaam}, dit zijn de plekken in je kaart waar het meest te ontdekken valt. Gebruik die plekken als wegwijzers als je verder wilt.'
BIJZONDER_SLOT = 'Achterin vind je per laag namen, boeken en websites, en een bibliografie. Kies wat jou aanspreekt.'
BRONNEN = """<h2>Bronnen, verdieping &amp; volgende stappen</h2>
<p>Dit document is het begin. Niet het einde. Hieronder staat waar deze Blueprint op gebouwd is, en welke richtingen er zijn voor wie dieper wil gaan.</p>
<div class="src"><div class="lab" style="margin-bottom:6pt">Waar deze Blueprint op gebouwd is</div>
<p><b>Westerse astrologie</b> is de traditie waarop deze Blueprint is gebouwd: tropische dierenriem, Placidus-huizen, berekend met de Swiss Ephemeris.</p>
<p><b>De elementenbenadering uit de psychologische astrologie</b>, waarin karakter, valkuilen en talenten worden gelezen via vuur, aarde, lucht en water, vormt de basis van het herkenningsdeel.</p>
<p><b>Pythagorische numerologie</b>, volgens de klassieke rekenwijze waarbij meestergetallen behouden blijven, ligt onder de getallen; SZINN gebruikt getallen als spiegel voor patronen, niet als etiket of voorspelling.</p>
<p><b>Kabbalah en Tikkun</b>, met de Levensboom als kaart van bewustzijn naar manifestatie, geven de laag van de zielstaak.</p>
<p><b>Sacred geometry</b> (Flower of Life, Metatron's Cube, de Merkaba) en de fractale opbouw van natuurlijke patronen liggen onder de mandala.</p>
""" + _SCHADUW['bron'] + """
<p><b>De hermetische wetten</b> en het werk over de bewuste en onbewuste geest (de zes geestelijke vermogens: intuïtie, verbeelding, geheugen, redeneren, perceptie en wil) vormen de achtergrond van de integratielaag.</p>
<p><b>Het zenuwstelsel als model:</b> Sin, Sinn en Zin zijn geïnspireerd op het sympathische en parasympathische zenuwstelsel, als beeld, niet als medische indeling.</p>
<div class="lab" style="margin:10pt 0 6pt">Aanvullende systemen om te verkennen</div>
<p><b>Progressies en transits</b> laten zien welke thema's van je kaart nu geactiveerd worden.</p>
<p><b>De Levensboom en de tien Sefirot</b> verdiepen de Kabbalah-laag.</p>
<p><b>Human Design</b> wil je energetische type en beslisstrategie beschrijven.</p>
<p><b>Gene Keys</b> is een poëtisch transformatiesysteem dat aansluit op Human Design.</p></div>
<p>Er zijn zoveel paden om te verdiepen en te herontdekken wie je werkelijk bent. Iedereen heeft hierin zijn eigen weg.</p>
<div class="lab" style="margin:8pt 0 4pt">Hoe je met je Blueprint blijft werken</div>
<p>Lees hem niet in één keer. Lees een sectie. Zit ermee. Kom terug. Gebruik de reflectievragen als dagelijkse praktijk. Werk met je mandala. En gebruik de AI-prompts om het gesprek met jezelf gaande te houden.</p>
<div class="note"><p>Binnen deze visie is vibratie jouw aantrekkingskracht. Bewustzijn is hoe je die vibratie leert kennen. En creatie is wat er ontstaat als je stopt met overleven en begint met leven.</p><p>Remember who you are.</p></div>
"""

# ---------- Bijlage: zie szinn_bijlage_verdieping.py ----------
# ---------- Tot slot (9.4): persoonlijke quote "Misschien ben je [X] én [Y] tegelijk." + deze vaste leesregel ----------
TOT_SLOT_LEESREGEL = 'Je hoeft dit boek niet in één keer te lezen. Lees één deel, laat het even op je inwerken, en kom later terug.'
SLOTREGEL = 'Remember who you are.'
# Oude naam (v4/v5: vaste slotpagina zonder persoonlijke quote). v7.1 bouwt de pagina met de persoonlijke quote:
# quotepage(IMG['slot'], KOP['tot_slot'], f'<i>{quote} {TOT_SLOT_LEESREGEL}</i> {SLOTREGEL}').
SLOT_QUOTE = quotepage(IMG['slot'], KOP['tot_slot'], f'<i>{TOT_SLOT_LEESREGEL}</i> {SLOTREGEL}')

# ---------- Colofon (10.7), klein onderaan de voorlaatste pagina ----------
COLOFON = ('"Remember who you are."',
           'SZINN Alignment Blueprint™ · {naam} · {geboortedatum} · {plaats}',   # bij onbekende plaats zonder " · {plaats}"
           'Gegenereerd {maand_jaar} · Gefaciliteerd door Elly Elizabeth Korving · SZINN · szinn.ai',
           '© {jaar} Elly Elizabeth Korving · Alterego BV · All rights reserved',
           'Dit document is persoonlijk en vertrouwelijk. De SZINN-methodologie en de opbouw van dit document zijn beschermd; niets uit dit document mag worden verveelvoudigd zonder de uitdrukkelijke schriftelijke toestemming van Alterego BV.')

# ---------- Achterkant (10.8) ----------
ACHTERKANT_KOP = ('SZINN.AI', 'Alignment Blueprint')
ACHTERKANT_INTRO = 'Een persoonlijk boek, berekend op het moment waarop jij geboren werd. Astrologie, numerologie en Kabbalah samen in één spiegel.'
ACHTERKANT_SLOT = 'Dit boek is daar een spiegel bij.'   # laatste zin van het korte verhaal (in alle drie de NL-voorbeelden)
ACHTERKANT_VOET = '{roepnaam} · szinn.ai'

# Levenspad-kop "Levenspad N · <naam>": vaste namen, nooit uit de schrijflaag (4.2).
LP_NAAM = {1: 'De Pionier', 2: 'De Diplomaat', 3: 'De Schepper', 4: 'De Bouwer', 5: 'De Avonturier', 6: 'De Verzorger', 7: 'De Zoeker',
           8: 'De Manifestator', 9: 'De Weldoener', 11: 'De Intuïtieve', 22: 'De Meesterbouwer', 33: 'De Meesterleraar'}

# Engelse editie: dezelfde namen, vertaald (szinn_vast_en.py); gekozen via BLUEPRINT_LANG (zie szinn_taal.py).
from szinn_taal import LANG as _LANG
if _LANG == 'en':
    from szinn_vast_en import *  # noqa: F401,F403
