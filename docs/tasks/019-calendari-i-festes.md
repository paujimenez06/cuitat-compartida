# Tarea 019 — Calendario y fiestas de Lleida

**Estado:** Integrada (Claude)
**Módulos:** core (contratos), engine (`calendar.ts`, `layers.ts`, `satisfaction.ts`, `economy.ts`, `index.ts`), citizens (presupuesto de agentes), config (`events.json` de Gemini G2 + `center`/`radius`, `balance.json` → `calendar`), ai (`director.ts`, `fallbacks.ts`), ui (`GameUI.ts`), app, backend (`schemas.py`, `prompts/director.md`).

## Qué hace
- **Fecha real:** el día 0 es el lunes 1 de mayo; el reloj muestra "Dimarts, 9 de maig · Matí". 1 día = 4 min a ×1 (sin cambios).
- **Fiestas** (`events.json`): Festa Major (10–12 de mayo) y Aplec del Caragol (24–26 de mayo). Mientras duran: más actividad, ruido de noche y suciedad alrededor de su centro (plaza / ribera), comercio ×1,5 (Aplec ×1,4), el escenario cobra, más agentes en la calle (×2, siempre con el tope de 150) y deltas de grupo (ganan joves y comerciants, pierden gent gran…).
- **Preparativos:** la semana antes se pueden contratar (neteja reforçada, punt lila, bus nocturn, horari de concerts…). Se pagan al momento y actúan durante la fiesta, con ganadores ▲ y perdedores ▼ visibles. Se olvidan al acabar.
- **Chip de fiesta** en la barra superior ("🎉 Festa Major en 7 dies" / "dia 1 de 3"); al tocarlo, ficha con descripción, preparativos y **"Avançar fins a la festa"**. También en el panel de la demo.
- **Conflicto de fiesta:** la primera noche, la IA escribe un conflicto con `focus: "festa: …"` y las pistas de Gemini; respaldo local "Nit de Festa Major…". Sus opciones compran preparativos (`ConflictOption.preparationId`), asamblea o no hacer nada.
- Si un conflicto abierto para el avance, se avisa: "S’ha aturat per un conflicte obert…".

## Criterios
- [x] `npm run build`, `npm test` (237) y `pytest` (82) pasan; tests en `engine/calendar.test.ts`.
- [x] Navegador (`?demo`): chip, ficha de preparativos, contratar, avanzar hasta el 10 de mayo con la Festa Major activa. Sin errores de consola.

## Notas para la pasada final
- La demo empieza el 3 de mayo: la final la regenerará para empezar el 9 (2 días antes).
- En 7 días de juego el dinero sube a ~98.000 € y la población a ~1.900: la economía va demasiado holgada (ver también el impuesto de la 020).
