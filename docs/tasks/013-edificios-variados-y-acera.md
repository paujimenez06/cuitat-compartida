# Tarea 013 — Edificios variados por nivel y mobiliario en la acera

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-013` (worktree ya creado, rama `task/013-edificios` ya activa: **no cambies de rama**).
**Carpetas permitidas:** `frontend/src/render/` (todo) y sus tests.
**No toques:** nada fuera de `render/`. En paralelo trabajan la **012** (`sim`, `engine`, `app`, `ui`) y la **018** (`config/map.json`, `scripts/`, `src/demo/`).

## Objetivo
Que la ciudad **no parezca hecha de cajas iguales**: edificios distintos según zona, **nivel** y barrio, orientados a su calle, y mobiliario pequeño **sobre la acera**. GDD: secciones 4 y 19.

Contratos nuevos ya disponibles en `core/contracts.ts`:
- `Building.facing?: Side` y `Building.variant?: number`;
- `PlacedItem.side?: Side`;
- `CatalogItem.placement?: "land" | "sidewalk"`.

Son **opcionales**. Si faltan, la vista los deduce: `variant` a partir de un hash del `uid`, y `facing` del primer vecino ortogonal que sea calle en el `MapData` y en las calles pintadas.

## A. Arquetipos por zona y nivel
Geometría procedural, sin modelos externos. **Un `InstancedMesh` por arquetipo y pieza**, para no perder rendimiento.

| Zona | Nivel 1 | Nivel 2 | Nivel 3 |
|---|---|---|---|
| Residencial | casa baja de 1–2 plantas con tejado a dos aguas | casa entre medianeras de 2–3 plantas, estrecha, con balcones y teja (casco antiguo) | bloque de pisos de 4–5 plantas con azotea y antepechos |
| Comercial | tienda de planta baja con **toldo de color** | tienda en la planta baja + 2 pisos | edificio comercial ancho con escaparate |
| Trabajo | taller bajo | nave con tejado en **dientes de sierra** | oficina de vidrio de 4–5 plantas |

- Dentro de cada arquetipo, **2 variantes** de proporción (ancho/fondo dentro de la casilla) elegidas con `variant`.
- **Altura** según el nivel. **Ventanas** (franjas o huecos) que se iluminan de noche con color emisivo, como ahora.

## B. Variedad
- **Paleta por barrio:** usa `MapData.districts`: ocres y terracota en el Centre Històric y alrededores, blancos y grises claros en las zonas nuevas, y colores un poco más vivos en los comerciales. El color concreto sale de `variant`.
- **Tejado:** dos aguas, cuatro aguas o azotea plana, según arquetipo y `variant`.
- **Detalles** según `variant`: chimenea, toldo de otro color, antena o depósito en la azotea.
- **Orientación:** la fachada (puerta, escaparate, toldo, balcones) mira hacia `facing`.
- **Estable:** el mismo edificio se ve igual en cada recarga.

## C. Cambio de nivel
Cuando un edificio cambia de `density` entre dos `paintBuildings`:
- **andamios** (estructura de barras de color madera) durante ~2 s;
- después aparece el arquetipo nuevo con una pequeña animación de escala.

Respeta `prefers-reduced-motion` (sin animación). Los edificios vacíos (`residents = 0` y `occupancy = 0`) se ven apagados: más grises, sin luces de noche y con persianas bajadas.

## D. Mobiliario en la acera
Los `PlacedItem` cuyo ítem del catálogo tiene `placement: "sidewalk"` están **sobre una casilla de calle**, en el lado `side`:
- Dibújalos **pequeños** (proporción realista respecto a la calle), en la franja de acera de ese lado, sin tapar el asfalto.
- Banco orientado a la calle, farola con brazo hacia la calzada y halo de noche (como ahora), papelera pequeña, árbol en alcorque, parada de bus con marquesina, aparcamiento de patinetes con 3–4 patinetes.
- Si `side` falta en un elemento de acera, colócalo en el centro de la casilla, como ahora.

## E. Mapa más grande y rendimiento
La tarea 018 amplía el mapa a **96 × 72**:
- Los límites de cámara, zoom y sombras deben **salir del tamaño del mapa**, no de 64 × 48.
- Rendimiento con **~400 edificios** y 150 agentes: ≥ 50 fps en portátil con calidad alta y ≥ 30 fps con calidad baja. Mídelo con una escena de prueba en un test o en `dev.html` y anota el resultado.

## Fuera de esta tarea
Reglas de fachada, de acera y de demolición (012), mapa (018), economía y riqueza (tanda 2; más adelante se podrá usar la riqueza para el arquetipo, pero ahora no).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests (sin WebGL, de las funciones puras): elección de arquetipo por zona, nivel y `variant`; `facing` deducido de las calles vecinas; posición del mobiliario según `side`; variante estable a partir del `uid`.
- [ ] Capturas en `docs/tasks/img/013-*.png`: una calle con los 3 niveles residenciales; comercio y trabajo; noche con ventanas; mobiliario en la acera.
- [ ] FPS medidos y anotados.
- [ ] `render/README.md` actualizado (arquetipos y cómo añadir uno).

---

## Informe de Codex
*(Rellenar al terminar.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
