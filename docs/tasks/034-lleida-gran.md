# Tarea 034 — Lleida gran (antes 021; después de la tanda IPO)

**Estado:** Pendiente (no empezar antes de integrar 016, 014, 015 y la tarea final).
**Va con:** la 035 (relieve). Se pueden hacer juntas: primero el mapa grande, luego la altura.

## Objetivo
Un mapa más grande y reconocible como Lleida, hasta un límite que vaya fluido en un móvil.

## Qué hacer
- **Tamaño:** unas 200 × 150 casillas (decidirlo midiendo antes con `?fixture=city&n=400` en un móvil real).
- **Geografía aproximada en su sitio:** el Segre con la canalización y la ribera, el turó de la Seu Vella, Gardeny, el Pont Vell y las avenidas y rondas principales, todas **ajustadas a la cuadrícula** (las calles siguen siendo rectas). Distritos con nombre y celdas, **ninguno descrito como conflictivo**.
- **El poble inicial y la Seu Vella mantienen su posición relativa**: si cambian las coordenadas, actualizar protagonistas, guion y demo.
- **Rendimiento:**
  - `engine/layers` y `engine/land`: recalcular solo la zona afectada por cada cambio, no el mapa entero.
  - `render`: dibujar por trozos (*chunks*) y con menos detalle lo lejano (LOD); de lejos, la ciudad simplificada; de cerca, calles y mobiliario.
  - `sim`: tráfico y crecimiento por distrito.
- **Cámara:** que se pueda alejar hasta ver la ciudad entera.

## Criterios de aceptación
- [ ] ≥ 30 fps en un móvil de gama media con la ciudad grande y 150 agentes.
- [ ] La demo sigue funcionando (`?demo`) y todos los tests pasan.
- [ ] Captura de la ciudad entera y de cerca.
