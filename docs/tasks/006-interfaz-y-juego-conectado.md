# Tarea 006 — Interfaz completa y juego conectado

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-006` (worktree ya creado, rama `task/006-interfaz` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/app.ts` (nuevo) y `frontend/src/app/` (nuevo, si necesitas varios archivos), `frontend/src/main.ts`, `frontend/index.html`, `frontend/src/style.css`.
- `frontend/dev.html` y `frontend/src/dev-main.ts` (nuevos: para seguir abriendo el banco de pruebas).
- `frontend/src/ui/` **excepto** `ConflictCard.ts`, `IncidentCard.ts` y `PetitionCard.ts` (los crea la tarea 008).
- `frontend/src/engine/economy.ts`: **solo** la función `buyRoad`, para cobrar puentes (ver C).

**No toques:** `core/`, `config/`, `render/`, `sim/`, `dev/`, `ai/`, el resto de `engine/`, backend. En paralelo trabajan la **004** (`sim/`, `dev/harness.ts`) y la **008** (`ai/`, conflictos, partes del motor).

## Objetivo
**El juego de verdad**: que `npm run dev` abra el juego (no el banco de pruebas) con el motor real, la vista 3D y la interfaz completa del GDD sección 15, pensada para móvil en horizontal (15.1). Al terminar se debe poder jugar: trazar calles, colocar elementos, ver la previsión ▲▼, ver cómo cambian el dinero y las barras, cambiar la velocidad y saltar a la noche.

## A. Arranque (`app.ts` + `main.ts`)
- `main.ts` llama a `startGame()` de `app.ts`. El banco de pruebas actual pasa a `dev.html` + `src/dev-main.ts` (copia lo que hace hoy `main.ts`, sin tocar `dev/harness.ts`).
- `app.ts` crea `Engine` (con `map.json`), `ThreeView` y la UI, y los conecta **solo** mediante el `EventBus` y la API pública del motor.
- Bucle con `requestAnimationFrame`: `engine.advance(dt)` → `view.setDayProgress`, `view.setPeriod` en `periodChanged`, refresco de UI. Repinta calles/elementos/edificios/zonas solo cuando cambian.
- Cargar partida guardada de `localStorage` al empezar si existe (con try/catch), y autoguardado cada día de juego.

## B. HUD y paneles (`ui/`)
Textos en **catalán**. Respeta la jerarquía de 15.1 (franja superior ≤ 44 px, un solo panel abierto, mapa ≥ 60 % de la pantalla).
- **HUD superior**: 💶 dinero y balance por minuto (verde/rojo), 👥 población y hito, `HappinessBar` (ya existe), espacio reservado para `DemandBars` (lo conectará el integrador al fusionar la 004), reloj (día, día de la semana, franja) y **velocidades ⏸ ▶ ▶▶ ▶▶▶** con la activa resaltada, botón **"Avançar fins a la nit"**.
- **Menú inferior** con pestañas **Carrers, Zones, Serveis, Mobiliari, Transport, Polítiques** a partir de `catalog.json` y `policies.json`: icono, nombre y precio; los bloqueados por hito en gris con el nombre del hito. La pestaña **Zones** muestra las 3 zonas pero, hasta que se fusione la 004, al pulsarlas avisa "Disponible aviat".
- **Construir** (GDD 15): elegir herramienta → al pasar/tocar una casilla, `view.showBuildPreview` (válido/inválido con `grid.ts`) + `ForecastBadge` (ya existe) con `forecastBuild` → **segundo toque o botón "Confirmar"** para construir; "Cancel·lar" o Escape para salir. Calles: arrastre recto con previsualización y coste total; al soltar, confirmar.
- **Políticas**: lista con interruptor, coste por minuto, previsión ▲▼ antes de activar.
- **Panel derecho plegable** con pestañas: **Indicadors** (`IndicatorsPanel`, ya existe), **Conflictes** y **La Xarxa** (de momento listas vacías con un texto de estado; las llenará la 008).
- **Capas**: botón que abre un selector de capa (soroll, llum, activitat, neteja, accessibilitat, trànsit) y **"Veure la ciutat com…"** con los 8 colectivos y los protagonistas → `view.setHeatmap` con `computeLayers` o `perspectiveHeatmap`, más una leyenda.
- **Tocar un protagonista** → `ProtagonistCard` (ya existe). **Tocar un edificio** → ficha simple: zona, densidad, habitantes o empleos, satisfacción.
- **Avisos** (toasts) para errores: "Ha d'estar al costat d'un carrer", "No hi ha prou diners", etc.
- Botones pequeños: calidad gráfica alta/baja, guardar, nueva partida (con confirmación dentro de la propia página).

## C. Puentes (`engine/economy.ts` → `buyRoad`)
- Añade a `buyRoad` un parámetro opcional `bridgeCells: readonly Cell[] = []`: esas casillas cuestan el `cost` del ítem `bridge` del catálogo en vez del de la calle. El resto de la función no cambia. Test incluido.
- En `app.ts`, al trazar una calle que cruza `water`, solo se permite si el hito desbloquea `bridge`; pasa esas casillas como `bridgeCells`.

## Fuera de esta tarea
Conflictos, asambleas, incidencias, feed y el cliente de IA (tarea 008/009), zonas (004), tráfico y agentes reales (010). Los peatones de prueba pueden seguir saliendo como hasta ahora si los generas en `app/` de forma simple; no es obligatorio.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan; `dev.html` sigue abriendo el banco de pruebas.
- [ ] `npm run dev` abre el juego: se trazan calles (recto, con coste), se colocan elementos junto a calles con previsión ▲▼ y confirmación, el dinero sube con el tiempo, las barras se animan al construir.
- [ ] Velocidades, pausa y "Avançar fins a la nit" funcionan; de noche la vista cambia.
- [ ] Selector de capas y de perspectiva funcionan con leyenda.
- [ ] A **844 × 390** no hay desbordamientos ni paneles tapando más del 40 % del mapa (captura en el informe).
- [ ] Guardar, recargar la página y continuar la partida funciona.
- [ ] README de `ui/` actualizado con la estructura de la interfaz.

---

## Informe de Codex
*(Rellenar al terminar. Capturas en `docs/tasks/img/006-*.png`: escritorio y 844 × 390.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
