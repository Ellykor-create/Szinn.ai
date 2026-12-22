# -*- coding: utf-8 -*-
"""SZINN Alignment Blueprint · Appendix · Deepening beneath all layers (masterprompt v7.1, 9.3), English edition.
Same names as szinn_bijlage_verdieping.py. Verbatim from the v7.1 English example, except the entry "School"
(only in a Dutch example) and BIBLIO_TIJD_ONBEKEND (no English example without birth time): those are translated."""
import re

BIJLAGE_KICKER = 'Appendix'
BIJLAGE_TITEL = 'Appendix · Deepening beneath all layers'
BIJLAGE_INTRO = """<h2>How can you create more depth and remember yourself even more, beneath all layers?</h2>
<p>Your Blueprint is a starting point. Perhaps you notice that one layer touches you more than the rest: your elements, your numbers, your Tikkun or the stillness behind the mandala. That is where your deepening begins. Not with everything at once, but with what is calling now.</p>
<p>Choose one layer, one teacher and one book. Lay your Blueprint beside it and see what comes back. What you meet again in two or three sources is often the trail worth following.</p>
<p>Beneath all systems lies one layer that needs no map: the quiet presence that notices everything. Astrology, numbers and Kabbalah can point you towards it. Remembering happens there, in stillness, in your breath, in an ordinary moment in which you feel yourself again.</p>
<div class="note"><p>All these paths are symbolic and spiritual languages, not proven science. Use your own discernment. You are the only expert on yourself.</p></div>
"""

