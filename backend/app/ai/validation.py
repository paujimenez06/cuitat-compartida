"""Bound narrative output without modifying shared wire schemas."""
import json
import math
from pathlib import Path
import re
import unicodedata

PATTERNS = [re.compile(pattern, re.IGNORECASE) for pattern in json.loads(
    Path(__file__).with_name('representation_patterns.json').read_text())]
TEXT_LIMITS = {'phrase': 280, 'text': 600, 'title': 160, 'description': 1000,
               'summary': 1000, 'reason': 500, 'memory': 500,
               'headline': 180, 'closing': 180}
# Wire IDs and enum values must never be truncated into different identities.
MAX_STRING_LENGTH = 1200
CATALOG_IDS = frozenset(('carrer', 'avinguda', 'vianants', 'bike_lane',
    'residential', 'commercial', 'work', 'bench', 'backrest_bench', 'streetlight',
    'bin', 'tree', 'small_park', 'bus_stop', 'ramp', 'public_toilet', 'terrace',
    'playground', 'fountain', 'school', 'market', 'dog_park', 'scooter_parking',
    'bridge', 'purple_point', 'civic_center', 'skatepark', 'event_stage'))

class NarrativeError(ValueError):
    """Output does not meet narrative or representation requirements."""

def check_representation(value):
    if isinstance(value, str):
        text = unicodedata.normalize('NFC', ' '.join(value.split()))
        if any(pattern.search(text) for pattern in PATTERNS):
            raise NarrativeError('Atribució de culpa a un col·lectiu o estigma territorial.')
    elif isinstance(value, dict):
        for child in value.values():
            check_representation(child)
    elif isinstance(value, list):
        for child in value:
            check_representation(child)

def bounded(value, key='', parent=''):
    if isinstance(value, dict):
        return {k: bounded(v, k, key) for k, v in value.items()}
    if isinstance(value, list):
        if len(value) > 256:
            raise NarrativeError('Massa elements a la resposta.')
        return [bounded(v, key, parent) for v in value]
    if isinstance(value, str):
        if key in TEXT_LIMITS:
            return value[:TEXT_LIMITS[key]]
        if len(value) > MAX_STRING_LENGTH:
            raise NarrativeError('Identificador massa llarg.')
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if not math.isfinite(value):
            raise NarrativeError('Valor numèric no finit.')
        if key in {'memoryModifier', 'modifier', 'aiModifier'} or (
                key == 'delta' and parent == 'impacts') or parent == 'groupDeltas':
            return max(-15, min(15, value))
        if key == 'severity':
            return max(1, min(3, value))
    return value

def validate(data, schema, request, role):
    # Inspect the complete original text before truncation.
    check_representation(data)
    result = schema.model_validate(bounded(data))
    protagonists = getattr(request, 'protagonists', [])
    if role == 'walk':
        protagonists = [request.protagonist]
    ids = {p.id for p in protagonists}
    for field in ('reactions', 'messages', 'voices'):
        entries = getattr(result, field, None)
        if entries is not None:
            actual = [entry.protagonistId for entry in entries]
            if len(actual) != len(set(actual)) or not set(actual) <= ids:
                raise NarrativeError('Veus duplicades o desconegudes.')
            if role in {'reactions', 'assembly'} and set(actual) != ids:
                raise NarrativeError('Cal una veu per cada protagonista.')
    if role == 'assembly':
        if request.round > 0 and any(m.stance is None for m in result.messages):
            raise NarrativeError('Cal indicar accepta, negocia o rebutja.')
        if result.outcome is None and (request.round == 2 or len(result.proposals) != 3):
            raise NarrativeError('Calen tres propostes o un resultat final.')
        if (result.outcome is None) != (result.resolution is None):
            raise NarrativeError('El resultat final necessita una resolució.')
        if result.outcome is not None:
            accepts = sum(m.stance == 'accepta' for m in result.messages)
            if result.proposals:
                raise NarrativeError('Un torn final no ofereix noves propostes.')
            if result.outcome == 'consens' and accepts != len(result.messages):
                raise NarrativeError('El consens necessita totes les veus a favor.')
            if result.outcome == 'majoria' and not len(result.messages)/2 < accepts < len(result.messages):
                raise NarrativeError('La majoria necessita més de la meitat de les veus.')
            if (result.outcome == 'sense_acord') == result.resolution.resolved:
                raise NarrativeError('La resolució ha de correspondre al resultat de la votació.')
    if role == 'feed':
        if not 1 <= len(result.posts) <= 3:
            raise NarrativeError('Calen entre un i tres apunts.')
        if any(p.authorId is not None and p.authorId not in ids for p in result.posts):
            raise NarrativeError('Autor desconegut.')
    if role == 'director' and result.conflict is not None:
        conflict = result.conflict
        cells = {(sample.cell.x, sample.cell.y) for sample in request.context.layerSamples}
        used = {c.id for c in request.context.activeConflicts}
        used.update(c.conflict.id for c in request.pastConflicts)
        if (conflict.cell.x, conflict.cell.y) not in cells or conflict.id in used:
            raise NarrativeError('Ubicació no observada o conflicte repetit.')
        if not set(conflict.protagonistIds) <= ids or len(set(conflict.protagonistIds)) < 2:
            raise NarrativeError('Calen almenys dues veus conegudes al conflicte.')
        if {option.action for option in conflict.options} != {'measure', 'assembly', 'ignore'}:
            raise NarrativeError('Cal oferir mesures, assemblea i no actuar.')
        if len({option.id for option in conflict.options}) != 4 or any(o.cost < 0 for o in conflict.options):
            raise NarrativeError('Opcions duplicades o cost negatiu.')
    if role == 'walk':
        cells = {(sample.cell.x, sample.cell.y) for sample in request.route}
        if result.protagonistId != request.protagonist.id or any(
                (p.cell.x, p.cell.y) not in cells or
                (p.proposalItemId is not None and p.proposalItemId not in CATALOG_IDS)
                for p in result.points):
            raise NarrativeError('Punt fora del recorregut o proposta fora del catàleg.')
    resolution = getattr(result, 'resolution', None)
    if resolution:
        seen = set()
        for impact in resolution.impacts:
            target = (impact.target.kind, impact.target.id)
            if target in seen or (impact.target.kind == 'protagonist' and impact.target.id not in ids):
                raise NarrativeError('Impacte duplicat o protagonista desconegut.')
            seen.add(target)
    return result
