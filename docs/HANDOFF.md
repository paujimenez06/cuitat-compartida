# Traspaso de sesión — estado del proyecto

> Léelo junto con `CLAUDE.md` (reglas), `AGENTS.md` (reglas para Codex) y `docs/tasks/README.md` (lista de tareas). El diseño completo está en `docs/GDD.md`; balance en `docs/BALANCE.md`; guion de demo en `docs/DEMO.md`.

## Cómo trabajamos
- **Tanda IPO (021–033): vuelve Codex.** Claude escribe las tareas y revisa/integra; Codex las implementa en su worktree y rama (`docs/CODEX_PROMPT.md`). Hasta la tanda 020 y la final, Claude lo hacía todo él mismo.
- **Gemini** (Antigravity, carpeta `~/hackeps/cuitat-gemini`, rama `task/gemini-datos`) hace en paralelo solo tareas pequeñas de datos/textos (`docs/tasks/gemini/`). Claude las revisa e integra cuando Pau avise, y puede escribir más tareas pequeñas para Gemini que no toquen los mismos archivos que la tarea en curso.
- **Gemini G4–G6 en curso:** G4 es dueña de `ui/*.css` y `civic/cards.css` (el CSS nuevo de Claude va en archivos nuevos, p. ej. `ui/calendar.css`); G5 de `render/landmarks.ts` y `landmarkParts` de `render/terrain.ts`; G6 crea `config/missions.json` (formato fijado en la tarea, lo usa la 015).
- **Paralelismo:** cada tarea en su propio worktree: `git worktree add -b task/NNN-x ~/hackeps/cuitat-NNN main`. Avisar siempre a Pau de qué tareas pueden ir en paralelo y en qué carpeta. Dos tareas no pueden tocar los mismos archivos.
- **Integrar:** `git merge --no-ff task/...` en `~/hackeps/cuitat-compartida` (que está en `main`), `npm run build` + `npm test` en `frontend/`, `pytest` en `backend/`, escribir la revisión al final de la tarea, marcarla en `docs/tasks/README.md`, push, `git worktree remove`.
- Codex a veces trabaja en una **copia temporal** (`/private/tmp/...`) y no copia el resultado: si una tarea "no tiene cambios", buscar ahí.
- Para compilar en un worktree: `ln -sfn ../../cuitat-compartida/frontend/node_modules frontend/node_modules` (y borrar el enlace antes de `git add`).
- Servidores: Pau usa `npm run dev` en el puerto 5173 desde `cuitat-compartida`. Para probar una rama, otro puerto con `--bypass-lock`. Si Vite dice "Found another Vite dev process", hay un proceso viejo (`lsof -iTCP:5173`).
- Los tests de rendimiento (`traffic`, `forecast`) a veces fallan en la suite completa por carga: repetirlos solos antes de preocuparse.

## Estado (main)
- **Integradas:** 001–011 (fase 1: juego completo con IA, convivencia, asambleas, zonas, tráfico, balance), balance general, demo con `?demo` y panel de guion, **012** (fachada obligatoria, mobiliario en la acera, Enderrocar) y **013** (9 arquetipos de edificio por nivel, variedad, orientación, mobiliario dibujado en la acera). 224 tests.
- **018 integrada:** mapa 96 × 72 (Segre, ribera, Gardeny, 6 distritos), demo con calles de manzanas de 2 de fondo en el sur y Pardinyes y edificios de nivel 1–3.
- **020 integrada:** valor del suelo, alquileres, salarios, riqueza, impuestos por zona (tocar el dinero), desplazamiento y conflicto "Els lloguers del barri", capas Valor del sòl / Riquesa, ficha de edificio. Pendiente de balance: el impuesto residencial pesa mucho.
- **014 integrada:** capa automática por herramienta, mapa verde/rojo de la diferencia, ▲▼ sobre casas y vecinos, "Afecta N cases", iconos de problema y "Per què no estan contents?".
- **Gemini G1–G3 integradas** (monuments.json, events.json, repaso de conflictos).
- **019 integrada:** fecha real (1 de mayo = día 0), Festa Major y Aplec con efectos, preparativos, conflicto de fiesta, "Avançar fins a la festa". Economía demasiado holgada en 7 días (≈98.000 €): revisar en la final.
- **016 integrada:** parques 2×2/3×3/4×4, escola 3×2, mercat y centre cívic 2×2, escenari 3×3, efectos desde el centro, áreas de servicio visibles, pestaña Monuments (Pont Vell, Paeria, Mercat del Pla, Auditori; Gardeny no, ya está en el mapa). El test de rendimiento de previsión falla a veces en la suite completa (pasa solo).
- **Gemini G4–G6 integradas** (restyle CSS, castillo de Gardeny, misiones).
- **015 integrada:** marxa exploratòria (botón 🚶 Marxa), 13 misiones (no en `?demo`), botón Desfer. 
- **Final integrada:** serveis municipals por habitante, impuestos con coste de satisfacción, demo el dimarts 9 de maig (Festa Major el 11), `DEMO.md` con 4 pasos, tests de tiempo con reintentos. **Todas las tareas de la lista están hechas.**
- **Gemini G7–G10 integradas** (agentes, río y ribera, textos de respaldo de la IA y glosario, protagonistas). Gemini se quedó sin créditos en G9: Claude la terminó (frase estable por protagonista con `crc32`) e hizo G10. No quedan tareas de Gemini pendientes.

