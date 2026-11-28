# Tarea 010 — Rutas, tráfico, agentes visibles, buses y Balanç del mandat

**Estado:** Integrada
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
- [x] `npm run build` y `npm test` pasan (los tests existentes de capas siguen pasando).
- [x] Tests de: rutas (incluido que coches y buses no pasan por `vianants`), elección de modo, tráfico mayor en calles más usadas y en hora punta, que un bus reduce el tráfico de coches, línea circular y fallo sin camino, snapshot ≤ 150 agentes, decisiones con más impacto del balance.
- [x] Tiempos de `traffic` y de `update` de los agentes anotados en el informe.
- [x] En el banco de pruebas: se ven peatones, coches, buses y bicis moviéndose; crear una línea de bus; capa de tránsito; balance del mandato a 844 × 390.
- [x] `sim/` y `citizens/` sin Three.js ni DOM.
- [x] README de `sim/` y `citizens/` actualizados.

---

## Informe de Codex
### Resultado
Tarea completada en el worktree `cuitat-010`, manteniendo la rama existente `task/010-trafico`.
La ciudad usa viajes agregados reales, rutas por calles, tráfico y una muestra móvil de peatones/coches/bicis/buses.
Las líneas de bus son circulares y las capas reciben el tráfico observado; sin él conservan el comportamiento anterior.
El Balanç del mandat reúne indicadores, decisiones, evolución por colectivo y un espacio para la crónica de vecinos.

### Archivos
- Nuevos en `frontend/src/sim/`: `routes.ts`, `bus.ts`, `traffic.ts`, `traffic.test.ts`; ampliados `index.ts` y `README.md`.
- Nuevos en `frontend/src/citizens/`: `index.ts`, `agents.test.ts`; actualizado `README.md`.
- Modificado `frontend/src/engine/layers.ts` exclusivamente para entrada de tráfico real/capa de tránsito/ruido de calles; creado `frontend/src/engine/mandate.ts`.
- Creado `frontend/src/ui/MandateReview.ts`, sin editar ningún otro archivo de UI.
- Actualizados `frontend/src/dev/harness.ts` y `README.md` para pruebas de tráfico, buses, bicis y balance.
- Ampliado `docs/CONTRACT_REQUESTS.md`, completado este informe y añadidas cuatro capturas `docs/tasks/img/010-*.png`.
- Sin modificaciones de `core/`, `config/`, `render/`, `app.ts`, `main.ts`, `ai/`, `civic/`, otros archivos de `engine/` / `ui/` ni backend. Sin dependencias nuevas.

### Verificación de aceptación
- `npm run build` desde `frontend/`: correcto, TypeScript y Vite. Vite muestra el aviso de bundle mayor de 500 kB; no hay errores de compilación. No se cambia la configuración del build ni la entrada principal.
- `npm test -- --reporter=verbose`: **121 pruebas correctas en 11 archivos**: 99 existentes y 22 nuevas. Se conservan las pruebas de capas sin tráfico.
- Cobertura nueva: adyacencia y rutas por 4 vecinos; copia de resultados y caché; invalidación al cambiar calles; coches/buses sin paso por `vianants` y desvíos legales; puentes; prioridades a pie/bus/bici/coche y cobertura del 50 %; paradas cercanas en una misma línea; círculo completo; paradas colocadas y nombres únicos; fallos atómicos sin camino; intensidad mayor en calles compartidas y en horas punta; disminución de coches y carga al añadir bus; cadena de cuidados del 15 % y 3 trayectos; estudiantes/actividad y fines de semana; invalidación solo por datos relevantes; mapa real y determinismo; ruido 0,4/0,6 con tráfico y rechazo de franjas erróneas; decisiones principales y fallback; independencia de datos del balance; límite de agentes, movimientos fraccionales, aceras, franja de madrugada, paradas de 1 s y partición de fotogramas.
- `PYTHONDONTWRITEBYTECODE=1 /Users/paujimenezmoreno/hackeps/cuitat-compartida/backend/.venv/bin/python -m pytest -p no:cacheprovider` desde `backend/`: **82 pruebas correctas**, usando el entorno existente y sin escribir en backend.
- `git diff --check` y comprobación de diff preparado para commits: correctos. Escaneo de `.ts` en `sim/`, `citizens/` y `engine/mandate.ts`: sin Three.js ni `window`/`document`. `MandateReview` tampoco importa Three.js.
- Se reutilizaron temporalmente las dependencias ya instaladas mediante un enlace `frontend/node_modules`, retirado antes de terminar.

