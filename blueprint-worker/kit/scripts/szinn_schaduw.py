# -*- coding: utf-8 -*-
"""SZINN Alignment Blueprint · Integratie · Schaduwkanten + ankers (masterprompt v7.1, 9.1), NL en EN.
Vaste tekst verbatim uit de v7.1-voorbeelden. Persoonlijk (uit de schrijflaag) zijn alleen: de drie schaduwkaarten
(titel en de vier ingevulde labels) en de alinea onder "Welk patroon herken jij?".
kaart() bouwt één schaduwkaart, blok() alles na de drie kaarten. NL['bron'] / EN['bron'] staat achterin bij
"Waar deze Blueprint op gebouwd is" (BRONNEN in szinn_vast)."""
from szinn_common import h3, pull
from szinn_taal import LANG

NL = {
    'kicker': 'Integratie · Schaduwkanten + ankers',
    'titel': 'Jouw schaduwkanten zijn <i>niet je vijanden</i>',
    'lead': "Een schaduw kan een kracht zijn die te ver doorschiet, vaak gevormd door gewoontes, omstandigheden en wat je hebt meegemaakt. Hieronder staan een paar patronen die misschien bij je opkomen. Bij elk patroon lees je hoe het eruit kan zien, welke thema's in je geboortekaart erbij passen, welke kracht erachter zit, en een anker: één kleine oefening voor het moment dat je het merkt. Neem mee wat je herkent; wat niet past, mag je laten liggen.",
    'kaart_lab': 'Schaduw 0{nr}',
    'labels': ('Zo kan het eruitzien:', "Verwante thema's in je geboortekaart:", 'De kracht achter dit patroon:', 'Je anker:'),
    'loop_kop': 'Uit de loop stappen · van drama naar eigen keuze',
    'loop': """<p>Een schaduw kan werken als een loop: je reageert zoals je meestal reageert, en de situatie loopt zoals die meestal loopt. Psychiater Stephen Karpman beschreef zo'n loop als de dramadriehoek, met drie rollen: Slachtoffer, Aanklager en Redder. Die rollen zeggen niet wie iemand is. Het zijn reactiepatronen waar iedereen af en toe in kan schieten, en wie in één rol stapt, trekt anderen vaak mee in een van de andere rollen. Zo blijft het drama rondgaan.</p>
<p>Binnen dit model beschrijft 'Slachtoffer' een manier van reageren, zoals je machteloos voelen of wachten tot er iets verandert. Dat is iets anders dan werkelijk schade of onrecht ondervinden. En bewust kiezen betekent niet dat jij verantwoordelijk bent voor het schadelijke gedrag van een ander.</p>
""",
    'verschuiving_kop': 'Drie verschuivingen in perspectief',
    'verschuiving_intro': '<p>David Emerald beschrijft in The Empowerment Dynamic hoe elke rol kan verschuiven: van Slachtoffer naar Maker, van Aanklager naar Uitdager, van Redder naar Coach. Dit zijn geen stappen die je na elkaar zet. Welke verschuiving bij je past, hangt af van het patroon dat je bij jezelf herkent. De energie blijft; alleen de inzet verandert.</p>\n',
    'verschuiving_lab': 'Verschuiving',
    'vraag': 'Vraag:',
    'verschuivingen': (
        ('Slachtoffer → Maker', 'Van <i>het overkomt me</i> naar <i>wat wil ik, en wat kan ik doen?</i> Je stopt met wachten en kijkt naar de keuzes die je wél hebt.', 'wat is één kleine stap die bij mij hoort?'),
        ('Aanklager → Uitdager', 'Van <i>het is jouw schuld</i> naar <i>dit zie ik, en dit zou ik graag anders zien</i>. De scherpte blijft, maar je gebruikt die om helder te benoemen en grenzen aan te geven, zonder verwijt. Dat geldt ook voor de criticus in jezelf.', 'wat wil ik eerlijk zeggen, zonder iemand af te kraken?'),
        ('Redder → Coach', 'Van <i>laat mij het maar oplossen</i> naar <i>wat zou jou helpen?</i> Je vertrouwt op wat de ander zelf kan, en het eigenaarschap blijft bij de ander.', 'steun ik hier, of neem ik iets over?'),
    ),
    'patroon_kop': 'Welk patroon herken jij?',
    'patroon_open': 'Misschien herken je een van deze patronen, misschien ook niet.',   # vaste opening van de persoonlijke alinea
    'manier_kop': 'De SZINN-manier · Herkenning, Helderheid, Integratie',
    'manier_intro': '<p>Een patroon kennen is één ding. Het op het moment zelf opmerken is iets anders, want een loop gaat snel en voelt vertrouwd. De SZINN-manier gebruikt dezelfde drie bewegingen als de rest van dit boek. Je kunt die drie in een paar tellen doorlopen, midden in een gesprek, of achteraf, als je terugkijkt op een moment dat schuurde. Ook achteraf herkennen telt als oefenen.</p>\n',
    'manier': (
        ('Herkenning', 'Opmerken en pauzeren', 'Het begint met opmerken dat je in een bekend patroon zit. Vaak merkt je lijf het eerst: spanning in je buik of kaak, een warm gezicht, de neiging om je te verdedigen, iets op te lossen of je klein te maken. Neem even pauze en adem langzaam uit. Die pauze lost nog niets op, maar geeft je een beetje ruimte tussen wat er gebeurt en hoe je reageert.', 'wat gebeurt er nu in mij?'),
        ('Helderheid', 'Zie het patroon', 'Dan kijk je naar wat er speelt, alsof je een stapje terug doet. Voel ik me machteloos, wijs ik naar de ander, of schiet ik te hulp? Wat heb ik hier zelf nodig, en wat is aan mij? Je hoeft jezelf niets kwalijk te nemen; zien wat er speelt is voor nu genoeg.', 'in welk patroon zit ik, en wat heb ik eigenlijk nodig?'),
        ('Integratie', 'Stel een andere vraag', 'Een loop komt met zijn eigen vragen: waarom overkomt mij dit steeds, wiens schuld is dit, hoe los ik dit voor de ander op? Integratie betekent dat je een andere vraag stelt: wat wil ik, wat wil ik eerlijk zeggen, hoe kan ik steunen zonder over te nemen? Kies daarna één kleine volgende stap, of kies bewust om nog even te wachten. Het lukt niet elke keer, en ook dat hoort bij oefenen.', 'welke keuze past nu bij mijn eigen behoeften, waarden en grenzen?'),
    ),
    'manier_slot': '<p>Hoe vaker je dit oefent, hoe eerder je de loop misschien opmerkt. In het begin zie je de loop vaak pas achteraf. Na een tijd voel je de loop misschien al aankomen, en heb je een keuze voordat het drama begint.</p>\n',
    'pull': 'Dezelfde energie, nu ingezet vanuit keuze in plaats van vanuit tekort.',
    'pull_lab': 'De kern van de drie verschuivingen',
    'bron': '<p><b>De dramadriehoek</b> is beschreven door Stephen Karpman, in zijn artikel Fairy Tales and Script Drama Analysis (Transactional Analysis Bulletin, 1968). De verschuiving naar Maker, Uitdager en Coach (in het Engels Creator, Challenger en Coach) komt van David Emerald, uit The Power of TED* (*The Empowerment Dynamic). De toepassing via Herkenning, Helderheid en Integratie, en de reflectievragen bij de schaduwkanten, zijn de SZINN-bewerking.</p>',
}

