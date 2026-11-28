# Prompt para continuar en otra cuenta de Claude (preparar tareas para Codex)

> **Hecho (28-11-2026):** FUTUR.md, tareas 021–033 y CODEX_PROMPT.md ya están escritos. Las antiguas 021/022 pasan a 034/035. Ver `docs/HANDOFF.md`.

Copia esto en una sesión nueva de Claude Code abierta en `~/hackeps/cuitat-compartida`:

---

Eres el integrador del proyecto Ciutat Compartida (HackEPS 2026, reto "Convivència en joc" de la Paeria). **No implementes código**: solo prepara documentación y tareas para Codex. Responde en español y sé breve.

Lee primero: `CLAUDE.md`, `AGENTS.md`, `docs/HANDOFF.md`, `docs/GDD.md` (§1, §9, §15, §21), `docs/ipo/IPO.md`, `docs/ipo/UI-SPEC.md`, `docs/JURAT.md` y la maqueta `docs/maqueta/` (captura, `overlay.js` y `huerta-terrain.patch`). Mira el formato de una tarea existente, por ejemplo `docs/tasks/013-edificios-variados-y-acera.md`.

Haz esto, en orden:

1. **`docs/FUTUR.md`** — cómo pasar a la **Lleida real** y a una **app**, sin implementarlo:
   - **Fuentes de datos:** OSM (calles, edificios), ICGC (relieve, ortofotos), Catastro (huellas, usos, alturas), datos abiertos municipales si existen. Solo estadísticas agregadas; **nunca** usar renta real por barrio (evitar estigmatizar).
   - **Mapa real:** rasterizar las calles reales sobre la cuadrícula lógica (casillas de 10–20 m; núcleo urbano de unos 300 × 300 = 90.000 casillas).
   - **Escalar:** render por *chunks*, LOD, índice espacial, presupuesto de rendimiento.
   - **Qué preparar ya:** no fijar coordenadas en el código (protagonistas y demo, desde datos), `MapProvider`, almacenamiento abstracto (ya existe `SaveStorage`), URL del backend configurable, búsqueda de lugares y minimapa en la interfaz.
   - **App:** PWA → Capacitor (iOS/Android) con la misma build de Vite, sin conexión con respaldo local, guardado en el dispositivo, avisos de contenido de IA y privacidad en las tiendas.

2. **Tareas para Codex** `docs/tasks/021`–`033` (formato de la 013: estado, carpeta de trabajo `~/hackeps/cuitat-NNN` y rama `task/NNN-…`, carpetas permitidas / no toques, objetivo, contratos, criterios de aceptación medibles, informe de Codex vacío). **Sin tutorial.** Cada tarea cita los hallazgos (H1–H14) y decisiones (D1–D10) de `IPO.md`:
   - **021** Partir `ui/GameUI.ts` en componentes (§5 de UI-SPEC) **sin cambio visual** + entorno de tests de DOM (happy-dom como devDependency, justificada). **Va primero**: las demás dependen de ella.
   - **022** Barra de estado de 44 px, ☰ menú, 🔔 avisos (D2, D3).
   - **023** Barra de herramientas + cajón de categoría + "Properament" + demanda R/C/T dentro de Zones (D3, D10).
   - **024** Columna de capas + leyenda visible + capa localizada en el radio de la herramienta (D4, H1).
   - **025** PanelHost: un solo panel, móvil ≤ 40 % de ancho, animaciones de 120–180 ms, sin títulos duplicados (D1, H4, H6, H8).
   - **026** Avisos en cola con prioridad (D5, H2).
   - **027** Cámara: WASD/flechas, Q/E, R/F, Shift, atajos (Espai, 1/2/3, Esc, Ctrl+Z, L), gestos táctiles, nada si hay un campo de texto con foco (D6, H12). Solo `render/input.ts`, `render/ThreeView.ts` y la parte de atajos de la app.
   - **028** Mapa y luz: huerta procedural (usar `docs/maqueta/huerta-terrain.patch`), cámara inicial cerca del pueblo, noche legible, tejados por zona (D9, H3).
   - **029** Accesibilidad WCAG 2.2 AA: contraste, objetivos de 44 px en móvil, diferencias en azul-naranja, *reduce motion*, tamaño de letra, alto contraste, nombres accesibles (D7, H11).
   - **030** Ritmo: los conflictos no pausan (avisan y bajan a ×1), "Com ho estic fent?" diario, ▲▼ que se quedan 3 s tras confirmar, monedas y animación al subir de nivel (D5, D8, H13, H14).
   - **031** Jurado: transparencia de la IA (✦ IA, ⚙ Text local, "Per què?", página "Com funciona la IA"), informe del mandato imprimible con preguntas de reflexión, `docs/TALLER.md` (ver `JURAT.md` E1 y E3).
   - **032** Tests de interfaz: ≤ 14 controles visibles, un solo panel, mapa ≥ 60 % en 844 × 390, leyenda no tapada, la barra no se corta de 667 a 1280 px.
   - **033** Rendimiento: indicadores 1 vez por segundo (no en cada frame), medir fps con `?fixture=city&n=400` en PC y en móvil, presupuesto documentado.

   Indica qué tareas pueden ir **en paralelo** (que no toquen los mismos archivos) y el orden. Actualiza la tabla de `docs/tasks/README.md`.

3. **`docs/CODEX_PROMPT.md`** — el prompt que Pau pegará en Codex para cada tarea, por ejemplo: *"Haz la tarea `docs/tasks/NNN-….md` siguiendo `AGENTS.md`, en la rama `task/NNN-…`, y rellena el informe."* Incluye el orden recomendado.

4. Actualiza `docs/HANDOFF.md` (estado y siguientes pasos), y haz commit y push en `main`: solo son documentos.
