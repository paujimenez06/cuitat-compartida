# Rendiment — tarea 033

## Cómo medir
- Contador en pantalla: `npm run dev -- --port 5174` y abrir `http://localhost:5174/?fixture=city&n=400&fps` con la pestaña **visible**.
  `?uims=150` reproduce la frecuencia antigua del HUD (antes).
- Sin tocar el navegador (lo usado en esta tabla): Chrome headless con GPU y `src/dev/measure.mjs`:
  ```bash
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9333 --user-data-dir=/tmp/chrome-perf --use-angle=metal --ignore-gpu-blocklist --disable-renderer-backgrounding about:blank
  node src/dev/measure.mjs "http://localhost:5174/?fixture=city&n=400&fps" 1 high      # PC alta
  node src/dev/measure.mjs "http://localhost:5174/?fixture=city&n=400&fps" 4 low 12 844 390   # móvil emulado
  ```
  Argumentos: url, freno de CPU (×N), calidad, segundos, ancho, alto.
- Móvil real: `npm run dev -- --host` y abrir la URL de la red con `&fps`. **Pendiente** (no había móvil en esta sesión).

## Nota sobre la escena
`?fixture=city&n=400` solo coloca **97 edificios**: el mapa inicial no tiene más casillas zonificables junto a calle.
Para la Lleida grande (tarea 034) habrá que medir con un fixture que genere sus propias calles.

## Resultados (28-11-2026, Chrome 158, Apple M5, `?fixture=city&n=400`, 97 edificios)

| Dispositivo | Calidad | HUD | fps medio | p5 (10 s) | Llamadas de dibujo | Triángulos | Lógica ms/frame (máx) | HUD llamadas/s · ms/s | Agentes |
|---|---|---|---|---|---|---|---|---|---|
| Portátil M5, 1280×720 | alta | antes (150 ms) | 60,7 | 59,9 | 50 | 91 k | 3,64 (5,1) | 5,97 · 1,59 | 150 |
| Portátil M5, 1280×720 | alta | 1 Hz | 60,3 | 59,5 | 50 | 91 k | 4,18 (6,5) | 0,99 · 0,36 | 150 |
| Portátil M5, 1280×720 | baja | antes | 60,6 | 59,9 | 30 | 52 k | 3,77 (5,4) | 5,97 · 1,78 | 150 |
| Portátil M5, 1280×720 | baja | 1 Hz | 60,4 | 59,5 | 30 | 52 k | 3,73 (5,0) | 0,99 · 0,33 | 150 |
| Móvil **emulado** (CPU ×4, 844×390) | baja | antes | 60,3 | 59,9 | 30 | 52 k | 11,20 (18,1) | 6,02 · 6,22 | 150 |
| Móvil **emulado** (CPU ×4, 844×390) | baja | 1 Hz | 60,4 | 59,5 | 30 | 50 k | 6,78 (45,4*) | 0,99 · 1,00 | 137 |
| Móvil **emulado** (CPU ×4, 844×390) | alta | 1 Hz | 60,3 | 59,9 | 50 | 86 k | 6,74 (8,7) | 0,99 · 0,95 | 137 |

\* pico puntual (recálculo de tráfico/crecimiento), no sostenido.

**HUD antes/después:** de ~6 actualizaciones/s a 1/s; el tiempo gastado en `ui.update` baja de 1,6 a 0,35 ms/s en el portátil y de 6,2 a 1,0 ms/s con CPU ×4 (−80 %).

**Límites de la medida:** headless con GPU real (Metal), pero el freno de CPU de DevTools no frena la GPU ni el proceso de composición, así que los fps emulados salen a 60 por el tope de vsync; la columna fiable para el móvil es la **lógica ms/frame**. La lógica no incluye el coste de CPU de `ThreeView` dibujando (bucle propio).

## Presupuesto

| Medida | Objetivo | Estado |
|---|---|---|
| fps móvil | ≥ 30 | sin medir en móvil real; emulado ok (no fiable para GPU) |
| fps portátil | ≥ 50 | ✅ 60 (p5 59) |
| Llamadas de dibujo | ≤ 150 | ✅ 50 alta / 30 baja |
| Lógica por frame | ≤ 4 ms | ✅ tras la 036: 0,43 ms en M5; 1,53 ms con CPU ×4 (antes 3,7–4,2 / ~6,8–10,4) |
| Agentes | ≤ 150 | ✅ 150 tope |

## Qué falta para cumplirlo
1. **Lógica > 4 ms en móvil.** Perfil (CDP, 6 s): casi todo es `engine.advance` → `createLayerSampler` / `sampleLayers` / `createSatisfactionEvaluator` (`engine/satisfaction.ts`, `engine/layers.ts`), que recalculan satisfacción y capas **en cada frame**. Propuesta (tarea de `engine/`, fuera de la 033): recalcular satisfacción/capas como mucho 1–2 veces por segundo de juego o solo cuando cambian calles, edificios o servicios (marca de "sucio"), y cachear el `LayerSampler`.
2. **Medir en un móvil real** de gama media (`--host`, calidad baja) y añadir la fila.
3. Medir con la pestaña visible en un navegador normal para confirmar los fps de la tabla (headless está limitado a vsync).


## Tarea 036 — el motor ya no recalcula capas y satisfacción en cada frame (28-11-2026)

Medido con Playwright + el Chrome instalado (headless, Metal), `?fixture=city&n=400&fps`, 10 muestras de 1 s tras 6 s de carga. Misma máquina (Apple M5) y misma escena antes (main `42a7396`) y después (rama `task/036-rendiment-motor`).

| Dispositivo | Lógica ms/frame antes | **después** | Máx. antes → después | fps |
|---|---|---|---|---|
| Portátil 1280×720 | 4,23 | **0,43** | 5,3 → 3,3 | 60 |
| Móvil **emulado** (CPU ×4, 844×390) | 10,37 | **1,53** | 18,6 → 18,1 | 60 |

Solo el motor (`engine.advance`, test sin navegador, partida `?demo`): **2,90 → 0,11 ms/frame**.

**Presupuesto:** lógica ≤ 4 ms/frame ✅ también con CPU ×4. Los picos (~18 ms con CPU ×4) siguen: son el crecimiento y el tráfico de `sim` (cada pocos segundos) y el recálculo de satisfacción tras un cambio, no el bucle normal. Pendiente: medir en un móvil real.
