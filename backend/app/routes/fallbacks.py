"""Deterministic narrative stubs, without applying game effects or calling AI."""
from app import schemas as s

def reactions(request: s.ReactionsRequest) -> s.ReactionsResponse:
    return s.ReactionsResponse(source='fallback', reactions=[
        s.Reaction(protagonistId=p.id, phrase='Mirem com canvia el dia a dia i parlem-ne.',
                   emotion='neutral', memoryModifier=0, memory=None)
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
        description='Hi ha activitat a la plaça i també veïns que necessiten descansar. Com podem combinar-ho?',
        cell=request.context.layerSamples[0].cell,
        protagonistIds=[p.id for p in request.protagonists[:3]], groupIds=groups,
        severity=2, options=[
            s.ConflictOption(id='a', text='Acordar un horari de descans', cost=0, action='measure'),
            s.ConflictOption(id='b', text='Posar un educador de carrer', cost=300, action='measure'),
            s.ConflictOption(id='c', text='Convocar una assemblea veïnal', cost=0, action='assembly'),
            s.ConflictOption(id='d', text='No fer res', cost=0, action='ignore'),
        ])
    return s.DirectorResponse(conflict=conflict, source='fallback')

def resolve(request: s.ResolveRequest) -> s.ResolveResponse:
    # A scaffold must not claim that an arbitrary proposal has solved a conflict.
    return s.ResolveResponse(source='fallback', resolution=s.Resolution(
        summary='La mesura queda recollida; cal continuar parlant-ne amb el veïnat.',
        impacts=[], layerEffects=[], headline=None, resolved=False))

def assembly(request: s.AssemblyTurnRequest) -> s.AssemblyTurnResponse:
    messages = [s.AssemblyMessage(protagonistId=p.id,
        text='Vull escoltar les altres necessitats abans d’arribar a un acord.',
        stance='negocia') for p in request.protagonists]
    final = request.round == 2
    return s.AssemblyTurnResponse(source='fallback', messages=messages,
        proposals=[] if final else [
            s.AssemblyProposal(id='hours', text='Acordar horaris compatibles amb el descans'),
            s.AssemblyProposal(id='access', text='Mantenir lliure un itinerari accessible'),
            s.AssemblyProposal(id='review', text='Provar una mesura i revisar-la amb el veïnat'),
        ], outcome='sense_acord' if final else None,
        resolution=s.Resolution(summary='Encara no hi ha acord. El diàleg pot continuar.',
            impacts=[], layerEffects=[], headline=None, resolved=False) if final else None)

def feed(request: s.FeedRequest) -> s.FeedResponse:
    author = request.protagonists[0] if request.protagonists else None
    return s.FeedResponse(source='fallback', headline=None, posts=[s.FeedPost(
        id='fallback-post', authorId=author.id if author else None,
        authorName=author.name if author else 'Veïnat',
        text='La ciutat canvia. Compartim què ens ajuda i què ens costa en el dia a dia.')])

def chronicle(request: s.ChronicleRequest) -> s.ChronicleResponse:
    return s.ChronicleResponse(source='fallback', title='Balanç del mandat',
        voices=[s.ChronicleVoice(protagonistId=p.id,
            text='Hem compartit canvis i necessitats diferents. M’agradaria continuar parlant de com vivim la ciutat.')
            for p in request.protagonists[:3]],
        closing='No hi ha resposta correcta. Conviure és decidir.')

def walk(request: s.WalkRequest) -> s.WalkResponse:
    # No spatial interpretation belongs in the placeholder gateway.
    return s.WalkResponse(source='fallback', protagonistId=request.protagonist.id,
        summary='Recorregut recollit. Cal observar la llum, l’activitat i els passos accessibles amb el veïnat.',
        points=[])