# ---------- Legenda · alleen begrippen die in deze Blueprint voorkomen (filter: legenda()) ----------
LEGENDA_KOP = 'Legend · what the words mean'
LEGENDA_INTRO = 'In this Blueprint you will find words from different traditions. Below, in plain language, is what they mean. Which path you choose is entirely up to you.'
BIJLAGE_LEGENDA_TERMEN = [
    ('Alignment', 'being in line; here: living in a way that fits who you are.'),
    ('Paradigm', 'a way of looking; the frame through which you understand something.'),
    ('Conditioning', 'what you were taught from an early age and therefore now take for granted.'),
    ('Resonate', 'to vibrate in response; here: something touches you or feels true.'),
    ('Archetype', 'a primal image: a pattern people everywhere recognise, such as the mother, the hero or the wise one.'),
    ('Shadow side', 'a strength taken too far.'),
    ('Flow', 'the state in which things seem to move of their own accord.'),
    ('Sin · Sinn · Zin', 'the symbolic language of SZINN for doing (Sin), receiving (Sinn) and creating (Zin).'),
    ('Masculine and feminine', 'here: the names of two energies, doing (Sin) and receiving (Sinn).'),
    ('Vibration and frequency', 'in this book, imagery for the energy or atmosphere you radiate and sense.'),
    ('Zodiac and signs', 'the zodiac is a circle in the sky, divided into twelve equal parts: the signs, from Aries to Pisces. Seen from the Earth, the Sun, the Moon and the planets move along that circle. In the mandala the signs appear as symbols in the outer ring: ♈ Aries, ♉ Taurus, ♊ Gemini, ♋ Cancer, ♌ Leo, ♍ Virgo, ♎ Libra, ♏ Scorpio, ♐ Sagittarius, ♑ Capricorn, ♒ Aquarius and ♓ Pisces.'),
    ('Elements', 'fire, earth, air and water; each sign belongs to one element.'),
    ('Ascendant (AC)', 'the point of the zodiac that was rising on the eastern horizon at the moment you were born; the sign in which it lies is your rising sign. It is read as the way you enter the world. Exactly opposite it lies the Descendant (DC).'),
    ('Midheaven (MC)', 'MC stands for Medium Coeli, Latin for the middle of the sky. It is the point of the zodiac that was reaching its highest position of the day at the moment you were born, halfway between its rising and its setting. It is read as your calling and your direction in the world. Exactly opposite it lies the Imum Coeli (IC), Latin for the bottom of the sky.'),
    ('Houses and Placidus', 'the twelve houses divide your chart into areas of life. Placidus is the method used to calculate where each house begins; it needs your exact time and place of birth.'),
    ('Degrees and arc minutes', "the zodiac is a circle of 360 degrees, and each sign spans 30 degrees. A position such as 23°37' means 23 degrees and 37 arc minutes; an arc minute is one sixtieth of a degree. Truncated means the arc seconds are left out and nothing is rounded up."),
    ('Aspect', 'the angle between two planets in your chart. Some angles are read as support, others as friction.'),
    ('Retrograde', 'seen from the Earth, a planet sometimes appears to move backwards for a while. In astrology this is read as a force that works more inwardly. In the drawing of the mandala it is shortened to Rx.'),
    ('Generational layer', 'the slowest planets (Uranus, Neptune and Pluto) stay in the same sign for years, so everyone of your generation shares that position.'),
    ('Chiron', 'a small celestial body with an orbit between Saturn and Uranus. In astrology it is called the wounded healer: the place of a tender wound that can become a gift.'),
    ('Ecliptic', 'the path the Sun appears to follow across the sky in the course of a year.'),
    ('Lunar nodes', 'two points where the path of the Moon crosses the path of the Sun. The South Node stands for what is familiar, the North Node for the direction of growth.'),
    ('Nodal axis', 'the line between your South Node and your North Node, which always stand exactly opposite each other.'),
    ('True node', 'the lunar nodes can be calculated in two ways: as an average (mean node) or as their exact position at the moment of your birth (true node). This Blueprint uses the true node.'),
    ('Swiss Ephemeris', 'the astronomical calculation software used to compute the positions of the planets at the moment of your birth.'),
    ('UT and UTC', "UT stands for Universal Time, UTC for Coordinated Universal Time: the world's standard clock time, to which local times are converted for the calculation. A notation such as UTC+1 means one hour later than that time."),
    ('School', 'a school or way of reading within one system. The same chart can answer a different question in each school.'),
    ('Psychological astrology', 'astrology that looks at character, feeling and behaviour, often through the four elements fire, earth, air and water.'),
    ('Evolutionary astrology', 'astrology that reads the chart as the growth path of the soul, with Pluto and the lunar nodes at its core.'),
    ('Tropical and sidereal', 'two ways of measuring the zodiac. Western astrology counts tropically, from the March equinox; Vedic astrology counts sidereally, from the constellations.'),
    ('Jyotish', 'Indian, Vedic astrology.'),
    ('Progressions and transits', 'progressions let your chart grow symbolically with your age; transits are the planets of now in relation to your birth chart.'),
    ('Life Path', 'the number calculated from your date of birth; read as the main theme of your life.'),
    ('Expression, Soul Urge and Personality', 'the three numbers from your birth name: Expression from all the letters (how you use your talents), Soul Urge from the vowels (what you long for inside) and Personality from the consonants (how others experience you).'),
    ('Personal Year', 'the number from your day of birth, your month of birth and the current year; the theme of that year within a cycle of nine years.'),
    ('Personal Month', 'the number of your Personal Year plus the number of the calendar month, reduced; the theme of that month within your year.'),
    ('Reduce', 'to add up the digits of a number until one digit remains; the master numbers 11, 22 and 33 are kept whole.'),
    ('Pythagorean numerology', 'the number system in which every letter gets a number from 1 to 9. This Blueprint uses this system.'),
    ('Master number', '11, 22 or 33: numbers that are not reduced further and carry a heightened version of their base number.'),
    ('Kabbalah', 'the mystical tradition within Judaism about how the divine expresses itself in the world.'),
    ('Tikkun', 'Hebrew for repair or making whole: what the soul, according to this tradition, comes to heal in this life.'),
    ('Tree of Life and sefirot', 'the map of Kabbalah: ten sefirot, or qualities, connected by paths, from the highest consciousness to the tangible world.'),
    ('Hermeticism', "the teaching attributed to Hermes Trismegistus, with the seven principles as described in The Kybalion (1908), such as 'as above, so below'."),
    ('The Kybalion', 'a book from the early twentieth century that describes the seven hermetic laws.'),
    ('I Ching', 'the ancient Chinese Book of Changes, with 64 hexagrams: figures of six lines.'),
    ('Human Design', 'a system that combines astrology, the I Ching, Kabbalah and the chakras into a map of how your energy works and how you make decisions.'),
    ('Gene Keys', 'a system of 64 keys, based on the I Ching, in which each key runs from shadow to gift to the highest potential.'),
    ('Contemplation', 'staying attentively and calmly with a question or text, without wanting to solve it right away.'),
    ('Sacred geometry', 'forms and proportions that many traditions see as building blocks of nature.'),
    ('Flower of Life', 'a pattern of overlapping circles with a sixfold symmetry.'),
    ("Metatron's Cube", 'a figure of thirteen connected circles in which, according to tradition, the five Platonic solids can be found.'),
    ('Merkaba', 'two interlocking triangular pyramids, a star; a symbol of movement between heaven and earth.'),
    ('Platonic solids', 'the five regular solid forms: tetrahedron, cube, octahedron, dodecahedron and icosahedron.'),
    ('Self-inquiry', "asking the question 'who am I?' and seeing what remains when you let go of thoughts and roles."),
    ('Chakras', 'energy centres in the body according to the yoga tradition.'),
    ('Mandala', 'a circular image to look at and grow still with; here: your birth chart as a drawing.'),
    ('Fractal', 'a pattern that repeats itself on a small and on a large scale, like the branching of a tree.'),
    ('Manifestation', 'something becoming visible or tangible.'),
    ('Journalling', 'writing for yourself, to get your thoughts and feelings clear.'),
    ('AI', 'artificial intelligence: a computer program you can talk to in everyday language, such as Claude or ChatGPT.'),
    ('Prompt', 'a question or instruction you give to an AI assistant.'),
]
# Elly 12 (dec): these terms are in every December example, even when they appear nowhere else in the book.
ALTIJD = {'Jyotish', 'Hermeticism', 'The Kybalion', 'I Ching', 'Contemplation', 'Chakras', 'Fractal'}
# Extra zoekstammen naast de delen van de term zelf (masterprompt 9.3: STAM_NL / STAM_EN).
STAM = {'Reduce': ['reduced', 'reduction'], 'School': ['school'], 'Zodiac and signs': ['sign'], 'Degrees and arc minutes': ['°'], 'Retrograde': ['rx'], 'Lunar nodes': ['north node', 'south node', 'nodes'], 'Personal Month': ['personal month'], 'Journalling': ['journalling'], 'Prompt': ['prompt'], 'Pythagorean numerology': ['pythagor'], 'Master number': ['master number'], 'Expression, Soul Urge and Personality': ['expression', 'soul urge'], 'Sin · Sinn · Zin': ['sinn']}