### Rendimiento
Medición en este Mac, Node **26.8.1**:

| Operación | Caso | Media | p95 / máximo medido | Límite |
|---|---|---:|---:|---:|
| `computeTraffic` | 64 × 48, 150 edificios, red de 12 calles horizontales y una conexión vertical, caché de rutas vacía por recálculo | **9,853 ms** | **11,818 ms** | <50 ms |
| `agents.update` + `snapshot` | 150 agentes, 1.000 fotogramas tras 100 de calentamiento | **0,0074 ms/fotograma** | — | <5 ms en la prueba |
| `computeLayers` existente | 64 × 48, 300 fuentes | 0,324 ms | 0,572 ms p95 | <10 ms |

El tiempo combinado de agentes incluye obtener y copiar las posiciones; es una cota superior del coste de `update` solo. El benchmark de tráfico hace 5 calentamientos y 10 mediciones completas, cada una con un nuevo grafo/caché. La optimización usa vecindad con índices enteros y árboles BFS reutilizados por origen y tipo de movilidad.
Comando: `npm test -- src/sim/traffic.test.ts src/citizens/agents.test.ts --reporter=verbose`. El registro de la ejecución final está en `/private/tmp/ciutat-010-work/final-tests.log` (temporal, fuera de git).

### Revisión visual y capturas
Se sirvió una copia temporal de los mismos archivos entregados con `npm run dev -- --host 127.0.0.1 --port 5178 --strictPort` y se verificó en navegador a **844 × 390**.
- Creado un carril bici **5,25 → 23,25** y una línea **6,21 → 6,25 → 20,25** usando los controles de la interfaz. En la mañana se observaron **51 agentes** y los cuatro modos (`pedestrian,car,bike,bus`). Los ejemplos de posiciones expuestos por el banco cambiaron entre observaciones; no son agentes aleatorios sin destinos.
- En una comprobación solo con la línea de bus, la demanda de viajes en coche bajó de **26,044** a **18,564**; con el carril bici además, quedó en **9,724**, con 8,84 viajes ponderados en bici y 7,48 en bus. Las cifras son personas-trayecto agregadas, no enteros ni vehículos visibles.
- La capa Trànsit se activa, usa la malla real y conserva su leyenda. El editor ocupa 252 px, menos del 40 % del ancho. Se probó también la colocación de un carril directamente sobre el mapa.
- El balance ocupa el viewport exacto, con cabecera y cierre/Continuar fijos y cuerpo desplazable. Se observaron **9 indicadores**, **8 series** y **24 puntos** de historial real (3 días × 8 colectivos), decisiones con ganadores/perdedores y el mensaje de crónica pendiente. No hay una puntuación única.
- Mientras el modal estaba abierto, las posiciones de la muestra permanecieron iguales. Continuar cerró el diálogo, devolvió el foco al botón de apertura y reanudó el movimiento. Se restableció el tamaño del navegador al terminar.
- La prueba visual detectó que el primer timestamp RAF puede preceder a la inicialización del controlador. Se corrigió limitando el primer delta a cero; no se repitió el error después de la corrección. Las comprobaciones posteriores funcionaron con ~60 fps observados en ese navegador; no es una prueba en móvil físico.

Capturas PNG:
- [Ciudad con agentes reales](img/010-city.png).
- [Capa de tránsito](img/010-traffic.png).
- [Radar y decisiones del mandato](img/010-mandate.png).
- [Evolución y crónica pendiente](img/010-mandate-history.png).

