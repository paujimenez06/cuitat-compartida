# G6 — Misiones de tutorial (datos)

**Archivo:** crea `frontend/src/config/missions.json` (nuevo). No toques ningún otro archivo.

## Objetivo
Misiones cortas que enseñan a jugar sin un tutorial pesado (las mostrará la tarea 015). Cada una explica **una** mecánica y lleva a la siguiente. Tono cercano, en catalán, en segunda persona ("Traça…", "Pinta…").

## Formato
Un array JSON de **10–12 misiones**, en orden:
```json
{
  "id": "primer_carrer",
  "title": "El primer carrer",
  "text": "El poble necessita créixer. Traça un carrer nou cap al sud.",
  "hint": "Menú Carrers → Carrer, i arrossega sobre l'herba.",
  "goal": { "kind": "buildRoad", "count": 5 },
  "reward": 300,
  "unlockMilestone": "poble"
}
```
- `goal.kind` solo puede ser: `buildRoad` (casillas de calle), `paintZone` (con `target`: `residential` | `commercial` | `work`), `buildItem` (con `target`: id del catálogo, p. ej. `bench`, `school`, `small_park`, `bus_stop`), `reachPopulation` (`count`), `openLayer` (`target`: `noise`, `light`, `activity`, `cleanliness`, `accessibility`, `traffic`, `landValue`, `wealth`), `resolveConflict`, `activatePolicy` (`target`: id de `policies.json`), `setTaxes`, `createBusLine`, `talkToProtagonist` (`target`: id de `protagonists.json`).
- `count` es opcional (1 por defecto). `reward` en euros, entre 100 y 1500. `unlockMilestone`: `poble`, `vila` o `ciutat_petita` (consulta `milestones.json`).
- Los `target` tienen que existir de verdad en `catalog.json`, `policies.json` y `protagonists.json`.

## Recorrido sugerido
calle → zona residencial → comercial → treball → mirar la capa de soroll → banco o farola cerca de la plaza → hablar con Montse → resolver el primer conflicto → llegar a 200 habitantes → línea de bus → escuela → ajustar impuestos / mirar valor del sòl.
Al menos una misión que enseñe que **cada decisión tiene ganadores y perdedores** (por ejemplo: abrir la capa de soroll después de poner una terraza).

Valida con `node -e "JSON.parse(require('fs').readFileSync('src/config/missions.json','utf8')); console.log('ok')"` desde `frontend/`.

## Informe
- Creat `frontend/src/config/missions.json` amb 12 missions progressives de tutorial en català proper i en segona persona, des de traçar el primer carrer fins a ajustar impostos, incloent-hi la lliçó sobre guanyadors i perdedors (`capa_soroll` i `primer_conflicte`).
- Tots els `target` (`residential`, `commercial`, `work`, `bench`, `school`, `montse`, `noise`) i `unlockMilestone` (`poble`, `vila`) corresponen a elements reals de `catalog.json`, `protagonists.json` i `milestones.json`.
- Validat el JSON amb `node -e "JSON.parse(require('fs').readFileSync('src/config/missions.json','utf8')); console.log('ok')"` → `ok`, i passats `npm run build` i `npm test`.