## Siguientes tareas (tanda 2 y 3), ya decididas con Pau
Escribirlas como las anteriores (contratos primero, carpetas permitidas, criterios). Contratos aún no escritos.
- **020 Economía:** capa *valor del suelo* (parques, servicios, limpieza, bus, centro, río y monumentos suman; ruido, tráfico y suciedad restan), *alquiler* por edificio, *salarios* por tipo de empleo (comercio bajo, taller medio, oficina alto; escuela cerca los sube), *riqueza* de la llar (baja/media/alta), **impuestos por zona** con deslizador y previsión ▲▼. **Subir de nivel** = satisfacción + servicios cerca + valor del suelo + demanda + que puedan pagar el alquiler; bajar si empeora. **Desplazamiento:** si el alquiler sube, joves/estudiants/nouvinguts se van → conflicto IA "els lloguers del barri" (opciones: habitatge assequible, limitar lloguers, ajuts). La riqueza sale de las decisiones del jugador, nunca del nombre de un barrio real. Capas nuevas "Valor del sòl" y "Riquesa"; ficha de edificio con alquiler, renta y "què li falta per pujar".
- **019 Calendario y fiestas:** fecha real ("Dimarts, 9 de maig"), inicio **1 de mayo**, 1 día = 4 min a ×1. **Festa Major** (~11 mayo) y **Aplec del Caragol** (finales de mayo) — datos de Gemini (`config/events.json`). Durante la fiesta: actividad, ruido de noche, suciedad, comercio ×1,5, más agentes, conflictos propios. **Preparativos** antes (neteja reforçada, punt lila de festes, bus nocturn, horaris de concerts) con ganadores/perdedores. Botón "Avançar fins a la festa" (también en el panel de la demo).
- **016 Catálogo urbano + monumentos:** parques 2×2 / 3×3 / 4×4 con camins, arbres i bancs; tamaños realistas (escola 3×2, mercat i centre cívic 2×2, escenari 3×3…); radio de servicio visible; monumentos (datos de Gemini en `config/monuments.json`) con modelos procedurales.
- **014 Ver el alcance:** al elegir herramienta se abre su capa; mapa verde/rojo de la diferencia antes de confirmar; iconos ▲▼ sobre casas y vecinos afectados; resumen "Afecta 34 cases…"; **iconos de problema** sobre edificios (🔊 🌑 🗑️ 🚶 💶) y "Per què no estan contents?" (3 causas).
- **015 Marxa exploratòria + misiones:** UI de la marxa (el backend `/api/walk` y el cliente ya existen), misiones cortas que hacen de tutorial, deshacer la última acción.
- **Final (Claude):** integrar, rebalancear economía/fiestas, regenerar la demo (96 × 72, empezando a 9 de mayo, 2 días antes de la Festa Major), actualizar `docs/DEMO.md`, ensayo.
- **Orden recomendado (Claude, una tras otra):** 018 → 020 → 019 (usa `events.json` de Gemini G2) → 016 (usa `monuments.json` de G1) → 014 → 015 → final. Mientras, Gemini hace tareas pequeñas en paralelo.

## Pendientes conocidos
- Probar la **IA real** con una clave en `backend/.env` y grabar el modo demo (`RECORD_DEMO=true`, luego `DEMO_MODE=true`).
- Medir **fps reales** con la pestaña visible: `http://localhost:5173/?fixture=city&n=400`.
- Pinch y rotación con dos dedos en un móvil real.
- ~~Impuesto residencial demasiado pesado~~ (revisado el 29-11, ya equilibrado).
- Repo con nombre `cuitat-compartida` (propuesto renombrar a `ciutat-compartida`; decisión del equipo).

## Tanda de diseño (IPO) — preparada para Codex
- Hecho: `docs/ipo/IPO.md`, `docs/ipo/UI-SPEC.md`, `docs/JURAT.md`, `docs/maqueta/`, **`docs/FUTUR.md`** (Lleida real y app), **tareas 021–033** y **`docs/CODEX_PROMPT.md`** (prompt y orden).
- Las antiguas 021 (Lleida gran) y 022 (relieve) se han renumerado a **034** y **035** para no chocar con la numeración de IPO/UI-SPEC/JURAT.
- **Olas** (detalle en `docs/tasks/README.md`): 1 = 021 ‖ 028 · 2 = 022 ‖ 023 ‖ 024 ‖ 025 ‖ 026 ‖ 027 · 3 = 030 ‖ 031 · 4 = 029 ‖ 033 (+ 032, integrar la última).
- Contrato clave de la 021 para la ola 2: la API pública de `GameUI` no cambia; añade `closeAll()`, `toggleLayers()`, `notify(text, { priority })` y `PanelHost.open/close/current`.
- La 028 pedirá en `CONTRACT_REQUESTS.md` el campo opcional `MapData.camera` (cámara inicial desde datos).

