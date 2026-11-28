# Tarea 007 — IA en el backend

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-007` (worktree ya creado, rama `task/007-ia-backend` ya activa: **no cambies de rama**).
**Carpetas permitidas:** `backend/` **excepto `app/schemas.py`** (si necesitas un cambio de contrato, `docs/CONTRACT_REQUESTS.md`).
**No toques:** `frontend/`.

## Objetivo
Que las 7 rutas de IA llamen de verdad a Claude, con JSON validado, límites, reintento, respaldo, caché y **modo demo**. GDD: secciones 10.1 (reglas de representación), 11 y 14; `CLAUDE.md` (modelos y reglas 6–7).

Se trabaja **en paralelo** con las tareas 002 y 003 (frontend). No dependes de ellas.

## A. Gateway (`app/ai/gateway.py`)
- Cliente oficial `anthropic` con la clave de `settings` (nunca en el código). Modelo por ruta: `MODEL_FAST` para reacciones y feed; `MODEL_SMART` para director, resolución, asamblea, crónica y marxa.
- Pide **solo JSON** y valídalo con el modelo Pydantic de la respuesta (`schemas.py`).
- Si falla la validación: **1 reintento** (incluyendo el error en el mensaje). Si vuelve a fallar, o hay **timeout de 8 s**, o no hay clave: devuelve el **respaldo** que ya existe (`routes/fallbacks.py`) con `source: "fallback"`.
- **Límites** en el servidor, además del motor: cualquier modificador de felicidad se recorta a ±15; gravedad 1–3; textos con longitud máxima razonable.
- **Validador de representación**: rechaza (y reintenta) respuestas que culpan a un colectivo (`els joves embruten`, `els immigrants…`, etc.). Lista de patrones en un archivo aparte, fácil de ampliar.
- **Caché** en memoria por hash de la petición normalizada (TTL configurable).
- Registro (`logging`) de modelo, latencia, reintentos y origen de cada respuesta, **sin** volcar la clave.

## B. Modo demo (`app/demo/`)
- `DEMO_MODE=true`: las rutas devuelven respuestas grabadas (`source: "demo"`) sin llamar a la API. Búsqueda por ruta + clave estable de la petición (por ejemplo, id del conflicto y opción); si no hay coincidencia exacta, la grabación más parecida de esa ruta, y si no, el respaldo.
- `RECORD_DEMO=true`: guarda cada respuesta real válida en `app/demo/<ruta>/*.json`.
- Añade las dos variables a `settings.py` y a `.env.example`.

## C. Prompts (`app/prompts/`)
Escritos **en catalán**, con 2–3 ejemplos buenos por rol.
- `_tone.md`: tono cercano, personajes con matices, **sin estereotipos**, ningún colectivo es "el problema", ningún barrio real de Lleida es conflictivo, sin juzgar al jugador, sin respuestas "correctas".
- `_glossary.md`: términos fijos del juego en catalán. Usa **"punt lila"** (no "punt violeta"), "assemblea veïnal", "La Xarxa del Barri", nombres de colectivos, franjas, etc.
- Un prompt por rol: `reactions`, `director` (los conflictos nacen de lo que ha construido el jugador: GDD 11.2), `resolve` (incluida la **medida libre** del jugador), `assembly` (**una sola llamada por turno con los mensajes de todos los vecinos**, postura acepta/negocia/rebutja), `feed`, `chronicle` (3 voces distintas), `walk` (marxa exploratòria: puntos segura/insegura con motivo y propuesta del catálogo).
- Todos incluyen `_tone.md` y `_glossary.md` al construir el mensaje de sistema.

## D. Asamblea en streaming (`/api/assembly/stream`)
- Ruta adicional con **Server-Sent Events** que emite cada `AssemblyMessage` en cuanto está completo y al final la respuesta entera validada. La ruta normal `/api/assembly` sigue funcionando igual.
- Objetivo: primer mensaje en < 3 s y turno completo en < 5 s (mide y anótalo).

## E. Tests (`backend/tests/`)
Con un **cliente de Anthropic falso** (sin red ni clave):
- respuesta válida → `source: "ai"`;
- JSON inválido → reintento → válido;
- dos fallos → respaldo; timeout → respaldo; sin clave → respaldo;
- recorte de modificadores a ±15;
- validador de representación rechaza un texto que culpa a un colectivo;
- caché: la segunda petición igual no llama al cliente;
- modo demo y modo grabación;
- streaming de la asamblea emite varios eventos y uno final.

## Fuera de esta tarea
Cualquier cambio en el frontend (el cliente `src/ai/` será otra tarea).

## Criterios de aceptación
- [ ] `pytest` pasa sin red ni clave.
- [ ] Con una clave real en `backend/.env` (si Pau la tiene), una llamada manual a `/api/reactions` y otra a `/api/assembly` devuelven `source: "ai"` en catalán correcto. Si no hay clave, indícalo en el informe.
- [ ] Ningún archivo del repo contiene una clave.
- [ ] `backend/README.md` explica cómo arrancar, cómo activar el modo demo y el de grabación, y cómo probar cada ruta con `curl`.

---

## Informe de Codex
*(Rellenar al terminar: archivos, comandos y resultados, latencias medidas, decisiones, dudas.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