# ---------- Inspiratiebronnen om zelf te onderzoeken: vaste namen, volgorde, beschrijving en website; ----------
# per naam één persoonlijke zin uit de schrijflaag. standaard_zin: de zin die in alle v7.1-voorbeelden gelijk is.
INSPIRATIE_KOP = 'Sources of inspiration to explore for yourself'
INSPIRATIE_INTRO = 'If you want to read, listen or practise further, here are teachers and thinkers to explore on your own. See what speaks to you and what does not.'
MEER = 'More at'
INSPIRATIEBRONNEN = [
    {'naam': 'Sri Sri Ravi Shankar', 'beschrijving': 'founder of Art of Living and the Sudarshan Kriya breathing technique.', 'web': 'artofliving.org and srisriravishankar.org', 'standaard_zin': None},
    {'naam': 'Napoleon Hill', 'beschrijving': 'author of Think and Grow Rich (1937), about a clear goal, perseverance and the power of conviction.', 'web': 'naphill.org', 'standaard_zin': None},
    {'naam': 'Debra Silverman', 'beschrijving': 'astrology and psychology through the four elements, in plain and warm language; the recognition part of this book is written in that spirit.', 'web': 'debrasilvermanastrology.com', 'standaard_zin': None},
    {'naam': 'Michael Singer', 'beschrijving': 'on letting go and surrender, in The Untethered Soul and The Surrender Experiment.', 'web': 'untetheredsoul.com', 'standaard_zin': None},
    {'naam': 'Robert Edward Grant', 'beschrijving': 'explores number, geometry and music in relation to each other.', 'web': 'robertedwardgrant.com', 'standaard_zin': 'Worth exploring if you want to go further with the mandala in this book.'},
    {'naam': 'Joe Dispenza', 'beschrijving': 'on meditation and letting go of old habits and self-images, among others in Breaking the Habit of Being Yourself (2012).', 'web': 'drjoedispenza.com', 'standaard_zin': None},
    {'naam': 'David Emerald', 'beschrijving': "author of The Power of TED* (*The Empowerment Dynamic), on stepping out of Stephen Karpman's drama triangle into Creator, Challenger and Coach.", 'web': 'powerofted.com', 'standaard_zin': 'Belongs with the section Stepping out of the loop under your shadow sides.'},
    {'naam': 'Matias De Stefano', 'beschrijving': 'on remembering and consciousness, among others in the series Initiation.', 'web': 'matiasdestefano.org', 'standaard_zin': None},
    {'naam': 'Sean Clayton', 'beschrijving': 'spiritual coach and strategist for life and work, on abundance, consciousness, vibration and forgiveness, among others in the podcast Science of Abundance: Daily Alchemy.', 'web': 'scienceofabundance.ai', 'standaard_zin': None},
]

