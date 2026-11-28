# Tarea 035 — Relieve y laderas (antes 022; después de la tanda IPO)

**Estado:** Pendiente (después de la 034 o junto con ella).

## Objetivo
Que el turó de la Seu Vella, Gardeny y la bajada hacia el Segre tengan **altura de verdad**, con casas en las laderas (como alrededor de la Seu), y que la pendiente sea una decisión de convivencia.

## Regla principal: desniveles suaves y constantes
- **Nada de escalones entre casillas:** la altura no va "por casilla" sino en las **esquinas** de las casillas (un campo de alturas continuo), y el suelo se dibuja interpolando entre esquinas. Así cada casilla es una rampa suave, nunca un bloque más alto que el vecino.
- **Pendiente máxima** entre dos esquinas vecinas (por ejemplo 0,5 unidades por casilla). El generador suaviza el campo (varias pasadas de media) hasta cumplirla.
- Las **calles siguen la pendiente** como rampas continuas.
- Los **edificios** se asientan con un zócalo de piedra que absorbe la diferencia entre la esquina más alta y la más baja de su casilla, nunca flotando ni enterrados.
- Agua y ribera a la altura del río; el río no tiene pendiente visible.

## Qué hacer
1. **Contrato** (`core/contracts.ts`): `MapData.elevation?: number[]` con `(width + 1) × (height + 1)` valores (esquinas). Sin él, mapa plano, como ahora.
2. **Generador:** alturas a partir del turó (unos 8), Gardeny (unos 6) y una bajada suave hacia el Segre (0), suavizado hasta cumplir la pendiente máxima.
3. **Construcción:** las laderas se pueden edificar; la cima con los monumentos, no. Una calle por encima de cierta pendiente cuesta más.
4. **Reglas (`engine`):**
   - La pendiente de una calle baja la **accesibilidad** (lo notan *mobilitat reduïda* y *gent gran*). Rampas, escaleras mecánicas o un ascensor público (como el del Canyeret) o una línea de bus lo compensan, con su coste.
   - Las casas altas con **vistas** suben el **valor del sòl** (tarea 020).
5. **Render:** terreno como malla con vértices a la altura de cada esquina; casas, calles, árboles, agentes y marcadores a la altura interpolada de su posición; zócalos en los edificios.

## Criterios de aceptación
- [ ] Ningún salto brusco: test que comprueba que ninguna pareja de esquinas vecinas supera la pendiente máxima.
- [ ] Captura del turó con casas en la ladera y de Gardeny.
- [ ] Test: una calle empinada baja la accesibilidad y una rampa o ascensor la recupera.
- [ ] `npm run build` y `npm test` pasan; la demo funciona.
