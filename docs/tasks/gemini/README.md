# Tareas para Gemini (Antigravity)

Tareas **pequeñas**: solo datos JSON o textos, en archivos nuevos o en un único archivo. Claude las revisa e integra.

**Carpeta de trabajo:** `~/hackeps/cuitat-gemini` (rama `task/gemini-datos`, ya creada). **No cambies de rama.** Haz las tareas **en orden**, una cada vez.

**Reglas comunes**
- Toca **solo** el archivo que indica cada tarea. No modifiques código TypeScript ni Python.
- Textos visibles en **catalán** correcto, cercano y sin estereotipos: ningún colectivo es "el problema" y ningún barrio real de Lleida se presenta como conflictivo o peligroso.
- El JSON tiene que ser válido. Al terminar cada tarea, comprueba:
  ```bash
  cd frontend && node -e "JSON.parse(require('fs').readFileSync('src/config/ARCHIVO.json','utf8')); console.log('ok')"
  ```
- Al terminar cada tarea, haz commit en la rama con un mensaje claro (por ejemplo, `config: add monuments data`) y escribe 3–5 líneas de resumen al final del archivo de la tarea, en "Informe".

| # | Tarea | Archivo | Estado |
|---|---|---|---|
| G1 | [Monumentos de Lleida](G1-monuments.md) | `frontend/src/config/monuments.json` (nuevo) | Integrada |
| G2 | [Fiestas de Lleida y preparativos](G2-festes.md) | `frontend/src/config/events.json` (nuevo) | Integrada |
| G3 | [Repaso del catalán de los conflictos guionizados](G3-catala-conflictes.md) | `frontend/src/config/scripted-conflicts.json` | Integrada |
| G4 | [Una interfaz bonita (solo CSS)](G4-interficie.md) | `ui/*.css`, `civic/cards.css`, `index.html` (fuentes) | Integrada |
| G5 | [Modelo propio del Castell de Gardeny](G5-castell-gardeny.md) | `render/landmarks.ts` (nuevo), `landmarkParts` de `render/terrain.ts` | Integrada |
| G6 | [Misiones de tutorial](G6-missions.md) | `frontend/src/config/missions.json` (nuevo) | Integrada |
| G7 | [Peatones, bicis, coches y buses](G7-vianants-i-vehicles.md) | `render/agents.ts` (nuevo), `agentParts` de `render/models.ts` | Pendiente |
| G8 | [El Segre y la ribera](G8-riu-i-ribera.md) | `render/river.ts` (nuevo), 1–2 líneas de `render/ThreeView.ts` | Pendiente |
| G9 | [Textos de respaldo de la IA y glosario](G9-textos-respatller-ia.md) | textos de `backend/app/routes/fallbacks.py`, `_glossary.md`, una corrección en `events.json` | Pendiente |
| G10 | [Repaso de los protagonistas](G10-protagonistes.md) | textos de `config/protagonists.json` | Pendiente |

**Excepción G4, G5, G7 y G8:** estas sí tocan código de presentación (CSS y un archivo de `render/`), solo en los archivos indicados. Prueba con `npm run dev -- --port 5190 --bypass-lock`, y `npm run build` + `npm test` antes de cada commit.

## Revisión (Claude)
- **G1:** 5 monumentos válidos. Ojo para la 016: `castell_gardeny` coincide con el landmark `gardeny` del mapa (decidir si es construible o solo landmark) y `pont_vell` es 1×1 en tierra, no un puente.
- **G2:** Festa Major (10–12 de mayo) y Aplec del Caragol (24–26 de mayo), aproximadas; cada preparativo tiene ganadores y perdedores. Lo usará la 019.
- **G3:** solo cambian textos; ids, costes y acciones intactos. Corregido «molestar als habitatges» → «molestar els habitatges».
