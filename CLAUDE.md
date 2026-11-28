# Ciutat Compartida — Reglas para agentes

## Qué es
Juego city builder estilo Skylines simplificado en 3D low-poly: empiezas con un pueblo al pie de la Seu Vella, junto al Segre,
y haces crecer Lleida trazando calles, pintando zonas y colocando servicios. Para el reto "Convivència en joc"
(HackEPS 2026, Ajuntament de Lleida).
La especificación completa está en `docs/GDD.md`. Léela antes de empezar cualquier tarea.

## Stack (no cambiar)
- Frontend: TypeScript + Vite + Three.js (3D low-poly, geometría procedural). UI en HTML/CSS normal superpuesto al canvas. SIN React.
- Rendimiento móvil: `InstancedMesh` para elementos repetidos, máx. ~150 agentes visibles.
- Backend: Python 3.11 + FastAPI + Pydantic + SDK oficial de Anthropic.
- Sin base de datos. La partida se guarda en localStorage.
- Orientación horizontal, mobile-first. Debe funcionar con pinch-zoom, arrastre y rotación táctil.
- Textos del juego en catalán. Código y comentarios en inglés.

## Estructura
```
frontend/
  src/core/        → contratos, tipos compartidos, bus de eventos (SOLO lo modifica el integrador)
  src/engine/      → estado, tiempo y velocidad, economía, hitos de población, capas, satisfacción. Sin Three.js, sin DOM. Testeable.
  src/sim/         → zonas y demanda R/C/T, crecimiento, habitantes, rutas, viajes, tráfico por calle, buses. Sin Three.js, sin DOM. Testeable.
  src/config/      → balance.json, map.json (mapa de Lleida), catálogo, vecinos, conflictos guionizados
  src/render/      → vista 3D Three.js (adaptador), cámara, calles, edificios procedurales, día/noche, capas de calor
  src/citizens/    → muestra visual de agentes (peatones, coches, buses, bicis) siguiendo las rutas de `sim`
  src/ui/          → HUD, menú de construcción, paneles, fichas, asamblea, feed (HTML/CSS)
  src/ai/          → cliente del backend, reacciones, director, feed (orquestación de la IA)
  src/civic/       → reglas de convivencia sin IA: aplicar efectos, incidencias, firmas, protestas
  public/assets/
backend/
  app/main.py
  app/routes/      → /api/reactions, /api/director, /api/director/resolve, /api/assembly, /api/feed,
                     /api/chronicle (balance del mandato), /api/walk (marxa exploratòria)
  app/schemas.py   → modelos Pydantic (espejo de frontend/src/core/contracts.ts)
  app/prompts/     → un archivo de prompt por rol + _tone.md (guía de tono común) + _glossary.md
  app/demo/        → respuestas grabadas para el modo demo
```

## Reglas de trabajo
1. Trabaja SOLO en las carpetas de tu módulo. Si necesitas algo de otro módulo, usa el contrato de `src/core/`.
   Si el contrato no basta, NO lo cambies: escribe la petición en `docs/CONTRACT_REQUESTS.md` y sigue con un mock.
2. Los módulos se comunican solo a través de `src/core/events.ts` (bus de eventos) y `src/core/contracts.ts`.
3. Regla de oro: el motor (`engine`) manda en los números. La IA solo propone efectos acotados que el motor valida y aplica.
4. El mapa es una cuadrícula lógica `(x, y)`. `engine` y `sim` trabajan SOLO en coordenadas de casilla y no saben
   cómo se dibuja el mapa. `render` es un adaptador que implementa la interfaz de vista de `core/contracts.ts`.
5. Las calles son siempre rectas (horizontal o vertical en la cuadrícula). Zonas y servicios se colocan junto a una calle;
   personas y vehículos solo circulan por calles. El tráfico se calcula de forma estadística en `sim`; lo que se dibuja es solo una muestra.
   Todo lo que calcula el motor avanza en tiempo de juego (afectado por la velocidad); las llamadas a la IA se limitan en tiempo real.
6. Todas las respuestas de IA son JSON validado. Si la validación falla: un reintento y luego respuesta de respaldo.
   Timeout de 8 s por llamada → respaldo. Las asambleas usan una sola llamada por turno para todos los vecinos, en streaming.
   Todos los prompts incluyen `_tone.md`: catalán natural, sin estereotipos, ningún colectivo es "el problema", ningún barrio real es conflictivo.
   Prioridad: lo que pide el reto (GDD sección 21, nivel MVP) va antes que el tráfico, los buses o el pulido visual.
7. La API key solo existe en el backend, en `backend/.env`. Nunca en el frontend ni en git.
8. Haz commits pequeños y frecuentes con mensajes claros: `engine: add income per second`.
9. Antes de cada commit, el proyecto tiene que arrancar sin errores (`npm run build` en frontend, `pytest` en backend si hay tests).
10. Mantén actualizado el `README.md` de tu carpeta: qué hace cada archivo y cómo probarlo.
11. Cuando termines una tarea, explícala en 3–5 líneas en lenguaje sencillo: el equipo no es experto en este stack.

## Modelos de IA del juego
- Reacciones y feed (rápido y barato): `claude-haiku-5-5`
- Director de conflictos y asambleas: `claude-sonnet-5-5`
- Configurables en `backend/.env` (`MODEL_FAST`, `MODEL_SMART`).

## Comandos
- Frontend: `cd frontend && npm install && npm run dev -- --host` (el `--host` permite abrirlo desde el móvil en la misma wifi)
- Backend: `cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`
