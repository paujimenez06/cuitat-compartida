# Tarea 023 — Barra de herramientas, cajón de categoría, "Properament" y demanda en Zones

**Estado:** Integrada (Codex)
**Ola:** 2 (después de integrar la **021**). En paralelo con 022, 024, 025, 026 y 027.
**Carpeta de trabajo:** `~/hackeps/cuitat-023` · **Rama:** `task/023-herramientas`
**Carpetas permitidas:** `frontend/src/ui/toolbar/`, `frontend/src/ui/DemandBars.ts` y sus CSS y tests.
**No toques:** `ui/hud/` (022), `ui/layers/` (024), `ui/panels/` (025), `ui/notify/` (026), `app.ts`, `GameUI.ts`.

## Objetivo
Construir debe ser rápido de encontrar y sin ruido: una barra abajo con las categorías y un cajón que muestra primero lo que se puede usar.
IPO: **D3** (demanda donde se decide), **D10** (lo bloqueado al final), **H5**, **H7** (pestaña activa lenta), **H9** (bloqueados mezclados). UI-SPEC §1.1, §1.2 y §2; GDD §15.

## Qué hacer
1. **`Toolbar`** abajo en el centro: Carrers, Zones, Serveis, Mobiliari, Transport, Monuments, Polítiques · separador · **⛏ Enderrocar**, **↶ Desfer**. Icono + etiqueta en PC; **solo icono** en ≤ 900 px (etiqueta en `title` y con pulsación larga de 500 ms). La pestaña activa se resalta **en el mismo frame** del clic (sin esperar a `update`).
2. **Fila de utilidades actual** (✋ Moure, ↶, 🚶 Marxa, ⛏, ◈ calidad): desaparece. ↶ y ⛏ quedan en la barra; 🚶 y la calidad ya están en ☰ (022). ✋ Moure = tocar la categoría activa otra vez o Esc.
3. **`AssetDrawer`** encima de la barra: tarjetas con icono, nombre, **tamaño** (2×2) y **precio**. Primero lo disponible; lo bloqueado agrupado en un bloque plegado **"Properament (Vila)"** (nombre del hito que lo desbloquea) con el número de elementos. En móvil, una sola fila con desplazamiento horizontal; se cierra al tocar el mapa.
4. **Zones:** el cajón incluye las barras de demanda **R/C/T** (mueve `DemandBars` aquí; la 022 la quita de la barra superior).
5. Objetivos táctiles ≥ 44 px en móvil (D7; la 029 lo revisará en todo).

## Criterios de aceptación
- [x] `npm run build` y `npm test` pasan.
- [x] Tests (`happy-dom`): disponibles antes que bloqueados; "Properament" plegado por defecto con su número; la demanda solo aparece en Zones; la pestaña activa tiene `aria-pressed="true"` justo después del clic.
- [x] En 844 × 390 la barra mide ≤ 52 px y ningún botón < 44 × 44 px.
- [x] Capturas `docs/tasks/img/023-*.png`: Serveis abierto en PC y en móvil; Zones con la demanda.

---

## Informe de Codex

Implementado en `task/023-herramientas`, sin cambiar de rama ni hacer commits en main.

### Cambios
- `frontend/src/ui/toolbar/Toolbar.ts` y `toolbar.css`: siete categorías, separador, Enderrocar y Desfer; icono y etiqueta en PC, solo icono hasta 900 px. Selección y `aria-pressed` síncronos, sin transición que retrase el resaltado. Etiquetas con title y pulsación de 500 ms, sin activar la herramienta al mantener pulsado; cancelación y limpieza de temporizadores.
- `frontend/src/ui/toolbar/AssetDrawer.ts` y `asset-drawer.css`: tarjetas con icono, nombre, tamaño y precio, disponibles primero y grupos nativos details «Properament (hito)» plegados con recuentos. Una fila desplazable en móvil; cierre al tocar el mapa y sincronización de la categoría. Las herramientas especiales de zonas/bus respetan disponibilidad e hitos.
- `frontend/src/ui/DemandBars.ts` y nuevo `DemandBars.css`: demanda R/C/T viva dentro de Zones, con porcentajes visibles allí; valores conservados entre categorías. La presentación compacta anterior sigue compatible para otros consumidores.
- `frontend/src/ui/toolbar/toolbar.test.ts`: diez tests happy-dom nuevos para selección inmediata, cancelación, pulsación larga, orden, grupos/recuentos, desbloqueos, demanda, acciones y cierre/limpieza.
- `frontend/src/ui/toolbar/README.md`: responsabilidades, API y comprobaciones.
- `frontend/src/ui/GameUI.ts`: exclusivamente cableado autorizado: quitar utilities del montaje superior, pasar demanda al cajón, callback de cierre y destruir componentes. Sin reordenar ni reformatear el compositor.
- Cuatro capturas `docs/tasks/img/023-*.png` y este informe. README y capturas autorizados por Claude-021 en COORDINACION.txt a las 21:44.

