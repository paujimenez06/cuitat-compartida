# Tarea 007 — IA en el backend

**Estado:** En revisión (Claude)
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
- [x] `pytest` pasa sin red ni clave (82 pruebas).
- [ ] Con una clave real en `backend/.env` (si Pau la tiene), una llamada manual a `/api/reactions` y otra a `/api/assembly` devuelven `source: "ai"` en catalán correcto. Si no hay clave, indícalo en el informe.
- [x] Revisión de los 89 archivos versionados/nuevos sin coincidencias de claves; `.env` no está versionado y no existe en este worktree.
- [x] `backend/README.md` explica cómo arrancar, cómo activar el modo demo y el de grabación, y cómo probar cada ruta con `curl`.

---

## Informe de Codex
### Resultado

Las siete rutas generan narrativa mediante el SDK oficial, validan el JSON y
recurren al respaldo cuando hace falta. La asamblea ofrece además streaming por
SSE, con un mensaje por vecino y una respuesta final validada. Se puede grabar
una sesión real y reproducirla después sin conexión.

### Archivos creados o modificados

- Nuevos: `backend/app/ai/__init__.py`, `gateway.py`, `validation.py`,
  `representation_patterns.json`, `demo.py`, `streaming.py` y `README.md`.
- Modificados: `backend/app/main.py`, `backend/app/settings.py`,
  `backend/.env.example`; rutas `reactions.py`, `director.py`, `assembly.py`,
  `feed.py`, `chronicle.py`, `walk.py`.
- Prompts: `_tone.md`, `_glossary.md`, `reactions.md`, `director.md`, `resolve.md`,
  `assembly.md`, `feed.md`, `chronicle.md`, `walk.md` y su `README.md`; dos ejemplos
  JSON por rol, también comprobados por las pruebas.
- Nuevas pruebas: `backend/tests/conftest.py`, `test_gateway.py`,
  `measure_assembly.py`. Documentación actualizada en `backend/README.md`,
  `backend/app/README.md`, `backend/app/routes/README.md`,
  `backend/app/demo/README.md`, `backend/tests/README.md` y este informe.
- Sin cambios en `frontend/`, `backend/app/schemas.py`, dependencias ni rama.

### Comandos y resultados

Se reutilizó el Python 3.11 con las dependencias ya instaladas en
`~/hackeps/cuitat-compartida/backend/.venv/bin/python`, sin instalar paquetes.
Desde `backend/`:

- `PYTHONDONTWRITEBYTECODE=1 <python> -m pytest -q -p no:cacheprovider`:
  **82 passed in 0.20s**. Los tests bloquean conexiones de sockets e ignoran
  las credenciales locales; cubren las siete rutas y todos los casos de E.
- `PYTHONDONTWRITEBYTECODE=1 <python> -m tests.measure_assembly`: 20 turnos por
  modo, resultados en la tabla inferior.
- Arranque real de `uvicorn app.main:app --host 127.0.0.1 --port 18707` y `curl`
  a health, las siete rutas JSON y assembly/stream: correctos, `source=fallback`
  sin clave; SSE emite tres mensajes y un evento final. Servidor detenido al terminar.
- `npm run build`: correcto en una copia temporal del frontend de esta rama,
  reutilizando node_modules del worktree 002. No se escribió en frontend/.
  Aviso ya existente de bundle mayor de 500 kB; queda fuera de esta tarea.
- `git diff --check`: correcto. Rama conservada: `task/007-ia-backend`.
- Revisión de los 89 archivos versionados/nuevos con patrones de claves de API:
  sin coincidencias. `backend/.env` no está versionado ni existe aquí.

### Latencias medidas

Milisegundos, sin red. Son medidas del gateway con cliente falso y del respaldo,
**no tiempos de Claude**. Se usa una única llamada de streaming por intento y
una prueba adicional retiene el resto del JSON hasta haber recibido el primer
mensaje, para verificar que la emisión es incremental de verdad.

| Modo | Primer mensaje p50 / p95 | Turno completo p50 / p95 |
| --- | --- | --- |
| Cliente falso, source=ai | 0,916 / 1,223 ms | 1,449 / 1,832 ms |
| Respaldo local | 0,110 / 0,139 ms | 0,120 / 0,159 ms |

Los objetivos de <3 s / <5 s con Claude real quedan pendientes por falta de clave.

### Decisiones

- Un gateway asíncrono compartido, con timeout de pared de 8 s por intento y
  reintentos internos del SDK desactivados. Solo la salida inválida se reintenta
  una vez; timeout o error de API pasan directamente a respaldo.
- Límites antes de validar con los modelos existentes: felicidad ±15, gravedad
  1–3 y textos acotados. Se inspecciona representación antes de truncar para
  evitar ocultar un texto problemático al final. Identificadores, voces, votos,
  ubicaciones observadas y propuestas de catálogo también se comprueban.
- Caché TTL/LRU en memoria por rol, modelo y hash de la petición normalizada;
  solo guarda respuestas válidas de IA y devuelve copias independientes.
- Demo: primero hash exacto, luego selectores estables y después el mayor número
  de selectores iguales de esa ruta. Las grabaciones incompatibles con las
  personas/casillas actuales se descartan; sin candidata válida se usa respaldo.
  Se guardan solo respuesta, hash y selectores, nunca clave ni contexto completo.
- SSE emite `message` y `final`; `reset` elimina mensajes provisionales si el
  resto falla y hay que reintentar o usar respaldo. Los efectos se aplican solo
  a partir del final. El parser acepta cualquier orden de claves JSON; el prompt
  pide messages primero para optimizar la latencia.
- No se han añadido dependencias ni solicitado cambios de contrato.

### Limitaciones y criterios pendientes

- No hay clave configurada: no se han podido ejecutar las llamadas reales a
  reactions y assembly, revisar su catalán real ni medir su latencia. El criterio
  manual queda sin marcar por este motivo, tal como permite la tarea.
- No se incluyen grabaciones reales inventadas: RECORD_DEMO debe utilizarse con
  una clave y revisar los textos antes de la presentación. El flujo de grabación
  y reproducción sí está probado con cliente falso y sin conexión.
- El validador de representación es una lista ampliable de patrones; no sustituye
  la revisión humana de las respuestas grabadas descrita en el GDD.

## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`.**

Comprobado: **82 tests** correctos sin red ni clave. Gateway asíncrono con timeout real de 8 s (también durante el streaming), un reintento solo ante salida inválida, respaldo en timeout/error/sin clave, caché por rol + modelo + petición, modo demo y grabación. Límites (±15, gravedad 1–3, longitudes) aplicados antes de validar. Validador de representación ampliable. Los logs no incluyen clave, textos ni entradas. Prompts en catalán con tono, glosario ("punt lila") y protección frente a instrucciones dentro del contexto.

Pendiente (no bloquea):
1. **Probar con una clave real** (`backend/.env`): catalán real, latencia de la asamblea (objetivo < 3 s primer mensaje, < 5 s turno) y grabar el modo demo con `RECORD_DEMO=true`, revisando los textos a mano.
2. Si la latencia real es alta: bajar `max_tokens` por rol (4096 es mucho para reacciones) y activar *prompt caching* del mensaje de sistema, que es grande y fijo por rol.
