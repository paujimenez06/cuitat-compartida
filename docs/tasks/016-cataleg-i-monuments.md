# Tarea 016 — Catálogo urbano y monumentos

**Estado:** Integrada (Claude)
**Módulos:** config (`catalog.json`, `index.ts` une `monuments.json` de Gemini G1), core (`CatalogItem.landmark?`, `.description?`, categoría `monuments`, `ViewAdapter.showServiceRadii`), engine (`layers.ts`: efectos desde el centro), render (`monuments.ts` nuevo, `models.ts`, `ThreeView.ts`), app (`build.ts`, `app.ts`), ui (`GameUI.ts`: pestaña Monuments, tamaño en el menú), backend (`schemas.py`).

## Qué hace
- **Parques de 3 tamaños:** Parc petit 2×2, **Parc 3×3** (Vila) y **Parc gran 4×4** (Ciutat petita), con caminos de grava en cruz, árboles, bancos; el de 3×3 lleva fuente y el de 4×4 además zona infantil. Más radio y efecto cuanto más grandes.
- **Tamaños realistas:** escola 3×2 (con patio y pista), mercat 2×2, centre cívic 2×2, escenari 3×3 (plaza con focos). Radio de efecto +1.
- **Efectos desde el centro** de la huella (antes salían de la esquina).
- **Radio de servicio visible:** con una herramienta de servicio, se ven en azul las áreas que ya cubren los del mismo tipo; el anillo de la previsión se centra en la huella.
- **Monumentos** (pestaña nueva *Monuments*): Pont Vell, La Paeria, Mercat del Pla y Auditori Enric Granados, con modelo propio y descripción (tooltip). Solo uno de cada. El Castell de Gardeny de G1 **no** se ofrece porque ya está en el mapa (su modelo lo hace Gemini en G5).
- El menú muestra el tamaño (p. ej. "3×2 · 900 €").

## Criterios
- [x] `npm run build`, `npm test` (238) y `pytest` (82) pasan. Tests: catálogo (monumentos, tamaños) y "solo un monumento de cada".
- [x] Navegador: partida con los 6 modelos colocados junto a Pardinyes.

## Notas
- Las manzanas de la demo tienen 2 de fondo: los parques 3×3/4×4 y el escenario no caben dentro; hay que ponerlos en suelo libre o en el borde.
- El test de rendimiento de previsión (< 60 ms) a veces falla en la suite completa (pasa solo).
