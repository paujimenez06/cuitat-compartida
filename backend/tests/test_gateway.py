import asyncio
from copy import deepcopy
import json
import logging
from pathlib import Path
import re
from types import SimpleNamespace

import anthropic
import pytest
from fastapi.testclient import TestClient
from app import schemas as s
from app.ai import demo
from app.ai.gateway import Gateway, PROMPTS, SCHEMAS
from app.ai.streaming import MessageParser
from app.ai.validation import NarrativeError, check_representation, validate
from app.main import app
from app.routes import fallbacks
from app.settings import Settings, load_settings
from tests.test_api import CASES, FIXTURES

class FakeClient:
    def __init__(self, *results):
        self.results = list(results)
        self.calls = []
        self.messages = self
        self.closed = False

    async def create(self, **kwargs):
        self.calls.append(('create', kwargs))
        result = self.results.pop(0)
        if isinstance(result, BaseException):
            raise result
        if callable(result):
            result = await result()
        return SimpleNamespace(content=[SimpleNamespace(type='text', text=result)])

    def stream(self, **kwargs):
        self.calls.append(('stream', kwargs))
        result = self.results.pop(0)
        return FakeStream(result)

    async def close(self):
        self.closed = True

class FakeStream:
    def __init__(self, result):
        self.result = result

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    @property
    def text_stream(self):
        async def chunks():
            if isinstance(self.result, BaseException):
                raise self.result
            if hasattr(self.result, '__aiter__'):
                async for text in self.result:
                    yield text
            else:
                # Deliberately split in the middle of keys, strings and escapes.
                for offset in range(0, len(self.result), 17):
                    await asyncio.sleep(0)
                    yield self.result[offset:offset+17]
        return chunks()


def request_for(role):
    model = next(request for name, _, request, _ in CASES if name == role)
    return model.model_validate(deepcopy(FIXTURES[role]))


def response_for(role, request=None):
    request = request or request_for(role)
    return getattr(fallbacks, role)(request).model_dump(mode='json')


def text_response(role, request=None):
    return json.dumps(response_for(role, request), ensure_ascii=False)


def gateway(client, **options):
    return Gateway(Settings(anthropic_api_key='test-credential', **options), client=client)


def run(awaitable):
    return asyncio.run(awaitable)

@pytest.mark.parametrize('name,path,request_schema,response_schema', CASES)
def test_all_routes_generate_ai_and_choose_model(name, path, request_schema, response_schema):
    client = FakeClient(text_response(name))
    app.state.gateway = gateway(client, model_fast='fast', model_smart='smart')
    response = TestClient(app).post(path, json=FIXTURES[name])
    assert response.status_code == 200
    assert response_schema.model_validate(response.json()).source == 'ai'
    assert len(client.calls) == 1
    args = client.calls[0][1]
    assert args['model'] == ('fast' if name in {'reactions', 'feed'} else 'smart')
    assert (PROMPTS/'_tone.md').read_text() in args['system']
    assert (PROMPTS/'_glossary.md').read_text() in args['system']
    assert json.loads(args['messages'][0]['content']) == FIXTURES[name]

@pytest.mark.parametrize('bad', ['not JSON', '{}'])
def test_invalid_json_or_schema_retries_once_then_succeeds(bad):
    client = FakeClient(bad, text_response('reactions'))
    assert run(gateway(client).generate('reactions', request_for('reactions'))).source == 'ai'
    assert len(client.calls) == 2
    assert 'Error de validació' in client.calls[1][1]['messages'][-1]['content']


def test_two_invalid_outputs_fall_back_and_are_not_cached():
    client = FakeClient('bad', '{}', text_response('reactions'))
    gw = gateway(client)
    assert run(gw.generate('reactions', request_for('reactions'))).source == 'fallback'
    assert not gw.cache
    assert run(gw.generate('reactions', request_for('reactions'))).source == 'ai'
    assert len(client.calls) == 3


def test_timeout_deadline_falls_back_without_retry(monkeypatch):
    import app.ai.gateway as module
    monkeypatch.setattr(module, 'CALL_TIMEOUT_SECONDS', .01)
    async def slow():
        await asyncio.sleep(1)
    client = FakeClient(slow)
    assert run(gateway(client).generate('reactions', request_for('reactions'))).source == 'fallback'
    assert len(client.calls) == 1


