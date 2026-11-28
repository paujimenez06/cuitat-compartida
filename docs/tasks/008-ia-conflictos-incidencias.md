# Tarea 008 — Cliente de IA, conflictos, incidencias y organización ciudadana

**Estado:** Integrada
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
- [x] `npm run build` y `npm test` pasan.
- [x] Tests (con `fetch` simulado, sin backend): recorte ±15 de impactos; `groupModifiers` cambia la satisfacción del colectivo; `incomeModifiers` reduce y caduca; debounce de reacciones con una sola llamada para varios afectados; el director respeta máximo activo e intervalo, precalienta en la tarde y abre el conflicto de ruido la primera noche; penalización por conflicto sin resolver; respaldo local si el backend falla; incidencias deterministas y sus 4 respuestas; firma → protesta.
- [x] Con el backend arrancado (sin clave, respuestas de respaldo), una prueba manual de extremo a extremo en `civic-preview.html` o en un test: abrir conflicto → resolver con medida propia → efectos aplicados.
- [x] README de `ai/` y `civic/` explicando cada archivo y cómo conectarlo en `app.ts`.

---

## Informe de Codex

Implementada en `~/hackeps/cuitat-008`, rama existente `task/008-convivencia`, sin
cambiar de rama. Lista para revisión e integración; no se conecta todavía a `app.ts`
porque la tarea reserva ese archivo al integrador.

### Archivos

- `frontend/src/ai/`: `client.ts`, `validation.ts`, `fallbacks.ts`, `context.ts`,
  `reactions.ts`, `director.ts`, `feed.ts`, `index.ts`, `client.test.ts`,
  `orchestration.test.ts` y `README.md` actualizado.
- Nuevo `frontend/src/civic/`: `constants.ts`, `shared.ts`, `effects.ts`,
  `incidents.ts`, `petitions.ts`, `index.ts`, `cards.css`, `preview.ts`,
  `test-support.ts`, `effects.test.ts`, `civic.test.ts` y `README.md`.
- Nuevas `frontend/src/ui/ConflictCard.ts`, `IncidentCard.ts`, `PetitionCard.ts`
  y página `frontend/civic-preview.html`.
- `frontend/src/engine/satisfaction.ts`: exclusivamente sumar el modificador de
  cada colectivo al objetivo, con recorte 0–100.
- `frontend/src/engine/economy.ts`: exclusivamente `getEconomy`, multiplicación
  de ingresos y caducidad de modificadores en el mismo array del estado.
- Este informe y `docs/CONTRACT_REQUESTS.md`. Sin dependencias nuevas ni cambios
  en contratos, configuración, backend o los módulos reservados a otras tareas.

### Comprobaciones

- `npm run build`: correcto (TypeScript y Vite). Persiste el aviso del bundle
  principal superior a 500 kB; esta tarea no modifica el arranque de la aplicación.
- `npm test`: **113 pruebas correctas**, 10 archivos; 38 pruebas nuevas cubren
  cliente/validación/respaldo/SSE, efectos ±15, satisfacción y economía,
  debounce real, director y relojes, incidencias, firmas/protestas y feed.
- `npm test -- src/ai src/civic`: **38 correctas**. Fetch simulado, sin backend.
- Build adicional de la página aislada con la API de Vite:
  `node --input-type=module -e 'import {build} from "vite"; await build({build:{outDir:"/private/tmp/task008-preview-dist",rolldownOptions:{input:"civic-preview.html"}}})'`:
  correcto. La preview es una entrada de desarrollo adicional; no se modifica
  `vite.config.ts` para incluirla en el build principal.
- En `backend`, `ANTHROPIC_API_KEY='' DEMO_MODE=false RECORD_DEMO=false <venv>/bin/python -m pytest -q -p no:cacheprovider`:
  **82 correctas**, sin modificar backend; se reutilizó el entorno Python 3.11
  existente de `cuitat-compartida/backend/.venv`.
