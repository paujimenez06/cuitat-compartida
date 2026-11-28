# Ciutat Compartida — narrative API

Python 3.11, FastAPI, Pydantic and the official asynchronous Anthropic SDK.
The engine owns game state; this service only proposes bounded narrative effects.

## Start

From `backend/`:

```sh
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Set `ANTHROPIC_API_KEY` only in `backend/.env`, which is ignored by git. Leave it
empty to run entirely with local fallbacks. The key is never sent to the browser,
logged or stored in demo recordings. `/docs` describes all request/response models.
Restart the server after changing `.env`.

| Setting | Default | Meaning |
| --- | --- | --- |
| `MODEL_FAST` | `claude-haiku-5-5` | Reactions and feed |
| `MODEL_SMART` | `claude-sonnet-5-5` | Director, resolve, assembly, chronicle, walk |
| `DEMO_MODE` | `false` | Replay recordings without API access |
| `RECORD_DEMO` | `false` | Record valid, real AI responses |
| `CACHE_TTL_SECONDS` | `60` | In-memory response lifetime; `0` disables caching |
| `CACHE_MAX_ENTRIES` | `256` | Per-process cache capacity |

Each API attempt has an 8-second wall-clock deadline, including stream consumption.
Invalid JSON, schema or representation output gets one retry with its validation
error. Timeout, API failure or missing key returns a deterministic local response.
SDK network retries are disabled. Two invalid attempts may take up to 16 seconds.
All routes preserve the existing wire schemas and return `source: ai`, `demo`
or `fallback`; cached AI results retain `source: ai`.

## Try every route

These commands use the complete valid requests in `tests/requests.json`.
Run from `backend/` with the server started:

```sh
request_body() {
  python -c 'import json,sys; print(json.dumps(json.load(open("tests/requests.json"))[sys.argv[1]]))' "$1"
}
curl -sS http://localhost:8000/api/health
request_body reactions | curl -sS http://localhost:8000/api/reactions -H 'Content-Type: application/json' --data-binary @-
request_body director | curl -sS http://localhost:8000/api/director -H 'Content-Type: application/json' --data-binary @-
request_body resolve | curl -sS http://localhost:8000/api/director/resolve -H 'Content-Type: application/json' --data-binary @-
request_body assembly | curl -sS http://localhost:8000/api/assembly -H 'Content-Type: application/json' --data-binary @-
request_body feed | curl -sS http://localhost:8000/api/feed -H 'Content-Type: application/json' --data-binary @-
request_body chronicle | curl -sS http://localhost:8000/api/chronicle -H 'Content-Type: application/json' --data-binary @-
request_body walk | curl -sS http://localhost:8000/api/walk -H 'Content-Type: application/json' --data-binary @-
request_body assembly | curl -sSN http://localhost:8000/api/assembly/stream -H 'Content-Type: application/json' --data-binary @-
```

For a free measure, set `customMeasure` on the resolve request and `optionId` to
null. Assembly accepts `proposal` and up to two negotiation rounds (`round` 0–2).

## Streaming contract

`POST /api/assembly/stream` uses one Claude stream for all protagonists per
attempt. SSE `message` events carry an individually validated `AssemblyMessage`
as soon as its JSON object is complete. `final` carries the entire validated
`AssemblyTurnResponse`, including source, proposals, outcome and resolution.

If a later part fails validation or times out, a `reset` event asks the client to
clear provisional messages from that attempt. It is followed by a retry or
fallback messages and a final response. Apply game effects only from `final`.
The normal `/api/assembly` continues returning one JSON response. Demo, cache
and fallback also emit one event per message followed by `final`.

## Record and replay a demo

1. With a real key, set `RECORD_DEMO=true` and `DEMO_MODE=false`, then restart.
2. Play the intended sequence or run the curl examples. Valid real responses are
   saved atomically under `app/demo/<role>/<request-hash>.json` (`resolve` is its
   own role). Fallbacks and cached responses are not recorded as new AI calls.
3. Review the recorded Catalan and representation before presenting. Recordings
   contain response text and stable selectors, which can include the player's
   proposal. They contain neither credentials nor full protagonist/context data.
4. Set `DEMO_MODE=true`, restart, and replay without a key or network connection.
   Demo takes priority over recording and cache and never constructs the API client.

Lookup prefers a normalized full-request hash, then identical stable selectors
(conflict, option/free measure, round/proposal, protagonists, change/trigger or
period), then the greatest number of matching selectors within the same role.
Ties use filename order. Every candidate is validated against the current request:
unavailable voices or locations are skipped. If no compatible recording exists,
the existing fallback is returned with `source: fallback`. Demo misses never call
Claude. No real recordings are bundled until a key is available to record them.

## Files and verification

- `app/ai/gateway.py`: model selection, JSON prompts, timeout/retry, cache, metrics.
- `app/ai/validation.py`: bounds, voices, vote consistency and spatial/catalog checks.
- `app/ai/representation_patterns.json`: editable patterns for group blame and
  territorial stigma. This is a targeted heuristic; human review remains needed.
- `app/ai/demo.py`: normalized hashes, route-specific matching and atomic recordings.
- `app/ai/streaming.py`: incremental complete-message extraction.
- `app/prompts/`: Catalan role instructions, two examples per role, common tone/glossary.
- `app/routes/`: seven JSON endpoints, assembly SSE and existing deterministic fallbacks.
- `app/schemas.py`: shared wire contracts, unchanged.
- `app/settings.py`: `.env` loading independent of the working directory.
- `tests/`: offline API, gateway, replay, representation, streaming and contract tests.

```sh
pytest
python -m tests.measure_assembly
```

Tests inject fake Anthropic clients, disable socket connections and isolate local
credentials. The benchmark measures fake-client and fallback streaming overhead;
it does not establish production Claude latency. Targets for a real assembly are
first message <3 seconds and complete turn <5 seconds. Gateway INFO logs include
model, source, latency, first-message latency, retry count and cache status without
request/response content or credentials.
