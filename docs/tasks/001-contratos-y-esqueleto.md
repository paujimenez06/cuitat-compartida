# Tarea 001 — Contratos y esqueleto del proyecto

**Estado:** En revisión (Claude)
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
- [x] `cd frontend && npm install && npm run build` sin errores.
- [x] `cd frontend && npm test` pasa.
- [x] `npm run dev` muestra la escena con el plano y el texto "Ciutat Compartida".
- [x] `cd backend && pip install -r requirements.txt && pytest` pasa.
- [x] `uvicorn app.main:app` arranca y `GET /api/health` devuelve `{"ok": true}`.
- [x] `contracts.ts` cubre todos los grupos de la tabla B y `schemas.py` refleja los tipos de la API de IA.
- [x] No hay ninguna clave de API en el repositorio.
- [x] Cada carpeta nueva tiene su `README.md`.

---

## Informe de Codex

Implementación terminada en `task/001-contratos-y-esqueleto`, lista para revisión del supervisor. Commit de la tarea en su rama, sin integración en `main`.

### Qué se ha hecho
- Frontend Vite + TypeScript estricto + Three.js, plano verde y título en catalán, contenedores `#stage` y `#ui`, versiones exactas y lockfile.
- Contratos de todos los grupos de B y bus tipado con `on`, `off`, `emit` y desuscripción; ninguna lógica de motor o simulación.
- Configuración con 28 entradas (21 elementos del GDD + 3 calles + carril bici + 3 zonas), 8 políticas, 8 colectivos con los pesos pedidos, 8 protagonistas, 6 conflictos de 4 opciones y 5 hitos. No se ha creado `map.json`.
- Backend FastAPI, CORS de desarrollo, ajustes desde `backend/.env`, modelos Pydantic espejo y 7 endpoints POST de respaldo. No se instancia ningún cliente de Anthropic.
- README en cada carpeta nueva, pruebas y fixtures HTTP que TypeScript comprueba mediante `satisfies`.

### Archivos creados o cambiados
- Creado: `.gitignore`.
- Creado: `backend/.env.example`.
- Creado: `backend/.python-version`.
- Creado: `backend/README.md`.
- Creado: `backend/app/README.md`.
- Creado: `backend/app/__init__.py`.
- Creado: `backend/app/demo/README.md`.
- Creado: `backend/app/main.py`.
- Creado: `backend/app/prompts/README.md`.
- Creado: `backend/app/prompts/_glossary.md`.
- Creado: `backend/app/prompts/_tone.md`.
- Creado: `backend/app/prompts/assembly.md`.
- Creado: `backend/app/prompts/chronicle.md`.
- Creado: `backend/app/prompts/director.md`.
- Creado: `backend/app/prompts/feed.md`.
- Creado: `backend/app/prompts/reactions.md`.
- Creado: `backend/app/prompts/resolve.md`.
- Creado: `backend/app/prompts/walk.md`.
- Creado: `backend/app/routes/README.md`.
- Creado: `backend/app/routes/__init__.py`.
- Creado: `backend/app/routes/assembly.py`.
- Creado: `backend/app/routes/chronicle.py`.
- Creado: `backend/app/routes/director.py`.
- Creado: `backend/app/routes/fallbacks.py`.
- Creado: `backend/app/routes/feed.py`.
- Creado: `backend/app/routes/reactions.py`.
- Creado: `backend/app/routes/walk.py`.
- Creado: `backend/app/schemas.py`.
- Creado: `backend/app/settings.py`.
- Creado: `backend/pytest.ini`.
- Creado: `backend/requirements.txt`.
- Creado: `backend/tests/README.md`.
- Creado: `backend/tests/__init__.py`.
- Creado: `backend/tests/export_wire_fixtures.py`.
- Creado: `backend/tests/requests.json`.
- Creado: `backend/tests/test_api.py`.
- Creado: `backend/tests/test_config.py`.
- Creado: `frontend/README.md`.
- Creado: `frontend/index.html`.
- Creado: `frontend/package-lock.json`.
- Creado: `frontend/package.json`.
- Creado: `frontend/public/README.md`.
- Creado: `frontend/public/assets/README.md`.
- Creado: `frontend/src/README.md`.
- Creado: `frontend/src/ai/README.md`.
- Creado: `frontend/src/citizens/README.md`.
- Creado: `frontend/src/config/README.md`.
- Creado: `frontend/src/config/balance.json`.
- Creado: `frontend/src/config/catalog.json`.
- Creado: `frontend/src/config/colectivos.json`.
- Creado: `frontend/src/config/config.test.ts`.
- Creado: `frontend/src/config/index.ts`.
- Creado: `frontend/src/config/milestones.json`.
- Creado: `frontend/src/config/policies.json`.
- Creado: `frontend/src/config/protagonists.json`.
- Creado: `frontend/src/config/scripted-conflicts.json`.
- Creado: `frontend/src/core/README.md`.
- Creado: `frontend/src/core/api-fixtures.ts`.
- Creado: `frontend/src/core/contracts.ts`.
- Creado: `frontend/src/core/events.test.ts`.
- Creado: `frontend/src/core/events.ts`.
- Creado: `frontend/src/engine/README.md`.
- Creado: `frontend/src/main.ts`.
- Creado: `frontend/src/render/README.md`.
- Creado: `frontend/src/sim/README.md`.
- Creado: `frontend/src/style.css`.
- Creado: `frontend/src/ui/README.md`.
- Creado: `frontend/src/vite-env.d.ts`.
- Creado: `frontend/tsconfig.json`.
- Modificado: `docs/tasks/001-contratos-y-esqueleto.md` (estado, criterios e informe; revisión del supervisor conservada).

