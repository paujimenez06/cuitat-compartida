# Tarea 031 — Transparencia de la IA, informe imprimible y guía de taller

**Estado:** Pendiente
**Ola:** 3 (después de integrar la ola 2: usa `PanelHost` de la 025 y el menú ☰ de la 022). En paralelo con la **030**.
**Carpeta de trabajo:** `~/hackeps/cuitat-031` · **Rama:** `task/031-ia-transparent`
**Carpetas permitidas:** `frontend/src/ui/ai/` (nuevo: insignia, "Per què?", página "Com funciona la IA"), `ui/ConflictCard.ts`, `ui/IncidentCard.ts`, `ui/PetitionCard.ts`, `ui/AssemblyChat.ts`, `ui/MandateReview.ts`, `ui/panels/NoticesPanel.ts` (solo el feed), sus CSS (`ui/ai/ai.css`, `print.css` nuevo) y tests; `frontend/src/ai/` (solo exponer qué contexto se envió en cada llamada); `docs/TALLER.md` (nuevo).
**No toques:** `engine/`, `app.ts`, `render/` (030), `backend/` (si hace falta un campo nuevo en la respuesta, pídelo en `docs/CONTRACT_REQUESTS.md`).

## Objetivo
Que el jurado vea una IA **explicable** y una herramienta útil para el aula y la participación.
`JURAT.md` **E1** (transparencia) y **E3** (mode taller); GDD §1 (requisito 5: uso real de IA) y §9.7 (Balanç del mandat). Regla de oro (GDD §14).

## Qué hacer
1. **Insignia** en cada texto generado (reacciones, feed, conflictos, asamblea, crónica): **✦ IA** si `source === "ai"` (o `"demo"`, grabado de la IA), **⚙ Text local** si `source === "fallback"`. Con `title`/`aria-label`: "Text generat per IA" / "Text local, sense IA".
2. **"Per què?"** junto a cada reacción y conflicto: un desplegable con *qué ha mirado* la IA (capas de la zona con su valor, la decisión reciente, los colectivos implicados), sacado del contexto que `ai/context.ts` ya construye (guárdalo junto a la respuesta), y la frase fija: **"La IA no canvia els números: els calcula el motor del joc."**
3. **"Com funciona la IA"** (entrada en ☰ → Ajuda): página corta en catalán sencillo: qué modelos (rápido para reacciones y feed, potente para conflictos y asambleas), qué datos recibe (solo el estado del juego, ningún dato personal), qué **no** hace (no decide números, no guarda conversaciones), límites (puede equivocarse; si falla, texto local) y la guía de tono (ningún colectivo es "el problema").
4. **Informe del mandat imprimible:** botón **"Imprimir informe"** en `MandateReview` con una hoja de estilos `@media print` (A4, fondo blanco): radar de indicadores, decisiones con ganadores y perdedores, crónica de 3 voces y **3 preguntas de reflexión** ("Qui ha guanyat amb la teva decisió?", "Qui no hi era a la taula?", "Què faries diferent?"). Sin datos personales.
5. **`docs/TALLER.md`**: guía para facilitar un taller de **45 min** (objetivos, material, guion por minutos, preguntas para el debate, adaptaciones para 12–16 años, adultos y personas mayores, cómo usar el informe impreso, privacidad: sin cuentas ni datos).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests (`happy-dom`): la insignia correcta para `ai`, `demo` y `fallback`; "Per què?" lista al menos una capa y la frase fija; la página "Com funciona la IA" se abre desde ☰.
- [ ] Vista de impresión probada (captura `docs/tasks/img/031-informe.png` del PDF generado con Imprimir → Guardar como PDF).
- [ ] `docs/TALLER.md` revisado contra `_tone.md` (sin estereotipos, ningún barrio real "conflictivo").

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
