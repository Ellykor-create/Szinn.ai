# -*- coding: utf-8 -*-
"""SZINN Alignment Blueprint · fixed texts, English edition, standard v7.1 (same variable names as szinn_vast.py).
Rebuilt verbatim from the v7.1 English example PDFs (A4 Digital and A4 Book). A few variants exist only in a Dutch
example (unknown birth time, gift letter); their English text is translated and marked "vertaald" below and in
kit/VAST_V71.md. Loaded by szinn_vast.py when BLUEPRINT_LANG=en."""
from szinn_common import cards, h3, quotepage, IMG
from szinn_schaduw import EN as _SCHADUW

KOP = {
    'cover_boven': 'SZINN Alignment Blueprint', 'cover_onder': 'Remember who you are',
    'voor': 'For {roepnaam}',
    'inhoud_kicker': 'Contents', 'inhoud_titel': 'What you will find in this document',
    'leeswijzer_kicker': 'Before you begin', 'leeswijzer_titel': 'Read this Blueprint as a mirror',
    'visie_kicker': '01 — Vision &amp; Mission', 'visie_titel': 'You are <i>the blueprint.</i>',
    'deel1_kicker': 'Part I · Who am I?', 'deel1_titel': 'Recognition',
    'karakter_kicker': 'Recognition · Character', 'karakter_titel': 'Who you are when you are in balance',
    'valkuilen_kicker': 'Recognition · Pitfalls', 'valkuilen_titel': 'What happens when you fall out of balance',
    'valkuilen_pull': 'The core of your pitfalls · more under Shadow sides + anchors',
    'talenten_kicker': 'Recognition · Talents', 'talenten_titel': 'The gifts you bring into the world',
    'talent_laatste': 'Your gift is your direction',
    'elementen_kicker': 'Recognition · The elements', 'elementen_titel': 'The recipe behind it: ',
    'elementen_buiten': 'not counted:', 'elementen_verdeling': 'What the spread tells you',
    'elementen_pull': 'The core of your elements',
    'herkenning_quote': 'Recognition',
    'intro_kicker': '02 — Introduction', 'intro_titel': 'A new paradigm of self-recognition.',
    'refl_deel1_kicker': 'Reflections · Part I', 'refl_deel2_kicker': 'Reflections · Part II', 'refl_kicker': 'Reflections',
    'refl_titel': 'Room for <i>your</i> words',
    'deel2_kicker': 'Part II · What do I want? Where does it come from?', 'deel2_titel': 'Clarity',
    'astro_kicker': '03 — Astrology', 'astro_titel': 'The <i>birth chart</i> of {naam}',
    'planeten_kop': 'What the planets mean', 'huizen_kop': 'The twelve houses', 'aspect_kop': 'How your planets talk to each other',
    'tabel_kop': ('Planet', 'Position', 'House', 'Quality'), 'tabel_kop_onbekend': ('Planet', 'Position', 'Quality'),
    'tabel_ac': 'Ascendant (AC)', 'tabel_mc': 'Midheaven (MC)', 'tabel_rx': '· retrograde',
    'opvalt_kop': 'What stands out in your chart', 'geboortetijdnoot': 'Birth time note',
    'knopen_kicker': '04 — North &amp; South Node', 'knopen_titel': 'From <i>{zk}</i> to {nk}',
    'zk_lab': 'South Node · origin', 'nk_lab': 'North Node · direction of growth', 'chiron_kop': 'Chiron in {teken}',
    'getallen_kicker': 'Part II · Clarity',
    'num_kicker': '05 — Numerology', 'num_titel': 'The <i>numbers</i> of {naam}',
    'kerngetallen_kop': 'The core numbers from your date of birth', 'naamgetallen_kop': 'The three name numbers',
    'levenspad': 'Life Path', 'geboortedag': 'Birthday', 'persoonlijk_jaar': 'Personal Year',
    'uitdrukking': 'Expression', 'zielenurge': 'Soul Urge', 'persoonlijkheid': 'Personality',
    'klinkers': 'Vowels', 'medeklinkers': 'Consonants',
    'uitdrukking_zin': 'How you use your talents:', 'zielenurge_zin': 'What you long for inside:', 'persoonlijkheid_zin': 'How you come across:',
    'groei_kop': 'What this means for you', 'groei_returning': 'Returning numbers', 'groei_keynote': 'Your keynote',
    'groei_untrained': 'Untrained muscles', 'groei_voor_laatste': 'Before the last step:', 'groei_gewoon': 'Put simply:',
    'levenspad_kop': 'Life Path {n} · {titel}', 'cyclus_lab': 'The cycle of these six months',
    'tikkun_kicker': '06 — Kabbalah &amp; Tikkun', 'tikkun_titel': 'The <i>soul task</i> of {naam}',
    'tikkun_labels': ('Core theme', 'Recurring pattern', 'Growth', 'Soul task'), 'retro_kop': 'Planets that work inwards',
    'mandala_kicker': '07 — Sacred Geometry', 'mandala_titel': 'The <i>Mandala</i> of {naam}',
    'mandala2_titel': 'A <i>frequency</i> to recognise',
    'overzicht_kicker': '08 — Overview &amp; Summary', 'overzicht_titel': '{naam} in <i>one sentence</i>',
    'overzicht_labels': ('Elements', 'Core identity', 'Emotional compass', 'Soul direction', 'Life theme', 'Name numbers', 'Tikkun', 'Special', 'Birth time'),
    'deel3_kicker': 'Part III · Where am I going? How do I live this?', 'deel3_titel': 'Integration',
    'flow_kicker': '09 — Living from flow', 'flow_titel': 'Sin · Sinn · Zin',
    'flow_labels': ('Sin · masculine', 'Sinn · feminine', 'Zin · creation'), 'flow_vragen_kop': 'Five reflection questions about your flow',
    'refl10_kicker': '10 — Reflection questions', 'refl10_titel': '10 journalling questions',
    'ritme_kicker': '11 — Working with the energy', 'ritme_titel': 'Your <i>rhythm</i>',
    'ritme_labels': ('Morning', 'Focus', 'Body &amp; rhythm', 'Heart &amp; connection', 'Evening &amp; recovery', 'Season'),
    'integratie_kicker': '12 — Integration', 'integratie_titel': 'Your personal <i>upgrade plan</i>',
    'vier_lagen_lab': 'Your four layers right now',
    'gaven_kop': 'How your six gifts light up in your chart', 'gave_lab': 'Gift 0{n}',
    'gaven': ('Intuition', 'Imagination', 'Memory', 'Reason', 'Perception', 'Will'),
    'adem_kop': 'The breath as a key', 'praktijken_kop': 'Daily practices', 'praktijk_lab': 'Practice 0{n}',
    'prompt_lab': 'Prompt 0{n} — {soort} · {onderwerp}', 'prompt_astro': 'Astrology', 'prompt_schaduw': 'Shadow work',
    'kalender_kop': 'Personal calendar · {van} to {tot}', 'kalender_maand': 'Personal month {n}',
    'kalender_nieuw_jaar': '· new Personal Year {n}', 'kalender_transits': 'Transits',
    'ip_kicker': 'Integration · Inner Permissions', 'ip_titel': 'The permission you may give yourself',
    'ip_elementen': ('Fire', 'Air', 'Earth', 'Water'), 'ip_handtekening': 'Signature', 'ip_datum': 'Date',
    'ip_zin_lab': 'The sentence to take with you', 'integratie_quote': 'Integration',
    'verdieping_kicker': '13 — Deepening', 'verdieping_titel': 'Where do you go <i>from here</i>?',
    'verdieping_vier_kop': 'How to go on from here', 'bijzonder_kop': 'Your deepening: the special features of your chart',
    'tot_slot': 'In closing', 'optie_lab': 'Option 0{n}',
    'bijlage_kicker': 'Appendix', 'bijlage_titel': 'Appendix · Deepening beneath all layers',
}

