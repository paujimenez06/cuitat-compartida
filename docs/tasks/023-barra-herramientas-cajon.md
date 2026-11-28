# Tarea 023 — Barra de herramientas, cajón de categoría, "Properament" y demanda en Zones

**Estado:** Pendiente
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
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests (`happy-dom`): disponibles antes que bloqueados; "Properament" plegado por defecto con su número; la demanda solo aparece en Zones; la pestaña activa tiene `aria-pressed="true"` justo después del clic.
- [ ] En 844 × 390 la barra mide ≤ 52 px y ningún botón < 44 × 44 px.
- [ ] Capturas `docs/tasks/img/023-*.png`: Serveis abierto en PC y en móvil; Zones con la demanda.

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
Revisada por Claude-021: **correcta, en espera de la 022.** Quita del montaje la fila de utilidades (Moure, Marxa, Qualitat, Balanç, Desar, Partida nova), que según la tarea pasan al menú ☰ de la 022. Si se integra antes, el juego se queda sin Marxa, Balanç, Desar ni Partida nova. Se integra justo después de la 022.
