# Tarea 010 — Rutas, tráfico, agentes visibles, buses y Balanç del mandat

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-010` (worktree ya creado, rama `task/010-trafico` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/sim/` (archivos nuevos: rutas, tráfico, buses; puedes ampliar `sim/index.ts` y `sim/README.md`).
- `frontend/src/citizens/` (todo).
- `frontend/src/engine/layers.ts` (**solo** para usar el tráfico real en la capa `traffic` y en el ruido de las calles) y `frontend/src/engine/mandate.ts` (nuevo).
- `frontend/src/ui/MandateReview.ts` (nuevo; **no** edites otros archivos de `ui/`).
- `frontend/src/dev/harness.ts` y `frontend/src/dev/README.md` (para probarlo).

**No toques:** `core/`, `config/`, `render/`, `app.ts`, `main.ts`, `ai/`, `civic/`, el resto de `engine/` y `ui/`, backend. En paralelo trabajan la **006** (`app.ts`, `ui/`, `buyRoad`) y la **008** (`ai/`, `civic/`, `satisfaction.ts`, `getEconomy`).

El integrador ya ha añadido `BusLine` y `GameState.busLines` a los contratos.

## Objetivo
Que la ciudad **se vea viva** (peatones, coches, buses y bicis por las calles) y que el **tráfico cuente** en el ruido y la movilidad. Además, la pantalla de reflexión **Balanç del mandat**. GDD: secciones 6 (simulación), 8 (capa de tráfico) y 9.7 (balance).

---

## A. Rutas (`sim/routes.ts`)
- Grafo de la red de calles (casillas `road` del estado, incluidos puentes; `vianants` solo para peatones y bicis).
- `findPath(network, from, to, mode)` con BFS o A* (4 vecinos). Caché de rutas, invalidada cuando cambian las calles.
- El punto de entrada/salida de un edificio es la casilla de calle adyacente más cercana.

## B. Viajes y tráfico estadístico (`sim/traffic.ts`)
GDD 6.1–6.2. Sin simular a cada persona: se trabaja por **edificio** y **franja**.
- Rutina por franja según colectivo (GDD 6.1): matí → trabajo/estudios (edificios `commercial`/`work`; los estudiantes, a la zona con más actividad), tarda → comercio/plaza/parque, nit → casa u ocio (jóvenes y estudiantes más ocio), matinada → casa. Usa los repartos por colectivo de `engine/population.ts`.
- **Viajes de cuidados**: un 15 % de los residentes de cada edificio encadena casa → escuela (o zona infantil) → mercado/comercio → casa por la mañana y la tarde.
- **Modo de transporte**: a pie si el destino está a ≤ 8 casillas; bus si hay parada a ≤ 3 casillas del origen y del destino en la misma línea; bici si hay carril bici en ≥ 50 % de la ruta; coche en el resto. Por `vianants` no pasan coches ni buses.
- Resultado: `TrafficGrid` con intensidad 0–100 por casilla de calle y franja (coches y buses cuentan más que peatones y bicis), y estadísticas: % de viajes por modo, tiempo medio de viaje (para el indicador de movilidad).
- Recalcular solo al cambiar calles, edificios, líneas de bus o franja. Debe tardar < 50 ms con ~150 edificios.

## C. Capas (`engine/layers.ts`)
- `computeLayers` acepta un `TrafficGrid` opcional: si llega, la capa `traffic` usa sus valores y el ruido de cada calle suma `0.4 × tráfico` (de noche ×1.5). Sin `TrafficGrid`, todo sigue como ahora (los tests existentes no deben romperse).

## D. Líneas de bus (`sim/bus.ts`)
- `createBusLine(state, stops)`: paradas en orden (casillas de calle), ruta circular completa con `findPath` (sin `vianants`); falla si no hay camino. Nombre "Línia 1", "Línia 2"…
- `removeBusLine`. Coste de mantenimiento: ya existe `busLineMaintenancePerSecond` en `balance.json` (el integrador pasará `busLines.length` a la economía).
- Las paradas de bus colocadas como elemento (`bus_stop`) se pueden usar como paradas.

## E. Agentes visibles (`citizens/`)
- `createAgentSimulation(state, traffic)` → objeto con `update(dtGameSeconds)` y `snapshot(): AgentSnapshot[]` (contrato) para `view.setAgents`.
- **Muestra** de como máximo `balance.render.maximumVisibleAgents` (150) agentes, repartidos según el tráfico y los modos de la franja actual: peatones (coloreados por colectivo) por las calles, coches, buses siguiendo sus líneas (velocidad constante, paran 1 s en cada parada) y bicis.
- Movimiento suave por la ruta, con `position` fraccional y `heading`. Los peatones van ligeramente desplazados al borde (acera).
- De madrugada, muchos menos agentes.
- Sin Three.js ni DOM.

## F. Balanç del mandat
- `engine/mandate.ts`: `buildMandateReview(state, fromDay, toDay)` devuelve:
  - felicidad por colectivo al inicio y al final del periodo (de `happinessHistory`) y su diferencia;
  - las **5 decisiones con más impacto** (`decisions` con más suma de `|impacts|`; si no tienen impactos, las más recientes de construcción y políticas), cada una con colectivos que ganaron y que perdieron;
  - los 9 indicadores actuales.
- `ui/MandateReview.ts`: pantalla completa (modal), en catalán, `mount/update/destroy`:
  1. **Radar** de los 9 indicadores (SVG propio, sin librerías) — **sin puntuación única**.
  2. Las 5 decisiones con ▲ y ▼ por colectivo.
  3. Líneas de evolución de la felicidad por colectivo (SVG).
  4. Espacio para la **crónica de 3 vecinos** (recibe `ChronicleResponse` o `null`; si es `null`, muestra "Els veïns encara estan escrivint…").
  5. Cierre: *"No hi ha resposta correcta. Conviure és decidir."* y botón "Continuar".

## G. Banco de pruebas (`dev/harness.ts`)
- Usa la simulación de agentes real en lugar de los agentes de prueba.
- Herramienta "Línia de bus": tocar paradas en orden y "Crear línia".
- Botón de capa "Trànsit".
- Botón "Balanç del mandat" que abre `MandateReview` con datos del estado del banco de pruebas.

---

## Fuera de esta tarea
Conectar con `app.ts` y la UI definitiva (integrador), satisfacción por recorridos reales (lo hará el integrador en `satisfaction.ts` después de la 008), crónica con IA (la pide la 008; aquí solo se muestra).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan (los tests existentes de capas siguen pasando).
- [ ] Tests de: rutas (incluido que coches y buses no pasan por `vianants`), elección de modo, tráfico mayor en calles más usadas y en hora punta, que un bus reduce el tráfico de coches, línea circular y fallo sin camino, snapshot ≤ 150 agentes, decisiones con más impacto del balance.
- [ ] Tiempos de `traffic` y de `update` de los agentes anotados en el informe.
- [ ] En el banco de pruebas: se ven peatones, coches, buses y bicis moviéndose; crear una línea de bus; capa de tránsito; balance del mandato a 844 × 390.
- [ ] `sim/` y `citizens/` sin Three.js ni DOM.
- [ ] README de `sim/` y `citizens/` actualizados.

---

## Informe de Codex
*(Rellenar al terminar. Capturas en `docs/tasks/img/010-*.png`: ciudad con tráfico y balance del mandato.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
