# Tarea 037 — Sistema de carreteras: bugs, semáforos, tráfico realista y alertas

**Estado:** Integrada (hecha por Claude)
**Rama:** `task/037-carreteres`

## Objetivo
Arreglar los fallos de las calles, añadir semáforos, hacer el tráfico más realista sin cargar el PC y avisar claramente cuando el jugador intenta algo que no se puede hacer. (Petición de Pau; plan aprobado en la conversación.)

## Bugs arreglados
- **Calles que "a veces" no se colocaban:**
  1. `occupiedMap` marcaba como ocupada cualquier casilla con un elemento, también los bancos, farolas y papeleras de la acera: un trazo que cruzaba una calle con mobiliario se rechazaba entero.
  2. En táctil, la pulsación larga (tarea 027) cancelaba el trazado si el dedo se quedaba quieto medio segundo.
  3. Si el trazo tocaba una sola casilla ocupada, se rechazaba todo; ahora **la calle se detiene justo antes del obstáculo**, que se marca con ⛔.
  4. Si la construcción fallaba al confirmar, no se avisaba.
- **Render:** los cruces y esquinas se pintaban como un cuadrado de asfalto (se perdía la acera); la doble línea de la avenida cruzaba los cruces; el carril bici desaparecía en las esquinas; faltaban barandillas en puentes en esquina.
- **Agentes:** iban por el eje de la calle sin carriles (se atravesaban), sin frenar ni guardar distancia, giraban 90° de golpe, daban media vuelta en el sitio y circulaban en bucle; además se **reiniciaban todos** cada vez que crecía un edificio (saltos).
- **Simulación:** la avenida era igual de lenta que una calle y el tráfico no cambiaba ni tiempos ni rutas.
- **Río:** sin la animación de reflejos (18 franjas recalculadas en cada frame).

## Qué se ha hecho
- **Alertas** (`ui/shared.ts`, `ui/notify/`, `ui/GameUI.ts`, `app.ts`): prioridad `warning` (⛔, borde rojo, `aria-live="assertive"`, vibración corta en móvil), por delante de recompensas e información. Todas las acciones no permitidas usan `ui.warn()`: colocar, enderrocar, bus, marxa, festes, polítiques, elementos bloqueados («🔒 Encara no…»), guardar.
- **Render de calles** (`render/models.ts`): asfalto = cuadrado central + un brazo por vecino; marcas solo en tramos rectos (discontinua en calles; doble línea amarilla y carriles en avenidas); pasos de cebra en cada brazo de un cruce; líneas de detención donde hay semáforo; carril bici continuo; barandillas en todos los lados abiertos.
- **Semáforos:** elemento «Semàfor» (Transport, 180 €, mantenimiento) que va en un cruce de 3–4 calles, uno por cruce (`placement: "junction"` en el contrato). Efectos: +accesibilidad (gent gran, mobilitat reduïda, famílies) y algo de ruido; los coches pierden tiempo en calles tranquilas y lo ganan en calles llenas. Ciclo de 12 s de juego (verde 5, ámbar 1 por eje), desfasado por cruce. Postes estáticos + luces en **una sola malla instanciada** que solo se actualiza al cambiar de fase.
- **Simulación** (`sim/roads.ts`, `sim/carRoutes.ts`, `sim/traffic.ts`): velocidad y capacidad por tipo (calle 2,2 cel/s · 90; avenida 3,6 · 240); retraso en cruces (ceder el paso crece con el tráfico; con semáforo ~¼ de ciclo); **rutas por tiempo** (Dijkstra) y **asignación en 2 pasadas** con congestión (BPR); `congestion` por casilla, `jammedCells` y `carDelaySeconds`. Si solo crecen edificios, una pasada partiendo de la congestión anterior.
- **Agentes** (`citizens/index.ts`): carril derecho (avenida más ancha), curvas en las esquinas y semicírculo en los callejones sin salida, aceleración y frenada, distancia de seguridad (hash espacial), paran en rojo con el morro en la línea de detención, aflojan en cruces sin semáforo, viajes origen→destino (desaparecen un momento al llegar y empiezan otro), nunca aparecen encima de otro vehículo, peatones por la acera y cruzando con su fase. Simulación persistente (`setTraffic`), pasos fijos de 0,1 s; la muestra visible se reparte por tiempo en la calle y mantiene ≥ 30 % de peatones si alguien camina.
- **Ciudad** (`app/city.ts`): el tráfico por crecimiento de edificios se agrupa (máx. cada 1,5 s); calles, elementos y franjas siguen al momento.
- **Atascos:** 🚗 sobre las calles que pasan de su capacidad (como mucho 8), con «Una avinguda, un semàfor o el bus ho poden alleujar».
- Solo en desarrollo: `window.__game` para depurar.

## Pruebas
- `npm run build`, `npm test` (**391**) y `npm run test:e2e` (**8/8**, mapa 60,1 %).
- Tests nuevos: cruces y semáforos (nunca dos verdes, ciclo, retraso), atascos, rutas por tiempo (avenida larga > calle corta; una calle atascada reparte tráfico; con poco tráfico, la corta), calle que se detiene ante un edificio, mobiliario que ya no bloquea, semáforo solo en cruce y uno por cruce, geometría (esquina con acera, sin marcas dentro del cruce, cebras, línea de detención solo con semáforo), agentes (carril derecho, sin atravesarse, paran en rojo y siguen en verde, llegan y empiezan otro viaje, persistencia), alerta antes que recompensa, sin pulsación larga al trazar.
- **Rendimiento** (Chrome headless, `?demo&fps`): lógica media 1,9 ms (CPU ×1) y 2,4 ms (CPU ×4), igual que antes (1,7 / 2,2); 59–60 fps; 51 llamadas de dibujo, sin cambio. Agentes: 0,04 ms/frame para 150. Cálculo del tráfico ~15 ms (solo al cambiar la ciudad). Los picos puntuales al crecer la ciudad (69 ms; 156 ms con CPU ×4) ya existían en `main` (61 / 139).

## Pendiente
- Probar en un móvil real (gestos al trazar, fps).
- El reparto de modos (85 % coche en la demo) es el de `sim` de antes: se podría revisar el umbral de ir a pie (≤ 8 casillas).
