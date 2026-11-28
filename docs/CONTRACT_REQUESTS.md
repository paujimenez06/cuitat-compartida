# Peticiones de contratos

## Tarea 004 — Persistir el progreso del crecimiento

La tarea permite llevar los temporizadores fuera de `GameState`. La implementación utiliza un `WeakMap` por partida, por lo que funciona sin cambiar contratos: `state.randomSeed` conserva la secuencia aleatoria, pero al cargar/reemplazar la partida se reinician el resto del intervalo de crecimiento, los segundos consecutivos de felicidad/descontento y la capacidad base de edificios vaciados.

Para que guardar/cargar preserve exactamente esos avances, se propone que el integrador añada en una tarea de persistencia un campo opcional con datos equivalentes a `growthRemainder` y `buildingTimers: Record<uid, { happySeconds, unhappySeconds, baseResidents }>` y sus validadores/espejos. Hasta entonces, `resetGrowth(state)` permite reiniciar explícitamente el módulo y los estados distintos mantienen sus contadores aislados.

No se modifica `core/`, `GameState`, la versión del guardado ni el backend en la tarea 004. Esta petición no bloquea el crecimiento en una sesión ni los criterios de aceptación de la tarea.
