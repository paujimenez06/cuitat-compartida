# Tarea 009 — Asambleas vecinales

**Estado:** Integrada
**Carpeta de trabajo:** `~/hackeps/cuitat-009` (worktree ya creado, rama `task/009-asambleas` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/ai/assembly.ts` (nuevo) y su test; puedes añadir su export en `ai/index.ts` y una sección en `ai/README.md`.
- `frontend/src/civic/assembly.ts` (nuevo) y su test; puedes añadir su export en `civic/index.ts` y una sección en `civic/README.md`.
- `frontend/src/ui/AssemblyChat.ts` y `frontend/src/ui/assembly.css` (nuevos).
- `frontend/assembly-preview.html` y `frontend/src/ui/assembly-preview.ts` (nuevos: página de prueba).

**No toques:** `core/`, `config/`, `engine/`, `render/`, `sim/`, `app.ts`, `app/`, `ui/GameUI.ts` y el resto de `ui/`, los demás archivos de `ai/` y `civic/`, backend. En paralelo trabaja la **011** (`app.ts`, `app/`, `ui/GameUI.ts`, `engine/index.ts`).

## Objetivo
La **asamblea vecinal** (GDD 11.3): el momento estrella de la demo, donde el jurado propone una medida en voz alta, se escribe en directo y los vecinos (agentes de IA) negocian. Se abre cuando el jugador elige "Convocar una assemblea veïnal" en un conflicto (la 008 ya emite `assemblyOpened`).

El backend ya tiene `/api/assembly` y `/api/assembly/stream` (SSE: `message`, `reset`, `final`), y el cliente de la 008 ya expone `assembly` y `assemblyStream`. Léete `ai/README.md`, `ai/client.ts` y `backend/app/prompts/assembly.md`.

## A. Flujo (`ai/assembly.ts`)
Máquina de estados de una asamblea para un conflicto y sus 3–4 protagonistas implicados:
1. **Posturas**: ronda 0, cada vecino expone su postura (un mensaje por vecino). La IA devuelve también **3 propuestas**.
2. **Propuesta del jugador**: elige una de las 3 o **escribe la suya** (texto libre, máx. 280 caracteres).
3. **Respuestas**: cada vecino responde `accepta` / `negocia` / `rebutja` con una frase propia.
4. Si alguien negocia y quedan rondas (máx. `balance.assembly.maximumNegotiationRounds` = 2), nueva propuesta (de la IA o del jugador) y otra ronda.
5. **Resultado**: `consens` (todos aceptan), `majoria` (más de la mitad) o `sense_acord`.
- Usa **`assemblyStream`** para que los mensajes aparezcan uno a uno; si el streaming falla, `assembly` normal; si el backend falla, respaldo local (posturas desde la personalidad de cada vecino y respuestas según sus necesidades, sin inventar efectos fuera de las reglas).
- Expone eventos o callbacks para la UI: `onMessage`, `onTyping(protagonistId)`, `onReset`, `onProposals`, `onOutcome`.
- Al terminar emite `assemblyClosed` (el motor reanuda el tiempo).

## B. Efectos (`civic/assembly.ts`)
Reglas del GDD 11.3 con los valores de `balance.assembly`, aplicadas con `applyImpacts` / `applyResolution` de `civic/effects.ts` (respetan ±15):
- **Consenso**: entre `consensusMinimum` y `consensusMaximum` (+8 a +15) a los implicados, y `consensusGlobalBonus` (+3) a todos los colectivos. Recuerdo positivo en cada implicado. El conflicto queda **resuelto**.
- **Mayoría**: `majorityAcceptDelta` (+5) a quien acepta, `majorityRejectDelta` (−5) a quien rechaza. Conflicto resuelto.
- **Sin acuerdo**: `noAgreementDelta` (−5) a los implicados; el conflicto **sigue activo**.
- **Coste**: añade a `state.incomeModifiers` un `ratio` de `1 − incomeReductionRatio` (0,5) hasta el final de `incomeReductionPeriods` franjas.
- Si la IA devuelve una `resolution` (con `layerEffects`, p. ej. "hora de silenci" → −ruido de noche en la plaza), se aplica también.
- Registra un `DecisionRecord` con la propuesta final y los impactos (para el Balanç del mandat).

## C. Interfaz (`ui/AssemblyChat.ts`)
Pantalla completa (modal) en catalán, `mount/update/destroy`, sin frameworks. Pensada para **proyectar en la demo** (texto grande y legible) y para móvil en horizontal.
- Cabecera: título del conflicto, "Assemblea veïnal" y ronda actual.
- **Chat**: burbuja por mensaje con avatar (inicial + color) y nombre del vecino; **"Montse està escrivint…"** mientras llega su mensaje; la postura (✅ accepta / 🤝 negocia / ❌ rebutja) como etiqueta en la burbuja.
- **Propuestas**: las 3 de la IA como botones + campo **"Proposa la teva mesura"** grande, con botón "Proposar". En móvil, el campo no debe quedar tapado por el teclado (que el chat se desplace).
- **Resultado**: pantalla final con consenso/mayoría/sin acuerdo, ▲▼ por vecino y colectivo, y botón "Tornar a la ciutat".
- Accesible: foco en el campo de texto al pedir la propuesta, Escape no cierra la asamblea a medias (hay que confirmar "Abandonar l'assemblea", que cuenta como sin acuerdo).

## D. Página de prueba
`assembly-preview.html` + `ui/assembly-preview.ts`: abre una asamblea con el conflicto guionizado "Soroll a la plaça de nit" (Montse, Jordi, Pau). Con `VITE_API_URL` apunta al backend real; sin backend usa el respaldo.

---

## Fuera de esta tarea
Conectar en `app.ts` (integrador), crónica del balance.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests (con `fetch` simulado): flujo completo posturas → propuesta → respuestas → resultado; segunda ronda si alguien negocia; máximo 2 rondas; los tres resultados con sus efectos (incluido +3 global en consenso y conflicto activo en sin acuerdo); reducción de ingresos; `reset` del stream borra mensajes provisionales; respaldo sin backend; abandonar = sin acuerdo.
- [ ] Prueba manual con el backend arrancado (sin clave, respaldo) en `assembly-preview.html`: escribir una propuesta propia y llegar a un resultado.
- [ ] Capturas a 1280 × 720 (proyector) y 844 × 390 en `docs/tasks/img/009-*.png`.
- [ ] README de `ai/` y `civic/` con cómo conectar la asamblea en `app.ts`.

---

## Informe de Codex
*(Rellenar al terminar, con un apartado "Cómo conectarlo en app.ts".)*

## Revisión del supervisor

**Hecha por el supervisor** (Codex no llegó a empezarla).

- `ai/assembly.ts`: `AssemblySession` (posturas → propuesta → respuestas, hasta 2 rondas, streaming con `reset`, abandonar = sin acuerdo) y un **respaldo local** que decide posturas a partir de las necesidades de cada vecino (sin backend ni clave la asamblea llega a consenso, mayoría o sin acuerdo de verdad).
- `civic/assembly.ts`: reglas del GDD 11.3 (consenso +12 a los implicados y +3 a todos los colectivos, mayoría ±5, sin acuerdo −5 y el conflicto sigue abierto, ingresos ×0,5 la franja siguiente, efectos de capa de la IA solo si hay acuerdo).
- `ui/AssemblyChat.ts` + `assembly.css`: pantalla completa para proyectar, "X està escrivint…", posturas como etiquetas, propuestas y campo libre, resultado con ▲▼.
- **16 tests** nuevos. Conectado en el juego con `app/convivencia.ts` junto con todo lo de la 008 (alertas, tarjetas de conflicto, incidencias y firmas, bocadillos de reacciones, La Xarxa, crónica del balance).
- Probado en el navegador sin backend: primera noche → "Soroll a la plaça de nit" → asamblea → propuesta escrita → consens (Montse, Jordi y Pau +12, colectivos +3) → la alerta desaparece y el tiempo continúa.
- Arreglo: el conflicto de ruido del tutorial no saltaba en una partida nueva (el bar está a 5 casillas de Montse y se pedían 3). Radio ampliado a 6.

Pendiente: la página `assembly-preview.html` no se ha hecho (se prueba directamente en el juego); capturas a 1280 × 720 pendientes para la demo.
