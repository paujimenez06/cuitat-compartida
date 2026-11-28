# Tarea 005 — Satisfacción, barras, indicadores y perspectivas

**Estado:** Integrada
**Carpeta de trabajo:** `~/hackeps/cuitat-005` (worktree ya creado, rama `task/005-satisfaccion` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/engine/` **excepto `grid.ts`** (puedes ampliar `index.ts` y los archivos de la tarea 003).
- `frontend/src/ui/` (componentes nuevos).
- `frontend/ui-preview.html` y `frontend/src/ui/preview.ts` (página de prueba visual, nueva).

**No toques:** `core/`, `config/`, `render/`, `dev/`, `main.ts`, backend. (La tarea 002 está trabajando en paralelo en `config/`, `render/`, `dev/` y `main.ts`.)

## Objetivo
El corazón del reto (requisito 4): **calcular cómo vive cada colectivo y cada protagonista la ciudad** y **mostrarlo con barras**. GDD: secciones 9 (indicadores y barras), 10.3 (fórmula) y 10.4 (felicidad).

Como `map.json` aún no existe, los tests usan un **mapa sintético** (como en la tarea 003).

---

## A. Población por colectivo (`engine/population.ts`)
Todavía no hay habitantes individuales. Reparto provisional (constantes en `engine/`, anótalas en el informe para pasarlas a config):
- Residentes de cada edificio `residential` repartidos por colectivo: joves 12 %, gent_gran 18 %, families 25 %, dones_nit 10 %, mobilitat_reduida 6 %, nouvinguts 11 %, estudiants 12 %, comerciants 6 %.
- Además, cada edificio `commercial` aporta `jobs × occupancy` personas al colectivo `comerciants` (su "casa" a efectos de cálculo es la tienda).
- Resultado: para cada colectivo, lista de `{ cell, people }`.

## B. Satisfacción (`engine/satisfaction.ts`)
Fórmula del GDD 10.3, con estas concreciones:
- **Necesidades a partir de capas** (0–100), muestreando con `sampleLayers` de `layers.ts`:
  - `quiet = 100 − noise` (de noche y madrugada, el ruido cuenta ×1.5 antes de restar).
  - `safety`: de noche/madrugada `0.7 × light + 0.3 × min(activity, 60) / 0.6`; de día/tarde 70 fijo.
  - `activity = activity`, `cleanliness = cleanliness`, `accessibility = accessibility`.
  - `mobility = 100 − 0.5 × traffic` (provisional hasta el tráfico real de la tarea 10).
- **Dónde se mira:** casa (peso 0.6, media en radio 2 de la casa) y "recorridos" (peso 0.4). Mientras no haya rutas, recorridos = media del distrito de la casa (o radio 6 si no hay distritos). Usa los pesos de `balance.happiness.homeWeight` y `routeWeight`.
- **Franja:** cada colectivo y protagonista se evalúa en la franja actual, **excepto `dones_nit`**, que siempre usa los valores de noche.
- `satisfaccion_base = Σ (peso_n × valor_n) / Σ peso_n` con los pesos de `colectivos.json` (colectivos) o `needs` (protagonistas).
- **Protagonistas:** `+ aiModifier` + suma de `memory[].modifier`, **todo recortado a ±15** (`balance.ai`), luego `clamp(0, 100)`.
- **Suavizado:** el valor mostrado se mueve hacia el objetivo con `balance.happiness.smoothingGameSeconds` (~3 s) para que las barras se animen. Funciones separadas: `computeTargets(...)` (puro) y `smooth(current, target, dt)`.
- Actualiza `Building.satisfaction` de cada edificio residencial (media de sus colectivos).

## C. Felicidad e indicadores (`engine/happiness.ts`)
- `HappinessSnapshot`: `byGroup` (media ponderada por personas), `byProtagonist`, `general` = media de todos los colectivos ponderada por personas, con cada protagonista contando como **3 personas** (`balance.happiness.protagonistWeight`).
- `CityIndicators` (0–100, GDD 9.2), fórmulas:
  - `coexistence` = general − 5 × conflictos activos − 10 × protestas activas.
  - `perceivedSafety` = media de `safety` **de noche** en las casas de todos.
  - `noise` = media de `noise` en las casas (más alto = peor).
  - `cleanliness` = media de `cleanliness` en las casas.
  - `mobility` = media de `mobility`.
  - `inclusion` = satisfacción del colectivo más bajo.
  - `publicSpaceUse` = media de `activity` en casillas `park` y calles `vianants` (si no hay, media de `activity` en calles).
  - `activity` = media de `activity` en calles.
  - `cost` = `100 × min(1, mantenimiento / max(ingresos, 0.01))` (más alto = peor), con `getEconomy` de la tarea 003.
- `happinessHistory`: una entrada por día de juego (al cambiar de día).
- Conecta todo en la fachada `Engine` (`index.ts`): recálculo al construir, retirar, activar/desactivar política y cambiar de franja; suavizado en cada `advance`; emite `happinessUpdated`. Sustituye la felicidad provisional de la tarea 003, de modo que la economía use la felicidad real.

## D. Previsión ▲▼ (`engine/forecast.ts`)
- `forecastBuild(map, state, action)` donde `action` es colocar o retirar un elemento, trazar calle o activar una política. Devuelve el **cambio esperado** por colectivo y por protagonista (objetivo después − objetivo antes, sin suavizado), sin modificar el estado.
- Lo usará la UI antes de confirmar una construcción. Debe tardar < 30 ms en el mapa de 64 × 48.

## E. Perspectivas (`engine/perspective.ts`)
- `perspectiveHeatmap(map, state, perspective, period)` → `Heatmap` (contrato) donde cada casilla vale **la satisfacción que tendría ese colectivo o protagonista si viviera ahí** (misma fórmula, usando la casilla como casa).
- Es lo que pintará "Veure la ciutat com…" (GDD 9.6). < 50 ms en 64 × 48.

## F. Componentes de UI (`frontend/src/ui/`)
HTML/CSS normal, **sin frameworks**, textos en **catalán**, pensados para móvil en horizontal (GDD 15 y 15.1). Cada componente: `mount(container)`, `update(datos)`, `destroy()`. **No los conectes a `main.ts`** (lo hará el integrador).
- `HappinessBar`: barra de felicidad general (color de rojo a verde) con número; al tocarla despliega el **desglose por colectivo**: una barra por colectivo con nombre en catalán, valor y **flecha ▲▼** según la tendencia (comparando con el valor de hace ~10 s de juego). Animación suave al cambiar.
- `IndicatorsPanel`: las 9 barras de indicadores con su nombre en catalán ("Convivència", "Seguretat percebuda", "Soroll", "Neteja", "Mobilitat", "Inclusió", "Ús de l'espai públic", "Activitat", "Cost"). En "Soroll" y "Cost", más alto se pinta peor.
- `ForecastBadge`: lista compacta de ▲▼ por colectivo y protagonista a partir de `forecastBuild` (solo los cambios de más de 1 punto, ordenados por magnitud), para mostrar junto al cursor de construcción.
- `ProtagonistCard`: ficha (GDD 9.5) con nombre, edad, barra de satisfacción, barras por necesidad, últimos 3 recuerdos y el origen de los modificadores ("+5 per l'assemblea").
- **Página de prueba** `frontend/ui-preview.html` + `src/ui/preview.ts`: monta los 4 componentes con datos de ejemplo que cambian cada 2 s. Se abre en `npm run dev` → `/ui-preview.html`.

---

## Fuera de esta tarea
Rutas reales y tráfico (tarea 10), zonas y crecimiento (tarea 4), HUD completo y menús (tarea 6), conectar con `main.ts` y la vista 3D (integrador), IA.

## Criterios de aceptación
- [x] `npm run build` y `npm test` pasan.
- [x] Tests de: necesidades desde capas (incluido ruido ×1.5 de noche y seguridad de día fija), `dones_nit` usa siempre la noche, recorte ±15 de los protagonistas, peso ×3 de los protagonistas en la felicidad general, las 9 fórmulas de indicadores, que la economía usa la felicidad real, `forecastBuild` no modifica el estado y **da signos opuestos para colectivos distintos** en un caso como "terraza junto a viviendas" (joves ▲, gent_gran ▼), y la perspectiva devuelve un mapa del tamaño correcto.
- [x] Tiempos medidos de `forecastBuild` y `perspectiveHeatmap` anotados en el informe.
- [x] `/ui-preview.html` muestra los 4 componentes y se ven bien a 844 × 390.
- [x] `engine/` sigue sin Three.js ni DOM; los componentes de `ui/` no importan Three.js.
- [x] README de `engine/` y `ui/` actualizados.

---

## Informe de Codex
### Resultado
Implementada la tarea en el worktree `cuitat-005`, conservando la rama `task/005-satisfaccion`.
Cada colectivo y protagonista comparte la misma fórmula para satisfacción, previsiones y perspectivas.
La fachada utiliza felicidad calculada para ingresos, suaviza las barras en tiempo de juego y guarda una muestra por día.
Los cuatro componentes se prueban en `/ui-preview.html`, con textos en catalán y sin conectar `main.ts`.

### Archivos
- Nuevos en `frontend/src/engine/`: `population.ts`, `satisfaction.ts`, `happiness.ts`, `forecast.ts`, `perspective.ts`, `satisfaction.test.ts`.
- Ampliados en `frontend/src/engine/`: `index.ts`, `state.ts`, `engine.test.ts`, `README.md`.
- Nuevos en `frontend/src/ui/`: `HappinessBar.ts`, `IndicatorsPanel.ts`, `ForecastBadge.ts`, `ProtagonistCard.ts`, `common.ts`, `labels.ts`, `index.ts`, `components.css`, `preview.ts`, `preview.css`.
- Actualizado `frontend/src/ui/README.md`; añadidos `frontend/ui-preview.html` y `docs/tasks/img/005-preview.png`; actualizado este informe.
- Sin cambios en `grid.ts`, `core/`, `config/`, `render/`, `dev/`, `main.ts` ni backend. Sin nuevas dependencias.

### Comandos y aceptación
- `npm run build` desde `frontend/`: correcto, TypeScript y Vite. Permanece el aviso del bundle existente de más de 500 kB; no es un error y la entrada principal no se ha cambiado.
- `npm test -- --reporter=verbose`: **59 pruebas correctas en 4 archivos** (17 nuevas de satisfacción y 42 existentes).
- Cobertura nueva: reparto exacto de población y comerciantes; las seis necesidades; ruido nocturno ×1,5; seguridad diurna 70; muestreo radial/distrito y sus pesos; noche permanente para `dones_nit` y Laia; suma IA+recuerdos limitada a ±15 y satisfacción a 0–100; ponderación por personas y protagonistas ×3; satisfacción residencial; suavizado independiente del tamaño del paso; las nueve fórmulas de indicadores; felicidad real en economía; recálculo tras acciones; historial diario independiente; previsión sin mutación y signos opuestos en terraza (jóvenes/Pau suben, gente mayor/Montse bajan); previsión de retirar, calles y política; dimensiones y coincidencia de perspectiva con los objetivos; rendimiento.
- Se adaptó una prueba existente de economía a la nueva felicidad variable: compara un avance grande a ×4 con 120 pasos de un segundo, en vez de asumir que la renta permanece constante al cambiar de franja.
- `PYTHONDONTWRITEBYTECODE=1 /Users/paujimenezmoreno/hackeps/cuitat-compartida/backend/.venv/bin/python -m pytest -p no:cacheprovider` desde `backend/`: **27 pruebas correctas**, sin escribir en backend.
- `git diff --check`: correcto. Búsqueda en `.ts`: motor sin referencias a `window`/`document` ni imports de Three.js; UI sin imports de Three.js.
- Se reutilizaron temporalmente dependencias de frontend y el entorno Python existentes. El enlace temporal `frontend/node_modules` se retiró antes de terminar.

### Rendimiento
Prueba reproducible en `satisfaction.test.ts`: **64 × 48**, **200 viviendas**, **300 fuentes** (parques y farolas), distrito con todas las casillas; 5 ejecuciones de calentamiento y 20 mediciones de cada función, con Node **26.8.1** en este Mac.

| Función | Media | p95 | Máximo | Límite |
|---|---:|---:|---:|---:|
| `forecastBuild` | 5,117 ms | 5,714 ms | 7,409 ms | <30 ms |
| `perspectiveHeatmap` | 5,033 ms | 5,372 ms | 5,488 ms | <50 ms |

También se comprueba la perspectiva sin distritos (recorridos por radio 6) por debajo de 50 ms. El cálculo de capas conserva su prueba y pasó con media 0,265 ms. Las sumas prefijas por fila y las medias reutilizadas evitan recalcular recorridos completos por cada colectivo/casilla.
Comando: `npm test -- src/engine/satisfaction.test.ts --reporter=verbose`.

### Revisión visual
- `npm run dev -- --host 127.0.0.1 --port 5175 --strictPort`; navegador en `/ui-preview.html` (copia temporal de los mismos archivos entregados).
- Verificado explícitamente **844 × 390**: página sin desbordamiento horizontal ni vertical, panel de 326 px sin scroll interno y mapa decorativo con **67,3 %** del ancho.
- Cuatro componentes montados. Nueve indicadores visibles, colores invertidos para Soroll/Cost, lista compacta ▲▼ ordenada por magnitud, ficha de Montse con sus seis necesidades, últimos tres recuerdos y fuentes (incluido “+5 · per l’assemblea”). La ficha completa termina dentro del viewport.
- Desplegable de felicidad con los ocho colectivos y tendencias ▲▼, números cambiando cada 2 s; Escape lo cierra. Al abrirlo se oculta el otro panel; los botones alternan indicadores y ficha. Sin errores ni avisos de consola.
- Captura: [vista de prueba a 844 × 390](img/005-preview.png). Se restableció el tamaño de navegador al terminar.

### Decisiones y notas para integración
- **Pasar a config:** `RESIDENT_SHARES` mantiene los porcentajes pedidos (joves 12 %, gent_gran 18 %, families 25 %, dones_nit 10 %, mobilitat_reduida 6 %, nouvinguts 11 %, estudiants 12 %, comerciants 6 %). No se redondean personas fraccionales. Los empleos comerciales ocupados se suman a comerciantes.
- `computeTargets` es puro y devuelve también las necesidades de protagonistas y satisfacción objetivo de edificios. Se usa radio euclídeo 2 para casa; para recorridos, media del primer distrito que contiene la casa, o radio 6 si no hay uno. Se convierten necesidades por separado y después se mezclan con los pesos configurados.
- Protagonistas de `dones_nit` usan siempre noche. Se suma `aiModifier` con todos los recuerdos y se recorta el conjunto a los límites de `balance.ai`; no se duplican efectos de asamblea.
- Grupos sin personas y ciudad completamente vacía usan 50 neutral; los grupos se ponderan por sus personas y los protagonistas se añaden aparte a la felicidad general con peso 3. Inclusión toma el mínimo de las ocho barras. Para indicadores de casas se cuentan residentes, comerciantes en su tienda y cada protagonista una vez; el ×3 se aplica a felicidad general.
- Se mantienen las fórmulas explícitas de la tarea: las políticas influyen por sus capas. No se añaden por segunda vez `groupDeltas`/`indicatorDeltas` a las fórmulas de esta tarea.
- Suavizado exponencial con la constante de 3 s configurada (63 % del cambio a los 3 s; 95 % a los 9 s), sin movimiento en pausa. Se integra analíticamente la curva de felicidad en los ingresos para que el dinero no dependa de la frecuencia de fotogramas. Los saltos también suavizan por el tiempo de juego recorrido y respetan cada frontera de franja/día.
- `Engine` sustituye los valores iniciales provisionales al construirse. Expone `targets` y `refreshHappiness(immediate?)`; además de acciones/franjas, refresca tras `buildingsChanged`, `reactionsReceived`, `conflictResolved` y `assemblyClosed`. El integrador debe aplicar primero los datos a `state` y después emitir el evento; este módulo no inventa efectos de IA ni población. Se conserva la misma versión de guardado.
- Las perspectivas y previsiones usan la misma fórmula, no la satisfacción suavizada; una acción inválida financieramente devuelve `valid: false` y diferencias cero. La validación de casillas/desbloqueos sigue correspondiendo al integrador.
- En UI, `gameSeconds` es absoluto de juego, no de reloj real. `modifierSources` permite traducir `causeId` a una fuente legible. Se reutilizan nodos de barras para animar transiciones y se respeta movimiento reducido.
- `/ui-preview.html` es una entrada de desarrollo, como pide la tarea; el build de producción conserva la entrada principal existente. La vista utiliza datos de ejemplo y mapa CSS decorativo. La conexión con el juego real y sus menús queda al integrador.
- Sin bloqueos pendientes de la tarea.

## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`.**

Comprobado sobre la fusión con `main` (002 + 003 + 007): `npm run build` correcto y **75 tests** correctos. Fórmulas fieles al GDD (ruido ×1,5 de noche, seguridad diurna 70, `dones_nit` siempre de noche, ±15 de protagonistas, ×3 en la felicidad general, 9 indicadores). Previsión con signos opuestos en la terraza (Montse ▼6,2, Pau ▲4,8). Rendimiento: previsión ~5 ms, perspectiva ~5 ms. Captura de `/ui-preview.html` correcta a 844 × 390, en catalán.

Pendiente (no bloquea):
1. `RESIDENT_SHARES` y las bases de capas a `balance.json`.
2. Los efectos de IA sobre **colectivos** necesitan un campo en el estado: el integrador añade `GameState.groupModifiers` para la tarea 008.
