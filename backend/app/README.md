`main.py` registers health, development CORS, JSON/SSE routes and the shared async
gateway; its lifespan closes the Anthropic client. `settings.py` loads backend/.env.
`schemas.py` mirrors frontend wire contracts and is unchanged by the AI task.
`ai/` owns generation, validation, cache and demo replay; `prompts/` owns Catalan
instructions; `routes/fallbacks.py` remains the offline narrative source.
See `../README.md` for startup, environment settings, curl calls and verification.