INHOUD = [('', 'Before you begin', 'kop'), ('', 'Reading guide', 'item'), ('01', 'Vision &amp; Mission', 'item'),
          ('', 'Part I · Recognition · Who am I?', 'deel'), ('', 'Character: who you are in balance', 'item'),
          ('', 'Pitfalls: out of balance', 'item'), ('', 'Talents: what you bring', 'item'),
          ('', 'The elements: the recipe', 'item'), ('02', 'Introduction', 'item'),
          ('', 'Part II · Clarity · What do I want? Where does it come from?', 'deel'), ('03', 'Astrology', 'item'),
          ('04', 'North &amp; South Node', 'item'), ('05', 'Numerology', 'item'), ('06', 'Kabbalah &amp; Tikkun', 'item'),
          ('07', 'Sacred Geometry · The Mandala', 'item'), ('08', 'Overview &amp; Summary', 'item'),
          ('', 'Part III · Integration · Where am I going? How do I live this?', 'deel'), ('09', 'Living from flow', 'item'),
          ('10', 'Reflection questions', 'item'), ('11', 'Working with the energy', 'item'), ('12', 'Integration', 'item'),
          ('', 'The six gifts', 'sub'), ('', 'Daily practices (7)', 'sub'), ('', 'AI prompts (6)', 'sub'),
          ('', 'Personal calendar · 6 months', 'sub'), ('', 'Shadow sides + anchors', 'item'),
          ('', 'Inner Permissions', 'item'), ('13', 'Deepening', 'item'), ('', '30 days of integration', 'sub'),
          ('', 'Appendix · Deepening beneath all layers', 'item'), ('', 'Reflections', 'boek')]

# ---------- [B] welcome letter ----------
BRIEF_LOGO = 'SZINN.AI'
BRIEF_TAGLINE = 'remember who you are'
BRIEF_TITEL = 'A special book. Entirely for you.'
BRIEF_TITEL_CADEAU = 'A special gift. Entirely for you.'   # vertaald (geen voorbeeld met cadeauversie)
BRIEF_AANHEF = 'Welcome {roepnaam},'
BRIEF_OPENING = '<p>Before you lies your SZINN Alignment Blueprint. A personal book, composed from your birth data. Whether you received this book as a gift or chose it for yourself, it is an invitation to take time for yourself and to discover what makes you who you are.</p>'
BRIEF_OPENING_CADEAU = None   # gift paragraph not in any example; use the neutral version until Elly supplies it
BRIEF_ALINEAS = """<p class="brief-q">This is not just a book. This is your book.</p>
<p>Astrology, numerology and Kabbalah come together here as a mirror for your qualities, patterns and possibilities. No prediction and no judgement. Instead, a new perspective on what you may already recognise somewhere in yourself.</p>
<p>You do not have to become anything or prove anything. This blueprint invites you to look beyond expectations and the noise of everyday life. At who you are, beneath all layers.</p>
<p>Read in your own way. Begin with a page that touches you. Put it down for a while and pick it up again later. What says little today may awaken something in you at another moment.</p>
"""
BRIEF_PERSOONLIJK = '{roepnaam}, this book is for you.'
BRIEF_AFSLUITING = """<p>An invitation to discover, recognise and remember who you are, at your own pace.</p>
<p>We wish you a beautiful journey.</p>
<p>With warmth,<br>Elly Elizabeth &amp; Morgan<br>SZINN</p>
"""
BRIEF_SLOT = 'Everything you are looking for is already present in you.<br>This is your reminder.'

VOOR_SLOT = 'Perhaps you recognise yourself in this.'
VOOR_SLOT_2 = 'This Blueprint is your mirror along the way.'

LEESWIJZER = """<p>The date and time of birth form the basis for calculating planetary positions and numbers. The meaning that astrology, numerology and Kabbalah give to them is a symbolic interpretation. It can help you ask questions, but it does not tell you with certainty who you are, what you feel or what will happen.</p>
<p>So do not simply take what you read here as true. Does something touch you, or do you recognise yourself in it? Pause there, explore it in your own life, and talk it over with someone you trust if you like. If you do not recognise something, you do not have to make it fit.</p>
<div class="note"><p>This is a possible mirror. If something touches you or brings recognition, explore for yourself what it means to you. What does not fit, you may leave aside.</p></div>
<p>You decide what is true for you. This Blueprint is an invitation to self-inquiry, not a judgement or a prediction.</p>
<p>If you come across a word you do not know, such as Ascendant, North Node or Life Path, Part II explains it, and in the appendix at the back you will find a legend with the words in plain language.</p>
"""

