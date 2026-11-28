# Capas y leyenda (024)

- `LayerRail.ts` y `layer-rail.css`: botón 👁 plegado por defecto, ocho capas y
  perspectivas de colectivos/protagonistas. La selección persiste al plegar.
  Usa los eventos existentes `layerSelected`/`perspectiveSelected`; se excluyen
  mutuamente. `update(state)` renueva las voces al llegar nuevos protagonistas.
- `Legend.ts` y `legend.css`: leyenda junto a la columna, separada del panel derecho.
  Las capas secuenciales muestran **Menys → Més**; diferencias y perspectivas
  **▼ Pitjor · Igual · ▲ Millor**. Cividis para magnitudes; naranja/transparente/azul
  para diferencias, con `--ui-worse`/`--ui-better`.
- `heatmap.test.ts`: máscara de radio 3 en 20×20, varios centros, alfa, agua y colores.
- `LayerRail.test.ts`: controles, selección, montaje, misión y geometría de la leyenda.
- `tool-layer.test.ts`: arranque real con vista simulada; una herramienta no abre
  una capa global, la previsión lleva máscara y la selección manual sí es global.

`GameUI` monta el rail en la región izquierda y conecta `toggleLayers()`, `closeAll()`
y `update()`. La misión **se oculta temporalmente** mientras la leyenda o la columna
están visibles. Su estado/progreso no cambia y reaparece al liberar ese espacio.
Las clases `has-layer-legend`/`layers-open` pertenecen a estos componentes; no se
modifica `MissionCard` ni `PanelHost`.

Los helpers puros `localizedMask`, `heatColor` y `heatPixels` viven en
`render/overlays.ts`. El dato render-only `MaskedHeatmap.mask` evita cambiar contratos.
Dentro del radio hay opacidad completa; en las dos casillas adicionales se desvanece
con smoothstep, y desde `radio + 2` vale cero. Varias posiciones unen sus áreas.
`HeatOverlay.paint` consume ese alfa; el agua permanece transparente. Los deltas
de `layerDifference` ya orientan signo positivo a mejora, también para ruido/tráfico.

En el bloque 014 de `app.ts`, elegir una herramienta activa su capa local sin pintar
la ciudad completa. Al indicar destino, se calcula la diferencia en su franja más
relevante y se enmascara sobre las celdas seleccionadas/centro de la huella. Antes
de tener destino no hay mapa de calor. Una capa/perspectiva seleccionada a mano
tiene prioridad y cubre el mapa completo. Las marcas ▲▼ de la previsión se conservan.

Pruebas: `cd frontend && npm test -- src/ui/layers` y `npm run build`.
En happy-dom se comprueban los rectángulos fijos derivados del CSSOM y la ocultación
de la misión, porque no tiene motor de layout. Se complementa con medidas reales
`getBoundingClientRect()` en Chrome a 1280×720 y 844×390, documentadas en el informe.
Las capturas están en `docs/tasks/img/024-*.png`.
