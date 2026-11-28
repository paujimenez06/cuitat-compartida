# Tarea 031 — Transparencia de la IA, informe imprimible y guía de taller

**Estado:** Integrada (hecha por Claude)
**Ola:** 3 (después de integrar la ola 2: usa `PanelHost` de la 025 y el menú ☰ de la 022). En paralelo con la **030**.
**Carpeta de trabajo:** `~/hackeps/cuitat-031` · **Rama:** `task/031-ia-transparent`
**Carpetas permitidas:** `frontend/src/ui/ai/` (nuevo: insignia, "Per què?", página "Com funciona la IA"), `ui/ConflictCard.ts`, `ui/IncidentCard.ts`, `ui/PetitionCard.ts`, `ui/AssemblyChat.ts`, `ui/MandateReview.ts`, `ui/panels/NoticesPanel.ts` (solo el feed), sus CSS (`ui/ai/ai.css`, `print.css` nuevo) y tests; `frontend/src/ai/` (solo exponer qué contexto se envió en cada llamada); `docs/TALLER.md` (nuevo).
**No toques:** `engine/`, `app.ts`, `render/` (030), `backend/` (si hace falta un campo nuevo en la respuesta, pídelo en `docs/CONTRACT_REQUESTS.md`).

## Objetivo
Que el jurado vea una IA **explicable** y una herramienta útil para el aula y la participación.
`JURAT.md` **E1** (transparencia) y **E3** (mode taller); GDD §1 (requisito 5: uso real de IA) y §9.7 (Balanç del mandat). Regla de oro (GDD §14).

## Qué hacer
1. **Insignia** en cada texto generado (reacciones, feed, conflictos, asamblea, crónica): **✦ IA** si `source === "ai"` (o `"demo"`, grabado de la IA), **⚙ Text local** si `source === "fallback"`. Con `title`/`aria-label`: "Text generat per IA" / "Text local, sense IA".
2. **"Per què?"** junto a cada reacción y conflicto: un desplegable con *qué ha mirado* la IA (capas de la zona con su valor, la decisión reciente, los colectivos implicados), sacado del contexto que `ai/context.ts` ya construye (guárdalo junto a la respuesta), y la frase fija: **"La IA no canvia els números: els calcula el motor del joc."**
3. **"Com funciona la IA"** (entrada en ☰ → Ajuda): página corta en catalán sencillo: qué modelos (rápido para reacciones y feed, potente para conflictos y asambleas), qué datos recibe (solo el estado del juego, ningún dato personal), qué **no** hace (no decide números, no guarda conversaciones), límites (puede equivocarse; si falla, texto local) y la guía de tono (ningún colectivo es "el problema").
4. **Informe del mandat imprimible:** botón **"Imprimir informe"** en `MandateReview` con una hoja de estilos `@media print` (A4, fondo blanco): radar de indicadores, decisiones con ganadores y perdedores, crónica de 3 voces y **3 preguntas de reflexión** ("Qui ha guanyat amb la teva decisió?", "Qui no hi era a la taula?", "Què faries diferent?"). Sin datos personales.
5. **`docs/TALLER.md`**: guía para facilitar un taller de **45 min** (objetivos, material, guion por minutos, preguntas para el debate, adaptaciones para 12–16 años, adultos y personas mayores, cómo usar el informe impreso, privacidad: sin cuentas ni datos).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests (`happy-dom`): la insignia correcta para `ai`, `demo` y `fallback`; "Per què?" lista al menos una capa y la frase fija; la página "Com funciona la IA" se abre desde ☰.
- [ ] Vista de impresión probada (captura `docs/tasks/img/031-informe.png` del PDF generado con Imprimir → Guardar como PDF).
- [ ] `docs/TALLER.md` revisado contra `_tone.md` (sin estereotipos, ningún barrio real "conflictivo").

---

## Informe (hecha por Claude)

