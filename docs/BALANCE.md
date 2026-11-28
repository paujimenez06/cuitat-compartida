# Pasada de balance (supervisor)

Medido con la partida inicial (50 habitantes, 81 calles, 6 farolas). Objetivo: que el pueblo gane dinero, que ningún indicador salga a 0 y que se pueda llegar a Vila.

| Valor | Antes | Ahora | Dónde |
|---|---|---|---|
| Impuesto por residente | 0,02 €/s | **0,03 €/s** | `config/balance.json` |
| Mantenimiento de calle | 0,01 €/s·casilla | **0,006** | `config/balance.json` |
| Farola: mantenimiento / luz / radio | 0,1 / 25 / 2 | **0,06 / 40 / 3** | `config/catalog.json` |
| Capas base (ruido / luz / actividad) | 0 / 0 / 0 | **5 / 12 / 12** | `engine/layers.ts` (`BASE_LAYERS`) |
| Edificios habitados | solo el comercio emitía | residencial: luz de noche y actividad de día; trabajo: actividad; comercio: también luz | `catalog.json` + `layers.ts` |
| Peso del empleo en la demanda R | 50 | **25** | `sim/constants.ts` |
| Proporción de trabajadores | 0,5 | **0,35** | `sim/constants.ts` |
| Empleos por comercio / trabajo | 3 / 8 | **4 / 12** | `sim/constants.ts` |
| Umbral de crecimiento | 55 | **50** | `sim/constants.ts` |
| Empuje inicial del poble | R ≥ 60 hasta 50 hab. | **R ≥ 58 hasta 200 hab.** | `sim/constants.ts`, `sim/demand.ts` |

**Nuevo:** progresión de hitos (`engine/milestones.ts`), que no existía. Población + equilibrio (ningún colectivo por debajo del mínimo del hito); añade los protagonistas del hito y avisa en el juego.

**Resultado (partida inicial):**

| | Antes | Ahora |
|---|---|---|
| Dinero | +9 €/min de día, 0 de noche | **+78 de día, +69 de noche** |
| Coste | 91–100 | **41–44** |
| Seguretat percebuda | 1 | **22** (margen para que las farolas se noten) |
| Activitat / Ús de l'espai públic | 0 / 1 | **12 / 13** |
| Llegar a Vila (200 hab.) | imposible | **~2 min reales a ×4** pintando zona residencial |

Después de Vila la ciudad solo crece si se crea empleo (zonas de trabajo y comercio), como en Skylines.
