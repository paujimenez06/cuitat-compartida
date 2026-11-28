# Tarea 006 — Interfaz completa y juego conectado

**Estado:** Integrada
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
- [x] `npm run build` y `npm test` pasan; `dev.html` sigue abriendo el banco de pruebas.
- [x] `npm run dev` abre el juego: se trazan calles (recto, con coste), se colocan elementos junto a calles con previsión ▲▼ y confirmación, el dinero sube con el tiempo, las barras se animan al construir.
- [x] Velocidades, pausa y "Avançar fins a la nit" funcionan; de noche la vista cambia.
- [x] Selector de capas y de perspectiva funcionan con leyenda.
- [x] A **844 × 390** no hay desbordamientos ni paneles tapando más del 40 % del mapa (captura en el informe).
- [x] Guardar, recargar la página y continuar la partida funciona.
- [x] README de `ui/` actualizado con la estructura de la interfaz.

---

## Informe de Codex
### Resultado

La entrada principal abre el juego con motor real, vista 3D e interfaz en catalán.
Se pueden revisar y confirmar construcciones y calles, ver previsiones, cambiar
velocidad y franja, consultar capas y perspectivas y continuar una partida desada.
El banco de pruebas anterior sigue disponible en `dev.html`.

### Archivos

- Nuevos: `frontend/src/app.ts`, `frontend/src/app/build.ts`,
  `frontend/src/app/build.test.ts`, `frontend/src/app/README.md`,
  `frontend/src/ui/GameUI.ts`, `frontend/src/ui/game.css`, `frontend/dev.html`,
  `frontend/src/dev-main.ts`.
- Modificados: `frontend/src/main.ts`, `frontend/src/ui/HappinessBar.ts`,
  `frontend/src/ui/README.md` y exclusivamente la función `buyRoad` de
  `frontend/src/engine/economy.ts`.
- Informe y capturas: este archivo, `docs/tasks/img/006-mobile.png` y
  `docs/tasks/img/006-desktop.png`.
- Sin cambios en core, config, render, sim, dev/harness, ai, backend ni las tres
  tarjetas reservadas a 008. Sin cambios de rama ni dependencias nuevas.

### Verificación

- `npm run build`: correcto (TypeScript y Vite). Permanece el aviso del bundle
  de Three.js de más de 500 kB; no impide la compilación.
- `npm test`: **84 pruebas**, 7 archivos. Nueve pruebas nuevas cubren colocación,
  ocupación completa, adyacencia, fondos, hitos y compra de puentes a precio de
  catálogo, sin duplicar celdas y sin compras parciales por falta de fondos.
- `PYTHONDONTWRITEBYTECODE=1 <python3.11> -m pytest -q -p no:cacheprovider`, desde
  backend, reutilizando el entorno del worktree principal: **82 pruebas correctas**.
  No se modificó backend.
- `npm run dev -- --host 127.0.0.1 --port 5176 --strictPort`: servidor comprobado
  en navegador real. `/` es el juego; `/dev.html` abre el banco original.
- `git diff --check`: correcto.

Comprobaciones en el navegador:

1. El presupuesto inicial aumenta de 5.000 a 5.003 € con el tiempo. Arrastre de
   14 casillas rectas: previa de 280 €, confirmación y descuento exacto hasta
   4.723 €. La calle aparece en el mapa.
2. Fanal: casilla sin acceso rechazada con aviso y Confirmar desactivado; casilla
   válida muestra radio y previsión. Confirmar descuenta 60 €. El presupuesto
   y el fanal persisten al desar y recargar. La previsión respeta el umbral
   del componente existente: cuando no supera un punto, lo explica sin inventar flechas.
3. Pausa, ×2 y ×4 actualizan el botón activo. Saltar a nit oscurece realmente
   la vista y cambia el botón a «Avançar fins al matí». Volver al matí avanza
   al día 2 y la recarga conserva el día, la franja, la pausa y el presupuesto.
4. Las seis capas actualizan su leyenda; se comprueban perspectivas de gent gran
   y Laia. Ficha de Montse con necesidades calculadas y ficha de edificio con
   zona, densidad, habitantes, empleos y satisfacción.
