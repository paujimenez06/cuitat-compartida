# Futur: de prototip a la Lleida real i a una app

> Plan, **no implementación**. Sirve para el jurado (diapositiva final, `JURAT.md` E6) y para no cerrar puertas ahora.
> Tareas relacionadas: **034** (Lleida gran) y **035** (relieve), y lo marcado como *"preparar ya"* en §4.

---

## 1. Fuentes de datos

| Fuente | Qué aporta | Uso en el juego | Licencia |
|---|---|---|---|
| **OpenStreetMap** (Overpass / Geofabrik) | Calles con su tipo (`highway=*`), edificios, parques, río, equipamientos (`amenity=*`) | Trazado de calles, huellas de edificios, servicios existentes | ODbL: citar "© OpenStreetMap contributors" y compartir los datos derivados |
| **ICGC** (Institut Cartogràfic i Geològic de Catalunya) | Modelo digital del terreno (MDT 2–5 m), ortofotos | Relieve del turó de la Seu Vella, Gardeny y la bajada al Segre (tarea 035); textura de referencia | CC BY 4.0 |
| **Catastro** (Sede Electrónica, servicio INSPIRE) | Huellas de parcela, uso principal, número de plantas | Zona (R/C/T) y nivel inicial de cada edificio | Uso libre citando la fuente |
| **Datos abiertos municipales** (si la Paeria los publica) | Equipamientos, paradas de bus, zonas verdes, padrón agregado por distrito | Servicios iniciales, líneas de bus, mezcla de colectivos | Según el portal |
| **Idescat** | Estadística agregada por municipio / distrito | Proporción de colectivos (edad, hogares) a nivel ciudad | CC BY |

**Reglas éticas (no negociables):**
- Solo **estadísticas agregadas** (ciudad o distrito), nunca datos personales ni por portal.
- **Nunca** usar la renta real por barrio ni ningún indicador que permita etiquetar un barrio como "pobre" o "conflictivo". La riqueza del juego sigue saliendo de las decisiones del jugador (tarea 020, `JURAT.md` E4).
- Los vecinos siguen siendo personajes inventados.

---

## 2. Mapa real sobre la cuadrícula lógica

`engine` y `sim` siguen sin saber de coordenadas reales (regla 4 de `CLAUDE.md`). Un **script offline** (`scripts/`) convierte los datos en `map.json`:

1. **Proyección:** pasar de WGS84 a UTM 31N (EPSG:25831), en metros.
2. **Casilla:** 10–20 m. Núcleo urbano de Lleida ≈ 3–6 km → **unas 300 × 300 = 90.000 casillas** (con 15 m).
3. **Calles:** rasterizar cada vía; las calles del juego son rectas, así que cada tramo se ajusta al eje horizontal o vertical más cercano (los tramos diagonales se convierten en escalera de tramos rectos, y las avenidas principales se priorizan para que queden rectas).
4. **Agua y verde:** el Segre y la canalización como `water`, parques como `park`, huerta fuera del núcleo.
5. **Edificios:** cada parcela del Catastro asigna zona y nivel a las casillas que cubre.
6. **Distritos:** los nombres oficiales de los distritos, **sin ningún atributo de conflictividad**.
7. **Puntos fijos:** Seu Vella, Gardeny, Pont Vell, Paeria, Mercat del Pla, Auditori, con su posición real.

El resultado es el mismo formato `MapData` de hoy, más grande. Si no se puede cargar, el juego usa el mapa actual (96 × 72).

---

## 3. Escalar (de 7.000 a 90.000 casillas)

| Pieza | Hoy | Escalado |
|---|---|---|
| **Render** | Una malla de terreno, `InstancedMesh` por pieza | **Chunks** de 32 × 32 casillas; solo se dibujan los visibles (frustum culling); **LOD**: de lejos, bloques simples sin mobiliario ni ventanas; de cerca, todo el detalle |
| **Capas (`engine/layers`, `engine/land`)** | Recalculan el mapa entero | Recalcular solo el **rectángulo afectado** por cada cambio (radio del servicio) |
| **Búsquedas** | Bucles sobre todos los edificios | **Índice espacial** (rejilla de cubos) para "qué hay en este radio" |
| **Tráfico y crecimiento (`sim`)** | Ciudad entera | Por **distrito**, repartido entre frames |
| **Agentes** | ≤ 150 visibles | Igual: siguen siendo una muestra de lo cercano a la cámara |

**Presupuesto de rendimiento** (lo mide la tarea 033 en el mapa actual; sirve de base):
- ≥ 30 fps en un móvil de gama media; ≥ 50 fps en portátil.
- ≤ 150 llamadas de dibujo por frame.
- Lógica de simulación ≤ 4 ms por frame (el resto, para el render).
- Carga inicial del mapa ≤ 3 s en móvil.

---

## 4. Qué preparar ya (sin cambiar lo que funciona)

| Qué | Por qué | Estado |
|---|---|---|
| **Nada de coordenadas fijas en el código:** protagonistas, guion de la demo, misiones y cámara inicial se leen de datos (`config/`, `demo-save.json`) | Con otro mapa cambian todas las posiciones | Revisar en 028 (cámara inicial) y anotar el resto en `CONTRACT_REQUESTS.md` |
| **`MapProvider`**: interfaz que devuelve `MapData` (hoy, desde `config/map.json`; mañana, desde un archivo generado o una URL) | Cambiar de mapa sin tocar `engine` ni `render` | Pendiente (contrato en `core/`) |
| **Almacenamiento abstracto** | Guardar en el navegador o en el dispositivo (app) | **Ya existe** `SaveStorage` |
| **URL del backend configurable** | La app y la web pueden usar servidores distintos | **Ya existe** `VITE_API_URL` en `ai/client.ts` |
| **Búsqueda de lugares y minimapa** en la interfaz | En una ciudad grande no se encuentra nada sin ellos | El hueco ya está previsto en el diseño (UI-SPEC D1); se implementa con la 034 |

---

## 5. App (PWA → tiendas)

1. **PWA** (primer paso, casi gratis):
   - `manifest.webmanifest` con icono y orientación horizontal; *service worker* que guarda en caché la build de Vite.
   - **Sin conexión:** el juego funciona entero; la IA usa los textos de respaldo locales (ya existen, `ai/fallbacks.ts`) y lo indica con **⚙ Text local** (tarea 031).
2. **Capacitor** (iOS y Android) con **la misma build de Vite**:
   - La partida se guarda en el dispositivo (`@capacitor/preferences` detrás de `SaveStorage`).
   - El backend sigue en un servidor; la app solo conoce su URL. **La clave de la API nunca va en la app.**
3. **Requisitos de las tiendas:**
   - **Aviso de contenido generado por IA** (y lo que pide el Reglamento europeo de IA): etiqueta ✦ IA y página "Com funciona la IA" (tarea 031).
   - **Privacidad:** sin cuentas, sin datos personales, sin seguimiento; ficha de privacidad de las tiendas con "no se recogen datos".
   - **Accesibilidad:** WCAG 2.2 AA (tarea 029), necesaria también por el RD 1112/2018 si la publica la Paeria.
   - Clasificación por edades: apto para todos los públicos (moderación del tono en `_tone.md`).

---

## 6. Orden propuesto (después del hackathon)

1. Tareas IPO 021–033 (interfaz limpia, accesible y medida).
2. `MapProvider` + script OSM/Catastro → mapa real de prueba de un distrito.
3. Chunks, LOD e índice espacial (034) → ciudad entera.
4. Relieve (035).
5. PWA → piloto en un centro educativo con `docs/TALLER.md` → Capacitor y tiendas.
