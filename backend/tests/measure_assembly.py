"""Reproducible no-network streaming overhead benchmark, not Claude latency.

Run from backend: python -m tests.measure_assembly
"""
import asyncio
import json
from statistics import median
from time import perf_counter
from app.ai.gateway import Gateway
from app.settings import Settings
from tests.test_gateway import FakeClient, request_for, text_response

async def measure():
    for mode in ('fake-ai', 'fallback'):
        first, total = [], []
        for _ in range(20):
            settings = Settings(anthropic_api_key='test-credential' if mode=='fake-ai' else '')
            gateway = Gateway(settings,client=FakeClient(text_response('assembly')))
            started = perf_counter()
            first_at = None
            async for event, payload in gateway.stream_assembly(request_for('assembly')):
                if event == 'message' and first_at is None:
                    first_at = perf_counter()
                if event == 'final':
                    assert payload.source == ('ai' if mode=='fake-ai' else 'fallback')
            first.append((first_at-started)*1000)
            total.append((perf_counter()-started)*1000)
        print(json.dumps({'mode':mode, 'runs':20,
            'first_message_p50_ms':round(median(first),3),
            'first_message_p95_ms':round(sorted(first)[18],3),
            'complete_p50_ms':round(median(total),3),
            'complete_p95_ms':round(sorted(total)[18],3)}))

if __name__ == '__main__':
    asyncio.run(measure())