def test_api_error_falls_back_without_retry():
    client = FakeClient(anthropic.APIConnectionError(request=None))
    assert run(gateway(client).generate('feed', request_for('feed'))).source == 'fallback'
    assert len(client.calls) == 1


def test_no_key_never_constructs_client():
    client = FakeClient()
    assert run(Gateway(Settings(), client=client).generate('reactions', request_for('reactions'))).source == 'fallback'
    assert client.calls == []


def test_default_sdk_has_no_hidden_retries(monkeypatch):
    import app.ai.gateway as module
    seen = {}
    def factory(**kwargs):
        seen.update(kwargs)
        return FakeClient(text_response('reactions'))
    monkeypatch.setattr(module, 'AsyncAnthropic', factory)
    result = run(Gateway(Settings(anthropic_api_key='test-credential')).generate('reactions', request_for('reactions')))
    assert result.source == 'ai'
    assert seen['timeout'] == 8 and seen['max_retries'] == 0

@pytest.mark.parametrize('delta,expected', [(200,15),(-90,-15)])
def test_reaction_and_resolution_modifiers_are_clamped(delta, expected):
    raw = response_for('reactions')
    raw['reactions'][0]['memoryModifier'] = delta
    result = run(gateway(FakeClient(json.dumps(raw))).generate('reactions', request_for('reactions')))
    assert result.reactions[0].memoryModifier == expected
    raw = response_for('resolve')
    raw['resolution']['impacts'] = [{'target':{'kind':'protagonist','id':'montse'},'delta':delta,'memory':None},
                                    {'target':{'kind':'colectivo','id':'joves'},'delta':delta,'memory':None}]
    result = run(gateway(FakeClient(json.dumps(raw))).generate('resolve', request_for('resolve')))
    assert [impact.delta for impact in result.resolution.impacts] == [expected,expected]

@pytest.mark.parametrize('severity,expected', [(90,3),(-5,1)])
def test_director_severity_is_clamped(severity, expected):
    raw = response_for('director')
    raw['conflict']['severity'] = severity
    result = run(gateway(FakeClient(json.dumps(raw))).generate('director', request_for('director')))
    assert result.conflict.severity == expected


def test_text_lengths_are_bounded():
    raw = response_for('reactions')
    raw['reactions'][0]['phrase'] = 'a' * 5000
    result = run(gateway(FakeClient(json.dumps(raw))).generate('reactions', request_for('reactions')))
    assert len(result.reactions[0].phrase) == 280

@pytest.mark.parametrize('text', ['Els joves embruten la plaça.', 'Els immigrants provoquen problemes.',
                                  'La culpa és dels joves.', 'La Mariola és un barri conflictiu.'])
def test_representation_patterns_reject_stereotypes(text):
    with pytest.raises(NarrativeError):
        check_representation(text)


def test_representation_failure_retries_and_checks_text_before_truncation():
    raw = response_for('reactions')
    raw['reactions'][0]['phrase'] = 'a' * 300 + ' Els joves embruten la plaça.'
    client = FakeClient(json.dumps(raw), text_response('reactions'))
    assert run(gateway(client).generate('reactions', request_for('reactions'))).source == 'ai'
    assert len(client.calls) == 2
    assert 'col·lectiu' in client.calls[1][1]['messages'][-1]['content']


def test_cache_normalization_expiry_and_bounded_size():
    client = FakeClient(*[text_response('reactions')]*4)
    now = [100.]
    gw = gateway(client, cache_ttl_seconds=10, cache_max_entries=1)
    gw.clock = lambda: now[0]
    req = request_for('reactions')
    assert run(gw.generate('reactions', req)).source == 'ai'
    reordered = s.ReactionsRequest.model_validate(dict(reversed(list(req.model_dump().items()))))
    result = run(gw.generate('reactions', reordered))
    assert len(client.calls) == 1
    result.reactions.clear()
    assert run(gw.generate('reactions', req)).reactions  # Cache returns independent objects.
    now[0] = 111.
    run(gw.generate('reactions', req))
    assert len(client.calls) == 2
    changed = req.model_copy(update={'change': 'Un canvi diferent'})
    run(gw.generate('reactions', changed))
    assert len(gw.cache) == 1
    run(gw.generate('reactions', req))
    assert len(client.calls) == 4


