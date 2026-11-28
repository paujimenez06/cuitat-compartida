# G2 — Fiestas de Lleida y preparativos (datos)

**Archivo:** crea `frontend/src/config/events.json` (nuevo). No toques ningún otro archivo.

## Qué hay que hacer
Un array JSON con **2 fiestas**: la **Festa Major de Lleida** (Sant Anastasi, alrededor del **11 de mayo**) y el **Aplec del Caragol** (un fin de semana de **finales de mayo**). Las fechas son aproximadas: añade `"datesApproximate": true`.

Durante la fiesta la ciudad cambia: más actividad, más ruido de noche, más suciedad, el comercio gana más y salen conflictos de convivencia. **Antes** de la fiesta, el jugador puede activar **preparativos**; cada uno tiene coste y **gana y pierde gente distinta**.

## Formato exacto
```json
{
  "id": "festa_major",
  "name": "Festa Major de Lleida",
  "description": "1–2 frases en catalán",
  "month": 5,
  "day": 10,
  "durationDays": 3,
  "datesApproximate": true,
  "effects": {
    "layers": [
      { "layer": "activity", "delta": 25, "periods": ["tarda", "nit"] },
      { "layer": "noise", "delta": 20, "periods": ["nit", "matinada"] },
      { "layer": "cleanliness", "delta": -15, "periods": ["mati", "tarda", "nit", "matinada"] }
    ],
    "commerceIncomeMultiplier": 1.5,
    "visitorsMultiplier": 2,
    "groupDeltas": { "joves": 6, "comerciants": 6, "gent_gran": -3 }
  },
  "conflictHints": ["Text curt en català d'un possible conflicte durant la festa"],
  "preparations": [
    {
      "id": "neteja_reforcada",
      "name": "Neteja reforçada",
      "description": "1 frase en catalán",
      "cost": 400,
      "effects": {
        "layers": [{ "layer": "cleanliness", "delta": 15, "periods": ["mati", "tarda", "nit", "matinada"] }],
        "groupDeltas": { "gent_gran": 3, "families": 2, "comerciants": 2 }
      }
    }
  ]
}
```
- `layer` solo `noise`, `light`, `activity`, `cleanliness`, `accessibility`. `periods` solo `mati`, `tarda`, `nit`, `matinada`.
- `groupDeltas`: claves solo entre `joves`, `gent_gran`, `families`, `comerciants`, `dones_nit`, `mobilitat_reduida`, `nouvinguts`, `estudiants`. Valores entre −8 y +8.
- Los efectos de las layers son **para toda la ciudad** (no llevan radio).

## Preparativos (4 por fiesta, con ids distintos en cada fiesta)
1. **Neteja reforçada** — más limpieza; contenta a gent gran, families y comerciants.
2. **Punt lila de festes** — más seguridad percibida de noche: `light` +10 de noche y `dones_nit` +6; algún colectivo puede notar más control.
3. **Bus nocturn especial** — mejor movilidad de noche (`accessibility`); estudiants y joves ganan; cuesta más.
4. **Horari de concerts fins a les 2 h** (Festa Major) / **Zona d'oci acotada** (Aplec) — menos ruido de madrugada: gent gran gana, joves pierden un poco.

**Costes** entre 200 y 900. Que **ningún preparativo** contente a todo el mundo: al menos uno sube y otro baja, o todos suben poco y cuestan.

`conflictHints`: 2–3 ideas cortas por fiesta (ruido de madrugada en la plaza, aceras ocupadas por puestos, basura después de la fiesta…), sin culpar a ningún colectivo.

## Criterios de aceptación
- [ ] JSON válido con 2 fiestas, cada una con 4 preparativos.
- [ ] Ids en minúsculas con guion bajo, sin acentos.
- [ ] Catalán correcto; ningún colectivo es "el problema".

## Informe
- Creat `frontend/src/config/events.json` amb les 2 festes (`festa_major` i `aplec_del_caragol`), cadascuna amb `datesApproximate: true`, efectes globals de capes, multiplicadors de comerç/visitants, `conflictHints` sense estereotips i 4 preparatius amb ids únics.
- Validat el JSON amb `node -e "JSON.parse(require('fs').readFileSync('src/config/events.json','utf8')); console.log('ok')"` → `ok`.
- Tots els preparatius tenen costos entre 250 i 850 i compromisos reals entre col·lectius.
