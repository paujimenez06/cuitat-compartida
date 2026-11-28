# Tarea 001 — Contratos y esqueleto del proyecto

**Estado:** Pendiente
**Rama:** `task/001-contratos-y-esqueleto`
**Carpetas permitidas:** `frontend/` (todo), `backend/` (todo), `.gitignore` en la raíz.
**Excepción:** en esta tarea **sí** debes crear `frontend/src/core/` y `backend/app/schemas.py` (después ya no se tocan sin permiso).

## Objetivo
Que el proyecto arranque (frontend y backend) y que existan los **contratos** que usarán todos los módulos, para que después se pueda trabajar en paralelo. **No hay que programar la lógica del juego todavía.**

Lee antes `CLAUDE.md` y `docs/GDD.md` (secciones 4–13 y 17 sobre todo).

---

## A. Esqueleto del frontend (`frontend/`)
- Vite + TypeScript (`strict: true`) + **Three.js** (+ `@types/three`). Fija versiones exactas en `package.json`. Sin React ni otros frameworks.
- **Vitest** para tests.
- Scripts: `dev`, `build`, `test`.
- Carpetas de `CLAUDE.md`: `src/core`, `src/engine`, `src/sim`, `src/config`, `src/render`, `src/citizens`, `src/ui`, `src/ai`, `public/assets`. Cada una con un `README.md` corto (qué irá ahí).
- `index.html`: un contenedor a pantalla completa para el canvas (`#stage`) y otro superpuesto para la UI HTML (`#ui`). `lang="ca"`, viewport para móvil.
- `src/main.ts` mínimo: crea una escena Three.js con un plano verde y una cámara, y escribe "Ciutat Compartida" en `#ui`. Solo para comprobar que todo funciona.

## B. Contratos (`frontend/src/core/contracts.ts`)
Solo **tipos e interfaces** (más constantes de listas como `COLECTIVOS`), sin lógica. Identificadores y claves **en inglés**; los textos visibles serán catalán. Los ejemplos JSON del GDD son orientativos: **este archivo pasa a ser la fuente de verdad**.

Debe incluir, como mínimo:

| Grupo | Tipos |
|---|---|
| Básicos | `Cell {x,y}`, `Franja` (`'mati'|'tarda'|'nit'|'matinada'`), `Speed` (`0|1|2|4`), `ColectivoId` (los 8 de GDD 9.3: `joves`, `gent_gran`, `families`, `comerciants`, `dones_nit`, `mobilitat_reduida`, `nouvinguts`, `estudiants`), `LayerId` (`noise`, `light`, `activity`, `cleanliness`, `accessibility`, `traffic`), `NeedId` (`quiet`, `safety`, `activity`, `accessibility`, `cleanliness`, `mobility`) |
| Mapa | `TileType` (grass, water, road, bridge, hill, park, building, zone), `RoadType` (`carrer`, `avinguda`, `vianants`) + carril bici como flag, `MapData` (ancho, alto, tiles en orden fila a fila, calles iniciales, edificios iniciales, landmarks como la Seu Vella) |
| Construcción | `CatalogCategory` (Carrers, Zones, Serveis, Mobiliari, Transport, Polítiques), `CatalogItem` (id, nombre en catalán, categoría, coste, mantenimiento/s, ingresos/s, hito de desbloqueo, tamaño, radio, efectos por capa y franja, `requiresRoad`), `PlacedItem` (uid, itemId, celda) |
| Zonas | `ZoneType` (`residential`, `commercial`, `work`), `Building` (celda, zona, nivel de densidad, habitantes o empleos, ocupación, satisfacción) |
| Tiempo | `GameTime` (día, día de la semana, progreso del día 0–1, franja, velocidad) |
| Vecinos | `ColectivoProfile` (id, nombre, pesos por necesidad), `Protagonist` (GDD 10.1: id, nombre, edad, colectivos, casa, trabajo, rutina, necesidades, personalidad, relaciones, memoria, satisfacción, modificador IA acumulado), `MemoryEntry` |
| Felicidad | `HappinessSnapshot` (general, por colectivo, por protagonista), `IndicatorId` (los 9 de GDD 9.2), `CityIndicators` |
| Políticas | `Policy` (id, nombre, coste/min, desbloqueo, efectos), `ActivePolicy` (id, ámbito: ciudad o lista de celdas) |
| Convivencia | `Conflict`, `ConflictOption`, `Impact` (objetivo protagonista o colectivo, delta, recuerdo opcional), `LayerEffect` (capa, centro, radio, delta, franjas), `Resolution` (resumen, impactos, efectos de capa, titular opcional, ¿resuelto?), `CivicIncident` (tipo de GDD 7.2, celda, respuestas posibles), `IncidentResponse` (`sanction`, `educate`, `infrastructure`, `ignore`), `Petition`, `Protest` |
| Asamblea | `AssemblyStance` (`accepta`, `negocia`, `rebutja`), `AssemblyMessage`, `AssemblyOutcome` (`consens`, `majoria`, `sense_acord`), `AssemblyTurnRequest`, `AssemblyTurnResponse` |
| API de IA | Petición y respuesta para cada ruta: `Reactions`, `Director`, `Resolve`, `Assembly`, `Feed`, `Chronicle` (balance del mandato), `Walk` (marxa exploratòria). Cada respuesta incluye `source: 'ai' | 'fallback' | 'demo'` |
| Progresión | `Milestone` (id, habitantes, equilibrio mínimo, desbloqueos) |
| Partida | `GameState` (con `version: 1`): tiempo, dinero, calles, elementos, zonas y edificios, políticas activas, protagonistas, felicidad, conflictos activos y resueltos, incidencias, registro de decisiones (para el balance), semilla aleatoria |
| Vista | `ViewAdapter`: interfaz que implementará `render` (inicializar con `MapData`, pintar calles/elementos/edificios, franja día/noche, mapa de calor o `null`, previsualización de construcción, bocadillo sobre un protagonista, alerta en una celda, callback de celda tocada y de arrastre recto) |

