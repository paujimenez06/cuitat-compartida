"""Deterministic narrative stubs, without applying game effects or calling AI."""
from zlib import crc32

from app import schemas as s


def _pick(phrases: list[str], key: str) -> str:
    """Same phrase for the same protagonist on every run (Python's built-in hash changes per process)."""
    return phrases[crc32(key.encode()) % len(phrases)]

_REACTION_PHRASES = [
    "Anem veient com canvia el barri i parlem-ne amb calma.",
    "Cada novetat té coses bones i altres que caldrà ajustar entre tots.",
    "Estic pendent de com afecta això el dia a dia del carrer.",
    "Convé escoltar com ho viu la resta del veïnat abans de treure conclusions.",
]

_ASSEMBLY_PHRASES = [
    "Vull escoltar totes les veus abans de tancar cap acord.",
    "Entenc la vostra postura, però cal trobar un punt mitjà que ens vagi bé a tots.",
    "Podem provar una solució equilibrada i revisar com funciona d'aquí a uns dies.",
    "Crec que si cedim una mica per cada banda podrem conviure-hi més còmodes.",
]

_CHRONICLE_PHRASES = [
    "Hem compartit canvis importants i mirades molt diferents sobre el mateix barri.",
    "No sempre ha estat fàcil posar-nos d'acord, però el diàleg ha obert camins nous.",
    "M'agradaria continuar cuidant l'equilibri entre la vida al carrer i el descans.",
]


def reactions(request: s.ReactionsRequest) -> s.ReactionsResponse:
    return s.ReactionsResponse(source='fallback', reactions=[
        s.Reaction(
            protagonistId=p.id,
            phrase=_pick(_REACTION_PHRASES, p.id),
            emotion='neutral',
            memoryModifier=0,
            memory=None,
        )
        for p in request.protagonists
    ])


def director(request: s.DirectorRequest) -> s.DirectorResponse:
    # Only suggest a conflict at a supplied location, using present protagonists.
    if not request.context.layerSamples or len(request.protagonists) < 2:
        return s.DirectorResponse(conflict=None, source='fallback')
    past_ids = {entry.conflict.id for entry in request.pastConflicts}
    conflict_id = 'fallback-night-noise'
    if conflict_id in past_ids or any(c.id == conflict_id for c in request.context.activeConflicts):
        return s.DirectorResponse(conflict=None, source='fallback')
    groups = list(dict.fromkeys(g for p in request.protagonists for g in p.groupIds))
    conflict = s.Conflict(
        id=conflict_id, title='Compartim la plaça de nit',
        description='La plaça té molta vida al vespre i anima el comerç, però el soroll dificulta el descans dels habitatges propers. Com ho podem equilibrar?',
        cell=request.context.layerSamples[0].cell,
        protagonistIds=[p.id for p in request.protagonists[:3]], groupIds=groups,
        severity=2, options=[
            s.ConflictOption(id='a', text='Acordar un horari de descans a la nit', cost=0, action='measure'),
            s.ConflictOption(id='b', text='Posar educadors de carrer els caps de setmana', cost=300, action='measure'),
            s.ConflictOption(id='c', text='Convocar una assemblea veïnal', cost=0, action='assembly'),
            s.ConflictOption(id='d', text='No fer res', cost=0, action='ignore'),
        ])
    return s.DirectorResponse(conflict=conflict, source='fallback')


def resolve(request: s.ResolveRequest) -> s.ResolveResponse:
    # A scaffold must not claim that an arbitrary proposal has solved a conflict.
    return s.ResolveResponse(source='fallback', resolution=s.Resolution(
        summary='La proposta ha quedat recollida; caldrà fer-ne seguiment i continuar parlant-ne amb el veïnat.',
        impacts=[], layerEffects=[], headline=None, resolved=False))


def assembly(request: s.AssemblyTurnRequest) -> s.AssemblyTurnResponse:
    messages = [
        s.AssemblyMessage(
            protagonistId=p.id,
            text=_pick(_ASSEMBLY_PHRASES, p.id),
            stance='negocia',
        )
        for p in request.protagonists
    ]
    final = request.round == 2
    return s.AssemblyTurnResponse(source='fallback', messages=messages,
        proposals=[] if final else [
            s.AssemblyProposal(id='hours', text='Acordar horaris compatibles amb el descans del veïnat'),
            s.AssemblyProposal(id='access', text='Mantenir lliure un itinerari accessible per a tothom'),
            s.AssemblyProposal(id='review', text='Aplicar una mesura de prova i revisar-la plegats'),
        ], outcome='sense_acord' if final else None,
        resolution=s.Resolution(summary='Encara no hem tancat un acord, però el diàleg resta obert per trobar-hi encaix.',
            impacts=[], layerEffects=[], headline=None, resolved=False) if final else None)


def feed(request: s.FeedRequest) -> s.FeedResponse:
    author = request.protagonists[0] if request.protagonists else None
    return s.FeedResponse(source='fallback', headline=None, posts=[s.FeedPost(
        id='fallback-post', authorId=author.id if author else None,
        authorName=author.name if author else 'Veïnat',
        text='La ciutat va prenent forma. Compartim què funciona bé al carrer i què podem millorar entre tots.')])


def chronicle(request: s.ChronicleRequest) -> s.ChronicleResponse:
    return s.ChronicleResponse(source='fallback', title='Balanç del mandat',
        voices=[
            s.ChronicleVoice(
                protagonistId=p.id,
                text=_pick(_CHRONICLE_PHRASES, p.id),
            )
            for p in request.protagonists[:3]
        ],
        closing='No hi ha resposta correcta. Conviure és decidir.')


def walk(request: s.WalkRequest) -> s.WalkResponse:
    # No spatial interpretation belongs in the placeholder gateway.
    return s.WalkResponse(source='fallback', protagonistId=request.protagonist.id,
        summary='Recorregut anotat. Convé observar plegats la il·luminació, l’activitat i l’accessibilitat del tram.',
        points=[])
