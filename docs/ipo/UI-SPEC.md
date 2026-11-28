# Especificación de la interfaz nueva

> Basada en [`IPO.md`](IPO.md) y en la maqueta [`docs/maqueta/maqueta-joc.jpg`](../maqueta/maqueta-joc.jpg), **simplificada**: la maqueta aún tenía demasiados elementos visibles.
> Diseño **propio** inspirado en las convenciones de los city builders. No se copia la interfaz, los iconos ni el estilo de ningún juego comercial.
> Textos del juego en catalán. El tutorial (misiones) se rediseñará al final; aquí solo se reserva su sitio.

---

## 1. Distribución (1280 × 720 y superiores)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ [Lleida · Ciutat petita ▸ 917/2.000]  8.562 € +680/min  👥917  🙂60  ☀ Dt 9 maig 🎉  ⏸▶▶▶▶▶  🔔2  ☰ │ ← Barra de estado (44 px)
├────┬──────────────────────────────────────────────────────────┬───────────┤
│ 👁 │                                                          │  Panel    │
│    │                      MAPA (≥ 60 %)                       │ contextual│
│    │                                                          │ (1 a la   │
│    │                                                          │  vegada)  │
├────┴───────────┬──────────────────────────────┬───────────────┴───────────┤
│ Avisos (≤ 2)   │ [Cajón de la categoría]       │   (Ajuda de teclas,       │
│                │ 🛣 🏘 ⛲ 🪑 🚌 🏰 📜 │ ⛏ ↶      │    solo los primeros min) │
└────────────────┴──────────────────────────────┴───────────────────────────┘
```

### 1.1 Siempre visible (≤ 14 controles)

| Zona | Elementos | Notas |
|---|---|---|
| **Barra de estado** | ① hito y progreso (tocar → panel de hitos), ② dinero y balance por minuto (tocar → impuestos), ③ población, ④ felicidad (tocar → desglose por colectivo), ⑤ fecha y franja (con 🎉 si hay fiesta en ≤ 7 días; tocar → fiesta), ⑥ velocidad (4 botones), ⑦ 🔔 avisos con número (conflictos, incidencias, firmas, feed), ⑧ ☰ menú | La demanda R/C/T **ya no está aquí** |
| **Barra de herramientas** | Carrers, Zones, Serveis, Mobiliari, Transport, Monuments, Polítiques · separador · Enderrocar, Desfer | Icono + etiqueta en PC; solo icono en móvil (etiqueta con pulsación larga) |
| **Capas** | Un botón 👁 en el borde izquierdo | Al abrirlo se despliega la columna de capas |

### 1.2 A un toque

| Qué | Dónde se abre |
|---|---|
| **Cajón de la categoría:** tarjetas con icono, nombre, tamaño (2×2) y precio, más el bloque plegado "Properament (hito)" | Encima de la barra de herramientas |
| **Zones:** el cajón incluye las barras de demanda R/C/T | Cajón de Zones |
| **Columna de capas:** Soroll, Llum, Activitat, Neteja, Accessibilitat, Trànsit · Valor del sòl, Riquesa · "Veure la ciutat com…" | Borde izquierdo, con la leyenda al lado |
| **🔔 Avisos:** lista de conflictos e incidencias activas + "La Xarxa" (feed) | Panel derecho |
| **☰ Menú:** Balanç del mandat, Indicadors de la ciutat, Marxa exploratòria, Desar, Partida nova, Ajustos (qualitat, accessibilitat, controls), Ajuda (tecles i gestos) | Panel derecho |

### 1.3 Contextual (aparece y se va sola)
- **Previsión** al construir: cabecera (icono, nombre, categoría, tamaño, radio), chips (precio, ingresos/mantenimiento), "Afecta N cases · X ▲ · Y ▼", lista por vecino o colectivo con barra divergente, **Cancel·lar / Confirmar**.
- **Fichas:** casa, edificio, vecino, conflicto, incidencia.
- **Marcas sobre el mapa:** ▲▼ (previsión y 3 s después de confirmar), iconos de problema, ⚠ de conflicto, nombres de vecinos.
- **Leyenda** de la capa activa, junto a la columna de capas.

---

## 2. Móvil horizontal (844 × 390; mínimo 667 × 375)

- **Barra de estado de 40 px**, con este orden de prioridad (lo que no cabe se oculta, de abajo arriba): velocidad, dinero, felicidad, 🔔, ☰, fecha, población, hito.
  - **Fecha:** se abrevia a "Dt 9/5".
  - **Hito:** en el móvil solo se ve en el panel de hitos.
- **Barra de herramientas** solo con iconos, de 52 px de alto y objetivos ≥ 44 px.
- **Panel contextual:** como máximo el **40 %** del ancho a la derecha. Si el contenido es largo, se desplaza dentro del panel. **Nunca** hay 2 paneles abiertos.
- **Cajón de categoría:** una fila con desplazamiento horizontal; se cierra al tocar el mapa.
- **Avisos:** uno a la vez, arriba en el centro, bajo la barra de estado.
- **Ayuda de teclas:** nunca en el móvil; en su lugar, "Ajuda → gestos".

Comprobación: con el panel abierto, el mapa visible es ≥ 60 % del área (prueba automática en la tarea 032).

---

## 3. Estilo visual (tokens)

**Paneles oscuros translúcidos** sobre el mapa claro: el mapa es el protagonista y la interfaz se lee como una capa encima. Se mantienen la identidad cálida de Lleida y las tipografías del restyle G4.

| Token | Valor | Uso |
|---|---|---|
| `--ui-glass` | `rgba(18, 27, 33, .84)` + `backdrop-filter: blur(10px)` | Fondo de barras y paneles |
| `--ui-line` | `rgba(255, 255, 255, .08)` | Separadores |
| `--ui-text` | `#eef2ef` | Texto principal (contraste ≥ 4,5:1 sobre el fondo) |
| `--ui-muted` | `#a9b8b3` | Texto secundario (comprobar 4,5:1) |
| `--ui-accent` | `#3c8f62` | Selección, Confirmar |
| `--ui-better` | `#4f9fd8` (azul) | ▲ mejora (apto para daltonismo) |
| `--ui-worse` | `#e08a3c` (naranja) | ▼ empeora |
| `--ui-festival` | `#e3b23c` | Fiesta |
| `--ui-radius` | 10 px (paneles 12 px) | |
| `--ui-font-title` | Fraunces (o la de G4) | Títulos de panel |
| `--ui-font` | Inter, system-ui | Todo lo demás |