### Qué se ha hecho
- **Contrato (integrador):** `AiProvenance` en `core/contracts.ts` (origen `ai`/`demo`/`fallback`, hasta 3 capas con su valor, la decisión que lo provocó y los colectivos). Viaja por eventos: `conflictProvenance` (nuevo, justo antes de `conflictOpened`), `reactionsReceived.provenance` y `feedPosted.provenance`. **No se envía al backend** (sus esquemas usan `extra="forbid"`: añadirlo a `Conflict` habría roto las peticiones).
- **`ai/provenance.ts`** (puro, con tests): construye el "Per què?" a partir de la petición que ya se envía. Para un conflicto, `zoneValues` mira 4 casillas alrededor (el máximo de ruido, actividad y tráfico; el mínimo de luz, limpieza y accesibilidad), porque el conflicto va de la plaza y no de una sola casa: con la casilla sola salía "Soroll 5/100" en el conflicto de ruido. La "decisió recent" es la última decisión del jugador (no las incidencias). `director.ts`, `reactions.ts` y `feed.ts` emiten la procedencia.
- **`ui/ai/`:** `aiBadge` (**✦ IA** para `ai` y `demo` grabado; **⚙ Text local** para el respaldo), `whyBox` (desplegable **"Per què?"** con la zona, la decisión, los colectivos, la frase fija *"La IA no canvia els números: els calcula el motor del joc."* y el enlace **"Com funciona la IA →"**, que lanza el evento DOM `cc:ai-help`), `fillAiHelp` (página en catalán sencillo: qué hace, qué no hace, qué datos recibe, qué modelos, cómo escribe, límites).
- **Dónde se ve:** tarjeta de conflicto (insignia + "Per què?"), lista de conflictos (insignia), asamblea (insignia en la cabecera), La Xarxa (insignia + "Per què?" en cada publicación y nueva sección **"Les últimes veus"** con las reacciones), burbujas sobre el mapa (prefijo ✦ o ⚙), crónica del balance (insignia). `GameUI.showAiHelp()` abre la página; queda pedido a Codex-022 un acceso desde ☰ → Ajuda.
- **Informe del mandat imprimible (E3):** sección **"Per pensar-hi"** con las 3 preguntas de reflexión (también en pantalla), botón **"Imprimir informe"** y hoja `@media print` (A4, fondo blanco, sin el juego detrás ni botones, nota al pie "Sense dades personals").
- **`docs/TALLER.md`** (en catalán, para docentes y dinamizadores): objetivos, material, guion de 45 min, preguntas, adaptaciones (12–16 años, adultos y consejos de barrio, gente mayor), uso del informe, cuidado del lenguaje según `_tone.md` y privacidad.
- **De paso (027):** la ayuda de teclas ya no tapa el panel lateral ni el balance.

### Pruebas
- `npm run build` y `npm test`: **301 tests** (15 nuevos: capas más extremas, conflicto con la muestra cercana o la medición de la zona, reacciones, feed, decisión sin incidencias, zona alrededor del conflicto, el director emite la procedencia antes de abrir y marca como local los guionizados; insignia para `ai`/`demo`/`fallback`/desconocido; "Per què?" con capa, decisión, colectivo y frase fija; tarjeta de conflicto; "Com funciona la IA" desde `GameUI` y desde el enlace; balance con preguntas, insignia de la crónica y botón que llama a `print`).
- En el navegador con `?demo` (sin backend, así que todo es ⚙ Text local): conflicto "Soroll a la plaça de nit" con "Per què?" → zona *Trànsit 10 · Llum 12 · Soroll 35*, decisión *Construcció: Terrassa*, colectivos → `img/031-per-que.jpg`; página → `img/031-com-funciona-la-ia.jpg`; balance con preguntas e "Imprimir informe" → `img/031-balanc-imprimible.jpg`.
- **Pendiente:** la captura del PDF impreso (Imprimir → Desar com a PDF desde el navegador; la automatización no puede abrir el diálogo de impresión) y ver la insignia **✦ IA** con la IA real (necesita la clave en `backend/.env`).
- `TALLER.md` cita ☰ → Marxa exploratòria, ☰ → Ajuda y el modo accesible de Ajustos: llegan con la 022 y la 029.

## Revisión del supervisor
Hecha e integrada por el supervisor.