5. Expandir Felicitat cierra la ficha lateral y el catálogo: un único panel visible.
   Partida nova presenta confirmación dentro de la página; se prueba cancelar
   para conservar el progreso. Zonas muestran «Disponible aviat» y las políticas
   muestran los bloqueos, precios e hitos del catálogo.
6. Consola del juego sin errores durante la revisión. No se realizó una prueba
   física en móvil: la comprobación corresponde al viewport 844 × 390.

### Distribución medida a 844 × 390

- Documento de 844 × 390, sin desbordamientos de página.
- HUD: **42 px** de alto.
- Panel: **253,20 × 210,59 px**, aproximadamente el **30 % del ancho**.
- Unión de los rectángulos de controles y paneles persistentes: queda libre el
  **62,55 % del mapa** con Indicadors, y el **60,95 %** con selector de capas y
  leyenda. Se midieron HUD, controles, pestañas, catálogo/panel, leyenda y pista
  de construcción; no se cuentan los avisos transitorios ni las etiquetas del mapa.
- Los contenidos largos del panel tienen scroll interno y los botones de decisión
  quedan fuera de ese scroll. La versión de escritorio muestra los nueve indicadores.

![Juego a 844 × 390](img/006-mobile.png)

![Juego en escritorio a 1280 × 800](img/006-desktop.png)

### Decisiones e integración

- La UI solo recibe datos públicos; el app compone motor, vista y EventBus.
  Calles, elementos, edificios y zonas se repintan por eventos y colecciones
  marcadas como cambiadas, no en cada fotograma. La UI se refresca a intervalos
  de 150 ms y reutiliza las barras para mantener su animación.
- La máscara de ocupación se deriva del estado actual sin modificar `map.json`;
  tanto la previsualización como la confirmación verifican la misma colocación.
- `buyRoad` recibe `bridgeCells` como quinto argumento opcional, tras config.
  Cada nueva casilla de agua cuesta el ítem bridge; las ya existentes no se cobran.
  El wrapper Engine.buyRoad está fuera del alcance permitido: el cruce usa la
  función pública exportada y después refreshHappiness y el evento roadDrawn.
- La fase continua de iluminación lleva un desplazamiento de 0,3 para alinear
  el matí inicial del motor con la fase diurna del adaptador existente.
- La partida se carga con recuperación ante errores, se guarda cada nuevo día
  y al salir, y ofrece guardado manual. Un fallo de guardado automático se intenta
  una vez por día para evitar reintentar cada fotograma.
- No se han pedido cambios de contrato. Las políticas se aplican a toda la ciudad.
  DemandBars tiene el punto reservado `#demand-bars`; conflictos y La Xarxa tienen
  estados vacíos para 008. Zonas y carril bici quedan a la espera de su simulación.
- Se reutilizaron las dependencias ya instaladas mediante enlaces dentro del
  node_modules local ignorado por git; no se cambió package.json ni package-lock.

## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`.**

Comprobado sobre la fusión con `main` (incluida la 004): `npm run build` correcto y **108 tests** correctos. `npm run dev` abre el juego real (motor + vista 3D + UI en catalán) y `dev.html` el banco de pruebas. Construcción con previsión ▲▼ y confirmación, puentes a precio de catálogo, velocidades, salto a la noche, capas y perspectivas, fichas y guardado. Distribución a 844 × 390 medida (HUD 42 px, mapa libre ~61 %).

**Problemas de balance vistos en las capturas** (no son de esta tarea; los resuelve el integrador en la pasada de balance):
1. **La ciudad inicial pierde dinero** (−14 €/min, indicador Cost = 100): el mantenimiento de 81 calles supera los impuestos de 50 habitantes.
2. **Seguretat percebuda ≈ 1, Activitat ≈ 0, Ús de l'espai públic ≈ 1**: las capas base de luz y actividad son 0 y el poble casi no tiene farolas ni fuentes de actividad. En la demo parecería roto.

Notas:
- `app.ts` y `GameUI.ts` están escritos muy compactos (varias sentencias por línea); funcionan, pero cuestan de leer para el equipo. Formatear con Prettier cuando no haya tareas en paralelo tocándolos.
- `Engine.buyRoad` no acepta todavía `bridgeCells`; `app.ts` usa la función exportada. El integrador lo unificará.
