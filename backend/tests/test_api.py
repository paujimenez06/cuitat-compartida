import json
from copy import deepcopy
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app import schemas as s

FIXTURES = json.loads(Path(__file__).with_name('requests.json').read_text())
CASES = [
    ('reactions', '/api/reactions', s.ReactionsRequest, s.ReactionsResponse),
    ('director', '/api/director', s.DirectorRequest, s.DirectorResponse),
    ('resolve', '/api/director/resolve', s.ResolveRequest, s.ResolveResponse),
    ('assembly', '/api/assembly', s.AssemblyTurnRequest, s.AssemblyTurnResponse),
    ('feed', '/api/feed', s.FeedRequest, s.FeedResponse),
    ('chronicle', '/api/chronicle', s.ChronicleRequest, s.ChronicleResponse),
    ('walk', '/api/walk', s.WalkRequest, s.WalkResponse),
]
client = TestClient(app)

def test_health():
    response = client.get('/api/health')
    assert response.status_code == 200
    assert response.json() == {'ok': True}

@pytest.mark.parametrize('name,path,request_schema,response_schema', CASES)
def test_route_validates_wire_models(name, path, request_schema, response_schema):
    payload = FIXTURES[name]
    request_schema.model_validate(payload)
    response = client.post(path, json=payload)
    assert response.status_code == 200, response.text
    result = response_schema.model_validate(response.json())
    assert result.source == 'fallback'

@pytest.mark.parametrize('name,path,request_schema,response_schema', CASES)
def test_routes_reject_incomplete_input(name, path, request_schema, response_schema):
    assert client.post(path, json={}).status_code == 422

def test_assembly_last_round_does_not_claim_consensus():
    payload = deepcopy(FIXTURES['assembly'])
    payload['round'] = 2
    response = client.post('/api/assembly', json=payload)
    assert response.status_code == 200
    result = s.AssemblyTurnResponse.model_validate(response.json())
    assert result.outcome == 'sense_acord'
    assert result.resolution.resolved is False
    assert len(result.messages) == 3

def test_chronicle_has_three_distinct_supplied_voices():
    result = client.post('/api/chronicle', json=FIXTURES['chronicle']).json()
    assert len({voice['protagonistId'] for voice in result['voices']}) == 3

def test_chronicle_requires_enough_protagonists_for_three_voices():
    payload = deepcopy(FIXTURES['chronicle'])
    payload['protagonists'] = payload['protagonists'][:2]
    assert client.post('/api/chronicle', json=payload).status_code == 422

def test_out_of_range_values_and_unknown_fields_are_rejected():
    payload = deepcopy(FIXTURES['reactions'])
    payload['protagonists'][0]['aiModifier'] = 16
    assert client.post('/api/reactions', json=payload).status_code == 422
    payload = deepcopy(FIXTURES['assembly'])
    payload['round'] = 3
    assert client.post('/api/assembly', json=payload).status_code == 422
    assert client.post('/api/feed', json={**FIXTURES['feed'], 'unexpected': True}).status_code == 422

def test_development_cors():
    response = client.options('/api/reactions', headers={'Origin':'http://localhost:5173', 'Access-Control-Request-Method':'POST'})
    assert response.status_code == 200
    assert response.headers['access-control-allow-origin'] == '*'