EN = {
    'kicker': 'Integration · Shadow sides + anchors',
    'titel': 'Your shadow sides are <i>not your enemies</i>',
    'lead': 'A shadow can be a strength that has been pushed too far, often shaped by habit, circumstance and what you have lived through. Below are a few patterns that may come up for you. For each one you will find what it can look like, related themes in your birth chart, the strength behind the pattern, and an anchor: one small thing to try when you notice it. Take what you recognise; leave what does not fit.',
    'kaart_lab': 'Shadow 0{nr}',
    'labels': ('What it can look like:', 'Related themes in your birth chart:', 'The strength behind the pattern:', 'Your anchor:'),
    'loop_kop': 'Stepping out of the loop · from drama to your own choice',
    'loop': """<p>A shadow can work like a loop: you react the way you usually react, and the situation goes the way it usually goes. The psychiatrist Stephen Karpman described one such loop as the drama triangle, with three roles: Victim, Persecutor and Rescuer. These roles do not say who someone is. They are patterns of reaction that anyone can slip into for a while, and they tend to pull other people into one of the other roles. That is how the drama keeps going round.</p>
<p>In this model, 'Victim' describes a way of reacting, such as feeling powerless or waiting for things to change. That is different from actually being harmed or treated unfairly. And making conscious choices does not make you responsible for someone else's harmful behaviour.</p>
""",
    'verschuiving_kop': 'Three shifts in perspective',
    'verschuiving_intro': '<p>David Emerald, in The Empowerment Dynamic, describes how each role can shift: from Victim to Creator, from Persecutor to Challenger, from Rescuer to Coach. These are not steps to take one after another. Which shift is useful depends on the pattern you recognise in yourself. The energy stays; you use it differently.</p>\n',
    'verschuiving_lab': 'Shift',
    'vraag': 'Question:',
    'verschuivingen': (
        ('Victim → Creator', 'From <i>it happens to me</i> to <i>what do I want, and what can I do?</i> You stop waiting and look at the choices you do have.', 'what is one small step that is mine to take?'),
        ('Persecutor → Challenger', 'From <i>it is your fault</i> to <i>this is what I see, and this is what I would like to change</i>. The sharpness stays, but you use it to name things clearly and to set boundaries, without blame. That includes the critic inside yourself.', 'what do I want to say honestly, without putting anyone down?'),
        ('Rescuer → Coach', 'From <i>let me fix it</i> to <i>what would help you?</i> You trust what the other person can do, and the ownership stays with them.', 'am I supporting here, or taking over?'),
    ),
    'patroon_kop': 'Which pattern do you recognise?',
    'patroon_open': 'Perhaps you recognise one of these patterns, perhaps not.',
    'manier_kop': 'The SZINN way · Recognition, Clarity, Integration',
    'manier_intro': '<p>Knowing a pattern is one thing. Noticing it in the moment is another, because a loop moves fast and feels familiar. The SZINN way uses the same three movements as the rest of this book. You can go through them in a few seconds, in the middle of a conversation, or afterwards, when you look back on a moment that did not sit right. Recognising it afterwards counts as practice too.</p>\n',
    'manier': (
        ('Recognition', 'Notice and pause', 'It starts with noticing that you are in a familiar pattern. Often your body knows first: tension in your stomach or jaw, a hot face, the urge to defend yourself, to fix something or to make yourself small. Pause for a moment and breathe out slowly. The pause does not solve anything yet, but it gives you a little room between what happens and how you respond.', 'what is happening in me right now?'),
        ('Clarity', 'See the pattern', 'Then look at what is going on, as if from one step back. Am I feeling powerless, am I blaming, or am I rushing in to help? What do I need here, and what is mine to do? There is no need to judge yourself; seeing what is going on is enough for now.', 'which pattern am I in, and what do I actually need?'),
        ('Integration', 'Ask a different question', 'A loop comes with its own questions: why does this always happen to me, whose fault is this, how do I fix this for them? Integration means asking a different one: what do I want, what do I want to say honestly, how can I support without taking over? Then choose one small next step, or choose consciously to wait. It will not work every time, and that is part of practising too.', 'what choice fits my own needs, values and boundaries right now?'),
    ),
    'manier_slot': '<p>The more often you practise this, the sooner you may notice the loop. At first you will often see it only afterwards. Over time you may feel it coming, and have a choice before it takes over.</p>\n',
    'pull': 'The same energy, now used by choice instead of from lack.',
    'pull_lab': 'The core of the three shifts',
    'bron': '<p><b>The drama triangle</b> was described by Stephen Karpman in his article Fairy Tales and Script Drama Analysis (Transactional Analysis Bulletin, 1968). The shift to Creator, Challenger and Coach comes from David Emerald, The Power of TED* (*The Empowerment Dynamic). Applying these models through Recognition, Clarity and Integration, and the reflection questions with the shadow sides, is the SZINN adaptation.</p>',
}

