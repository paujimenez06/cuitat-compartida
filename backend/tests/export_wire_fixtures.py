"""Export real HTTP responses for TypeScript compile-time parity validation.

Run from backend: .venv/bin/python -m tests.export_wire_fixtures
"""
import json
from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app

def main():
    root = Path(__file__).resolve().parents[2]
    requests = json.loads(Path(__file__).with_name('requests.json').read_text())
    paths = {'reactions':'/api/reactions','director':'/api/director','resolve':'/api/director/resolve',
             'assembly':'/api/assembly','feed':'/api/feed','chronicle':'/api/chronicle','walk':'/api/walk'}
    declarations = ['// HTTP fixtures checked against frontend contracts by tsc.']
    names = ['Reactions','Director','Resolve','AssemblyTurn','Feed','Chronicle','Walk']
    declarations.append('import type { '+', '.join(n+suffix for n in names for suffix in ['Request','Response'])+" } from './contracts';")
    with TestClient(app) as client:
        for (key,path),name in zip(paths.items(),names):
            response = client.post(path,json=requests[key])
            response.raise_for_status()
            for suffix,value in [('Request',requests[key]),('Response',response.json())]:
                declarations.append(f'export const {key}{suffix} = '+json.dumps(value,ensure_ascii=False)+f' satisfies {name}{suffix};')
    (root/'frontend/src/core/api-fixtures.ts').write_text('\n'.join(declarations)+'\n')

if __name__ == '__main__':
    main()
