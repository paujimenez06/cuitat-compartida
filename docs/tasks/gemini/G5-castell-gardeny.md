# G5 — Modelo propio del Castell de Gardeny

**Archivos que puedes tocar:** crea `frontend/src/render/landmarks.ts` (nuevo) y cambia **solo** la función `landmarkParts` de `frontend/src/render/terrain.ts` para que llame a la tuya. Nada más de `render/` ni de otras carpetas.

## Problema
`landmarkParts(map)` (en `terrain.ts`) dibuja **el mismo modelo de la Seu Vella** para todos los landmarks del mapa. El landmark `gardeny` (celda `x:10, y:48`, tamaño 4 × 3) sale igual que la Seu Vella.

## Qué hacer
1. En `landmarks.ts`, exporta `seuVellaParts(x, z)` (mueve aquí el código actual del modelo, sin cambiarlo) y `gardenyParts(x, z)`, y `landmarkParts(map)` que elige por `landmark.id` (`seu_vella`, `gardeny`; cualquier otro id usa un modelo genérico sencillo, una torre).
2. **Castell de Gardeny** (castillo templario, siglos XII–XIII): cerro más bajo y ancho que el de la Seu Vella; encima un **edificio rectangular macizo** (la casa-fortaleza, casi sin ventanas, de piedra más clara y rosada), una **iglesia románica pequeña** de una nave al lado (tejado a dos aguas y ábside semicircular), y **restos de muralla** baja alrededor con algún tramo roto. **Sin campanario octogonal** (eso es de la Seu Vella). Árboles bajos (pinos) en la ladera.
3. Usa solo las piezas existentes de `render/instances.ts` (`Part`: `box`, `cylinder`, `cone`, `roof`…), como el modelo actual. Low-poly, colores planos, unas 25–40 piezas.
4. `terrain.ts` → `landmarkParts` reexporta o delega en la tuya (que siga existiendo con ese nombre, la usa `ThreeView.ts`).

## Cómo probar
`npm run dev -- --port 5190 --bypass-lock`, abre `http://localhost:5190/?demo`, acerca la cámara al turó de Gardeny (abajo a la izquierda) y a la Seu Vella: deben verse claramente distintos. `npm run build` y `npm test` sin errores. Captura en `docs/tasks/img/G5-gardeny.png`.

## Informe
- Creat `frontend/src/render/landmarks.ts` amb `seuVellaParts(x, z)` (codi original sense canvis), `gardenyParts(x, z)` (turó més baix i ample, casa-fortalesa rectangular de pedra rosada amb merlets i dues espitlleres, església romànica amb teulada a dues aigües i absis semicircular, muralla baixa amb trams trencats i pins al vessant, 33 peces sense campanar octogonal) i `landmarkParts(map)` amb model genèric de reserva.
- Actualitzat `landmarkParts` a `frontend/src/render/terrain.ts` per delegar a `landmarks.ts`.
- Verificat a `http://localhost:5190/?demo` (captura a `docs/tasks/img/G5-gardeny.png`), `npm run build` i `npm test` (26 fitxers, 232 tests passats).
