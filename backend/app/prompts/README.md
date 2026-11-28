Catalan system prompts: `_tone.md` and `_glossary.md` are prepended to every
role prompt by `ai/gateway.py`, followed by the exact response JSON schema.
Each role includes two illustrative wire-format examples; IDs and situations
must be adapted to the request. `assembly.md` requires `messages` as the first
key to allow incremental parsing. The glossary maps display names to stable
wire enums and catalog IDs, including `purple_point` / punt lila.
Run `pytest` from `backend/` to check composition and examples.
