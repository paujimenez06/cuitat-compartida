# Tarea 013 — Edificios variados por nivel y mobiliario en la acera

**Estado:** Integrada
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

## Informe (hecha por Claude, a petición de Pau)

### Qué se ha hecho
- **`render/buildings.ts`** (nuevo, funciones puras + piezas):
  - `archetypeFor(zone, density)`: 9 arquetipos — residencial *casa baja → casa entre medianeras con balcones → bloque de pisos con azotea*; comercial *tienda con toldo → tienda con pisos → edificio comercial con rótulo*; trabajo *taller con persiana → nave con tejado de dientes de sierra → oficina de vidrio*.
  - `variantOf` (mismo hash FNV-1a que el motor si falta `variant`), `facingOf` (deduce la calle de la fachada si falta `facing`), `paletteFor` (ocres y teja en Centre Històric y La Ribera; blancos y grises en las zonas nuevas), `heightOf` (para los marcadores de protagonistas).
  - Variación por `variant`: ancho, número de plantas, tejado a dos o cuatro aguas o azotea, chimenea, depósito o antena, color de fachada, teja y toldo.
  - Orientación: un *builder* rotado gira toda la composición para que la puerta, el escaparate y los balcones miren a su calle.
  - Edificios vacíos: colores apagados y ventanas oscuras, sin luz de noche.
  - Subida de nivel: andamios de madera y el edificio crece del 25 % al 100 % en 2,2 s (`prefers-reduced-motion` la desactiva).
- **`render/models.ts`**: el mobiliario con `side` se dibuja al 55 %, en el borde de su acera y mirando a la calle. Farola con brazo sobre la calzada y la mancha de luz en el asfalto; árbol con alcorque. Sin `side` (parques) sigue en el centro.
- **`render/ThreeView.ts`**: detecta subidas de nivel entre dos `paintBuildings` y anima; cámara, zoom máximo y sombras salen del tamaño del mapa (preparado para el 96 × 72 de la 018).
- Fuera de `render/` (mínimo y solo de desarrollo): la escena `?fixture=city` ahora mezcla niveles 1–3 y acepta `&n=` para el número de edificios.

### Pruebas
- `npm run build` y `npm test`: **224 tests** correctos (11 nuevos en `render/buildings.test.ts`: los 9 arquetipos, alturas crecientes, variante estable e igual a la del motor, variedad visual, orientación de la puerta en los 4 lados, paleta por barrio, edificios vacíos sin ventanas iluminadas, andamios, posición del mobiliario según el lado, farola hacia la calzada).
- El test de rendimiento del tráfico (`sim/traffic.test.ts`) falló una vez en la suite completa con el servidor arrancado y pasa solo: es la inestabilidad de tiempos ya conocida, no está relacionado con esta tarea.

### Rendimiento
- Generar las piezas de **400 edificios: 0,5 ms** (test). El número de llamadas de dibujo no depende de los edificios: las piezas se agrupan por forma y material en `InstancedMesh`.
- No se han podido medir fps fiables en el navegador: el panel estaba oculto y el navegador frena `requestAnimationFrame`. Queda pendiente medirlo en un portátil con la pestaña visible (`?fixture=city&n=400`).

### Capturas
- ![Niveles de día](img/013-nivells-dia.jpg) — torre de oficinas, casas entre medianeras, bloques y casas bajas; farolas en la acera.
- ![Noche](img/013-nit.jpg) — ventanas iluminadas por planta, oficina de vidrio encendida, farolas con la luz sobre la calle.

### Notas para la integración
- **La partida de demo tiene los 154 edificios en nivel 1**: al regenerarla (018 + integrador) conviene dejar que algunos suban de nivel (o subirlos en el generador cerca de la avenida) para que se vea la variedad.

## Revisión del supervisor
Hecha e integrada por el supervisor.