## Siguientes pasos
0. **Tanda IPO 021–033 completa e integrada** (main `2b8e1ed`): interfaz en componentes, barra de 44 px con ☰ y 🔔, herramientas y cajón, capas localizadas y leyenda, un solo panel, avisos en cola, cámara con teclado, mapa y luz, ritmo sin pausas, transparencia de la IA e informe imprimible, accesibilidad AA, tests en navegador (`npm run test:e2e`, 8/8) y rendimiento de la interfaz. 364 tests unitarios.
1. **036 Rendimiento del motor: integrada** (Claude). Lógica 4,23 → 0,43 ms/frame en portátil y 10,4 → 1,5 ms con CPU ×4 (`docs/RENDIMENT.md`).
1b. **037 Sistema de carreteras: integrada** (Claude, `docs/tasks/037-sistema-carreteres.md`): calles que se detienen ante obstáculos (el mobiliario ya no bloquea), alertas ⛔ para todo lo no permitido, semáforos, cruces con cebras, tráfico por tiempo y congestión, agentes en carril con curvas, frenada y semáforos, iconos 🚗 de atasco, río sin animación. 391 tests + e2e 8/8.
2. **IA real** con la clave en `backend/.env`: comprobar ✦ IA, grabar el modo demo (`RECORD_DEMO=true` y luego `DEMO_MODE=true`) y sacar el PDF del informe impreso.
3. **Antes del jurado:** actualizar `docs/DEMO.md` al guion de `docs/JURAT.md` §4, probar en un móvil real (fps, gestos, pulsación larga) y ensayar.
4. **Después:** rediseñar el tutorial, prueba con 5 personas + SUS (`IPO.md` §5), pasada con lector de pantalla, `MapData.camera` al contrato, 034 (Lleida gran) y 035 (relieve).
- Tras `git pull`, hacer `npm install` en `frontend/` (la 032 añade `@playwright/test`).

## Sesión nocturna 29-11 (Claude, tras los commits de Oriburr)
- **Integrado lo de Oriburr** (piel de juego, catálogo nuevo, toques de Lleida, cámara T/G, panel de controles). Arreglos para volver a cumplir el IPO: barra 44/40 px, áreas táctiles de 44 px, ventana de 280 px en móvil horizontal → **e2e 8/8**, más `e2e/jury-demo.e2e.ts` (la demo del jurado de principio a fin, sin IA) → **9/9**.
- **Contrato:** `MapData.camera` y `GameState.lleida` (`LleidaState`) en `core/contracts.ts` y en `schemas.py`; `'junction'` en `Placement` (rompía `pytest`). Backend 82/82.
- **Demo del jurado:** arranca limpia (controles plegados, sin cajón abierto), sin Aplec ni portada al cargar y sin niebla aleatoria (`?aplec` y `?boira` las fuerzan). Guion de `docs/DEMO.md` reescrito y probado de principio a fin en el navegador.
- **"Veure la ciutat com…" se ve de verdad:** antes el mapa variaba ~2 puntos y salía plano; ahora solo tiñe la ciudad construida y estira el contraste. Las capas se dibujan encima de los edificios.
- **Sin IA, los vecinos ya no repiten plantilla:** asamblea y crónica del balance hablan desde las necesidades de cada uno y citan las decisiones que les han ayudado o costado. También hay respaldo local para **reacciones** (el cambio real alrededor de casa, ahora o esta noche: tras la terraza, Montse y Laia se quejan del ruido), **La Xarxa** (quien gana y quien pierde con la última decisión) y la **marxa** (qué parte del camino está a oscuras). Con el backend sin clave se usan estas versiones en lugar de sus frases genéricas; las grabaciones del modo demo (`source: "demo"`) no se tocan.
- Los mapas de previsión (▲▼) son más intensos: el halo de ruido de la terraza se ve a simple vista. Titular del diario neutro («L'alcaldia…»).
- **Balance del mandato:** compara con el bienestar actual (antes comparaba una mañana con una noche y todo bajaba ~8 puntos).
- Un conflicto resuelto quita su aviso "Nou conflicte" pendiente; los avisos y los controles no tapan la asamblea ni las ventanas.
- **Impuesto residencial:** revisado; con la pasada final (elasticidad 0,4) a 10 % es ~31 % de los ingresos y a 0 % la ciudad pierde dinero. No hace falta tocarlo.
- **No hecho a propósito:** 034 (Lleida gran) y 035 (relieve) son cambios grandes de motor y render; mejor hacerlos con el equipo y no justo antes del jurado.
- Pendiente igual que antes: IA real con clave y grabar la demo, móvil real (fps y gestos: el panel del navegador estaba oculto y no se pudo medir), ensayo.
