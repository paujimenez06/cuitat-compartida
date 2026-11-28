# G8 — El Segre y la ribera más bonitos

**Archivos:** crea `frontend/src/render/river.ts` (nuevo). En `frontend/src/render/ThreeView.ts` solo puedes añadir **una línea** para crear tu objeto (y otra para su `dispose`) junto a donde se crea el terreno. Nada más.

## Qué hacer
Una capa decorativa del río y la ribera, **solo visual**: no cambia casillas ni reglas.
- **Agua:** superficie con un azul más vivo, reflejos suaves (por ejemplo, franjas claras que se mueven despacio con el tiempo, o variación de color a lo largo de `map.riverPath`), orillas con una línea de color arena.
- **Paseo de la ribera** (casillas `park` junto al agua): árboles en hilera (plátanos, copas redondeadas), alguna farola y bancos cada pocas casillas, todo con `InstancedMesh` o con las piezas de `render/instances.ts`.
- **Noche:** que el agua se oscurezca y los reflejos sean de las farolas (usa el progreso del día si te lo pasan; si no, una función `setDayProgress(progress)` en tu clase y añade la llamada en la misma línea de `ThreeView`).
- `prefers-reduced-motion`: sin movimiento del agua.
- Máximo ~300 piezas en total.

## Cómo probar
`?demo`, de día y con *Avançar fins a la nit*. `npm run build` y `npm test` sin errores. Captura de día y de noche en `docs/tasks/img/G8-riu-dia.png` y `G8-riu-nit.png`.

## Informe
- Creat `frontend/src/render/river.ts` (`RiverDecoration`) amb superfície d'aigua en blau viu, vores de sorra al llarg de `map.riverPath`, reflexos mòbils respectant `prefers-reduced-motion` i passeig de la ribera (plàtans amb copa arrodonida, bancs i fanals a les caselles `park` properes al riu; < 250 peces).
- Adaptat al cicle dia/nit (`setDayProgress`): de nit l'aigua s'enfosqueix i els reflexos passen a to daurat dels fanals.
- Integrat a `frontend/src/render/ThreeView.ts` (creació, `setDayProgress`, `update` i `dispose`) i verificat amb `npm run build` i `npm test` (27 fitxers, 238 tests passats). Captures a `docs/tasks/img/G8-riu-dia.png` i `docs/tasks/img/G8-riu-nit.png`.