- Prueba manual real: backend con esas variables en `127.0.0.1:8008` y preview
  Vite con `VITE_API_URL=http://127.0.0.1:8008` en `/civic-preview.html`.
  Abrir el conflicto → escribir «Acordar una hora de silenci a la plaça i reduir
  el soroll de nit.» → aplicar. `POST /api/director/resolve` devolvió 200,
  log `source=fallback`; conflictos activos 1→0 y seis impactos aplicados:
  Gent gran/Montse +4, Comerciants/Jordi −3, Joves/Pau −2. La tarjeta muestra
  el resumen y las flechas. Sin errores ni avisos de consola.
- Vista horizontal 844×390: contenido de 844 px, sin desbordamiento horizontal;
  tarjetas en columna con scroll vertical y controles de al menos 44 px.

### Decisiones y balance

- Plazo de cliente 10 s, como pide esta tarea (prevalece sobre los 8 s generales
  de `CLAUDE.md`); un reintento de JSON inválido comparte el mismo plazo.
  SSE valida mensajes y resultado, borra provisionales con `reset`, cancela la
  lectura y acepta un único `final`. Los reintentos de generación los hace backend.
- El backend sin clave devuelve una resolución vacía. Si viene explícitamente
  como `fallback`, el cliente la sustituye por reglas locales moderadas, conservando
  esa fuente. No se presenta como interpretación libre de IA. El respaldo de
  reacciones/feed es vacío y silencioso.
- Recuerdos: últimos diez, efecto real recortado ±15, sin duplicarlo en
  `aiModifier`. Colectivos: acumulado ±15. Capas: deltas ±15 y radio máximo 8.
  Los efectos cívicos usan el registro existente de resoluciones para que las
  capas los lean sin tocar contratos ni `layers.ts`.
- El contexto usa extremos habitados: diez de más ruido, diez de menos limpieza
  y diez de menos luz de noche, deduplicados; las repeticiones aparecen como
  `incidentEscalation` en las diez decisiones recientes.
- Director: intervalos y máximos de balance en tiempo real; precalienta en tarda;
  primera noche con terraza/comercio cerca de Montse abre el tutorial sin esperar
  la red. Penalización de balance por gravedad y segundo de juego. Recuperación
  hacia cero **0,02/s** cuando no hay conflicto que afecte al colectivo. El reloj
  se vacía antes de abrir/resolver y al cambiar de franja, evitando penalizaciones
  retroactivas y la doble multiplicación por velocidad.
- `conflictResolved` libera la pausa de decisión incluso para ignorar, con
  `resolution.resolved=false` y conflicto aún activo. Asamblea libera esa pausa
  y abre la de `assemblyOpened`, sin inventar una resolución negociada.

Tabla de respuestas, constantes en `civic/constants.ts`:

| Respuesta | Efectos por colectivo |
| --- | --- |
| Sancionar | Joves −3, Nouvinguts −2, Comerciants +2 |
| Educar | Joves +2, Famílies +1, Nouvinguts +2 |
| Infraestructura | Mobilitat reduïda +3, Famílies +2, Dones de nit +1 |
| Ignorar | Famílies −2, Gent gran −2, Comerciants −1 |

- Educación: 40 € una vez, una franja para resolver. Infraestructura: papelera,
  pipicán, farola, aparcamiento de patinetes o centro cívico según tipo; valida
  desbloqueo, fondos, terreno, tamaño, ocupación y acceso antes de `engine.buyItem`.
  Resolver limpia +6; ignorar ensucia −3; para gritos baja ruido −5 o lo sube +3.
  Radio 2, efectos en todas las franjas.
- Incidencias: máximo tres; zonas 4×4, escalado a la tercera repetición. El generador
  usa `randomSeed`, riesgo limitado a 0,85 y capas/franja; las fórmulas y todos los
  pesos se detallan en `civic/README.md`. Se permiten repeticiones aun con tres activas.