def _t(taal):
    return EN if (taal or LANG) == 'en' else NL

def kaart(nr, titel, zo, thema, kracht, anker, taal=None):
    """Eén schaduwkaart (persoonlijk), met precies de vier vaste labels. Breekt niet over een pagina (CSS .note)."""
    T = _t(taal); L = T['labels']
    return (f'<div class="note sh"><div class="lab">{T["kaart_lab"].format(nr=nr)}</div>{h3(titel)}'
            f'<p><b>{L[0]}</b> {zo}</p><p><b>{L[1]}</b> {thema}</p><p><b>{L[2]}</b> {kracht}</p><p><b>{L[3]}</b> {anker}</p></div>')

def blok(patroon_alinea, taal=None):
    """Alles na de drie kaarten: loop, drie verschuivingen, de persoonlijke alinea, de SZINN-manier en de pull-quote."""
    T = _t(taal)
    sv = ''.join(f'<div class="note t"><div class="lab">{T["verschuiving_lab"]}</div>{h3(kop)}<p>{tekst}</p><p><b>{T["vraag"]}</b> {vr}</p></div>'
                 for kop, tekst, vr in T['verschuivingen'])
    mn = ''.join(f'<div class="note t"><div class="lab">{lab}</div>{h3(kop)}<p>{tekst}</p><p><b>{T["vraag"]}</b> {vr}</p></div>'
                 for lab, kop, tekst, vr in T['manier'])
    return (f'<h2>{T["loop_kop"]}</h2>{T["loop"]}<h2>{T["verschuiving_kop"]}</h2>{T["verschuiving_intro"]}{sv}'
            f'<h2>{T["patroon_kop"]}</h2><p>{patroon_alinea}</p>'
            f'<h2>{T["manier_kop"]}</h2>{T["manier_intro"]}{mn}{T["manier_slot"]}' + pull(T['pull'], T['pull_lab']))

if __name__ == '__main__':
    for T in (NL, EN):
        assert len(T['labels']) == 4 and len(T['verschuivingen']) == 3 and len(T['manier']) == 3
        assert set(T) == set(NL)
    h = blok('x', 'nl') + kaart(1, 't', 'a', 'b', 'c', 'd', 'en')
    assert 'Drie verschuivingen' in h and 'Your anchor:' in h
    print('ok')
