Real validated AI responses are recorded here when RECORD_DEMO=true. Each role
(reactions, director, resolve, assembly, feed, chronicle, walk) gets its own folder
and one JSON file per normalized request hash. Records have version, route, key,
selectors and response fields. Never put credentials or full requests here.

DEMO_MODE=true disables API access, checks exact hashes then stable selectors
then nearest compatible same-role recordings, and validates them against the
current request. No compatible recording means source=fallback. See the backend
README for recording/review/replay commands. No real recordings are bundled yet.
