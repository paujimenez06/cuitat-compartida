# G1 — Monumentos de Lleida (datos)

**Archivo:** crea `frontend/src/config/monuments.json` (nuevo). No toques ningún otro archivo.

## Qué hay que hacer
Un array JSON con **5 monumentos** desbloqueables. Cada uno sigue exactamente el formato de un elemento del catálogo (`catalog.json`), más dos campos: `landmark: true` y `description` (1–2 frases en catalán: qué es y por qué importa al barrio).

| id | name | Tamaño | Desbloqueo | Idea de efectos |
|---|---|---|---|---|
| `pont_vell` | Pont Vell | 1 × 1 | `ciutat_petita` | `activity` +10 radio 3; `accessibility` +10 radio 2 |
| `paeria` | La Paeria | 2 × 2 | `vila` | `activity` +12 radio 3 (mañana y tarde); `cleanliness` +5 radio 3 |
| `mercat_del_pla` | Mercat del Pla | 2 × 2 | `ciutat_petita` | `activity` +20 radio 3 (mañana); `noise` +8 radio 2 (mañana); `cleanliness` −6 radio 2; ingresos 3/s |
| `castell_gardeny` | Castell de Gardeny | 2 × 2 | `ciutat` | `activity` +15 radio 4 (mañana y tarde); `light` +15 radio 3 (noche) |
| `auditori` | Auditori Enric Granados | 3 × 2 | `ciutat` | `activity` +18 radio 3 (tarde y noche); `noise` +10 radio 3 (noche) |

## Formato exacto de cada elemento (ejemplo real del catálogo)
```json
{
  "id": "civic_center",
  "name": "Centre cívic",
  "category": "services",
  "cost": 1200,
  "maintenancePerSecond": 0.6,
  "incomePerSecond": 0,
  "unlockMilestone": "ciutat_petita",
  "size": { "width": 1, "height": 1 },
  "radius": 3,
  "effects": [
    { "layer": "activity", "delta": 15, "radius": 3, "periods": ["mati", "tarda", "nit", "matinada"] }
  ],
  "requiresRoad": true,
  "roadType": null,
  "bikeLane": false,
  "zoneType": null,
  "incomeDuringEventsOnly": false,
  "placement": "land"
}
```
- `category`: `"services"`. `placement`: `"land"`. `requiresRoad`: `true`.
- `periods` solo puede contener `"mati"`, `"tarda"`, `"nit"`, `"matinada"`. "Mañana" = `["mati"]`; "todo el día" = las cuatro.
- `layer` solo puede ser `noise`, `light`, `activity`, `cleanliness`, `accessibility`.
- **Costes** entre 2.000 y 6.000 (son caros). **Mantenimiento** entre 0,5 y 1,5 por segundo. `radius` = el mayor de sus efectos.
- `incomePerSecond`: 0 salvo el Mercat del Pla (3).

## Criterios de aceptación
- [ ] JSON válido con 5 elementos y todos los campos del ejemplo, más `landmark` y `description`.
- [ ] Ids exactamente como en la tabla.
- [ ] Descripciones en catalán correcto, sin inventar datos históricos dudosos (mejor general que inexacto).

## Informe
- Creat `frontend/src/config/monuments.json` amb els 5 monuments (`pont_vell`, `paeria`, `mercat_del_pla`, `castell_gardeny`, `auditori`) seguint l'esquema de `catalog.json` més `landmark: true` i `description` en català.
- Validat el JSON amb `node -e "JSON.parse(require('fs').readFileSync('src/config/monuments.json','utf8')); console.log('ok')"` → `ok`.
- Tots els costos (2500–5500), manteniments (0.5–1.4), radis màxims, franges i capes compleixen la taula de l'especificació.
