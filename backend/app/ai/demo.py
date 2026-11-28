"""Stable, route-scoped recordings; no credentials or full request storage."""
from hashlib import sha256
import json
from pathlib import Path
import os
import tempfile


def normalized(request):
    return json.dumps(request.model_dump(mode='json'), sort_keys=True,
                      ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def request_key(request):
    return sha256(normalized(request).encode()).hexdigest()


def selectors(request):
    data = request.model_dump(mode='json')
    result = {}
    if 'conflict' in data:
        result['conflict'] = data['conflict']['id']
    for key in ('optionId', 'customMeasure', 'round', 'proposal', 'trigger', 'change', 'period'):
        if key in data:
            result[key] = data[key]
    if 'protagonists' in data:
        result['protagonists'] = sorted(p['id'] for p in data['protagonists'])
    if 'protagonist' in data:
        result['protagonist'] = data['protagonist']['id']
    return result


def candidates(root, role, request):
    folder = root / role
    if not folder.is_dir():
        return []
    key = request_key(request)
    wanted = selectors(request)
    ranked = []
    for path in sorted(folder.glob('*.json')):
        try:
            entry = json.loads(path.read_text())
            if entry.get('route') != role or entry.get('version') != 1:
                continue
            score = sum(entry.get('selectors', {}).get(k) == v for k, v in wanted.items())
            rank = (entry.get('key') == key, entry.get('selectors') == wanted, score)
            ranked.append((rank, entry['response']))
        except (OSError, ValueError, KeyError, AttributeError):
            continue
    return [response for _, response in sorted(ranked, key=lambda item: item[0], reverse=True)]


def record(root, role, request, response):
    folder = root / role
    folder.mkdir(parents=True, exist_ok=True)
    key = request_key(request)
    entry = {'version': 1, 'route': role, 'key': key,
             'selectors': selectors(request), 'response': response.model_dump(mode='json')}
    # Atomic replacement prevents readers from seeing partial JSON.
    descriptor, name = tempfile.mkstemp(prefix='.record-', dir=folder)
    try:
        with os.fdopen(descriptor, 'w') as file:
            json.dump(entry, file, ensure_ascii=False, indent=2, allow_nan=False)
            file.write('\n')
        os.replace(name, folder / f'{key}.json')
    finally:
        Path(name).unlink(missing_ok=True)