def test_record_and_demo_exact_stable_and_nearest_route(tmp_path):
    req = request_for('reactions')
    client = FakeClient(text_response('reactions'))
    gw = gateway(client, record_demo=True, demo_path=tmp_path)
    run(gw.generate('reactions', req))
    files = list((tmp_path/'reactions').glob('*.json'))
    assert len(files) == 1
    assert 'test-credential' not in files[0].read_text()
    assert 'personality' not in files[0].read_text()
    offline = Gateway(Settings(demo_mode=True, demo_path=tmp_path), client=FakeClient())
    assert run(offline.generate('reactions', req)).source == 'demo'
    changed = req.model_copy(update={'time':req.time.model_copy(update={'day':3})})
    assert run(offline.generate('reactions', changed)).source == 'demo'
    changed = req.model_copy(update={'change':'Un altre canvi'})
    assert run(offline.generate('reactions', changed)).source == 'demo'
    assert run(offline.generate('feed', request_for('feed'))).source == 'fallback'
    assert not offline.client.calls


def test_demo_prefers_exact_over_nearest_and_validates_recordings(tmp_path):
    req = request_for('reactions')
    other = req.model_copy(update={'change':'Una altra decisió'})
    near = fallbacks.reactions(other)
    exact = fallbacks.reactions(req)
    exact.reactions[0].phrase = 'Coincidència exacta'
    demo.record(tmp_path, 'reactions', other, near)
    demo.record(tmp_path, 'reactions', req, exact)
    offline = Gateway(Settings(demo_mode=True, demo_path=tmp_path))
    assert run(offline.generate('reactions',req)).reactions[0].phrase == 'Coincidència exacta'
    path = tmp_path/'reactions'/f'{demo.request_key(req)}.json'
    path.write_text('{broken')
    assert run(offline.generate('reactions',req)).source == 'demo'
    other_path = tmp_path/'reactions'/f'{demo.request_key(other)}.json'
    record = json.loads(other_path.read_text())
    record['response']['reactions'][0]['phrase'] = 'Els joves embruten.'
    other_path.write_text(json.dumps(record))
    assert run(offline.generate('reactions',req)).source == 'fallback'


def test_record_failure_does_not_discard_ai_result(tmp_path, monkeypatch):
    def fail(*args):
        raise OSError('read-only')
    monkeypatch.setattr(demo,'record',fail)
    result = run(gateway(FakeClient(text_response('feed')),record_demo=True,demo_path=tmp_path).generate('feed',request_for('feed')))
    assert result.source == 'ai'


def test_logs_include_metrics_without_credentials_or_content(caplog):
    with caplog.at_level(logging.INFO):
        run(gateway(FakeClient('bad',text_response('reactions'))).generate('reactions',request_for('reactions')))
    assert 'latency_ms=' in caplog.text and 'retries=1' in caplog.text
    assert 'source=ai' in caplog.text and 'model=' in caplog.text
    assert 'test-credential' not in caplog.text
    assert request_for('reactions').protagonists[0].personality not in caplog.text


def test_duplicate_impacts_and_unknown_voices_are_rejected():
    req = request_for('resolve')
    raw = response_for('resolve')
    impact = {'target':{'kind':'protagonist','id':'montse'},'delta':15,'memory':None}
    raw['resolution']['impacts'] = [impact,impact]
    with pytest.raises(NarrativeError):
        validate(raw, s.ResolveResponse, req, 'resolve')
    raw = response_for('chronicle')
    raw['voices'][1]['protagonistId'] = raw['voices'][0]['protagonistId']
    with pytest.raises(NarrativeError):
        validate(raw,s.ChronicleResponse,request_for('chronicle'),'chronicle')


def test_walk_rejects_outside_route_and_unknown_catalog_items():
    raw = response_for('walk')
    raw['points'] = [{'cell':{'x':999,'y':999},'feeling':'unsafe','reason':'Fosc','proposalItemId':'streetlight'}]
    with pytest.raises(NarrativeError):
        validate(raw,s.WalkResponse,request_for('walk'),'walk')
    raw['points'][0]['cell'] = request_for('walk').route[0].cell.model_dump()
    raw['points'][0]['proposalItemId'] = 'invented'
    with pytest.raises(NarrativeError):
        validate(raw,s.WalkResponse,request_for('walk'),'walk')


