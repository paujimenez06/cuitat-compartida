Seven POST JSON endpoints delegate to the shared gateway: reactions, director,
director/resolve, assembly, feed, chronicle and walk. `assembly.py` also exposes
POST `/api/assembly/stream` with SSE `message`, optional `reset`, and `final` events.
`fallbacks.py` remains deterministic and does not apply game effects. The gateway
selects AI, cached AI, demo or fallback without changing any response model.
Run `pytest` from `backend/`; see `backend/README.md` for curl examples.