# ---------- Bibliografie · waar dit boek op steunt (A4 in twee kolommen) ----------
BIBLIO_KOP = 'Bibliography · what this book draws on'
BIBLIO_INTRO = 'The calculations and readings in this book stand on the shoulders of the works below. Where SZINN combines or adapts them, that is said. The books are listed so that you can look further for yourself; this list is not a reading assignment.'
BIBLIO = [
    ('Calculation', 'Astrodienst AG (Dieter Koch and Alois Treindl), Swiss Ephemeris, astro.com/swisseph: planetary positions, house cusps and transits. Placidus house system, after Placido de Titi, Primum Mobile (1657). Tropical zodiac, true node.'),
    ('The elements', 'Debra Silverman, The Missing Element: Inspiring Compassion for the Human Condition (Findhorn Press, 2016). Stephen Arroyo, Astrology, Psychology and the Four Elements (CRCS Publications, 1975).'),
    ('Houses, nodes and Chiron', "Howard Sasportas, The Twelve Houses (Aquarian Press, 1985). Martin Schulman, Karmic Astrology, Volume 1: The Moon's Nodes and Reincarnation (Samuel Weiser, 1975). Melanie Reinhart, Chiron and the Healing Journey (Arkana, 1989)."),
    ('Transits and lunar phases', 'Robert Hand, Planets in Transit: Life Cycles for Living (Para Research, 1976). Dane Rudhyar, The Lunation Cycle (1967).'),
    ('Numerology', 'The Pythagorean letter table, with master numbers 11, 22 and 33 kept whole. Matthew Oliver Goodwin, Numerology: The Complete Guide (Newcastle Publishing, 1981).'),
    ('Kabbalah and Tikkun', 'Gershom Scholem, Major Trends in Jewish Mysticism (Schocken Books, 1941), on the Tree of Life and on Tikkun in the teaching of Isaac Luria. The link between Tikkun, the nodes and the Life Path is the SZINN adaptation.'),
    ('Sacred geometry', "Drunvalo Melchizedek, The Ancient Secret of the Flower of Life, Volume 1 (Light Technology Publishing, 1999): Flower of Life, Metatron's Cube and the Merkaba. The placing of your planets and nodes in the mandala is the SZINN adaptation."),
    ('Shadow sides', 'Stephen B. Karpman, Fairy Tales and Script Drama Analysis, Transactional Analysis Bulletin 7 (26), 1968, pages 39 to 43. David Emerald, The Power of TED* (*The Empowerment Dynamic) (Polaris Publishing, revised edition 2009).'),
    ('The six gifts and the integration layer', 'Napoleon Hill, Think and Grow Rich (The Ralston Society, 1937), on imagination and the subconscious mind. Bob Proctor, You Were Born Rich (1984), on the six mental faculties.'),
    ('SZINN', 'The structure in Recognition, Clarity and Integration, Sin · Sinn · Zin, the reflection questions, the practices and the way these layers are read together: © Elly Elizabeth Korving · Alterego BV.'),
]
# Geboortetijd onbekend: geen huizen berekend, geen huizenboek.
BIBLIO_TIJD_ONBEKEND = [
    ('Calculation', 'Astrodienst AG (Dieter Koch and Alois Treindl), Swiss Ephemeris, astro.com/swisseph: planetary positions and transits. Tropical zodiac, true node. Because your time of birth is not known, no houses have been calculated.'),
    ('The elements', 'Debra Silverman, The Missing Element: Inspiring Compassion for the Human Condition (Findhorn Press, 2016). Stephen Arroyo, Astrology, Psychology and the Four Elements (CRCS Publications, 1975).'),
    ('Nodes and Chiron', "Martin Schulman, Karmic Astrology, Volume 1: The Moon's Nodes and Reincarnation (Samuel Weiser, 1975). Melanie Reinhart, Chiron and the Healing Journey (Arkana, 1989)."),
    ('Transits and lunar phases', 'Robert Hand, Planets in Transit: Life Cycles for Living (Para Research, 1976). Dane Rudhyar, The Lunation Cycle (1967).'),
    ('Numerology', 'The Pythagorean letter table, with master numbers 11, 22 and 33 kept whole. Matthew Oliver Goodwin, Numerology: The Complete Guide (Newcastle Publishing, 1981).'),
    ('Kabbalah and Tikkun', 'Gershom Scholem, Major Trends in Jewish Mysticism (Schocken Books, 1941), on the Tree of Life and on Tikkun in the teaching of Isaac Luria. The link between Tikkun, the nodes and the Life Path is the SZINN adaptation.'),
    ('Sacred geometry', "Drunvalo Melchizedek, The Ancient Secret of the Flower of Life, Volume 1 (Light Technology Publishing, 1999): Flower of Life, Metatron's Cube and the Merkaba. The placing of your planets and nodes in the mandala is the SZINN adaptation."),
    ('Shadow sides', 'Stephen B. Karpman, Fairy Tales and Script Drama Analysis, Transactional Analysis Bulletin 7 (26), 1968, pages 39 to 43. David Emerald, The Power of TED* (*The Empowerment Dynamic) (Polaris Publishing, revised edition 2009).'),
    ('The six gifts and the integration layer', 'Napoleon Hill, Think and Grow Rich (The Ralston Society, 1937), on imagination and the subconscious mind. Bob Proctor, You Were Born Rich (1984), on the six mental faculties.'),
    ('SZINN', 'The structure in Recognition, Clarity and Integration, Sin · Sinn · Zin, the reflection questions, the practices and the way these layers are read together: © Elly Elizabeth Korving · Alterego BV.'),
]
BIBLIO_SLOT = """<div class="note"><p>There are so many paths to remember who you are. Everyone has their own way in this. Start small, stay curious, and keep returning to yourself.</p><p>Remember who you are.</p></div>"""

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
