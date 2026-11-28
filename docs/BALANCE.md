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

## Economía del suelo (tarea 020, `balance.json` → `land`)
- Valor del suelo = 35 + parques (18, radio 4) + servicios (10, r 5) + bus (8, r 4) + río (12, r 5) + monumentos (12, r 6) + Seu Vella (15, r 18) − 0,3·ruido − 0,2·tráfico − 0,6·(50 − limpieza). Cada tipo de fuente suma como máximo 1,5 × su bonus.
- Alquiler (índice) = (0,4 + 0,8·valor/100) · (1 + 0,1·(nivel − 1)) · políticas; 1 = 600 €/mes.
- Ingresos de la llar = índice de salarios de la ciudad × (0,8 / 1 / 1,5 según renta) × (1,15 con escuela) + ayudas. Pueden pagar si ingresos ≥ alquiler.
- Impuestos 0–25 % (10 % = ingresos originales); cada punto por encima resta 2,5 de demanda a su zona. Residencial ×0,8 / ×1 / ×1,4 según renta.
- Nivel 2 con valor ≥ 40, nivel 3 con ≥ 60; baja tras un día por debajo del umbral − 10.

## Pasada final (economía de la ciudad grande)
- **Problema:** con 850 habitantes la ciudad ganaba +2.100 €/min y en 8 días pasaba de 8.000 a 144.000 €: los costes no crecían con la ciudad.
- **Serveis municipals:** 0,028 €/s por habitante por encima de 100 (`economy.cityServicesPerResidentPerSecond`, `cityServicesFreeResidents`). El pueblo inicial no lo nota (+78 €/min).
- Impuesto comercial 0,5 → 0,3 €/s por local.
- **Impuestos:** solo el 40 % del cambio de tipo llega a los ingresos (`land.taxes.incomeElasticity`) y cada punto por encima del 10 % resta 0,5 de satisfacción a quien lo paga (residentes; comerciants el comercial) (`happinessPerPoint`). Al 18 %: +543 €/min, −4 de satisfacción y −20 de demanda.
- **Resultado en la demo:** +514 €/min al empezar; en 8 días, ~37.000 €; la Festa Major suma ~+40 % mientras dura.
- La Festa Major pasa al **11 de mayo** (Sant Anastasi); la demo empieza el 9.
