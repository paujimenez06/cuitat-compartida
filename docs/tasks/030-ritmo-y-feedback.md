# Tarea 030 — Ritmo sin cortes y feedback después de decidir

**Estado:** Integrada (hecha por Claude)
**Ola:** 3 (después de integrar la ola 2: usa la cola de avisos de la 026 y los colores de la 024). En paralelo con la **031**.
**Carpeta de trabajo:** `~/hackeps/cuitat-030` · **Rama:** `task/030-ritme`
**Carpetas permitidas:** `frontend/src/engine/index.ts` y `engine/time.ts` (solo la pausa por conflicto), `frontend/src/app.ts`, `frontend/src/render/overlays.ts` (▲▼ flotantes y monedas), `frontend/src/ui/notify/Celebration.ts` (nuevo) y su CSS; tests. Si hace falta un evento nuevo, pídelo en `docs/CONTRACT_REQUESTS.md` y usa los que ya hay.
**No toques:** `ui/panels/`, `ui/ConflictCard.ts`, `ai/`, `civic/` (031), `render/ThreeView.ts`, `render/input.ts`.

## Objetivo
Que la partida fluya y que, después de cada decisión, se vea **a quién** ha afectado.
IPO: **D5** (feedback en tres tiempos), **D8** (ritmo sin interrupciones duras), **H13** (pausa en cada conflicto), **H14** (sin rastro tras confirmar). GDD §9.4 y §15 (monedas, ▲▼, edificios que crecen).

## Qué hacer
1. **Los conflictos no pausan:** al abrirse un conflicto, el motor **baja a ×1** (si iba más rápido) y avisa con prioridad `conflict` (026). Solo pausan las decisiones de construir y las fichas que piden respuesta (asamblea y resolución de conflicto mientras están abiertas). Ajusta los tests del motor que esperaban la pausa.
2. **"Com ho estic fent?"**: al empezar cada día de juego, un aviso `info` de una línea con el cambio más importante desde ayer (felicidad general ▲▼, el colectivo que más ha cambiado, dinero), **sin nota ni puntuación**. Texto local, sin IA. Función pura en `app/` o `engine/` con test.
3. **▲▼ que se quedan 3 s** sobre las casas y vecinos afectados **después de confirmar** (los mismos de la previsión), con fundido al final. Colores `--ui-better`/`--ui-worse`.
4. **Monedas** saliendo de los comercios cuando cobran (muestra de unos pocos edificios cercanos a la cámara, máximo 8 a la vez, `InstancedMesh` o sprites).
5. **Subida de hito** (Poble → Vila → Ciutat…): `Celebration` breve (≤ 2 s, sin bloquear) con el nombre del hito y "Nous elements i nous veïns", y aviso `reward`.
6. Todo respeta `prefers-reduced-motion` (sin animación, solo el aviso).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Test del motor: con velocidad ×4, abrir un conflicto deja la velocidad en ×1 y **no** en pausa; una decisión de construir sí pausa.
- [ ] Test: el resumen diario elige el cambio mayor y no contiene ninguna nota numérica de "puntuación".
- [ ] Test: tras confirmar, los marcadores ▲▼ existen 3 s (reloj falso) y luego desaparecen.
- [ ] Captura o GIF corto `docs/tasks/img/030-*`: confirmar la terraza y ver las ▲▼ que se quedan.

---

## Informe (hecha por Claude)

### Qué se ha hecho
- **Los conflictos no pausan (D8, H13):** `engine/time.ts` → `slowDown(state, max)` y `Engine.slowDown()`. Al abrirse un conflicto, el juego baja a **×1** si iba más rápido; una pausa manual se respeta, y si hay un modal (decisión) se baja la velocidad que se recuperará al cerrarlo. La **asamblea sí pausa** (pide respuesta) y las decisiones de construir también, como antes.
- **▲▼ que se quedan 3 s (H14):** `app.ts` guarda las marcas de la previsión y, al confirmar (`decide` registra la decisión), las vuelve a poner en el grupo `after` durante `AFTER_MARKERS_MS` = 3 s, con fundido al final. `ThreeView.setMarkers` añade la clase `marker-<grupo>` para poder animar cada grupo.
- **Colores de las marcas:** ▲ azul `#2c6f9f`, ▼ naranja `#b55f12` (antes verde/rojo; H11), contraste suficiente con texto blanco.
- **Monedas:** cada 3,5 s con el tiempo en marcha, unos pocos comercios abiertos (1 por cada 6, máx. 8) muestran **+€** que sube y se desvanece en 1,6 s. Etiquetas DOM ligeras (no hace falta geometría nueva); nada en pausa, con la pestaña oculta ni con *reduce motion*.
- **"Com ho estic fent?" (D8):** al empezar cada mañana, un aviso `info` de una línea: benestar general ▲▼, el colectivo que más ha cambiado y el dinero desde ayer, **sin nota** (`app/feedback.ts`, puro).
- **Subida de hito:** `ui/notify/Celebration.ts`: "🎉 Vila · Nous elements i nous veïns", 1,9 s, sin bloquear clics (`pointer-events: none`), decorativa (`aria-hidden`; el aviso `reward` de la 026 ya lo anuncia). Con *reduce motion* no se muestra.
- Contrato: `MapMarker.tone` admite `"coin"` (integrador).

### Pruebas
- `npm run build` y `npm test`: **340 tests** (nuevos: `slowDown` con ×4, pausa manual, modal y asamblea; marcas después de confirmar; monedas solo en comercios abiertos y con máximo; resumen diario sin nota y "es manté"; celebración ≤ 2 s, no bloquea, nada con *reduce motion*). Se reescribió el test del motor que comprobaba la pausa por conflicto y se ajustó uno de orquestación (ahora espera ×1).
- En el navegador con `?demo`: Terrassa → Confirmar deja **4 marcas naranjas** (3 casas ▼1 y "Montse ▼") que desaparecen a los 3 s → `img/030-fletxes-despres.jpg`; a ×4 aparecen hasta 5 monedas; avanzar a la noche abre "Soroll a la plaça de nit" y la velocidad pasa de **×4 a ×1** sin pausa.
- No probado en el navegador: la celebración (la demo no sube de hito); cubierta por test.

## Revisión del supervisor
Hecha e integrada por el supervisor.