- Firmas del 60 % del grupo, mínimo una; una petición pendiente por colectivo.
  Umbral/duración y +10/−5 salen de balance. Espera una franja, protesta de tres
  calles conectadas, duración de balance (0,5 franja). Se liberan al caducar.
  Estas constantes adicionales están documentadas porque `config/` queda fuera
  de alcance. No se atribuyen conductas a colectivos en los textos.
- Feed cada 30 s reales y tras resolución, máximo 30 posts en memoria, crónica
  disponible mediante `requestChronicle()`.

### Cómo conectarlo en app.ts

1. `const civic = createConvivencia(engine, engine.bus)` desde `./civic` una sola vez.
   Los servicios se suscriben solos: **no** llamar `tick()` en el bucle de la app.
2. Montar las tres tarjetas. Sus constructores reciben callbacks a
   `civic.director.resolve(id, choice)`, `civic.incidents.respond(id, response)` y
   `civic.petitions.respond(id, action)`. Los README incluyen ejemplos completos.
3. `conflictOpened` actualiza conflicto y protagonistas; la tarjeta muestra la
   resolución devuelta. Al consumir `conflictResolved`, comprobar `resolved` antes
   de quitar una alerta. `assemblyOpened` se entrega a la UI de la tarea 009.
4. `incidentOpened` actualiza la tarjeta y coste de infraestructura;
   `incidentResolved` permite marcar resuelta también la educación diferida.
   `petitionOpened` entrega un ID para buscar en `state.petitions`; pasar además
   `civic.petitions.wasIgnored(id)`. `reactionsReceived` alimenta bocadillos y
   `feedPosted` el feed; el balance llama `civic.feed.requestChronicle()`.
5. El consumidor de rutas/tráfico debe usar `civic.petitions.blockedCells()` y el
   de actividad comercial `civic.petitions.commerceBlocked(cell)`, respetando los
   flags de balance. La 008 registra/libera bloqueos, pero no edita `sim/` ni el
   impuesto comercial fuera de `getEconomy`. Esa conexión corresponde al integrador.
6. Al desmontar: desuscribir listeners de UI, `destroy()` de las tarjetas y
   `civic.dispose()`. No duplicar servicios construyéndolos además por separado.

### Límites y peticiones al integrador

- La validación/migración de guardados antiguos para los dos nuevos modificadores
  corresponde a `engine/save.ts`, fuera de alcance; petición registrada.
- Los plazos parciales de descontento y educación son temporales; cargar reinicia
  el descontento y deja abierta la incidencia educativa. Una petición pendiente
  vuelve a esperar una franja. Los efectos, decisiones, repeticiones y protestas
  creadas sí se guardan. Propuesta de extensión en `docs/CONTRACT_REQUESTS.md`.
- La conexión a `app.ts`, tráfico/comercio y la asamblea queda para las tareas
  reservadas; los módulos y la página aislada son utilizables ya. No se ha usado
  una clave ni se ha medido la latencia del modelo real, conforme al criterio sin clave.


## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`.**

Comprobado sobre la fusión con `main` (todas las tareas anteriores): `npm run build` correcto y **169 tests** correctos. Recorte ±15 riguroso (también al caer recuerdos antiguos), `groupModifiers` en la satisfacción e `incomeModifiers` en la economía, director con precalentado en la tarde y conflicto de ruido garantizado la primera noche, respaldo local sin backend, incidencias deterministas con 4 respuestas distintas por colectivo, firmas → protesta, feed y crónica. Prueba de extremo a extremo con medida propia: Montse/gent gran +4, Jordi/comerciants −3, Pau/joves −2.

Al integrar: conflicto solo en `docs/CONTRACT_REQUESTS.md` (dos tareas añadían texto); se han conservado ambas peticiones. La petición 1 de esta tarea (normalizar partidas antiguas sin `groupModifiers`/`incomeModifiers`) ya la resolvió el supervisor en la integración de la 010.

Pendiente para el integrador: conectar `createConvivencia` y las 3 tarjetas en `app.ts` (después de la 011), y la UI de asamblea (tarea 009).