VISIE_01 = """<h2>Vision</h2>
<p>A world in which people live from who they really are. Not from conditioning. Not from fear. Not from what others expect of them or what the system asks of them. But from the unique blueprint every human being carries from birth, the energetic signature of who you are, apart from everything that has been stacked on top of it since.</p>
<p>A person who lives from their own blueprint changes the world around them. Not through grand gestures or revolution from the outside, but through the quiet, fundamental shift that happens when someone stops surviving and starts living. A person aligned with themselves gives differently, leads differently, loves differently, creates differently. From abundance instead of lack. From awareness instead of fear. From connection instead of need.</p>
<div class="pull"><p>"When enough people remember who they are, the world around us changes by itself."</p></div>
<h2>Mission</h2>
<p>SZINN exists to help people remember themselves. Not learn. Not become. Remember, because what you meet in this document is not new information. It is a mirror that shows what is already in you, what has always been there, beneath the conditioning, beneath the patterns, beneath the story others have built about you and that you, at some point, started carrying as your own truth.</p>
<h2>The four movements</h2>
<p>SZINN guides that remembering through four movements that together form the core of everything this Blueprint does. Recognition, the moment you see a pattern, not as something that happens to you but as something you are running. Once you look at it instead of standing inside it, choice appears. And choice is the beginning of freedom.</p>
<p>Clarity, not the clarity of knowing all the answers, but the clarity of knowing who you are. Apart from what you do, apart from what others think of you, apart from the roles you carry. Clarity about your energy, your qualities, your shadow sides and the direction your growth asks for.</p>
<p>Direction, not a destination, but a compass bearing. A sense of moving from alignment instead of from reaction. When you know who you are and where you stand, the next step becomes visible by itself.</p>
<p>Integration, the closing piece and at the same time the hardest. Knowledge is not enough. Integration is the moment insight actually changes behaviour. That you not only understand but live. Not only know but embody.</p>
<p>The name SZINN carries three layers that form the core of this system. Sin is the masculine energy: direction, structure, action and strength. Sinn is the feminine energy: receiving, feeling, trusting and letting go. Zin is what arises when the two are in balance and move together: play, creation, the outcome. Sin, Sinn and Zin are our symbolic language for doing, receiving and creating. The workings of the autonomic nervous system (the sympathetic part that sets you in motion, the parasympathetic part that lets you recover) are a source of inspiration here, not a literal medical classification.</p>
<p>This Blueprint is not a prediction and not a judgement. It is a possible mirror. It can show which patterns repeat themselves, which strengths are there to be used more consciously, and which direction presents itself. Whether you recognise that is up to you.</p>
"""
KAARTJES_01 = cards(['<div class="lab">Recognition</div>'+h3('Who am I?')+'<p>Your core, apart from roles and expectations</p>','<div class="lab">Clarity</div>'+h3('What do I want?')+'<p>Your deepest desire, not the learned one</p>','<div class="lab">Direction</div>'+h3('Where am I going?')+'<p>The line that astrology, numerology and Kabbalah draw together</p>','<div class="lab">Integration</div>'+h3('How do I live this?')+'<p>Concrete, daily, at your own pace</p>','<div class="lab">Three systems</div>'+h3('One instrument')+'<p>Astrology · Numerology · Kabbalah/Tikkun</p>','<div class="lab">Your role</div>'+h3('The only expert')+'<p>You are the only expert on yourself. This is an invitation, not an instruction.</p>'], 3) + '<p class="small">This document is confidential and has been composed personally for you. It is not professional advice, not a psychological diagnosis and not a promise. It is a mirror. What you see in it is up to you.</p>'

DEEL1_TEKST = 'The moment you see a pattern, not as something that happens to you but as something you are running. This part begins with who you are when you are simply yourself: in balance, out of balance, and what you bring. Then follow the four elements as the recipe behind it, and the personal introduction. Everything here is a mirror, not a judgement.'
KARAKTER_LEAD = 'This reading works with three layers: who you are when you are in balance, what happens when you fall out of balance, and what you bring that the world needs. This is the first layer.'
VALKUILEN_LEAD = 'Here it gets direct, but never hard. A pitfall is a talent that has been switched on for too long.'
TALENTEN_LEAD = '{roepnaam}, these are the gifts you carry with you, the things another person genuinely benefits from.'

INTRO_02 = """<p>This SZINN Alignment Blueprint is not the truth. It is a mirror, a reflection. What resonates, take with you. What does not fit, let go. Consider nothing here as absolute truth. Investigate for yourself. You are always the only expert on yourself.</p>
<p>Most people get to know themselves through how others see them. Through their role in a family, a job, a friendship. Through what is expected of them. SZINN assumes there is a deeper self, not shaped by circumstances but simply present. And that this deeper self has a signature, visible in the moments and patterns of your life, if you know where to look.</p>
"""
NOTE_02 = """<div class="note"><p>Do not read this section as a judgement. Read it as an invitation to look at yourself with a little more curiosity than usual.</p></div>
"""

REFLECTIONS_VRAAG_DEEL1 = 'What do you recognise in yourself? Which sentence stayed with you, and what does not fit?'
REFLECTIONS_VRAAG_DEEL2 = 'What has become clearer about where you come from and what you want? What do you take with you into Part III?'

DEEL2_TEKST = 'Not the clarity of knowing all the answers, but the clarity of knowing who you are. Here is the technique: your birth chart with the calculations, your nodes, your numbers, your soul task and your mandala. What you may have recognised in Part I comes from here. Do not read it in one go. One section at a time is enough.'

ASTRO_TECH = 'Placidus house system · Swiss Ephemeris · True node · Calculated for {datum}, {tijd}, {plaats} ({tz}) · Arc minutes truncated{noot} · What these words mean is explained in the legend in the appendix'
ASTRO_TECH_NOOT = ' · Birth time note below the table'
ASTRO_TECH_ONBEKEND = 'Swiss Ephemeris · True node · Calculated for {datum}, 12:00 {tz_naam} ({ut} Universal Time, UT), because the time of birth is not known · Arc minutes truncated · What these words mean is explained in the legend in the appendix'   # vertaald
ASTRO_INTRO = """<p>A birth chart is not a prediction. Within this tradition it is read as an energetic fingerprint, a snapshot of the sky at the exact moment you arrived on this earth, in that specific place. The positions of the planets at that moment are read as symbolic forces that resonate with who you are and how your energy works. Think of it as a map. The map does not decide how you travel, but it does show which mountains there are, where the rivers run and which roads already exist. You always decide how you move.</p>
<p>A birth chart consists of three layers that you always read together. The planets are the forces, archetypes of human experience. The signs are the quality with which those forces express themselves. The houses are the terrain: they tell you where in your life an energy plays out. The aspects, the angles between planets, describe how those energies are in conversation inside you. A retrograde planet works inward rather than outward: more oriented towards reflection and depth than towards direct outer expression.</p>
<p>Energy is neutral. It is not good or bad, it only wants to move. The patterns you have lived unconsciously are like channels the water flows through by itself. Becoming aware does not mean stopping those channels, but choosing which bed you want to dig from now on.</p>
<h2>What the planets mean</h2>
<p>The Sun is who you are when you are free, your life purpose and your way of shining. The Moon is what you need inside, your emotional nature and how you feel safe. The Ascendant is how you enter the world, how others experience you first. Literally, the Ascendant is the point of the zodiac that was rising on the eastern horizon at the moment you were born; the sign in which that point lies is your rising sign. In tables you will see the abbreviation AC. Mercury is how you think and communicate. Venus is what you attract and what you are attracted to. Mars is how you act and what drives you. Jupiter is where you grow and expand. Saturn is where your life lessons sit, what asks for structure and patience. Uranus, Neptune and Pluto are generational forces that describe the larger field. Chiron is the wounded healer: within this tradition the place of a tender wound, and exactly there you may be able to help others heal. The Midheaven is your calling, what you came here to bring into the world. Literally, the Midheaven is the point of the zodiac that was reaching its highest position of the day at the moment you were born, halfway between its rising and its setting. In tables you will see the abbreviation MC, from the Latin Medium Coeli: the middle of the sky.</p>
"""
TIJD_ONBEKEND_ZIN = '<p><b>Your time of birth is unknown. That is why this Blueprint has no Ascendant, Midheaven or houses.</b></p>'   # vertaald
HUIZEN = cards([
 '<div class="lab">House 1</div>'+h3('Identity &amp; body')+'<p>How you enter the world, how you appear. Begins at the Ascendant.</p>',
 '<div class="lab">House 2</div>'+h3('Values')+'<p>What you find valuable and what you need to feel safe.</p>',
 '<div class="lab">House 3</div>'+h3('Communication')+'<p>How you learn, speak and experience your immediate surroundings.</p>',
 '<div class="lab">House 4</div>'+h3('Home &amp; roots')+'<p>Your inner foundation, your origin, what home means to you.</p>',
 '<div class="lab">House 5</div>'+h3('Creativity')+'<p>Play, pleasure, romance and everything you make from joy.</p>',
 '<div class="lab">House 6</div>'+h3('Work &amp; health')+'<p>How you work, how you care for your body, the structure of your day.</p>',
 '<div class="lab">House 7</div>'+h3('Relationships')+'<p>What you attract in another and how you learn to connect and mirror.</p>',
 '<div class="lab">House 8</div>'+h3('Transformation')+'<p>Shared resources, depth, crisis as catalyst. Beneath the surface.</p>',
 '<div class="lab">House 9</div>'+h3('Meaning')+'<p>Travel, higher knowledge, the bigger story. The search for meaning.</p>',
 '<div class="lab">House 10</div>'+h3('Calling')+'<p>Your place in the world and what you came here to contribute. Begins at the Midheaven (MC).</p>',
 '<div class="lab">House 11</div>'+h3('Community')+'<p>Friendships, networks and the future you build together.</p>',
 '<div class="lab">House 12</div>'+h3('The hidden life')+'<p>Spirituality, the unconscious, what you rarely show. The layer beneath all layers.</p>'], 3, cls='plain')