### Decisiones y notas para el integrador
- La red sale de `state.roads`, incluidos puentes. Los edificios entran por casillas adyacentes; si no hay acceso o destino alcanzable, no se inventa una ruta. `RoadNetwork.update` invalida las cachés; el controlador de tráfico lo hace automáticamente cuando cambia la entrada relevante.
- Las rutas y viajes se calculan por edificio/colectivo/franja, sin simular cada persona. Se usa el reparto de `engine/population.ts`. Los cuidados se generan para un 15 % de residentes, sin atribuirlos a un género/colectivo; necesitan escuela/zona infantil y mercado/comercio existentes. Los estudiantes buscan la fuente activa más intensa del catálogo/parque/comercio; no se modifica el cálculo de satisfacción ni se añaden habitantes individuales.
- El umbral a pie se mide en aristas de calle de la ruta (≤8). El bus requiere acceso a dos paradas distintas de la misma línea, a ≤3 casillas de los extremos y con conexiones peatonales. Después se prueba cobertura de bici ≥50 %, coche con camino legal o, si solo queda acceso peatonal, a pie. No se permite a coches/buses cruzar una calle de peatones.
- Los pasajeros en bus no emiten tráfico como buses individuales: el coche usa ocupación provisional 1,5 y cada línea válida añade su circulación física al índice de carga. Las estadísticas son porcentajes/tiempo medio ponderados por personas-trayecto; las cadenas de cuidados cuentan cada tramo.
- Los buses visibles recorren el circuito y paran 1 s en las paradas. La muestra es determinista, está limitada a 150 y baja en madrugada; no determina los números de la simulación. Se respetan preferencias de movimiento reducido en el banco.
- **Parámetros provisionales para pasar a configuración:** factores de demanda por franja/colectivo, velocidades, pesos/escala de tráfico, ocupación del coche, distancias de acceso, espera/paradas y muestreo de madrugada. Están detallados en README y petición de contratos. El ruido real se emite con radio 2, atenuación radial y 0,4 × intensidad, multiplicado por 1,5 de noche/madrugada. También puede haber carga ligera de peatones/bicis en `vianants`; allí nunca hay coches ni buses. Sin malla real, las capas conservan íntegro el comportamiento anterior.
- `computeLayers(..., { traffic })` recibe una malla de la misma dimensión/franja. Su campo traffic es autoritativo: no se vuelven a aplicar reducciones del catálogo/políticas sobre una carga ya calculada. Los otros efectos de ruido/capas permanecen. Conectar la carga real y las rutas a la satisfacción de producción lo hará el integrador después de la 008.
- Los tipos derivados compartidos todavía no están en `core/`: se documenta la petición para `TrafficGrid` / `TrafficTrip` y `MandateReviewData`. Se usan adaptadores estructurales locales con los tipos existentes. No se han modificado contratos, guardado, versión ni backend.
- Las líneas guardadas conservan sus paradas si luego se desconecta una calle; se excluyen del servicio y se recalculan cuando vuelve a existir camino. La economía final debe recibir `busLines.length`, como pide la tarea. Fuera del alcance de esta tarea, el integrador debe asegurar que los guardados antiguos sin ese campo se normalizan a `busLines: []`; `save.ts` no se ha modificado.
- El balance usa límites de días inclusivos, copia todos los datos y clasifica las decisiones por suma de `abs(delta)`. Si faltan impactos, completa con las construcciones/políticas más recientes (incluidos zonas y buses). Efectos de protagonistas se relacionan con sus grupos presentes; ganancias/pérdidas de un mismo grupo se suman antes de mostrar signo. Sin historial se usa la felicidad actual; los límites con datos incompletos usan la última muestra anterior o la primera disponible.
- El banco conserva sus atajos previos de construcción gratuita/desbloqueos y reloj provisional, añade objetivos numéricos de felicidad y un indicador de movilidad de prueba (`clamp(100 − 2 × tiempo medio, 0, 100)`). No reemplaza `app.ts`, ni reproduce todo el crecimiento al saltar el reloj, ni solicita IA. La crónica real la pide la 008: el componente ya admite `ChronicleResponse` y muestra hasta tres voces, o el texto de espera cuando es null.
- Sin bloqueos pendientes para los criterios de esta tarea. Los README explican APIs, pruebas y reproducción de las escenas; la revisión/integración queda a Claude.

## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`.**

Comprobado sobre la fusión con `main` (002–007 + 004 + 006): `npm run build` correcto y **131 tests** correctos. Rutas sin coches por `vianants`, elección de modo, el bus baja el tráfico de coches (26 → 18,6 viajes), agentes deterministas ≤ 150. Tráfico ~10 ms, agentes ~0,01 ms por fotograma. Capturas: ciudad viva con agentes y el Balanç del mandat (radar sin puntuación única, decisiones con ganadores y perdedores, frase final).

**Arreglo del supervisor al integrar:** las partidas guardadas antes de añadir `busLines`, `groupModifiers` e `incomeModifiers` se normalizan al cargar (y se validan). Test añadido.

Pendiente para el integrador:
1. Conectar tráfico, agentes, buses y balance en `app.ts` (y `busLines.length` en la economía).
2. **Las decisiones del balance salen con impactos casi nulos** ("+<0,1"): al construir, guardar la previsión ▲▼ como `impacts` del `DecisionRecord`, para que el balance muestre quién ganó y quién perdió de verdad.
3. Pasar los parámetros provisionales de tráfico a config; peticiones de tipos en `docs/CONTRACT_REQUESTS.md`.