### Comandos y resultados
- `git switch -c task/001-contratos-y-esqueleto`: rama creada desde un árbol limpio.
- `npm install`: correcto; versiones directas exactas y `package-lock.json`; 0 vulnerabilidades reportadas. Repetido en el repositorio con caché local y `--offline`.
- `npm run build`: correcto (`tsc --noEmit` y Vite); incluye comprobación de los fixtures de las 7 peticiones y respuestas frente a los contratos TypeScript.
- `npm test`: 6 pruebas correctas (bus, datos, referencias y opciones de conflicto).
- `.venv/bin/pip install -r requirements.txt`: correcto con Python 3.11.18; `.venv/bin/pytest`: 27 pruebas correctas (salud, 7 rutas, esquemas, validación de datos JSON, CORS, entradas inválidas y asamblea final).
- `.venv/bin/python -m tests.export_wire_fixtures`: correcto; regenera fixtures desde las respuestas reales del TestClient.
- `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`: arranca. Verificación visual en navegador: plano verde, fondo azul y título «Ciutat Compartida».
- `uvicorn app.main:app --host 127.0.0.1 --port 8000`: arranca; `curl --fail --silent http://127.0.0.1:8000/api/health` devuelve `{"ok":true}`.
- Los checks visual y HTTP se hicieron sobre la copia temporal verificada; los archivos se copiaron byte a byte al repositorio y se repitieron instalación, compilación y ambos conjuntos de tests allí.
- `git add .gitignore frontend backend docs/tasks/001-contratos-y-esqueleto.md` y `git commit -m "scaffold: add shared contracts and fallback APIs"`: trabajo guardado en la rama de la tarea.
- `git diff --check`: correcto. Revisión de patrones de claves y `.gitignore`: sin claves reales; `.env`, dependencias y cachés excluidos.
- Las restricciones de escritura/red/puertos del chat requirieron aprobación de los comandos correspondientes; no se cambiaron permisos del sistema.

### Decisiones
- Claves en inglés (`period`, `periods`, `groupIds`, `byGroup`) y valores/nombres visibles en catalán. Se conservan los nombres de tipos y listas expresamente pedidos (`Franja`, `ColectivoId`, `COLECTIVOS`). Las categorías son claves inglesas con etiquetas catalanas en `CATALOG_CATEGORY_LABELS`.
- Objetivos de impactos y ámbitos de políticas usan uniones discriminadas. Campos anulables explícitos (`null`), día 0 lunes, ocupación y progreso 0–1, felicidad/capas 0–100 y modificadores IA ±15. `AssemblyRequest/Response` son alias de los contratos por turno. El transporte streaming queda para la tarea de IA.
- Los esquemas Python también cubren tipos compartidos alcanzados por las peticiones; prohíben campos desconocidos y limitan puntuaciones y modificadores. El balance solicita al menos 3 protagonistas para devolver 3 voces.
- El GDD no fija tasas, magnitudes de capas ni varias cifras de políticas. Valores provisionales documentados en `frontend/src/config/README.md`: residente .02/s, comercio .5/s, calle .01/casilla/s, línea de bus .2/s, multas 20/min; los demás costes e ingresos explícitos respetan el GDD. Los costes por elemento tienen una única fuente en `catalog.json`; constantes globales en `balance.json`.
- Descanso/sombra/confort se representan mediante las 6 capas existentes; no se añaden capas al GDD. Coordenadas y destinos de protagonistas provisionales hasta la tarea del mapa. Desbloqueos incrementales por hito. Las políticas incluyen días/franjas y el escenario marca ingresos solo durante eventos, sin ejecutarlos aún.
- Respaldo conservador: no considera resuelta una propuesta sin interpretación; las asambleas finales quedan sin acuerdo. El motor posterior aplicará los efectos. No se han implementado llamadas reales, streaming, UI del juego, rutas urbanas ni simulación.
- Dependencia adicional `uvicorn` justificada por el comando de arranque exigido. `uv` se usó solo como herramienta temporal para obtener Python 3.11; no se añadió como dependencia del proyecto. El intérprete se conserva dentro de `backend/.venv/runtime` (ignorado) para que el entorno no dependa de /tmp.

### Límites y dudas
- Vite avisa de un bundle de ~526 kB por Three.js (~130 kB gzip). La compilación termina correctamente; optimización fuera de esta tarea.
- No hay validación en un móvil físico ni llamadas IA, que no pertenecen al alcance. El supervisor debe confirmar el balance provisional y las coordenadas al integrar el mapa.

## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`.**

Comprobado por el supervisor:
- `npm ci`, `npm run build` (tsc + Vite) y `npm test` (6 tests): correctos. Solo el aviso de tamaño del bundle por Three.js (aceptable por ahora).
- `pytest` (27 tests) con Python 3.11.18: correcto.
- Sin claves en el repo; `.env`, `.venv`, `node_modules` y `dist` ignorados.
- `contracts.ts` cubre todos los grupos de la tabla B, con uniones discriminadas y `source` en cada respuesta de IA. `events.ts` es simple y seguro ante (des)suscripciones durante el emit.
- Textos en catalán correctos y perfiles alineados con las reglas de representación del GDD.

Notas para las siguientes tareas (no bloquean):
1. `ViewAdapter` necesitará más métodos en la tarea de render: agentes visibles (`citizens`), iconos de incidencias, enfocar la cámara en una celda y luz continua según `dayProgress`. Los añadirá el integrador.
2. Terminología: los conflictos dicen "punt lila" y el GDD "punto violeta". Fijar un único término en `_glossary.md` (propuesta: **punt lila**).
3. Casas y destinos de los protagonistas son provisionales hasta que exista `map.json`.
4. Valores provisionales de balance documentados en `config/README.md`: se ajustarán al jugar.

