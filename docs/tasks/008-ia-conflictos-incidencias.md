# Tarea 008 — Cliente de IA, conflictos, incidencias y organización ciudadana

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-008` (worktree ya creado, rama `task/008-convivencia` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/ai/` (todo): cliente del backend y orquestación de la IA.
- `frontend/src/civic/` (nuevo): reglas de convivencia sin IA (aplicar efectos, incidencias, firmas, protestas, penalizaciones).
- `frontend/src/ui/ConflictCard.ts`, `frontend/src/ui/IncidentCard.ts`, `frontend/src/ui/PetitionCard.ts` (nuevos; **no** edites otros archivos de `ui/`, ni `ui/index.ts` ni `ui/README.md`).
- `frontend/src/engine/satisfaction.ts`: **solo** para sumar `state.groupModifiers` a la satisfacción de cada colectivo.
- `frontend/src/engine/economy.ts`: **solo** la función `getEconomy`, para aplicar `state.incomeModifiers`.
- `frontend/civic-preview.html` y `frontend/src/civic/preview.ts` (nuevos: página de prueba).

**No toques:** `core/`, `config/`, `render/`, `sim/`, `dev/`, `app.ts`, `main.ts`, el resto de `engine/` y `ui/`, backend. En paralelo trabajan la **004** (`sim/`) y la **006** (`app.ts`, `ui/`, `buyRoad`).

El integrador ya ha añadido a los contratos: `GameState.groupModifiers`, `GameState.incomeModifiers` y los eventos `feedPosted`, `petitionOpened`, `protestStarted`.

## Objetivo
Que la **convivencia funcione dentro del juego**: los vecinos reaccionan con IA a lo que construyes, el director crea conflictos a partir de la ciudad, el jugador los resuelve (con opciones o con su propia medida) y los efectos se aplican de forma distinta a cada colectivo. Además, incidencias cívicas, recogida de firmas y protestas. GDD: secciones 7.2, 10.3, 11 (todo) y 14 (regla de oro).

Todo se expone como módulos que reciben el `Engine` y el `EventBus`; **el integrador los conectará en `app.ts`** cuando se fusionen la 006 y esta tarea.

## A. Cliente del backend (`ai/client.ts`)
- Base URL: `import.meta.env.VITE_API_URL ?? 'http://localhost:8000'`.
- Una función por ruta (`reactions`, `director`, `resolve`, `assembly`, `assemblyStream` con SSE (`message`, `reset`, `final`), `feed`, `chronicle`, `walk`), tipadas con `contracts.ts`.
- Timeout de 10 s en el cliente. Si el backend no responde: **respaldo local** (`source: 'fallback'`): para el director, un conflicto de `scripted-conflicts.json` que encaje con la situación; para la resolución, efectos moderados según la opción; para reacciones y feed, ninguna respuesta (sin errores en pantalla).
- `ai/context.ts`: construye `CityContext` desde el motor: tiempo, hito, población, dinero, indicadores, felicidad, **muestras de capas en las zonas extremas** (las 10 casillas habitadas con más ruido, menos luz de noche y menos limpieza), últimas 10 decisiones y conflictos activos.

## B. Aplicar efectos (`civic/effects.ts`)
Regla de oro: la IA propone, el motor recorta y aplica.
- `applyImpacts(state, impacts, cause)`:
  - protagonista → añade un `MemoryEntry` (texto del recuerdo, `modifier = delta`, `causeId`); conserva los 10 recuerdos más recientes.
  - colectivo → `groupModifiers[id] += delta`.
  - Todo recortado a `balance.ai` (±15) por protagonista y por colectivo.
- `applyResolution(state, conflict, resolution)`: impactos + guarda en `resolvedConflicts` (las capas ya leen sus `layerEffects`) + `DecisionRecord` con los impactos (para el balance).
- `engine/satisfaction.ts`: suma `groupModifiers[id]` al objetivo de cada colectivo (recortado a 0–100). Test incluido.
- `engine/economy.ts` (`getEconomy`): multiplica los ingresos por los `incomeModifiers` vigentes y elimina los caducados. Test incluido.

## C. Reacciones (`ai/reactions.ts`)
- Escucha `constructionCompleted`, `constructionRemoved`, `roadDrawn`, `zonePainted`, `policyActivated`.
- Protagonista afectado si el cambio cae a ≤ (radio del ítem + 2) casillas de su casa o de sus `routine[].cell`.
- **Debounce** de `balance.ai.reactionsDebounceRealSeconds` (tiempo real) y **una sola llamada** con todos los afectados y sus `LayerChange` (capas antes/después en su casa).
- Aplica cada reacción como recuerdo (`memoryModifier`) y emite `reactionsReceived` (la UI pondrá los bocadillos).

