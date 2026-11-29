# lleida/: Lleida events, seasons and fog

This folder holds the local touches that make the city feel like Lleida. The rules are pure functions and are tested. `index.ts` only draws them and forwards clicks.

| File | What it does |
|---|---|
| `seasons.ts` | Works out the season from the calendar month (spring is March–May, and so on). `seasonTint(season)` recolours the foliage of every model: drier in summer, orange and brown in autumn, grey in winter. `GROUND_TINT` tints the ground texture. |
| `events.ts` | Holds the state (`state.lleida`, saved with the game) and the rules for each event, listed below the table. |
| `newspaper.ts` | Builds the front page of *El Pregó de Ponent* from the city's numbers. The headline is the most striking contrast, for example «L'alcaldia construeix 7 parcs, però segueix sense haver-hi cap centre mèdic». |
| `sound.ts` | Makes the "tic-tic" of the sound traffic light with Web Audio, so no audio files are needed. |
| `index.ts` | `connectLleida(host)` adds the HUD buttons (season chip, 📰 Diari, 🔊 sound), the big red 🐉 button, the fog alert, the newspaper and Aplec windows, the dragon, the snail rain and the ending screen. |
| `lleida.css` | Styles, matching the dark game skin. |
| `lleida.test.ts` | Tests for seasons, fog, Marraco, Aplec, newspaper and ending. |

Rules in `events.ts`:

- **Boira (fog):** every 2 minutes of game time there is a chance of fog: 25 % in winter, 12 % in autumn, 5 % in spring and never in summer. While it lasts, commerce earns 15 % less and every group loses 2 points. The player can respond in three ways:
  - Pay for street lamps (400 €). The fog thins at once and lifts within a few seconds.
  - Click «Bufar la boira» 20 times. The fog clears and the player earns an achievement.
  - Wait for it to pass.
- **Lo Marraco:** the button appears once there are 3 or more complaints (incidents, unanswered petitions or protests). The dragon crosses the screen and every open incident disappears. It then rests for 2 days. It never scares protests away: those have to be solved by talking.
- **Aplec del Caragol:** it starts once, when the city reaches 500 inhabitants. It brings in 3,000 €, and then the player decides:
  - Install 200 bins (1,200 €). Everyone gains 2 points and the player earns the «Caragol d'Or de la Paeria» achievement.
  - Ban the Aplec.
  - Do nothing.
- **Diari (newspaper):** a new front page every 3 days.
- **«Lleida t'estima»:** when coexistence reaches 90 % and the city has at least 200 inhabitants, the secret ending screen appears, once.

The new buildings are in `config/catalog.json`:

- **Semàfor sonor** (sound traffic light): it works like a normal traffic light and adds accessibility for blind people.
- **Rotonda** (roundabout): less traffic at the junction. Only one semàfor or rotonda fits on each junction.
- **Centre mèdic (CAP)** (medical centre).
- **Sala d'esdeveniments** (event hall).

Their 3D models are in `render/models.ts` and `render/monuments.ts`.

URL options for a demo:

- `?season=tardor` (or `primavera`, `estiu`, `hivern`) forces a season.
- `?boira` brings the fog in straight away.
- Example: `?demo&season=hivern&boira`.

The dragon and the snails only hide when Ajustos → Reduir moviment is turned on in the game. The OS setting alone does not hide them, the same rule used for traffic.

Test with `npx vitest run src/lleida`.

`adoptCity(state, population, forceAplec)` (29-11) runs when a city is opened, before anything reads `state.lleida`. A city that was already past 500 inhabitants (the jury demo, old saves) does not get the Aplec on load, and its first front page comes 3 days later instead of as a notice. `?aplec` forces the Aplec. In `?demo` there is no random fog (only `?boira`). `LleidaState` now lives in `core/contracts.ts` (`GameState.lleida`).