## C. Bus de eventos (`frontend/src/core/events.ts`)
- Un emisor tipado pequeño (`on`, `off`, `emit`) sin dependencias.
- Un tipo `GameEvents` con, como mínimo: cambio de franja, tick de tiempo, cambio de velocidad, saltar a franja, herramienta seleccionada, construcción pedida / hecha / retirada, calle trazada, zona pintada, capa o perspectiva seleccionada, felicidad actualizada, reacciones recibidas, conflicto abierto / resuelto, asamblea abierta / cerrada, incidencia abierta / resuelta, política activada / desactivada, balance abierto, partida guardada / cargada.
- Test con Vitest: un evento emitido llega a su suscriptor y `off` funciona.

## D. Configuración inicial (`frontend/src/config/`)
Archivos JSON con los valores del GDD (y un `index.ts` que los exporte tipados con los contratos):
- `balance.json`: economía (sección 13), tiempo (sección 5), límites de IA (±15), conflictos por hito (sección 12), efectos de asamblea (11.3), firmas y protestas (11.6).
- `catalog.json`: todos los elementos de la sección 7 y los tipos de calle de 4.3.
- `policies.json`: las 8 políticas de 7.1.
- `colectivos.json`: los 8 colectivos con estos pesos iniciales:

| Colectivo | quiet | safety | activity | accessibility | cleanliness | mobility |
|---|---|---|---|---|---|---|
| joves | 0.3 | 0.4 | 0.9 | 0.3 | 0.4 | 0.5 |
| gent_gran | 0.9 | 0.6 | 0.4 | 0.8 | 0.7 | 0.5 |
| families | 0.7 | 0.7 | 0.5 | 0.6 | 0.8 | 0.6 |
| comerciants | 0.3 | 0.5 | 0.9 | 0.5 | 0.8 | 0.6 |
| dones_nit | 0.4 | 1.0 | 0.5 | 0.4 | 0.5 | 0.6 |
| mobilitat_reduida | 0.5 | 0.6 | 0.4 | 1.0 | 0.6 | 0.8 |
| nouvinguts | 0.5 | 0.6 | 0.6 | 0.5 | 0.5 | 0.6 |
| estudiants | 0.4 | 0.6 | 0.8 | 0.3 | 0.4 | 0.7 |

- `protagonists.json`: los 8 protagonistas de 10.1 (personalidad en catalán, respetando las reglas de representación).
- `scripted-conflicts.json`: los 6 conflictos guionizados de 11.2, en catalán, con 4 opciones cada uno (una de ellas "Convocar una assemblea veïnal" y otra "No fer res").
- `milestones.json`: los 5 hitos de la sección 12.
- **No** hace falta `map.json` todavía (será otra tarea).

Test con Vitest: los ids del catálogo son únicos, cada colectivo de un protagonista existe, cada conflicto tiene 4 opciones.

## E. Esqueleto del backend (`backend/`)
- Python 3.11, FastAPI, Pydantic v2, `anthropic`, `python-dotenv`, `pytest`, `httpx`. `requirements.txt` con versiones fijadas.
- `app/main.py`: app FastAPI, CORS abierto en desarrollo, `GET /api/health` → `{"ok": true}`.
- `app/settings.py`: lee `backend/.env` (`ANTHROPIC_API_KEY`, `MODEL_FAST=claude-haiku-5-5`, `MODEL_SMART=claude-sonnet-5-5`, `DEMO_MODE=false`). `backend/.env.example` con las claves vacías.
- `app/schemas.py`: modelos Pydantic **espejo** de los tipos de la API de IA de `contracts.ts` (mismos nombres de campos).
- `app/routes/`: las 7 rutas de `CLAUDE.md` (`/api/reactions`, `/api/director`, `/api/director/resolve`, `/api/assembly`, `/api/feed`, `/api/chronicle`, `/api/walk`). En esta tarea **no llaman a la IA**: devuelven una respuesta de respaldo válida (`source: "fallback"`), por ejemplo un conflicto guionizado.
- `app/prompts/`: un archivo vacío con un comentario por rol + `_tone.md` y `_glossary.md` vacíos (se rellenarán en otra tarea).
- `app/demo/`: carpeta vacía con `README.md`.
- Tests con pytest: `/api/health` responde, y cada ruta devuelve un JSON que valida contra su esquema.

## F. Raíz
- `.gitignore`: `node_modules`, `dist`, `.env`, `__pycache__`, `.venv`, `.pytest_cache`, `.DS_Store`.

---

## Fuera de esta tarea
Lógica del motor, render 3D real, UI del juego, llamadas reales a la IA, `map.json`.

## Criterios de aceptación
- [ ] `cd frontend && npm install && npm run build` sin errores.
- [ ] `cd frontend && npm test` pasa.
- [ ] `npm run dev` muestra la escena con el plano y el texto "Ciutat Compartida".
- [ ] `cd backend && pip install -r requirements.txt && pytest` pasa.
- [ ] `uvicorn app.main:app` arranca y `GET /api/health` devuelve `{"ok": true}`.
- [ ] `contracts.ts` cubre todos los grupos de la tabla B y `schemas.py` refleja los tipos de la API de IA.
- [ ] No hay ninguna clave de API en el repositorio.
- [ ] Cada carpeta nueva tiene su `README.md`.

---

## Informe de Codex
*(Rellenar al terminar: archivos, comandos y resultados, decisiones, dudas.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