## D. Director de conflictos (`ai/director.ts`)
- Usa `balance.conflicts.byMilestone`: máximo de conflictos activos e intervalo en **tiempo real**; en "poble" solo el conflicto guionizado del tutorial.
- **Primer conflicto garantizado para la demo**: la primera vez que llega la `nit`, si hay un elemento ruidoso (terraza o comercio) cerca de la casa de Montse, abre "Soroll a la plaça de nit" (IA o guionizado).
- **Precalentar**: durante la `tarda` pide al backend el siguiente conflicto y lo guarda; lo abre al llegar la noche o al cumplirse el intervalo. Así no hay espera en la demo.
- Abrir conflicto → `state.activeConflicts` + evento `conflictOpened` (el motor ya pausa el juego).
- Mientras siga activo: `groupModifiers` de los colectivos afectados baja `balance.conflicts.unresolvedPenaltyPerSeverityPerGameSecond × gravedad` por segundo de juego. Cuando no hay conflictos que afecten a un colectivo, su modificador vuelve poco a poco hacia 0 (0.02/s de juego; constante a anotar).
- `resolve(conflictId, optionId | customMeasure)`: llama a `/api/director/resolve`, aplica la resolución, cobra el `cost` de la opción, emite `conflictResolved` y, si la opción es `assembly`, emite `assemblyOpened` (la UI de la asamblea es la tarea 009). Si la opción es "No fer res", el conflicto sigue activo.

## E. Incidencias cívicas (`civic/incidents.ts`)
- En cada cambio de franja, probabilidad de cada tipo de GDD 7.2 según las capas y la franja (basura: ocio nocturno y limpieza baja; excrementos: sin `dog_park` cerca de viviendas; pintadas: poca luz y poca actividad; patinetes: actividad alta sin `scooter_parking`; gritos: comercio/ocio junto a viviendas de noche, más los fines de semana). Máximo 3 activas. Determinista con `state.randomSeed`.
- Al responder (`sanction`, `educate`, `infrastructure`, `ignore`), efectos distintos por colectivo con una tabla de constantes (anótala en el informe). `infrastructure` coloca el elemento adecuado junto a la incidencia con `engine.buyItem` si hay dinero. `ignore` baja la limpieza o la convivencia y la incidencia se acumula.
- Si se repite 3 veces el mismo tipo en la misma zona, se marca para que el director lo pueda convertir en conflicto (pásalo en el contexto).
- Textos **sin atribuir culpas a ningún colectivo** (GDD 7.2).

## F. Firmas y protestas (`civic/petitions.ts`)
GDD 11.6 con `balance.petitions` y `balance.protests`: colectivo por debajo del umbral durante X días → `Petition` (`petitionOpened`); atenderla → +10 al colectivo, ignorarla → −5 y después `Protest` que bloquea unas casillas de calle (`protestStarted`) durante el tiempo configurado.

## G. Feed (`ai/feed.ts`)
Cada `balance.ai.feedIntervalRealSeconds` (tiempo real) y tras cada resolución: `/api/feed` → evento `feedPosted`. Guarda los últimos 30 posts en memoria (no en la partida). Método `requestChronicle()` para el Balanç del mandat (lo usará otra tarea).

## H. Tarjetas de UI (`ui/ConflictCard.ts`, `IncidentCard.ts`, `PetitionCard.ts`)
HTML/CSS, catalán, móvil horizontal, `mount/update/destroy`, sin frameworks.
- **ConflictCard**: título, descripción, avatares de implicados, colectivos afectados, gravedad, botones de las opciones con su coste, campo **"Proposa la teva mesura"** y, tras resolver, el resumen con ▲▼ por colectivo y protagonista.
- **IncidentCard**: tipo con emoji, descripción y las 4 respuestas con su efecto esperado ▲▼.
- **PetitionCard**: colectivo, texto, firmas y botones "Atendre" / "Ignorar".
- Página `civic-preview.html` que monta las 3 tarjetas con datos de ejemplo.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests (con `fetch` simulado, sin backend): recorte ±15 de impactos; `groupModifiers` cambia la satisfacción del colectivo; `incomeModifiers` reduce y caduca; debounce de reacciones con una sola llamada para varios afectados; el director respeta máximo activo e intervalo, precalienta en la tarde y abre el conflicto de ruido la primera noche; penalización por conflicto sin resolver; respaldo local si el backend falla; incidencias deterministas y sus 4 respuestas; firma → protesta.
- [ ] Con el backend arrancado (sin clave, respuestas de respaldo), una prueba manual de extremo a extremo en `civic-preview.html` o en un test: abrir conflicto → resolver con medida propia → efectos aplicados.
- [ ] README de `ai/` y `civic/` explicando cada archivo y cómo conectarlo en `app.ts`.

---

## Informe de Codex
*(Rellenar al terminar. Incluye un apartado "Cómo conectarlo en app.ts" para el integrador.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
