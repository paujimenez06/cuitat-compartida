# Tarea 020 — Economía: valor del suelo, alquileres, salarios, riqueza e impuestos

**Estado:** Integrada (Claude)
**Módulos:** core (contratos), engine (`land.ts`, `economy.ts`, `index.ts`, `state.ts`), sim (`growth.ts`, `demand.ts`), config (`balance.json` → `land`, `policies.json`), ai (`director.ts`, `fallbacks.ts`), ui (`GameUI.ts`, `game.css`), app, backend (`schemas.py`, `prompts/director.md`).

## Objetivo
Que la ciudad tenga una economía que se entienda: dónde vale más vivir, quién puede pagarlo y qué pasa cuando sube.

## Qué hace
- **Valor del suelo** (0–100 por casilla, `engine/land.ts`): suman parques (casillas `park` y parques/fuentes/juegos), servicios, paradas de bus, el río, los monumentos y la cercanía a la Seu Vella; restan ruido, tráfico y suciedad.
- **Alquiler** por edificio = f(valor del suelo, nivel) × políticas. **Salarios** por tipo de empleo: comercio bajo, taller (treball nivel 1) medio, oficinas (nivel 2–3) alto; una escuela cerca los sube un 15 %.
- **Riqueza** de cada llar (baixa / mitjana / alta): al llegar, la que atrae el valor del suelo y que puede pagar el alquiler. Nunca depende del nombre de un barrio.
- **Impuestos por zona** (0–25 %, por defecto 10 %): tocar el dinero de la barra superior abre los deslizadores con previsión ▲▼ de ingresos y demanda R/C/T. Las llars con más renta pagan más.
- **Subir de nivel** (residencial): además de satisfacción y demanda, hace falta valor del suelo (40 para nivel 2, 60 para nivel 3), un servicio a ≤ 6 casillas y que las llars puedan pagar el alquiler nuevo. **Bajar**: un día entero con el valor por debajo del umbral − 10.
- **Desplazamiento**: cada mañana, las llars que no pueden pagar se van (30 % de los residentes), el edificio sube un nivel de riqueza y joves, estudiants y nouvinguts pierden 2 puntos. Con ≥ 6 llars en 2 días se abre el conflicto **"Els lloguers del barri"** (IA con `focus: "lloguers"`, respaldo local). Sus opciones activan políticas nuevas: *Habitatge assequible*, *Limitar els lloguers*, *Ajuts al lloguer* (o asamblea).
- **Capas nuevas** "Valor del sòl" y "Riquesa" en *Capes*. **Ficha de edificio**: valor del suelo, alquiler, ingresos de la llar, renta y "Què li falta per pujar de nivell".

## Contratos nuevos (`core/contracts.ts`)
`Wealth`, `EconomyLayerId`, `MapLayerId`, `Building.wealth?`, `GameState.taxes?`, `GameState.displacements?`, `Policy.economy?`, `ConflictOption.policyId?`, `DirectorRequest.focus?`, `BalanceConfig.land` (`LandBalance`). Eventos: `taxesChanged`, `householdsDisplaced`; `layerSelected` acepta `MapLayerId`. Espejo en `backend/app/schemas.py` (los opcionales nuevos se omiten del JSON si faltan).

## Criterios de aceptación
- [x] `npm run build`, `npm test` (229) y `pytest` (82) pasan.
- [x] Tests en `engine/land.test.ts`: parques y servicios suben el valor; alquiler con valor, nivel y política; riqueza según el valor; desplazamiento con evento y penalización; impuestos cambian ingresos y demanda y se acotan.
- [x] Probado en el navegador (`?demo`): deslizadores con previsión, capa de valor del suelo, ficha de edificio.

## Informe (Claude)
Todo lo anterior hecho. Notas para la pasada final de balance: subir el impuesto residencial de 10 a 18 % da +1.180 €/min en la demo (mucho): conviene suavizarlo; el desplazamiento solo se ha probado con tests (en la demo todavía no se da porque el suelo no sube lo bastante).
