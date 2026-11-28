# Tarea 030 — Ritmo sin cortes y feedback después de decidir

**Estado:** Pendiente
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

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
