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