def test_assembly_stream_emits_sse_messages_and_validated_final():
    client = FakeClient(text_response('assembly'))
    app.state.gateway = gateway(client)
    response = TestClient(app).post('/api/assembly/stream', json=FIXTURES['assembly'])
    assert response.headers['content-type'].startswith('text/event-stream')
    events = parse_sse(response.text)
    assert [event for event,_ in events] == ['message']*3 + ['final']
    final = s.AssemblyTurnResponse.model_validate(events[-1][1])
    assert final.source == 'ai'
    assert [s.AssemblyMessage.model_validate(data) for _,data in events[:-1]] == final.messages
    assert len(client.calls) == 1 and client.calls[0][0] == 'stream'


def parse_sse(text):
    return [(frame.splitlines()[0].removeprefix('event: '),
             json.loads(frame.splitlines()[1].removeprefix('data: ')))
            for frame in text.strip().split('\n\n')]


def test_first_stream_message_arrives_before_remaining_response(caplog):
    async def scenario():
        raw = text_response('assembly')
        cut = raw.index('},')+1
        release = asyncio.Event()
        async def delayed_chunks():
            yield raw[:cut]
            await release.wait()
            yield raw[cut:]
        client = FakeClient(delayed_chunks())
        stream = gateway(client).stream_assembly(request_for('assembly'))
        first_event, message = await asyncio.wait_for(anext(stream), .5)
        assert first_event == 'message'
        assert message.protagonistId == 'montse'
        assert not release.is_set()
        release.set()
        remaining = [entry async for entry in stream]
        assert remaining[-1][0] == 'final'
        assert len(client.calls) == 1
    with caplog.at_level(logging.INFO):
        run(scenario())
    assert 'first_message_ms=' in caplog.text


def test_stream_retry_resets_partial_messages_before_fallback():
    req = request_for('assembly')
    bad = text_response('assembly').replace('"proposals":', '"unknownField":')
    async def scenario():
        client = FakeClient(bad,bad)
        events = [entry async for entry in gateway(client).stream_assembly(req)]
        assert [e for e,_ in events].count('reset') == 2
        assert events[-1][1].source == 'fallback'
        assert len(client.calls) == 2
    run(scenario())


def test_stream_timeout_after_partial_message_resets_and_falls_back(monkeypatch):
    import app.ai.gateway as module
    monkeypatch.setattr(module,'CALL_TIMEOUT_SECONDS',.01)
    async def scenario():
        raw = text_response('assembly')
        async def slow():
            yield raw[:raw.index('},')+1]
            await asyncio.sleep(1)
        events = [entry async for entry in gateway(FakeClient(slow())).stream_assembly(request_for('assembly'))]
        assert events[0][0] == 'message'
        assert events[1][0] == 'reset'
        assert events[-1][1].source == 'fallback'
    run(scenario())


def test_stream_rejects_stereotype_before_emitting_it():
    raw = response_for('assembly')
    raw['messages'][0]['text'] = 'Els joves embruten la plaça.'
    async def scenario():
        events = [entry async for entry in gateway(FakeClient(json.dumps(raw),text_response('assembly'))).stream_assembly(request_for('assembly'))]
        assert len([entry for entry in events if entry[0] == 'message']) == 3
        assert events[-1][1].source == 'ai'
        assert all('embruten' not in getattr(payload,'text','') for _,payload in events)
    run(scenario())

@pytest.mark.parametrize('mode', ['fallback','demo','cache'])
def test_stream_local_sources_always_emit_message_events_and_final(tmp_path,mode):
    req = request_for('assembly')
    if mode == 'demo':
        demo.record(tmp_path,'assembly',req,fallbacks.assembly(req))
    client = FakeClient(text_response('assembly'))
    if mode == 'cache':
        gw = gateway(client)
        run(gw.generate('assembly',req))
    else:
        gw = Gateway(Settings(demo_mode=mode=='demo',demo_path=tmp_path), client=client)
    async def collect():
        return [entry async for entry in gw.stream_assembly(req)]
    events = run(collect())
    assert [e for e,_ in events] == ['message']*3+['final']
    assert events[-1][1].source == {'fallback':'fallback','demo':'demo','cache':'ai'}[mode]
    assert len(client.calls) == (1 if mode=='cache' else 0)


