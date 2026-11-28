Run `pytest` from backend/. The autouse fixture replaces the app gateway with
keyless settings and blocks socket connections, independently of any local .env.
`test_api.py` covers HTTP wire contracts and input rejection; `test_config.py`
checks shared config files. `test_gateway.py` injects a fake async Anthropic client
for model routing, validation/retry/timeout, clamping, representation, TTL/LRU cache,
demo matching and recording, incremental SSE and resets, and prompt examples.
`requests.json` supplies complete requests for tests and documented curl examples.
`measure_assembly.py` measures no-network streaming overhead with 20 fake-client
and 20 fallback turns: `python -m tests.measure_assembly`. It is not API latency.
`export_wire_fixtures.py` is an existing integration helper that writes frontend
contracts; do not run it as part of this backend-only task.