ASPECT_INTRO = """<h2>How your planets talk to each other</h2>
<p>Planets do not stand on their own. Some support each other, like two friends who finish each other's sentences. Others rub against each other, like two people who both want the steering wheel. Neither is good or wrong: support lets things flow, and friction makes you grow. In this book we simply describe how those conversations can feel in your life.</p>
"""
TABEL_NOOT = """<p class="small"><b>How to read the table</b> · Position: the sign and the place within that sign, in degrees (°) and arc minutes ('). Each sign spans 30 degrees; an arc minute is one sixtieth of a degree. House: the area of life (see earlier: The twelve houses). Retrograde: seen from the Earth, the planet appeared to move backwards when you were born. AC stands for Ascendant, MC for Midheaven (Medium Coeli). The Ascendant and the Midheaven have no house number: they are themselves the beginning of house 1 and house 10. The mandala also shows DC (Descendant, exactly opposite the Ascendant), IC (Imum Coeli, exactly opposite the Midheaven) and Rx (retrograde).</p>"""
TABEL_NOOT_ONBEKEND = """<p class="small"><b>How to read the table</b> · Position: the sign and the place within that sign, in degrees (°) and arc minutes ('). Each sign spans 30 degrees; an arc minute is one sixtieth of a degree. Retrograde: seen from the Earth, the planet appeared to move backwards when you were born. The mandala also shows Rx (retrograde).</p>"""   # vertaald
GEBOORTETIJDNOOT_SLOT = 'If you know your exact time from your birth certificate, it is worth checking. Differences of one arc minute from other programs are because we truncate arc minutes.'
GEBOORTETIJDNOOT_SLOT_ONBEKEND = 'If you know your exact time and place from your birth certificate, the chart can be completed. Differences of one arc minute from other programs are because we truncate arc minutes.'   # vertaald

KNOPEN_INTRO = """<p>The North and South Node are not planets. They are two mathematical points where the Moon's orbit crosses the ecliptic (the Sun's yearly path across the sky). They always stand exactly opposite each other, 180 degrees apart: always an axis, always a tension between two directions. The South Node shows where you come from, what you already know, what you do almost by reflex and what feels safe. The North Node shows where you are growing towards, what feels new, sometimes uncomfortable, and precisely there the growth of this life may lie.</p>
<p>The intention is not to leave the South Node behind. See the South Node as the roots of a tree and the North Node as the direction the branches grow. Without roots a tree cannot grow; without growth the roots have no destination. The tension you feel when you move towards your North Node does not mean you are going the wrong way. Often it means you are meeting a new version of yourself.</p>
<p>You recognise the South Node by what seems effortless. It feels familiar, you hardly have to think about it, and under pressure you fall back on it. The South Node is not wrong; much of your natural strength lives here. You recognise the North Node by a feeling of uncertainty or resistance. It can feel like "this is not me" or "who am I to do this". That is exactly why it is so valuable: it points to where growth and fulfilment take place.</p>
"""
CHIRON_INTRO = 'In astrology Chiron marks a tender place that can become a source of wisdom.'

GETALLEN_QUOTE = 'Within this symbolic language: numbers mirror, they prove nothing.'
NUM_TECH = 'Pythagorean system · Calculated from {datum} and the birth name {geboortenaam} · Master numbers not reduced'
LP_CONTROLE = 'Adding the digits of {datum} one by one gives {som}, which also reduces to {lp}, so your Life Path is the same either way.'
LP_CONTROLE_ANDERS = 'Adding the digits of {datum} one by one gives {som}, which reduces to {kort}. We first reduce the day, month and year separately so that a master number stays visible: that gives {lp}.'
NAAM_REKEN = 'We use your birth name as it was given to us, {geboortenaam}, and add up each part of the name separately.'
NUM_INTRO = """<p>Numerology is the study of the symbolic and energetic meaning of numbers. The system we use is named after Pythagoras and follows his idea that numbers have a quality of their own: every number from 1 to 9 carries its own energy, its own character, its own movement. It does not predict what will happen; it makes visible which energies and patterns are active in your life. Within this symbolic language: numbers mirror, they prove nothing.</p>
"""
NUMCARDS = cards([
 '<div class="lab">1 · Pioneer</div>'+h3('Beginning &amp; courage')+'<p>The courage to go first. Shadow: wilfulness.</p>',
 '<div class="lab">2 · Diplomat</div>'+h3('Connection')+'<p>Sensitivity and cooperation. Shadow: dependence.</p>',
 '<div class="lab">3 · Creator</div>'+h3('Expression')+'<p>Creativity, joy, communication. Shadow: scattering.</p>',
 '<div class="lab">4 · Builder</div>'+h3('Structure')+'<p>Foundation and reliability, building what lasts. Shadow: rigidity.</p>',
 '<div class="lab">5 · Adventurer</div>'+h3('Freedom')+'<p>Adventure, change, movement. Shadow: restlessness.</p>',
 '<div class="lab">6 · Caregiver</div>'+h3('Harmony')+'<p>Care and responsibility, giving from love. Shadow: losing yourself.</p>',
 '<div class="lab">7 · Seeker</div>'+h3('Depth')+'<p>Wisdom, seeking, inquiry. Shadow: isolation.</p>',
 '<div class="lab">8 · Manifestor</div>'+h3('Power')+'<p>Harvest, authority, manifestation. Shadow: control.</p>',
 '<div class="lab">9 · Humanitarian</div>'+h3('Completion')+'<p>Compassion and surrender, letting go. Shadow: martyrdom.</p>'], 3, cls='plain')