def test_parser_handles_brackets_escapes_and_partial_unicode():
    value = {'protagonistId':'montse','text':'Una "veu" amb ] i } i \n un fanal','stance':'negocia'}
    raw = json.dumps({'messages':[value,value], 'proposals':[]},ensure_ascii=False)
    parser = MessageParser()
    messages=[]
    for character in raw:
        messages.extend(parser.feed(character))
    assert messages == [value,value]

@pytest.mark.parametrize('role', list(SCHEMAS))
def test_prompt_examples_match_schema_and_context(role):
    text=(PROMPTS/f'{role}.md').read_text()
    examples=re.findall(r'```json\n(.*?)\n```',text,re.DOTALL)
    assert 2 <= len(examples) <= 3
    for example in examples:
        result=validate(json.loads(example),SCHEMAS[role],request_for(role),role)
        assert result.source == 'ai'
    assert 'punt lila' in (PROMPTS/'_glossary.md').read_text()


def test_settings_demo_recording_cache_and_secret_repr(monkeypatch):
    for key,value in {'ANTHROPIC_API_KEY':'test-credential','DEMO_MODE':'true','RECORD_DEMO':'yes',
                      'CACHE_TTL_SECONDS':'3','CACHE_MAX_ENTRIES':'8'}.items():
        monkeypatch.setenv(key,value)
    config=load_settings()
    assert config.demo_mode and config.record_demo
    assert config.cache_ttl_seconds == 3 and config.cache_max_entries == 8
    assert 'test-credential' not in repr(config)


@pytest.mark.parametrize('outcome', ['consens','majoria'])
def test_assembly_cannot_claim_an_agreement_without_support(outcome):
    req = request_for('assembly').model_copy(update={'round':2})
    raw = response_for('assembly',req)
    raw['outcome'] = outcome
    raw['resolution']['resolved'] = True
    with pytest.raises(NarrativeError):
        validate(raw,s.AssemblyTurnResponse,req,'assembly')


def test_only_valid_real_responses_are_recorded(tmp_path):
    gw=gateway(FakeClient('invalid','invalid'), record_demo=True,demo_path=tmp_path)
    assert run(gw.generate('feed',request_for('feed'))).source == 'fallback'
    assert list(tmp_path.rglob('*.json')) == []
    offline=Gateway(Settings(demo_mode=True,record_demo=True,demo_path=tmp_path),client=FakeClient())
    assert run(offline.generate('feed',request_for('feed'))).source == 'fallback'
    assert not offline.client.calls


def test_zero_ttl_disables_cache():
    client=FakeClient(text_response('feed'),text_response('feed'))
    gw=gateway(client,cache_ttl_seconds=0)
    run(gw.generate('feed',request_for('feed')))
    run(gw.generate('feed',request_for('feed')))
    assert len(client.calls) == 2 and not gw.cache


def test_stream_retries_once_and_then_returns_ai():
    async def scenario():
        client=FakeClient('invalid',text_response('assembly'))
        events=[entry async for entry in gateway(client).stream_assembly(request_for('assembly'))]
        assert events[-1][1].source == 'ai'
        assert len(client.calls) == 2
        assert [event for event,_ in events] == ['message']*3+['final']
    run(scenario())



def test_parser_streams_messages_even_after_other_top_level_fields():
    message={'protagonistId':'montse','text':'Una veu','stance':None}
    parser=MessageParser()
    prefix='{"source":"ai","messages":['+json.dumps(message)
    assert parser.feed(prefix) == [message]
    assert parser.feed('],"proposals":[]}') == []


def test_parser_does_not_confuse_nested_messages_with_assembly_messages():
    message={'protagonistId':'montse','text':'Una veu','stance':None}
    parser=MessageParser()
    raw=json.dumps({'other':{'messages':[{'text':'Un fragment intern'}]},'messages':[message]})
    assert parser.feed(raw) == [message]
