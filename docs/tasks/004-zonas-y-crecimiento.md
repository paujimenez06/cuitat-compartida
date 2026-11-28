# Tarea 004 — Zonas, demanda y crecimiento

**Estado:** Integrada
**Carpeta de trabajo:** `~/hackeps/cuitat-004` (worktree ya creado, rama `task/004-zonas` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/sim/` (todo).
- `frontend/src/dev/harness.ts` y `frontend/src/dev/README.md` (para probar las zonas en el banco de pruebas).
- `frontend/src/ui/DemandBars.ts` (componente nuevo; **no edites** `ui/README.md` ni otros archivos de `ui/`).

**No toques:** `engine/` (la tarea 005 lo está cambiando en paralelo), `core/`, `config/`, `render/`, `main.ts`, backend.

## Objetivo
Que la ciudad **crezca sola** como en Skylines: el jugador pinta zonas junto a las calles y los edificios aparecen poco a poco según la **demanda R/C/T**. GDD: sección 4.4 (zonas), 10.4 (edificios que se vacían) y 13 (economía).

---

## A. Pintar zonas (`sim/zones.ts`)
- `paintZones(state, map, cells, zoneType, config)`: marca casillas como zona `residential`, `commercial` o `work`.
- Solo casillas `grass` del mapa, sin calle, sin elemento ni edificio, y a **distancia ≤ 2 (Manhattan) de una calle** (usa `grid.ts`). Las demás se ignoran.
- Coste: el `cost` del ítem de zona del catálogo **por casilla nueva**; si no hay dinero para todas, no pinta ninguna. Volver a pintar una casilla con otra zona la cambia (sin coste) si no tiene edificio.
- `unpaintZones(state, cells)`: quita la zona de casillas sin edificio (sin devolución).
- Cada acción añade un `DecisionRecord` a `state.decisions` (kind `paintZone` / `unpaintZone`, resumen en catalán).
- Devuelve las zonas añadidas o cambiadas.

## B. Demanda R/C/T (`sim/demand.ts`)
`computeDemand(state)` → `{ residential, commercial, work }` en 0–100 (50 = equilibrio). Fórmulas iniciales (constantes en `sim/constants.ts`; anótalas en el informe para pasarlas a config):
- `residents = Σ residents`, `workers = 0.5 × residents`, `jobs = Σ jobs × occupancy` de comercial y trabajo.
- **Residencial** = `clamp(50 + 50 × (jobs − workers) / max(workers, 1) + 0.5 × (felicidad_general − 50))`.
- **Comercial** = `clamp(50 + 100 × (residents/25 − nComercios) / max(residents/25, 1))`.
- **Trabajo** = `clamp(50 + 100 × (workers − jobs) / max(workers, 1))`.
- Con la ciudad inicial (50 habitantes, 1 bar) la demanda residencial y de trabajo debe salir **> 50** para que haya crecimiento al empezar.

## C. Crecimiento (`sim/growth.ts`)
`growthTick(state, map, gameSeconds, config)`, llamado en cada avance del tiempo:
- Cada `GROWTH_INTERVAL` segundos de juego (p. ej. 4 s), para cada tipo de zona con demanda > 55: hasta `k` edificios nuevos (más cuanto mayor la demanda, máx. 3 por tick) en casillas de zona vacías, **prefiriendo las más cercanas a calles y al centro del poble**.
- Edificio nuevo: `density: 1`; residencial 4–6 habitantes; comercial 3 empleos; trabajo 8 empleos; `occupancy` según la demanda; `satisfaction` inicial 60. `uid` estable.
- **Densificar**: un edificio residencial con `satisfaction > 70` durante 1 día de juego y demanda residencial > 60 sube a densidad 2 (×2 habitantes) y luego 3 (×3).
- **Vaciarse** (GDD 10.4): residencial con `satisfaction < balance.happiness.abandonBelow` durante `abandonAfterDays` días → `residents = 0` y `occupancy = 0` (el edificio queda vacío; se puede volver a ocupar si mejora).
- **Determinista**: toda aleatoriedad sale de un generador con semilla `state.randomSeed` (y un contador guardado en el propio estado o derivado del día y el tick). La misma partida produce la misma ciudad.
- Los contadores de tiempo por edificio (para densificar/vaciar) se pueden llevar en una estructura del módulo `sim` indexada por `uid`, sin cambiar `GameState`. Si crees que deben guardarse en la partida, escríbelo en `docs/CONTRACT_REQUESTS.md`.
- Devuelve qué ha cambiado (edificios nuevos, densificados, vaciados) para que la vista y la IA puedan reaccionar.

## D. Componente `DemandBars` (`ui/DemandBars.ts`)
Tres barras verticales pequeñas "R", "C", "T" (colores verde, azul y amarillo, como las zonas) con tooltip en catalán ("Residencial", "Comercial", "Treball"). API: `mount(container)`, `update(demand)`, `destroy()`. Sin frameworks.

## E. Banco de pruebas (`dev/harness.ts`)
- Añade herramientas **Residencial**, **Comercial** y **Treball** que pintan zonas arrastrando en línea recta (igual que las calles), llamando a `paintZones`.
- Un bucle que llama a `growthTick` y repinta con `view.paintZones` y `view.paintBuildings`.
- Muestra `DemandBars` y la población total.
- Botón provisional "×4" para ver crecer la ciudad rápido.

---

## Fuera de esta tarea
Conectar con la fachada `Engine` (lo hará el integrador cuando terminen esta tarea y la 005), satisfacción real de los edificios (tarea 005), tráfico (tarea 10), hitos (tarea 11).

## Criterios de aceptación
- [x] `npm run build` y `npm test` pasan.
- [x] Tests de: solo se pinta a ≤ 2 de una calle y sobre `grass`; cobro por casilla nueva y fallo atómico sin dinero; demanda con la ciudad inicial (R y T > 50); el crecimiento crea edificios solo en zonas del tipo correcto; determinismo (misma semilla → mismos edificios); densificación y vaciado con sus umbrales.
- [x] En el banco de pruebas: pintar zonas junto a una calle y, a ×4, ver aparecer edificios y cambiar las barras R/C/T.
- [x] `sim/` no importa Three.js ni usa el DOM.
- [x] `sim/README.md` explica cada archivo y cómo probarlo.

---

## Informe de Codex

Implementada en el worktree `~/hackeps/cuitat-004`, rama `task/004-zonas`, sin cambiar de rama ni integrar/pushear a `main`.

### Archivos creados o modificados
- Modificado: `frontend/src/dev/README.md`.
- Modificado: `frontend/src/dev/harness.ts`.
- Modificado: `frontend/src/sim/README.md`.
- Creado: `frontend/src/sim/constants.ts`.
- Creado: `frontend/src/sim/demand.test.ts`.
- Creado: `frontend/src/sim/demand.ts`.
- Creado: `frontend/src/sim/growth.test.ts`.
- Creado: `frontend/src/sim/growth.ts`.
- Creado: `frontend/src/sim/index.ts`.
- Creado: `frontend/src/sim/test-fixtures.ts`.
- Creado: `frontend/src/sim/types.ts`.
- Creado: `frontend/src/sim/zones.test.ts`.
- Creado: `frontend/src/sim/zones.ts`.
- Creado: `frontend/src/ui/DemandBars.ts`.
- Creado: `docs/CONTRACT_REQUESTS.md`.
- Creado: `docs/tasks/img/004-crecimiento.png`.
- Modificado: `docs/tasks/004-zonas-y-crecimiento.md` (estado, criterios e informe; revisión del supervisor conservada).

### Qué se ha hecho
- Pintado/reasignación de zonas sobre grass a distancia Manhattan ≤2 de calles, validando ocupación actual de calles, edificios y footprints de elementos. El plan de preview y la compra usan las mismas reglas. Se deduplican celdas, se cobra solo por las nuevas, y un lote sin fondos no cambia nada. Deszonificar conserva edificios y no devuelve dinero. Acciones exitosas registran una decisión en catalán; intentos fallidos y repintados sin cambios no crean decisiones.
- Demanda R/C/T acotada a 0–100; empleos comerciales y de trabajo ponderados por ocupación, residentes de todos los edificios y número de comercios.
- Crecimiento por intervalos de juego, preferencia por calles/centro del poble, hasta 3 edificios por tipo e intervalo, uids estables, LCG basado solo en `state.randomSeed`, densificación, abandono y reocupación. Los resultados son snapshots de las transiciones. Avances largos se parten también en los umbrales de ciclo de vida para conservar el resultado con diferentes tamaños de frame.
- `DemandBars` independiente con `mount`, `update`, `destroy`, colores R/C/T, tooltips y atributos ARIA en catalán; estilos locales, sin tocar CSS global ni otros archivos de UI.
- Banco provisional con herramientas Residencial, Comercial y Treball por arrastre, demanda, población, edificios y ×4. Mantiene una partida provisional y dos mapas: terreno inmutable para sim y máscara de ocupación para la vista. Repinta y emite los eventos ya existentes al crecer; no conecta la fachada Engine ni calcula satisfacción real, impuestos, tráfico o hitos.

### Comandos y comprobaciones
- `git status --short --branch` al empezar y antes de aplicar: `task/004-zonas`, árbol limpio. No se ejecutó checkout/switch/pull ni se creó otra rama.
- `npm run build`: correcto, TypeScript estricto + Vite. Aviso no bloqueante de bundle ~673 kB (~165 kB gzip).
- `npm test`: **82 tests correctos** en 8 archivos; 24 son de sim. Cubren distancia/suelo/ocupación, coste de celdas nuevas, repintado gratis, fallo atómico, retirada, demanda inicial y fórmulas fuera de la excepción, crecimiento por tipos, semilla/uids, preferencia de casillas, umbrales exactos, contadores consecutivos, recuperación y equivalencia de avances largos/frames fraccionarios de 1/60 s.
- `backend/.venv/bin/pytest -p no:cacheprovider` (intérprete existente compartido, ejecutado desde el backend de este worktree): **27 tests correctos**, sin cambios en backend.
- `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`: correcto. Navegador: estado inicial 50 habitantes/21 edificios y R=60/C=100/T=100. Pintar 11 zonas residenciales y activar ×4 produjo 54 habitantes/22 edificios y R≈10.6. Al añadir 7 zonas comerciales y 4 de trabajo, alcanzó **74 habitantes/32 edificios**, con R≈53.6/C≈14.9/T≈52.7. Se vieron edificios nuevos, zonas vacantes y barras actualizadas. Consola sin errores; contador observado ~60 fps.
- Comprobado layout a 844×390 y guardada la captura `docs/tasks/img/004-crecimiento.png`. El tamaño temporal del navegador se restauró. El banco de pruebas se dejó visible para la revisión.
- Los archivos se prepararon y comprobaron en una copia temporal por los permisos de escritura del chat. Después se copiaron solo las rutas permitidas al worktree real y se repitieron build, todos los tests frontend y pytest antes de los commits.
- Sin dependencias nuevas; Prettier se usó desde caché como herramienta temporal. Verificación de imports y `git diff --check` correctas. Commits: `sim: add zoning demand and deterministic growth` y `ui: add zone growth tools and demand bars`.

### Decisiones y constantes provisionales
- **Contradicción de la tarea:** la fórmula residencial con 50 residentes, 25 trabajadores, 3 empleos y felicidad 60 da `50 + 50*(3-25)/25 + .5*(60-50) = 11`, aunque se exige R>50 al inicio. Se aplica un suelo R=60 solo en `poble` con 1–50 habitantes. Se desactiva al superar 50 o cambiar de hito. Las demás fórmulas se respetan literalmente. El supervisor debe revisar esta excepción al migrar el balance.
- `sim/constants.ts`: trabajadores=.5×residentes; equilibrio=50; pesos residencial de empleo=50 y felicidad=.5; objetivo comercial=1/25 residentes; pesos comercial/trabajo=100; distancia de zona=2; intervalo=4 s; umbral de crecimiento>55; `ceil((demanda-55)/15)`, máximo 3 **por tipo** e intervalo; residencial=4–6 habitantes, comercial=3 empleos y trabajo=8; satisfacción inicial=60 y ocupación=demanda/100.
- Densificación: satisfacción>70 durante un día completo y R>60, con otro día para el nivel siguiente. Se multiplica desde la capacidad base (5→10→15), no desde la población ya duplicada. Abandono usa los valores de balance (<25 durante 2 días). Reocupación provisional con satisfacción≥50, R>55 y calle a distancia≤2, en un límite de crecimiento. Estos umbrales nuevos se documentan para pasarlos a config.
- Centro = media de celdas de edificios iniciales del mapa; después de distancia a calle y centro, desempate estable y/x. La semilla LCG se actualiza una vez por nuevo edificio (1664525, 1013904223, módulo 2³²), por lo que se guarda la continuidad de la secuencia sin añadir contador a GameState.
- Los contadores de intervalo, felicidad/descontento y capacidad base viven en un WeakMap por objeto GameState, expresamente permitido por la tarea. `resetGrowth` reinicia una partida si se reutiliza el objeto. Nueva petición en `docs/CONTRACT_REQUESTS.md` para persistir esos datos más adelante; no se modifica el contrato ni la versión del guardado.
- Las zonas con edificio permanecen en el estado, pero la vista solo pinta las vacantes. Calles o elementos nuevos deszonifican sus celdas libres para evitar zonas obsoletas. El presupuesto provisional de zonas empieza en 5.000 €; las herramientas previas de calles/elementos conservan su comportamiento gratuito de banco de pruebas.

### Límites y dudas
- Al guardar/cargar reemplazando GameState, los contadores externos se reinician; una vivienda ya vacía sin capacidad recordada toma una base provisional de 4. La petición de contrato recoge la continuidad exacta pendiente. No bloquea los criterios de esta tarea, que autorizan contadores externos.
- No se cambia la fachada Engine ni los archivos que está trabajando la tarea 005. La conexión con el reloj/economía/satisfacción definitivos corresponde al integrador. El reloj provisional y el botón visual día/noche son independientes.
- No se han tocado `engine/`, `core/`, `config/`, `render/`, `main.ts`, `ui/README.md`, otros archivos de UI ni backend.

### Captura
![Crecimiento a 74 habitantes y 32 edificios](img/004-crecimiento.png)

## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`.**

Comprobado sobre la fusión con `main` (002 + 003 + 005 + 007): `npm run build` correcto y **99 tests** correctos. Crecimiento determinista, cobro solo por casillas nuevas, fallo atómico sin dinero, densificación y vaciado con umbrales, y prueba en el navegador hasta 74 habitantes y 32 edificios.

**Arreglo del supervisor al integrar:** el banco de pruebas creaba un `GameState` sin `groupModifiers` ni `incomeModifiers` (campos añadidos por el integrador después de crear la rama). Añadidos.

**Bien visto por Codex:** la fórmula residencial de la tarea daba R ≈ 11 con la ciudad inicial, aunque se pedía R > 50. El suelo provisional (R ≥ 60 en "poble" con ≤ 50 habitantes) es aceptable para la hackathon.

Pendiente para el ajuste de balance (tarea 011):
1. Al pasar de 50 habitantes la demanda residencial cae de golpe (de 60 a ~11) si no hay empleo. Suavizar: bajar `RESIDENTIAL_JOB_WEIGHT` (p. ej. 25) o `WORKER_RATIO`, y quitar el suelo.
2. Pasar `sim/constants.ts` a `balance.json`.
3. Petición de contrato de `docs/CONTRACT_REQUESTS.md` (persistir los temporizadores del crecimiento): se atenderá en la tarea de guardado y demo.
4. Conectar `sim` con la fachada `Engine` y con la pestaña Zones de la UI (integrador, tras la 006).
