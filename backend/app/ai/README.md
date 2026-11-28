`gateway.py` owns the asynchronous Anthropic client and per-process TTL/LRU cache,
constructs all prompts and implements timeout, validation retry and local fallback.
`validation.py` checks representation before truncating text, bounds happiness and
severity, and checks identities, votes, positions and catalog suggestions.
`representation_patterns.json` contains editable case-insensitive regex patterns.
`demo.py` stores only valid real responses plus stable selectors; replay tries the
full-request hash, matching selectors, then nearest compatible same-role recording.
`streaming.py` extracts each complete object in the top-level messages array.
Test with `pytest` and `python -m tests.measure_assembly` from `backend/`.