- **Mapa de diferencias:** azul (mejor) ↔ transparente ↔ naranja (peor). Se acompaña de ▲▼.
- **Capas secuenciales:** paleta perceptualmente uniforme (tipo *cividis*), con leyenda "menys → més".
- **Animaciones:** 120–180 ms. Con `prefers-reduced-motion`, sin animación.

---

## 4. Controles

### 4.1 PC

| Acción | Teclas / ratón |
|---|---|
| Mover la cámara | **W A S D** o flechas · arrastrar con el botón izquierdo (sin herramienta) |
| Girar | **Q / E** · arrastrar con el botón derecho |
| Zoom | **R / F** · rueda |
| Más rápido | mantener **Shift** |
| Pausa / velocidades | **Espai** · **1 / 2 / 3** |
| Cancelar herramienta o cerrar panel | **Esc** |
| Desfer | **Ctrl/Cmd + Z** |
| Capas | **L** (abre/cierra la columna) |

- El movimiento es **suave** (aceleración y frenada cortas) y **relativo a la rotación** de la cámara.
- Mantiene los límites del mapa.
- La velocidad depende del zoom: más rápido cuando estás lejos.
- **Ninguna tecla** actúa si el foco está en un campo de texto.

### 4.2 Táctil
Un dedo: mover (sin herramienta) o trazar (con herramienta) · pellizco: zoom · dos dedos girando: girar · toque: seleccionar · pulsación larga: información del elemento.

---

## 5. Inventario de componentes (para el código)

`GameUI.ts` se parte en piezas pequeñas (tarea 021):

| Componente | Archivo propuesto | Contenido |
|---|---|---|
| Barra de estado | `ui/hud/StatusBar.ts` | Hito, dinero, población, felicidad, fecha, velocidad, 🔔, ☰ |
| Barra de herramientas | `ui/toolbar/Toolbar.ts` | Categorías, Enderrocar, Desfer |
| Cajón de categoría | `ui/toolbar/AssetDrawer.ts` | Tarjetas, "Properament", demanda en Zones |
| Columna de capas | `ui/layers/LayerRail.ts` + `Legend.ts` | Capas, perspectivas, leyenda |
| Gestor de paneles | `ui/panels/PanelHost.ts` | Garantiza un solo panel abierto |
| Paneles | `ui/panels/*.ts` | Previsión, casa, vecino, conflicto, impuestos, fiesta, menú, avisos, hitos, ajustes, ayuda |
| Avisos | `ui/notify/Toasts.ts` | Cola con prioridad |
| Estilos | `ui/styles/tokens.css` + un CSS por componente | Tokens de §3 |