NUM_MEESTER = """<p>The master numbers 11 (the intuitive), 22 (the master builder) and 33 (the master teacher) carry a heightened vibration of their base number. They bring more potential, but also ask for more awareness and inner development. In the calculation they are not reduced at any step. Ideally we work with your official birth name as registered on your birth certificate, not with a nickname or married name: within this tradition that is seen as the signature with which you started this life.</p>
<h2>The core numbers from your date of birth</h2>
<p>The Life Path, calculated from your date of birth, is read as the central energy of this life, your main theme and the lesson you have come to learn. It never changes. The Personal Year, from your birth day, birth month and the current year, is the energy available this year, as part of a nine-year cycle. The Birth Day number is an additional talent you bring with you.</p>
"""
GROEI_INTRO = """<h2>Your growth numbers · what you carry with you</h2>
<p>Besides your Life Path and your name numbers, your name and your date of birth hold three smaller signals. In many books some of them are called karmic debt numbers. That word sounds heavy, as if you have to pay something back for a past life. That is not how we read it in SZINN. See it as homework you have brought along: themes that, within this tradition, may keep returning in your life until you pick them up. Not as punishment, but as direction.</p>
<div class="note t"><div class="lab">1 · Returning numbers · what keeps coming back</div>
<p>Most core numbers (your Life Path, your birth day and your three name numbers) are reduced to a single digit; according to our method the master numbers 11, 22 and 33 are kept. Just before that last reduction step stands a two-digit number. If it is 13, 14, 16 or 19, you carry with that core number a theme that, according to this tradition, can keep returning in your life. Do you recognise situations that seem to run the same way? That can be a clue, not proof.</p>
<p><b>13</b> · the lesson of perseverance: finishing things, even when it gets hard or dull, instead of taking the shortcut.<br>
<b>14</b> · the lesson of moderation: freedom and enjoyment without losing yourself in too much, too fast or too changeable.<br>
<b>16</b> · the lesson of letting go of the ego: plans or certainties that collapse, so that something more real can arise.<br>
<b>19</b> · the lesson of independence in balance: being able to do everything yourself, and still learning to ask for and receive help.</p></div>
<div class="note t"><div class="lab">2 · Keynote · your ground tone</div>
<p>Every letter of your name has a number from 1 to 9. The number that occurs most often is your keynote: the tone your name plays loudest. It is a quality you radiate by itself, often without noticing, and that others feel from you first.</p></div>
<div class="note t"><div class="lab">3 · Untrained muscles · what you may still practise</div>
<p>Sometimes a number is missing entirely from the letters of your name. That is not a shortcoming. It is a quality you were not handed by default, like a muscle you have never used. Life keeps offering you situations in which you can train it, and every time you do, it gets stronger.</p></div>
"""

TIKKUN_INTRO_ZONDER_INTAKE = """<p>Tikkun is a Hebrew word. It means correction, repair, making whole. Within the Kabbalistic tradition it is read as the task your soul would have taken on in this life: what has it come for: to heal, to learn and to transform? It is not a punishment and not a shortcoming. It is a direction, a choice your soul made, according to this tradition, before you arrived here. Within this tradition it is seen as the reason certain patterns may keep returning, until you see through them.</p>
<p>Within SZINN this is not a separate, stand-alone Kabbalistic calculation with its own rules, the way a birth chart or a Life Path is. It is a synthesis: we read your Life Path, the axis of your lunar nodes and the themes in your birth name together, and look for where they point to the same place. Where numerology tells you which energy you bring, and astrology shows how that energy unfolds, Tikkun adds a layer that asks: why are you here, at the level of the soul?</p>
<p>Tikkun describes three things together. The core wound is the theme that sits deepest, that appeared earliest and that has worked through the longest: the place where your pain and your gift share the same address. The repeating pattern shows which themes keep returning in relationships, work and choices. And the soul task is the direction: what you have had to learn the hardest is often exactly what you can later pass on most deeply. The intention is not to solve your Tikkun, but to learn to dance with it.</p>
"""
TIKKUN_INTRO = TIKKUN_INTRO_ZONDER_INTAKE

GENERATIE = ('Uranus', 'Neptunus', 'Pluto')


def _opsom(xs, en=' and '):
    return ', '.join(xs[:-1]) + en + xs[-1] if len(xs) > 1 else ''.join(xs)


def _zinnen(t):
    import re
    return [z for z in re.split(r'(?<=[.!?])\s+', t.strip()) if z]


def retro_alinea(tekst, retro):
    """See szinn_vast.retro_alinea. Elly's EN examples: "You share the slowest three with everyone born in those months." """
    from szinn_taal import nm
    gen = [nm(p) for p in GENERATIE if p in (retro or [])]
    if not gen or not tekst.strip():
        return tekst
    zs = _zinnen(tekst)
    return ' '.join(zs[:1] + [f'You share {_opsom(gen)} with everyone born in those months.'] + zs[1:])


def yod_wie(y, teken):
    from szinn_taal import nm
    a, b, c = y['a'], y['b'], y['apex']
    je = lambda p: ('your ' if p in ('Noordknoop', 'Zuidknoop', 'Ascendant', 'Midhemel') else '') + nm(p)
    poten = f'{je(a)} and {je(b)} in {nm(teken[a])}' if teken[a] == teken[b] else f'{je(a)} in {nm(teken[a])} and {je(b)} in {nm(teken[b])}'
    return f'For you, {poten} point together at {je(c)} in {nm(teken[c])}.'


def yod_label(y):
    from szinn_taal import nm
    return f"{'Wide yod' if y['soort'] == 'ruim' else 'Yod'}: {nm(y['a'])} and {nm(y['b'])} to {nm(y['apex'])}"


ADEM_OPEN = 'Do you notice that'


def geboortetijd_rij(wissels, onbekend=False):
    """Birth time row (Elly 12 EN): "Twenty-six and a half minutes earlier Mars is in another area, and thirty-five minutes later
    your Ascendant is in Libra." """
    from szinn_taal import nm
    if onbekend:
        return 'Calculated on 12:00, since the birth time is not known.'
    tal = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
           'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
    delen = []
    for w in sorted(wissels or [], key=lambda w: w['minuten'])[:2]:
        m = tal[w['minuten']] if w['minuten'] < len(tal) else str(w['minuten'])
        m = f"{m} {'minute' if w['minuten'] == 1 else 'minutes'} {'earlier' if w['richting'] == 'eerder' else 'later'}"
        je = 'your ' if w['wat'] in ('Zon', 'Maan', 'Midhemel', 'Ascendant') else ''
        if w['wat'] == 'Noordknoop':
            delen.append(f'{m} your nodal axis shifts')
        elif w['soort'] == 'teken':
            delen.append(f"{m} {je}{nm(w['wat'])} is in {nm(w['naar'])}")
        else:
            delen.append(f"{m} {je}{nm(w['wat'])} is in another area")
    if not delen:
        return ''
    t = ', and '.join(delen) + '.'
    return t[0].upper() + t[1:]
# The breath as a key (12): the EN examples all use four counts in and six out (no hold); literal from an EN example.
ADEM_OEFENING = 'Plant both feet on the ground. Breathe in for four counts and out for six. Then ask: what am I feeling now?'

MANDALA_ONDERSCHRIFT = ("Ascendant on the left, signs running anticlockwise · Flower of Life and Metatron's Cube in the inner circle · Merkaba on the true node",
                        'Lines between your planets: red where two planets rub against each other or are opposite each other, blue where planets support each other')
