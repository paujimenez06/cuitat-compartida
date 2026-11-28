# Ciutat Compartida — Reglas para agentes

## Qué es
Juego city builder para el reto "Convivència en joc" (HackEPS 2026, Ajuntament de Lleida).
La especificación completa está en `docs/GDD.md`. Léela antes de empezar cualquier tarea.

## Stack (no cambiar)
- Frontend: TypeScript + Vite + Phaser 3. UI en HTML/CSS normal superpuesto al canvas. SIN React.
- Backend: Python 3.11 + FastAPI + Pydantic + SDK oficial de Anthropic.
- Sin base de datos. La partida se guarda en localStorage.
- Orientación horizontal, mobile-first. Debe funcionar con pinch-zoom y arrastre táctil.
- Textos del juego en catalán. Código y comentarios en inglés.

## Estructura
```
frontend/
  src/core/        → contratos, tipos compartidos, bus de eventos (SOLO lo modifica el integrador)
  src/engine/      → estado, economía, niveles, capas, satisfacción. Sin Phaser, sin DOM. Testeable.
  src/config/      → balance.json, catálogo, vecinos, conflictos guionizados
  src/render/      → escena Phaser, mapa isométrico, cámara, sprites, día/noche, capas de calor
  src/citizens/    → movimiento de vecinos y rutinas
  src/ui/          → HUD, menú de construcción, paneles, fichas, asamblea, feed (HTML/CSS)
  src/ai/          → cliente del backend, aplicación de respuestas, respaldos
  public/assets/
backend/
  app/main.py
  app/routes/      → /api/reactions, /api/director, /api/director/resolve, /api/assembly, /api/feed
  app/schemas.py   → modelos Pydantic (espejo de frontend/src/core/contracts.ts)
  app/prompts/     → un archivo de prompt por rol
  app/demo/        → respuestas grabadas para el modo demo
```

## Reglas de trabajo
1. Trabaja SOLO en las carpetas de tu módulo. Si necesitas algo de otro módulo, usa el contrato de `src/core/`.
   Si el contrato no basta, NO lo cambies: escribe la petición en `docs/CONTRACT_REQUESTS.md` y sigue con un mock.
2. Los módulos se comunican solo a través de `src/core/events.ts` (bus de eventos) y `src/core/contracts.ts`.
3. Regla de oro: el motor (`engine`) manda en los números. La IA solo propone efectos acotados que el motor valida y aplica.
4. Todas las respuestas de IA son JSON validado. Si la validación falla: un reintento y luego respuesta de respaldo.
5. La API key solo existe en el backend, en `backend/.env`. Nunca en el frontend ni en git.
6. Haz commits pequeños y frecuentes con mensajes claros: `engine: add income per second`.
7. Antes de cada commit, el proyecto tiene que arrancar sin errores (`npm run build` en frontend, `pytest` en backend si hay tests).
8. Mantén actualizado el `README.md` de tu carpeta: qué hace cada archivo y cómo probarlo.
9. Cuando termines una tarea, explícala en 3–5 líneas en lenguaje sencillo: el equipo no es experto en este stack.

## Modelos de IA del juego
- Reacciones y feed (rápido y barato): `claude-haiku-5-5`
- Director de conflictos y asambleas: `claude-sonnet-5-5`
- Configurables en `backend/.env` (`MODEL_FAST`, `MODEL_SMART`).

## Comandos
- Frontend: `cd frontend && npm install && npm run dev -- --host` (el `--host` permite abrirlo desde el móvil en la misma wifi)
- Backend: `cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`