### Verificación de aceptación
- Antes del merge: `npm run build` OK; `npm test`: 284 pasan, 1 omitido previo.
- Commit de implementación `36d8a2d`; `git merge main` sin conflictos en `f8b4848`, incorporando main `5538918` (incluye 027).
- Después del merge y del ajuste final de hover/selección: `npm run build` OK; `npm test`: **299 pasan, 1 omitido previo, 37 archivos**. El build conserva el aviso previo de tamaño de bundle >500 kB.
- Backend: `PYTHONDONTWRITEBYTECODE=1 /Users/paujimenezmoreno/hackeps/cuitat-compartida/backend/.venv/bin/python -m pytest -p no:cacheprovider`, desde backend/: **82 pasan**.
- `git diff --check`: sin errores.
- Chrome real mediante Playwright local, sin instalar dependencias: Serveis en 1280×720 y 844×390; en móvil **barra 52 px y los nueve botones 44×44 px**, etiquetas ocultas y nombres accesibles. También cabe en 667×375 (431 px de ancho).
- Verificados selección y color activo inmediatos, grupos Serveis plegados por defecto con recuentos 6/5/2, expansión de bloqueados, tres medidores con demanda real en Zones, cierre al tocar mapa, alternancia de categoría y tooltip tras 500 ms sin seleccionar. Sin errores de página. Script temporal de comprobación: `/private/tmp/cuitat-023-browser/check.mjs` (no es dependencia del proyecto).

### Decisiones y coordinación
- `details/summary` mantiene el plegado nativo accesible; cada hito tiene su grupo y los disponibles siempre quedan delante. Los bloqueados explican el hito y no emiten acciones de construcción.
- La demanda se actualiza sin reconstruir las tarjetas cada frame. Se conserva la API pública del toolbar para no alterar consumidores fuera del alcance.
- **Integración con 022:** no se ha tocado `ui/hud/`. La retirada de R/C/T de la barra superior pertenece a 022; hasta integrar ambas ramas las capturas aún muestran la demanda superior antigua además de la del cajón. La nueva instancia del cajón solo aparece en Zones. `StatusBar.update` conserva su argumento compatible de demanda según acuerdo de coordinación.
- No hay dependencias nuevas ni cambios en core, engine, sim, app.ts, paneles o capas. El enlace node_modules preexistente queda fuera de git. El navegador de la sesión no estaba disponible; las capturas y medidas se obtuvieron con Chrome local automatizado.

### Capturas
- [Serveis PC](img/023-services-pc.png) — 1280×720.
- [Serveis móvil](img/023-services-mobile.png) — 844×390.
- [Zones con demanda](img/023-zones-mobile.png) — 844×390.
- [Etiqueta por pulsación larga](img/023-long-press.png) — 844×390.

## Revisión del supervisor
Revisada e integrada por Claude-021 **después de la 022**, como estaba previsto (la 023 quita la fila de utilidades, cuyas opciones están ahora en el menú ☰).
- Conflicto en `GameUI.ts` resuelto conservando las dos partes: arriba solo la barra de estado; a la izquierda la columna de capas (024) y la leyenda; en `update`, los paneles de la 022 y la demanda en el cajón.
- Se borran `ui/hud/PanelTabs.ts` y `panel-tabs.css`, que ya no usaba nadie.
- `npm test` en `main`: 358 tests.