MANDALA_ONDERSCHRIFT_ONBEKEND = ("Aries on the left, signs running anticlockwise · Flower of Life and Metatron's Cube in the inner circle · Merkaba on the true node",   # vertaald
                                 MANDALA_ONDERSCHRIFT[1])
MANDALA_LEAD = 'Every planet on this circle stands where it stood at that moment. In the centre of the circle lies the Merkaba along your nodal axis, with gold towards your North Node in {nk} and amethyst towards your South Node in {zk}.'
MANDALA_LEAD_ONBEKEND = 'Your time of birth is not known; that is why Aries is on the left and no houses are drawn. Every planet on this circle stands where it stood at 12:00 noon; the Moon has no connecting lines, because the position of the Moon depends on your time of birth. In the centre of the circle lies the Merkaba along your nodal axis, with gold towards your North Node in {nk} and amethyst towards your South Node in {zk}.'   # vertaald

# Yod (03, "What stands out"): fixed sentence; "the figure in which two planets point together at a third" is literal from an EN example.
YOD_ZIN = dict(yod='Your chart has a yod, the figure in which two planets point together at a third.',
               ruim='Your chart has a wide yod, the figure in which two planets point together at a third, with a little more margin.',
               geen='Your chart has no yod, the figure in which two planets point together at a third.')

# EN: de voorbeelden zijn niet eenduidig ("See it as an invitation, not a task." / "Take it as an invitation rather than a task." / geen), dus geen vaste zin.
PJ_SLOT = ''
PJ2_SLOT = ''

# Sky at the moment of birth (Elly 12): after "place, date, time" the part of day and season, then Sun and Moon (datalaag.hemel()).
_RICHTING = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest']
_TAL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen']


def _dagen(d):
    if d < 1:
        return 'less than a day'
    k, r = int(d), d - int(d)
    if r > 0.75:
        return f'almost {_TAL[k + 1]} days'
    return f"just over {_TAL[k]} {'day' if k == 1 else 'days'}"


