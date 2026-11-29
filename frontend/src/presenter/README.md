# presenter/: presentation mode

Tools for presenting the game to an audience. They only switch on through the URL (`?presenta`, `?tutorial`, and always in the private `?lleida` demo). The normal game is unchanged.

| File | What it does |
|---|---|
| `script.ts` | No DOM. It holds the 13 tutorial steps (Catalan text, which part of the screen each one points at, and "Prova-ho" buttons), the presenter keys (P, U, B, M, C, I, N, O) and `seedDemoIncidents`. That function adds a few spread-out incidents so Lo Marraco can come on stage. |
| `index.ts` | `connectPresenter(host)` draws the 🎤 panel and the tutorial: a spotlight on the element being explained plus a card next to it. It owns the arrow, PageDown/PageUp, Enter, Space and Esc keys while the tutorial is open. |
| `presenter.css` | Styles. The panel sits beneath the game's sheets so it never hides their buttons. |
| `presenter.test.ts` | Tests for the triggers, the incidents, the keys (none of them clash with the game or camera shortcuts) and the tutorial script. |

The Lleida moments go through `connectLleida(...).demo` (`src/lleida/index.ts`), which uses the same rules as a normal game. Guide for the team: `docs/presentacio/README.md`.

Test with `npx vitest run src/presenter`.
