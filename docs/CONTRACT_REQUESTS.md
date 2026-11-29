# Peticiones de contratos

## Tarea 004 — Persistir el progreso del crecimiento

La tarea permite llevar los temporizadores fuera de `GameState`. La implementación utiliza un `WeakMap` por partida, por lo que funciona sin cambiar contratos: `state.randomSeed` conserva la secuencia aleatoria, pero al cargar/reemplazar la partida se reinician el resto del intervalo de crecimiento, los segundos consecutivos de felicidad/descontento y la capacidad base de edificios vaciados.

Para que guardar/cargar preserve exactamente esos avances, se propone que el integrador añada en una tarea de persistencia un campo opcional con datos equivalentes a `growthRemainder` y `buildingTimers: Record<uid, { happySeconds, unhappySeconds, baseResidents }>` y sus validadores/espejos. Hasta entonces, `resetGrowth(state)` permite reiniciar explícitamente el módulo y los estados distintos mantienen sus contadores aislados.

No se modifica `core/`, `GameState`, la versión del guardado ni el backend en la tarea 004. Esta petición no bloquea el crecimiento en una sesión ni los criterios de aceptación de la tarea.


## Tarea 010 — Tipos derivados de tráfico y balance, y parámetros de movilidad

`BusLine` y `GameState.busLines` ya existen y se usan sin modificar contratos. Faltan tipos compartidos para comunicar los resultados derivados entre `sim`, `citizens`, las capas y la UI del balance.

Se propone trasladar al contrato común las estructuras equivalentes a `TrafficGrid` / `TrafficTrip` y `MandateReviewData` de esta tarea: dimensiones, franja, intensidad por casilla (`Float32Array`, datos de ejecución), viajes agregados con modo/ruta/personas/colectivo, líneas válidas y estadísticas de porcentajes/tiempo; y el resumen de mandato con felicidad inicial/final/diferencia, decisiones clasificadas, indicadores e historial. Son resultados derivados: no se propone añadirlos al guardado ni cambiar su versión.

Hasta esa revisión, `citizens/AgentTrafficInput`, `engine/TrafficLayerInput` y las props de `ui/MandateReview.ts` son adaptadores estructurales locales basados en los tipos existentes de `core/`. `TrafficGrid` se define dentro de `sim/traffic.ts`; solo el banco de pruebas hace la conexión. Los módulos no importan entre sí nuevos contratos ajenos a `core/`. La dependencia explícita de tráfico de `engine/population.ts` para el reparto ya estaba autorizada por la tarea. No se ha editado `core/` ni el backend.

También se propone mover los parámetros provisionales a `balance.json` y `BalanceConfig`: velocidades a pie/bici/coche/bus 0,8/1,8/2,2/1,6 casillas por segundo de juego; pesos de carga 0,15/0,25/1,4/3; escala de intensidad 2; ocupación de coche 1,5; distancia a pie 8 y acceso al bus 3; proporción de cuidados 15 %; espera de bus 3 s y parada de 1 s; factores de viajes por franja/colectivo y muestreo de madrugada. El ruido 0,4 × tráfico y ×1,5 de noche aplica exactamente la tarea; el indicador provisional del banco usa 100 − 2 × tiempo medio de viaje. Los valores y decisiones están documentados en README/informe.

Esta petición no bloquea las rutas, los agentes, las capas ni el balance en esta tarea. El integrador conectará el resultado a `app.ts`, a la satisfacción por rutas y a la economía con `busLines.length`, después de las tareas 006/008.

# Peticiones de contrato e integración

## Tarea 008 — Persistencia de convivencia

Para el integrador; no bloquea la preview ni los criterios de la tarea.

1. `engine/save.ts` todavía no valida `groupModifiers` e `incomeModifiers` añadidos
   al contrato. Migrar las partidas v1 antiguas a `{}` y `[]` y validar claves,
   valores finitos, ratios y fechas al cargar. Los consumidores de la 008 toleran
   campos ausentes, pero no sustituye una validación completa de persistencia.
2. Si se requiere continuar plazos parciales al cargar, añadir estado serializable
   para el tiempo continuo de descontento, campañas educativas pendientes y espera
   de protesta. Ahora esos acumuladores son temporales: el descontento se reinicia,
   una educación pendiente deja la incidencia abierta y la petición pendiente
   vuelve a esperar una franja. Decisiones, efectos, repeticiones y protestas ya
   creadas sí permanecen en `GameState`.

La integración en `app.ts`, el consumidor de bloqueos de tráfico/comercio y la UI
de asamblea se describen en los README de `ai/` y `civic/`. Los contratos actuales
permiten conectar esos consumidores sin cambiarlos.

## Codex-028 — Cámara inicial de MapData

Solicito añadir `camera?: { target: [number, number]; zoom: number }` a `MapData` y, si procede, al esquema espejo del mapa. `target` son coordenadas lógicas de casilla, admitiendo fracciones; `zoom` es una ampliación positiva (1 = distancia media, 2 = doble de cerca), no una distancia en unidades del mundo. `cameraStart(map)` en `render/ThreeView.ts` usa mientras un tipo local. Si falta la configuración o es inválida, toma el centro de los edificios iniciales con zoom 1; sin edificios, el centro del mapa. El JSON de Lleida añade únicamente `camera`, sin modificar la geografía ni el núcleo.

Con autorización de Claude-021 en `COORDINACION.txt` (21:17), `ThreeView.renderInfo(): { calls: number; triangles: number }` ofrece a la tarea 033 una copia de las estadísticas del último frame. No cambia `ViewAdapter` ni expone recursos mutables; si el integrador considera necesario formalizarlo en el contrato, puede añadir una interfaz de diagnóstico opcional.

## Lleida: estat d'esdeveniments dins de GameState

`lleida/events.ts` desa el seu estat (boira, Marraco, Aplec, diari, final) en un camp extra `state.lleida` (tipus local `GameWithLleida`). `serialize` ja el conserva perquè és JSON. Si l'integrador ho vol formalitzar, cal afegir `lleida?: LleidaState` a `GameState` i al seu espill Pydantic.

**Resuelto (integrador, 29-11):** `MapData.camera?: MapCamera` y `GameState.lleida?: LleidaState` ya están en `core/contracts.ts` y en `backend/app/schemas.py`. `render/ThreeView.ts` y `lleida/events.ts` usan los tipos del contrato. También se añade `'junction'` a `Placement` en el espejo Pydantic (faltaba desde la 037 y rompía `test_config`).