def hemelzin(h):
    dagdeel = ['night', 'morning', 'afternoon', 'evening'][h['uur'] // 6]
    if h.get('seizoen') is None:   # tropics (datalaag.hemel): no season
        seizoen = None
    else:
        seizoen = [('early spring', 'late spring'), ('early summer', 'late summer'), ('early autumn', 'late autumn'),
                   ('early winter', 'late winter')][h['seizoen']][h['laat']]
    r = lambda az: _RICHTING[int((az + 22.5) % 360 // 45)]
    za = h['zon_hoogte']
    if za >= 0:
        zon = f"It was light: the Sun stood {'just above the horizon in the' if za < 6 else 'low in the' if za < 20 else 'high in the'} {r(h['zon_az'])}."
    elif za > -6:
        zon = 'It was twilight: the Sun stood just below the horizon.'
    else:
        zon = f"It was dark: the Sun stood {'deep ' if za < -12 else ''}below the horizon."
    e = h['elong'] % 360
    fasen = [(0, 'new moon'), (90, 'first quarter'), (180, 'full moon'), (270, 'last quarter'), (360, 'new moon')]
    q, naam = fasen[int(e // 90)]   # de laatst gepasseerde fase ("bijna vier dagen na volle maan"), ...
    if (q + 90 - e) / 12.19 < 1.5:   # ... tenzij de volgende binnen anderhalve dag valt ("minder dan een dag voor nieuwe maan")
        q, naam = fasen[int(e // 90) + 1]
    d = (e - q) / 12.19
    ma = h['maan_hoogte']
    waar = 'below the horizon' if ma < 0 else f"{'low ' if ma < 15 else 'high ' if ma > 45 else ''}in the {r(h['maan_az'])}"
    if naam == 'new moon' and abs(d) < 1.5:
        maan = f"The Moon stood close to the Sun, {_dagen(abs(d))} {'after' if d > 0 else 'before'} new moon and invisible in the sky."
    elif naam == 'full moon' and abs(d) < 1:
        maan = f'The Moon was full and stood {waar}.'
    else:
        maan = f"The Moon, {'waxing' if e < 180 else 'waning'} and {_dagen(abs(d))} {'after' if d > 0 else 'before'} {naam}, stood {waar}."
    if seizoen is None:
        return ('at night' if dagdeel == 'night' else f'in the {dagdeel}'), f'{zon} {maan}'
    art = 'an' if seizoen[0] in 'ae' else 'a'
    return f'on {art} {seizoen} {dagdeel}', f'{zon} {maan}'
MANDALA_P2 = """
<div class="note"><p>This pattern is like a QR code of your soul. It is not meant to be understood with the head, but felt with the body. Breathe calmly while you look at it, in the rhythm of the breath sequence below. See what moves.</p></div>
<p>Sacred geometry is not something you understand. It is something you recognise. Your mandala is not an image to decipher, but a frequency to recognise. Look at it the way you look at a sunset: not to analyse, but to receive. This is symbolism from an age-old tradition, not a scientifically established property of matter.</p>
<p>The Flower of Life at the heart is, within this tradition, the pattern from which all forms would arise: nineteen circles that overlap and that, according to this lore, carry the building blocks of every natural structure. Metatron's Cube, the lines connecting thirteen of its centres, contains according to the same lore the five Platonic solids, the forms from which, according to the old geometry, all matter would be built. The Merkaba, two triangles inside each other, is the symbol of movement between heaven and earth. In your mandala the golden point stands on your North Node and the amethyst point on your South Node: your growth direction and your origin, in one form.</p>
<div class="pull"><p>Breath sequence 6 · 6 · 6 · 6: six seconds in, six seconds hold, six seconds out, six seconds still.</p></div>
<p>For some people this calm, rhythmic breathing helps them come to stillness. Hang the mandala somewhere you see it every day. Use it in moments of choice or doubt, not to find an answer but to return to yourself.</p>
"""

OVERZICHT_P = """<p>You have moved through three systems and the language of sacred geometry, which may each describe the same thing from a different angle: who you are, what you carry and what you may have come here to do. Astrology showed how your energy works. Numerology gave you the numbers that were present at your birth. Kabbalah offered one more layer: a possible answer to why you are here. Sacred geometry gave you a language your body already knows. Four languages, one possible mirror. Perhaps there is more in you than the story you tell about yourself, a direction that goes deeper than the goals you consciously pursue, and a gift that lies just where life has asked a lot of you.</p>
"""

DEEL3_TEKST = 'The closing piece and at the same time the hardest. Knowledge is not enough. Here is how you live this: your flow, your reflection questions, your rhythm, your practices, your prompts, your calendar and the permission you may give yourself. Concrete, daily, at your own pace.'

FLOW_INTRO = """<p>How can you live from flow? We are switched on all the time. We look for confirmation, direction and rest in what happens around us, while the only real movement goes from the inside out. In SZINN we work with a journey of consciousness that moves from life happens to me, to life is for me, to life flows through me, to I create my life. Every phase begins with honesty about where you really stand now.</p>
<p>Creation arises in the movement between two energies. The masculine energy of direction, action and focus, and the feminine energy of receiving, trusting and letting go. Neither is better. Both are needed.</p>
<p>In the SZINN method we call this Sin, Sinn and Zin. Sin is the masculine energy of direction, action and focus. Sinn is the feminine energy of receiving, trusting and letting go. Zin is what arises when the two are in balance and start to move: play, creation, the outcome.</p>
<p>You always work with all three at once. Sin is the layer of doing: your will, your focus, your strength to put something into the world. Sinn is the layer of receiving: feeling, resting, trusting and letting things come. Zin is the layer of creating: what arises in your life when doing and receiving work together, and you move from balance.</p>
"""

REFLECT_INTRO = """<p>No more information. Only you and the questions. Read each question slowly and wait for what comes up first, not for what sounds logical. Write it on paper, not in your head. Something different happens when you write.</p>
"""

RITME_LEAD = 'Your daily and seasonal rhythm based on your chart.'
RITME_INTRO = """<p>You are not a machine. A machine works the same every day, same input, same output, without rhythm, without season, without ebb and flow. You are earth, fire, air and water. And water moves in cycles. It rises and falls, fills and withdraws, is sometimes clear and sometimes murky. Not because something is wrong, but because that is the nature of living energy.</p>
<h2>The moon as compass</h2>
<p>Of all the cycles that structure life, the lunar cycle is for many people the most direct and most personally felt, as a recurring moment to check in with yourself. The cycle lasts about twenty-nine and a half days and passes through four main phases, to each of which, within this symbolic language, you can give its own quality.</p>
""" + cards([
 '<div class="lab">New moon</div>'+h3('Sowing')+'<p>The darkest point, with the most potential. A moment for intention, not for action.</p>',
 '<div class="lab">Waxing moon</div>'+h3('Building')+'<p>The energy becomes more active and more outward. Becoming visible and taking steps.</p>',
 '<div class="lab">Full moon</div>'+h3('Harvesting')+'<p>Everything is in the light, emotions closer to the surface. Do not push, harvest.</p>',
 '<div class="lab">Waning moon</div>'+h3('Letting go')+'<p>The energy withdraws. Evaluating, integrating and letting go of what may not come along.</p>'], 2, cls='plain') + """
"""
RITME_P2 = """<p>Working with the moon does not mean you only act during the waxing moon. It means you start noticing patterns and learn to move with what is already there instead of against it.</p>"""

INTEGRATIE_VAST_A = """<p>This is the hardest part. Not because it is complicated, but because it asks for honesty. Knowledge changes nothing. Recognition changes nothing. Even the deepest spiritual experience changes nothing if it is not followed by one thing: a different choice. In an ordinary moment, on an ordinary day.</p>
<h2>The world is your mirror</h2>
<p>One of the most direct mirrors you have is the world around you: the people in your life, the situations that keep returning, the things that irritate you, touch you, that you admire or push away. What you see outside yourself can sometimes make visible something that also lives in you. Explore that for yourself, rather than assuming that another person's behaviour proves something about your character.</p>
<h2>Shadow sides as a possible mirror</h2>
<p>A strong reaction to someone else, irritation or admiration, can sometimes make visible something about your own experiences, needs or boundaries. That is not a fixed law, more an invitation: when you judge another, you can ask yourself what this reaction might show you about yourself. If you do not recognise anything here, that is fine too.</p>
"""
ZES_GAVEN = """<h2>Your six gifts</h2>
<p>There is something that sets you apart from everything around you: six faculties that allow you to stop, look and choose differently. Intuition is the knowing that is there before the reasoning. Imagination is the ability to see something that does not yet exist. Memory is the ability to recognise patterns over time. Reasoning is the ability to make connections. Perception is the ability to look at a situation from another side, and how you see it determines what you experience. Will is the ability to choose instead of reacting automatically. These six gifts are always available. They do not wait for a good moment.</p>
"""
INTEGRATIE_VAST_B = """<h2>Integration in six movements</h2>
<p>As soon as you feel resistance, stop. Do not run away, do not push through. Stop. And breathe, calmly and consciously, with an out-breath longer than the in-breath. Feel what is there, without judgement. Look at it with the eyes of someone who is curious instead of afraid. Pausing with what you feel and breathing calmly through it can give room to respond more consciously. And then let go of what has done its work. Stop, breathe, feel, look, experience, let go. The breath runs through all of it.</p>
<h2>The mandala as daily integration tool</h2>
<p>You can see your mandala as the geometric mirror of who you are. The moment you recognise a pattern, an irritation or a reaction that asks for more energy than the situation justifies, you glance at your mandala and return to yourself, to the frequency you send out when you are conscious instead of reactive.</p>
<h2>AI as daily conversation partner</h2>
<p>Feed your Blueprint into an AI assistant, and it can know your background. AI can help you make the connection between what you have read here and what you experience today. Not as a therapist, but as a conversation partner who knows your context and asks you the questions you are not yet asking yourself. The power is not in the answers, but in the formulating. Because what you formulate becomes visible, and what is visible you can choose.</p>
"""
PROMPT_INTRO = """<h2>Six AI prompts for your chart</h2>
<p>A prompt is a question or instruction you give to an AI assistant, a computer program you can talk to in everyday language. These prompts are ready to use in Claude or ChatGPT. They are built on your specific chart data. Use them for reflection, for choices or for journalling. Copy them into an AI assistant such as Claude or ChatGPT.</p>
"""
PROMPT_ONDERWERP = {1: 'Who I am', 3: 'My direction', 6: 'Stepping out of the loop'}
KALENDER_INTRO = '{roepnaam}, you are in your Personal Year {pj} until the end of December, and in your Personal Year {pj_volgend} from January. On every card you find the number of that month, followed by the dates on which one of the slow planets reaches a point in your birth chart. Where a planet gets very close but turns back before the exact point, the card mentions it. Next to every date you find a possible meaning, and each card closes with that month\'s New and Full Moon. Times are given in {tijd}.'
KALENDER_HERINNERING = """<p class="small">The calculated lunar phases and transits are astronomical data. The themes we connect to them are invitations to reflect, not predictions.</p>
"""
KALENDER_LEEG = 'A month without big movements on your chart'   # vertaald (4.3)

INNER_PERMISSIONS_INTRO = 'Inner Permissions are small notes that say what you may allow yourself, because this is a permission only you can give yourself. Read them out loud. Sign the one that stings the most.'
IP_PREFIX = 'I give myself permission to'

VERDIEPING_INTRO = """<p>This Blueprint is a beginning. What you have read is a snapshot of the energetic signature you have carried with you since your first breath. It is not complete and never can be. Life keeps adding layers.</p>
<p>This document is not meant to be understood in one go. Let it sink in. Come back to it in the coming months. What feels abstract now may, in three months, be exactly the sentence you need, {jaarzin}.</p>
"""
JAARZIN = 'precisely now that you move from {van} into {naar}'
JAARZIN_EEN = 'especially now that you are in {thema}'   # v4-vorm, geen v7.1-voorbeeld
def jaarzin(thema, thema_volgend=None):
    return JAARZIN.format(van=thema, naar=thema_volgend) if thema_volgend else JAARZIN_EEN.format(thema=thema)
def verdieping_intro(zin):
    return VERDIEPING_INTRO.format(jaarzin=zin)
DERTIG_DAGEN = """<div class="note d30" id="d30"><div class="lab">From reading to living</div><h3>30 days of integration</h3>
<p>Reading brings insight. Integration asks for repetition: one small step, every day. That is what the 30 days on your SZINN dashboard, your personal online space, are for. You choose one goal of your own. Each morning you choose one small step, and each evening you look back on it, without judgement. It takes about five minutes a day. Your plan is built on this Blueprint: your chart and your numbers.</p>
<p>The 30 days are a choice, not an obligation: an addition to your Blueprint, for a small fee. You will find the invitation on your dashboard, under My Alignment.</p></div>
"""
VERDIEPING_OPTIES = cards([
 '<div class="lab">Option 01</div>'+h3('Progressions and transits')+'<p>If this Blueprint resonated, a next step is to look at your secondary progressions and the current planetary positions in relation to your birth chart. This shows which themes are being activated now, and can show in which periods certain themes may ask for more attention.</p>',
 '<div class="lab">Option 02</div>'+h3('Tree of Life and 10 Sefirot')+'<p>The Kabbalah layer in this Blueprint only touches the surface. The Tree of Life with the ten Sefirot offers a deeper map of how your soul works through layers of manifestation, from consciousness to the tangible reality you want to shape.</p>',
 '<div class="lab">Option 03</div>'+h3('Human Design or Gene Keys')+'<p>Human Design and Gene Keys are complementary systems that overlap with but also differ from astrology and numerology. They add a layer of information about your energetic type and how you best make decisions.</p>'], 3)
VERDIEPING_VIER = """<h2>How to go on from here</h2>
<p>This document is a starting point. What you do with it, every day, in small moments, is the real blueprint. There are four movements you can make.</p>
<p><b>Act:</b> choose one practice from your Blueprint and do it today. Not tomorrow, not when you feel ready. Today, small, concrete. One movement towards your North Node is worth more than ten insights you do not live.</p>
<p><b>Contemplate,</b> which is not the same as thinking. Thinking is about solving; contemplating is about being present with what is. Take one question from section 10, not to answer it. Carry it with you for a week and let life show you the answer.</p>
<p><b>Keep asking yourself the right questions:</b> the questions in this document are not meant to be read once. A question that does nothing today may, in three months, be exactly the question that shifts everything. Come back, read again, see what resonates now.</p>
<p><b>Talk to a human.</b> AI can mirror you, but a good conversation with someone who knows you and dares to challenge you goes further: someone who does not confirm what you already know, but asks the question you would rather avoid. The combination of this document and a living conversation is more powerful than either on its own.</p>
"""
BIJZONDER_INTRO = '{roepnaam}, these are the places in your chart where there is most to discover. Use those places as signposts if you want to go further.'
BIJZONDER_SLOT = 'At the back you will find names, books and websites for each layer, and a bibliography. Choose what speaks to you.'
BRONNEN = """<h2>Sources, deepening &amp; next steps</h2>
<p>This document is the beginning. Not the end. Below is what this Blueprint is built on, and which directions there are for those who want to go deeper.</p>
<div class="src"><div class="lab" style="margin-bottom:6pt">What this Blueprint is built on</div>
<p><b>Western astrology</b> is the tradition this Blueprint is built on: tropical zodiac, Placidus houses, calculated with the Swiss Ephemeris.</p>
<p><b>The elemental approach from psychological astrology</b>, in which character, pitfalls and talents are read through fire, earth, air and water, forms the basis of the recognition part.</p>
<p><b>Pythagorean numerology</b>, following the classical method in which master numbers are preserved, underlies the numbers; SZINN uses numbers as a mirror for patterns, not as a label or a prediction.</p>
<p><b>Kabbalah and Tikkun</b>, with the Tree of Life as a map from consciousness to manifestation, give the layer of the soul task.</p>
<p><b>Sacred geometry</b> (Flower of Life, Metatron's Cube, the Merkaba) and the fractal structure of natural patterns underlie the mandala.</p>
""" + _SCHADUW['bron'] + """
<p><b>The hermetic laws</b> and the work on the conscious and subconscious mind (the six mental faculties: intuition, imagination, memory, reasoning, perception and will) form the background of the integration layer.</p>
<p><b>The nervous system as a model:</b> Sin, Sinn and Zin are inspired by the sympathetic and parasympathetic nervous system, as an image, not as a medical classification.</p>
<div class="lab" style="margin:10pt 0 6pt">Complementary systems to explore</div>
<p><b>Progressions and transits</b> show which themes in your chart are being activated now.</p>
<p><b>The Tree of Life and the ten Sefirot</b> deepen the Kabbalah layer.</p>
<p><b>Human Design</b> describes your energetic type and decision strategy.</p>
<p><b>Gene Keys</b> is a poetic transformation system connected to Human Design.</p></div>
<p>There are so many paths to deepen and rediscover who you really are. Everyone has their own way in this.</p>
<div class="lab" style="margin:8pt 0 4pt">How to keep working with your Blueprint</div>
<p>Do not read it in one go. Read one section. Sit with it. Come back. Use the reflection questions as a daily practice. Work with your mandala. And use the AI prompts to keep the conversation with yourself going.</p>
<div class="note"><p>Within this view, vibration is your power of attraction. Awareness is how you get to know that vibration. And creation is what arises when you stop surviving and start living.</p><p>Remember who you are.</p></div>
"""

TOT_SLOT_LEESREGEL = 'You do not have to read this book in one go. Read one part, let it sink in, and come back later.'
SLOTREGEL = 'Remember who you are.'
SLOT_QUOTE = quotepage(IMG['slot'], KOP['tot_slot'], f'<i>{TOT_SLOT_LEESREGEL}</i> {SLOTREGEL}')

COLOFON = ('"Remember who you are."',
           'SZINN Alignment Blueprint™ · {naam} · {geboortedatum} · {plaats}',
           'Generated {maand_jaar} · Facilitated by Elly Elizabeth Korving · SZINN · szinn.ai',
           '© {jaar} Elly Elizabeth Korving · Alterego BV · All rights reserved',
           'This document is personal and confidential. The SZINN methodology and the structure of this document are protected; no part of this document may be reproduced without the express written permission of Alterego BV.')

ACHTERKANT_KOP = ('SZINN.AI', 'Alignment Blueprint')
ACHTERKANT_INTRO = 'A personal book, calculated for the moment you were born. Astrology, numerology and Kabbalah together in one mirror.'
ACHTERKANT_SLOT = 'This book is a mirror along the way.'
ACHTERKANT_VOET = '{roepnaam} · szinn.ai'

LP_NAAM = {1: 'The Pioneer', 2: 'The Diplomat', 3: 'The Creator', 4: 'The Builder', 5: 'The Adventurer', 6: 'The Caregiver', 7: 'The Seeker',
           8: 'The Manifestor', 9: 'The Humanitarian', 11: 'The Intuitive', 22: 'The Master Builder', 33: 'The Master Teacher'}
