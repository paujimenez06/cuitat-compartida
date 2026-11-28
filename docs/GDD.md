# Ciutat Compartida — Documento de diseño (GDD) para desarrollo

> Juego para el reto **"Convivència en joc"** del Ajuntament de Lleida (HackEPS 2026).
> Este documento es la especificación para los agentes de desarrollo. Ante cualquier duda, priorizar los **requisitos del reto** (sección 1) y la **regla de oro** (sección 14).

---

## 1. Requisitos del reto (no negociables)

El reto pide una experiencia digital interactiva basada en mecánicas de juego que ayude a reflexionar sobre civismo y convivencia en el espacio público. Las decisiones del usuario deben tener consecuencias en el sistema y afectar de forma **distinta** a perfiles distintos. No hay una respuesta correcta: convivir es gestionar intereses distintos y asumir consecuencias. La IA debe ser **parte real** del producto, no decorativa.

**Checklist de la demo final (el producto DEBE mostrar claramente):**
1. Al menos **2 situaciones** de convivencia/civismo.
2. Al menos **3 perfiles** con intereses o perspectivas distintas.
3. **Decisiones/acciones** del usuario.
4. Cómo esas decisiones afectan **de forma diferente** a los perfiles o indicadores.
5. **Uso real de IA.**

Producto funcional y demostrable (no mockups). Formato: web app jugable en móvil.

---

## 2. Concepto

City builder estilo **Cities: Skylines simplificado**, en 3D low-poly, sobre la geografía de **Lleida**. El jugador empieza con **un pueblo pequeño al pie de la Seu Vella**, junto al Segre, y lo hace crecer: **traza calles rectas, pinta zonas** (residencial, comercial, trabajo) donde los edificios aparecen solos, coloca **servicios y mobiliario urbano**, y crea **líneas de bus**. Por las calles circulan peatones, coches, buses y bicis.

Los habitantes viven, trabajan y salen según su colectivo. Cada decisión cambia el ruido, la luz, el tráfico, la limpieza y la accesibilidad de la ciudad, y eso afecta **de forma distinta** a cada colectivo. Los **vecinos protagonistas son agentes de IA** que reaccionan a lo que construyes. Al crecer la ciudad surgen **conflictos de convivencia** que nacen de las propias decisiones del jugador y se resuelven con decisiones y **asambleas vecinales**.

**Idea central para el jugador:** no puedes contentar a todo el mundo. Cada mejora para unos es un coste para otros. *"No hi ha resposta correcta. Conviure és decidir."*

**Idioma de la interfaz:** catalán. Textos generados por IA también en catalán.

---

## 3. Bucle principal

```
Trazar calles / pintar zonas / colocar servicios
        ↓
La ciudad crece (edificios aparecen según demanda) → habitantes, comercios, trabajo
        ↓
Simulación: viajes casa → trabajo → ocio, tráfico, capas (ruido, luz, actividad…)
        ↓
Satisfacción por vecino y por colectivo (motor) + reacciones de los vecinos (IA)
        ↓
Conflictos de convivencia (director IA) → decisiones / asambleas
        ↓
Felicidad → impuestos y población → más presupuesto → más ciudad (y más conflictos)
```

---

## 4. Mapa

### 4.1 Geografía de Lleida
- **Cuadrícula lógica** de unas **64 × 48 casillas** (ajustable). El motor solo trabaja con coordenadas `(x, y)` de casilla.
- **El Segre** cruza el mapa en diagonal. El agua se dibuja con curvas (es decorado); sus casillas no son edificables salvo con un **puente**.
- **La Seu Vella** sobre su turó: icono fijo, visible desde todo el mapa, no edificable.
- La **otra orilla** (futuro Cappont) solo se puede conectar construyendo un puente (se desbloquea por población).
- El mapa base (río, turó, límites, calles iniciales) se define en `config/map.json`. OpenStreetMap solo como referencia visual (citar OSM en créditos si se derivan datos).

### 4.2 Estado inicial: "el poble"
- Unas pocas calles rectas al pie de la Seu Vella, ~20 casas, una **plaza** y un **bar**.
- ~50 habitantes. Los 4 protagonistas iniciales viven ahí (Montse, Pau, Jordi, Laia).
- Presupuesto inicial: 5.000 € (en `balance.json`).

### 4.3 Calles (siempre rectas)
- Se trazan **arrastrando**: solo en línea recta, horizontal o vertical. Coste por casilla.
- Cruzar el río crea un **puente** (coste alto, desbloqueable).
- Las zonas y servicios solo se pueden colocar **en casillas adyacentes a una calle**.
- Las personas y vehículos **solo circulan por calles**.
- **Tipos de calle** (cada uno es una decisión de convivencia):

| Tipo | Coste/casilla | Desbloqueo | Vehículos | Efecto |
|---|---|---|---|---|
| Carrer | 20 | Poble | Coches, bus, peatones | Ruido medio según tráfico |
| Avinguda | 45 | Ciutat petita | Más capacidad, buses | Más ruido, +actividad comercial |
| Carrer de vianants | 30 | Ciutat | Solo peatones y bicis | Silencio, +comercio, −accesibilidad en coche |
| Carril bici (sobre calle) | +15 | Vila | Bicis | +movilidad, −espacio peatonal |

- Retirar una calle devuelve el 50 % y no se permite si deja edificios sin acceso.

### 4.4 Zonas (crecimiento automático)
El jugador **pinta zonas** a lo largo de las calles. Los edificios aparecen solos, poco a poco, si hay **demanda**.

| Zona | Color | Qué genera | Efectos en capas |
|---|---|---|---|
| Residencial | 🟩 | Habitantes (vecindario) | Poco ruido; pide tranquilidad |
| Comercial | 🟦 | Tiendas, bares, terrazas; empleo; impuestos | +actividad, +ruido (tarde/noche), −limpieza |
| Trabajo | 🟨 | Oficinas, talleres; empleo | +tráfico en horas punta, +ruido de día |

- **Demanda R / C / T** (tres barras en la UI, como Skylines):
  - Residencial sube si hay empleo libre y felicidad alta.
  - Comercial sube si hay muchos habitantes y pocas tiendas.
  - Trabajo sube si hay paro.
- Cada edificio tiene 2–3 niveles de densidad que suben con la felicidad de su entorno.
- Si un edificio residencial pasa mucho tiempo descontento, **se vacía** (la gente se va).

### 4.5 Servicios y mobiliario (los coloca el jugador)
Ver catálogo (sección 7).

---

## 5. Tiempo

- **Controles de velocidad** (como Skylines): ⏸ pausa · ▶ ×1 · ▶▶ ×2 · ▶▶▶ ×4.
- **1 día de juego = 4 minutos reales a ×1**, en 4 franjas: **matí, tarda, nit, matinada**.
- **Calendario:** día y día de la semana. Los **fines de semana** hay más ocio nocturno (más ruido, más actividad). Eventos de ciudad (Festa Major, Aplec del Caragol) en fechas fijas del calendario de juego.
- **Pausa automática** al abrir un conflicto, una asamblea o una ficha de decisión (el jugador decide sin presión). En pausa se puede seguir construyendo.
- Todo lo que el motor calcula (ingresos, crecimiento, satisfacción, penalización de conflictos) avanza en **tiempo de juego**, así que se acelera con la velocidad.
- Las llamadas a la IA **no se aceleran**: el director y el feed tienen un intervalo mínimo en **tiempo real** para no disparar llamadas a ×4.

---

## 6. Simulación de la ciudad

### 6.1 Habitantes y viajes
- Cada habitante tiene **casa**, **trabajo** (si hay) y **colectivo**.
- Rutina por franja según colectivo. Ejemplo: matí → trabajo/estudios, tarda → comercio/plaza/parque, nit → casa u ocio (jóvenes y estudiantes más ocio nocturno), matinada → casa (excepto turnos de noche).
- Los viajes se calculan **por ruta en la red de calles** (BFS/A* sobre la cuadrícula, cacheado).

### 6.2 Tráfico (estadístico)
- El motor calcula cuántos viajes pasan por cada casilla de calle en cada franja → **intensidad de tráfico** por calle.
- El tráfico alimenta las capas de **ruido** y **actividad**. Las calles saturadas se ven llenas (más vehículos dibujados) y hacen más ruido. **Sin atascos reales ni semáforos.**
- Modo de transporte por viaje: a pie (corto), bus (si hay parada cerca de origen y destino), bici (si hay carril), coche (el resto).

### 6.3 Lo que se ve
- La vista dibuja **una muestra** de agentes (máx. ~150 a la vez): peatones por las aceras, coches, buses y bicis, siguiendo rutas reales de la red.
- La cantidad dibujada en cada calle es proporcional a su intensidad de tráfico.

### 6.4 Transporte público
- **Línea de bus:** el jugador toca paradas en orden; el bus hace la ruta por la red de calles.
- Cada línea tiene mantenimiento. Reduce coches (menos ruido y tráfico) y da accesibilidad.
- La parada molesta un poco a quien vive justo delante (ruido, gente).

---

## 7. Catálogo de servicios y mobiliario (valores iniciales)

Cada elemento emite valores a las **capas espaciales** (sección 8) dentro de un radio; algunos dependen de la franja.

| Elemento | Coste | Desbloqueo | Ingresos/s | Mant./s | Efectos principales (radio) |
|---|---|---|---|---|---|
| Banco | 50 | Poble | 0 | 0 | +descanso, +actividad leve (1) |
| Banco con respaldo | 80 | Poble | 0 | 0 | +accesibilidad, +descanso mayores (1) |
| Farola | 60 | Poble | 0 | 0.1 | +luz noche (2) |
| Papelera | 30 | Poble | 0 | 0.05 | +limpieza (2) |
| Árbol | 40 | Poble | 0 | 0 | +sombra, −ruido leve (1) |
| Parque pequeño (2×2) | 200 | Poble | 0 | 0.1 | +actividad día, +confort (2) |
| Parada de bus | 80 | Vila | 0 | 0.05 | +movilidad (3), +ruido leve (1) |
| Terraza | 200 | Vila | 1.5 | 0 | +actividad, +ruido tarde/noche (2), −paso en acera |
| Zona infantil | 300 | Vila | 0 | 0.2 | +familias, +ruido día (2) |
| Fuente | 150 | Vila | 0 | 0.1 | +confort, +actividad (1) |
| Escuela | 900 | Vila | 0 | 0.5 | +familias, +tráfico horas punta (3) |
| Mercado | 700 | Ciutat petita | 2 | 0.2 | +actividad mañana, +comerciantes, −limpieza (3) |
| Pipicán | 250 | Ciutat petita | 0 | 0.2 | +dueños de perros, −limpieza fuera, +limpieza aceras |
| Aparcamiento patinetes | 120 | Ciutat petita | 0.3 | 0 | +movilidad, +accesibilidad aceras (2) |
| Puente sobre el Segre | 1500 | Ciutat petita | 0 | 0.3 | Conecta orillas, +movilidad (2) |
| Skatepark | 600 | Ciutat | 0 | 0.3 | ++jóvenes, +ruido tarde (3), +actividad |
| Escenario de eventos | 800 | Ciutat | 4 (en eventos) | 0.5 | +++actividad, +++ruido en eventos (4) |
| Centro cívico | 1200 | Capital | 0 | 0.6 | +inclusión, +recién llegados, +mayores (3) |
| Punto violeta | 400 | Capital | 0 | 0.3 | +seguridad percibida mujeres noche (3) |
| Baño público | 350 | Capital | 0 | 0.4 | +limpieza, +accesibilidad (2) |
| Rampa | 100 | Capital | 0 | 0 | ++accesibilidad (1) |

Todos los valores numéricos en `config/balance.json`.

---

## 8. Capas espaciales (la "física" de la ciudad)

Mapas por casilla, recalculados al construir, al cambiar de franja y cuando cambia el tráfico:

- **Ruido** (0–100): tráfico + comercios + ocio + elementos.
- **Luz** (0–100; relevante de noche): farolas, comercios abiertos.
- **Actividad** (0–100): gente en la calle, comercios, plazas.
- **Limpieza** (0–100): papeleras, baños, menos con ocio y mercado.
- **Accesibilidad** (0–100): rampas, aceras despejadas, bus, bancos con respaldo.
- **Tráfico** (0–100): intensidad de viajes por calle (sección 6.2).

Cada elemento suma su valor con atenuación lineal hasta su radio.
**Botón de capas** en la UI que pinta el mapa de calor elegido sobre la ciudad (como la vista de información de Skylines).

**Día/noche:** la iluminación de la escena cambia con la franja. De noche la luz es clave para la seguridad percibida y el ruido molesta mucho más.

---

## 9. Indicadores y barras (lo que el jurado tiene que ver)

Este es el corazón visible del reto: **ver cómo cada decisión afecta de forma distinta a cada perfil**.

### 9.1 HUD superior (siempre visible)
- 💶 Presupuesto y balance por minuto (ingresos − mantenimiento).
- 👥 Población y hito actual (Poble, Vila…).
- 😊 **Felicidad general** (barra grande, tocable → desglose).
- ⏱ Reloj: día, franja, controles de velocidad.
- Barras de **demanda R / C / T**.

### 9.2 Panel de indicadores de ciudad
Barras de 0 a 100, alineadas con los indicadores que sugiere el reto:
- **Convivència** (media de satisfacción menos conflictos activos y protestas).
- **Seguretat percebuda** (luz de noche, actividad moderada, puntos violeta).
- **Soroll** (media ponderada donde vive la gente; invertida: más alto = peor).
- **Neteja**.
- **Mobilitat** (tiempo medio de viaje, uso del bus y la bici).
- **Inclusió** (satisfacción de los colectivos más bajos, centro cívico, accesibilidad).
- **Ús de l'espai públic** (actividad en plazas, parques y calles de peatones).

### 9.3 Desglose por colectivo (imprescindible para el requisito 4)
Al tocar la barra de felicidad: una barra por colectivo con su tendencia (▲▼):
jóvenes, gente mayor, familias, comerciantes, mujeres de noche, movilidad reducida, recién llegados, estudiantes.

### 9.4 Feedback al construir
- **Antes de confirmar:** previsión de qué colectivos ganan o pierden (▲▼ por colectivo) y radio de efecto.
- **Después:** flechas ▲▼ flotantes sobre los edificios y vecinos afectados, y bocadillos de los protagonistas (IA).

### 9.5 Ficha de vecino
Al tocar un protagonista: avatar, satisfacción (barra), barras por necesidad, últimos recuerdos y su última frase.

---

## 10. Vecinos

### 10.1 Protagonistas (agentes de IA)

Llegan por hito de población (ver sección 12). Viven en una casa concreta del mapa. Cada uno tiene:

```json
{
  "id": "montse",
  "nombre": "Montse",
  "edad": 68,
  "colectivo": ["gent_gran"],
  "casa": {"x": 12, "y": 8},
  "trabajo": null,
  "rutina": [
    {"franja": "mati", "destino": "mercat"},
    {"franja": "tarda", "destino": "plaça"}
  ],
  "necesidades": {
    "tranquilidad": 0.9, "seguridad": 0.6, "actividad": 0.3,
    "accesibilidad": 0.5, "limpieza": 0.7
  },
  "personalidad": "Maestra jubilada. Le encanta que la plaza tenga vida de día, pero tiene insomnio y el ruido nocturno la desespera. Dialogante, pero cansada de no ser escuchada.",
  "relaciones": {"jordi": "tensión", "amina": "aprecio"},
  "memoria": [],
  "satisfaccion": 60
}
```

**Lista inicial (con matices, evitar estereotipos):**

| Llega en | Nombre | Perfil | Quiere | Le molesta | Matiz |
|---|---|---|---|---|---|
| Poble | Montse, 68 | Maestra jubilada | Plaza viva de día, tranquilidad de noche | Ruido nocturno, suciedad | Defiende a los jóvenes cuando no hacen ruido |
| Poble | Pau, 17 | Estudiante, patina | Espacios para jóvenes, actividad | Que le echen de todas partes | También se queja de la suciedad |
| Poble | Jordi, 45 | Dueño del bar | Terrazas, ocio, clientes | Restricciones de horario | Vive encima del bar: también sufre el ruido |
| Poble | Laia, 22 | Universitaria | Luz y seguridad al volver de noche | Zonas oscuras, calles vacías | Le gusta el ambiente nocturno si es seguro |
| Vila | Josep, 81 | Usa andador | Aceras despejadas, bancos con respaldo, rampas, bus | Terrazas y patinetes en aceras | Disfruta viendo gente en la plaza |
| Ciutat petita | Amina, 34 | Recién llegada, madre de 2 | Zona infantil, escuela, centro cívico, sentirse parte | Exclusión, falta de espacios para familias | Habla poco catalán, aprende rápido |
| Ciutat | Marta, 38 | Enfermera, turno de noche | Dormir de día, seguridad de madrugada | Ruido de día (tráfico, obras), oscuridad | Usa el carril bici a diario |
| Capital | Ramon, 55 | Comerciante | Actividad, gente paseando, limpieza, calle de peatones | Botellón, suciedad delante de la tienda | Organiza la asociación de comerciantes |

### 10.2 Vecindario (sin IA individual)
- Todos los habitantes generados por las zonas residenciales, repartidos en los mismos colectivos.
- Su satisfacción se calcula con la fórmula determinista (10.3). No llaman a la IA.

### 10.3 Cálculo de satisfacción (motor determinista)

Para cada habitante (o grupo de habitantes de un edificio), en cada recálculo:

```
para cada necesidad n:
    valor_n = media de la capa correspondiente en su casa (peso 0.6) y en sus recorridos (peso 0.4)
    // tranquilidad usa (100 − ruido); seguridad usa luz de noche + actividad moderada
    // movilidad usa el tiempo de viaje a su trabajo/destinos
satisfaccion_base = Σ (peso_n × valor_n) / Σ peso_n
satisfaccion = clamp(satisfaccion_base + modificadores_memoria + efectos_asambleas, 0, 100)
```

- Los recorridos son las rutas reales por la red de calles (sección 6.1).
- `modificadores_memoria` y `efectos_asambleas` vienen de la IA (secciones 11–12), **limitados a ±15 en total por vecino**. El bonus de consenso de una asamblea cuenta dentro de ese límite.
- La satisfacción cambia de forma suave hacia el nuevo valor (interpolación de ~3 s) para que se vea la animación de la barra.

### 10.4 Felicidad
- **Felicidad general:** media de todos los habitantes, con los protagonistas ponderados ×3.
- **Por colectivo:** media de los habitantes de ese colectivo (sección 9.3).
- Edificios residenciales con felicidad < 25 durante 2 días de juego se vacían (baja población).

---

## 11. IA: roles

La IA se usa en cuatro sistemas. Todos devuelven **JSON con esquema fijo**; el motor valida, limita y aplica.

### 11.1 Reacciones de vecinos
**Cuándo:** al construir, pintar zona o retirar algo dentro del radio de la casa o rutina de un protagonista (debounce de 3 s, una sola llamada para todos los afectados).

**Entrada:** perfil del protagonista, memoria reciente, cambio en las capas de su casa y rutina, franja horaria.

**Salida:**
```json
{
  "reacciones": [
    {
      "vecino_id": "montse",
      "frase": "Una avinguda just davant de casa? Doncs ja em puc oblidar de dormir...",
      "emocion": "enfado",
      "modificador_memoria": -3,
      "recuerdo": "El jugador va fer passar una avinguda per davant de casa seva."
    }
  ]
}
```
La frase aparece como **bocadillo** sobre el personaje y en el feed.

### 11.2 Director de conflictos
**Cuándo:** cada N segundos de **tiempo real** (según hito), si hay hueco de conflictos activos.

**Entrada:** estado resumido de la ciudad (capas por zona, tráfico por calle, felicidad por colectivo, construcciones recientes, conflictos pasados, hito).

**Lógica:** los conflictos **nacen de lo que el jugador ha construido**. Priorizar el colectivo más descontento y las zonas con valores extremos. Ejemplos:
- Zona comercial o bar junto a residencial → ruido nocturno.
- Avenida que cruza un barrio de familias → tráfico y seguridad.
- Parque o calle sin luz → inseguridad de noche.
- Calle de peatones → comerciantes contentos, conductores y repartidores no.
- Parada de bus, skatepark o escenario frente a viviendas.

**Salida:**
```json
{
  "conflicto": {
    "titulo": "Soroll a la plaça a la matinada",
    "descripcion": "...",
    "ubicacion": {"x": 20, "y": 14},
    "implicados": ["montse", "jordi", "pau"],
    "colectivos_afectados": ["gent_gran", "joves", "comerciants"],
    "gravedad": 2,
    "opciones": [
      {"id": "a", "texto": "Limitar l'horari de la terrassa a les 23 h", "coste": 0},
      {"id": "b", "texto": "Posar un educador de carrer els caps de setmana", "coste": 300},
      {"id": "c", "texto": "Convocar una assemblea veïnal", "coste": 0},
      {"id": "d", "texto": "No fer res", "coste": 0}
    ]
  }
}
```

- Aparece como **icono de alerta** sobre su ubicación en el mapa y **pausa el juego** al abrirlo.
- Si no se resuelve, **resta felicidad** a los colectivos afectados (−0.05/s de juego por punto de gravedad).
- **Resolución:** la IA devuelve el impacto por vecino y colectivo (mismo formato que las reacciones + `efecto_capas` opcional, p. ej. limitar horario reduce ruido nocturno en la zona). El motor lo aplica con límites.
- El jugador puede escribir **una medida propia** en texto libre: la IA la interpreta y devuelve efectos.

**Conflictos guionizados de respaldo** (si la IA falla y para el tutorial):
1. Ruido del bar/terraza por la noche (Montse vs Jordi vs Pau).
2. Terrazas y patinetes en la acera (Josep vs Jordi vs Pau).
3. Calle o parque oscuro de noche (Laia vs presupuesto vs vecinos que no quieren luz en la ventana).
4. Avenida con tráfico junto a la escuela (Amina vs comerciantes vs conductores).
5. Botellón tras la tienda (Ramon vs jóvenes vs vecinos).
6. Calle de peatones en el centro (Ramon vs Josep, que necesita llegar en coche/bus).

### 11.3 Asambleas vecinales
- Se abren al elegir "Convocar una assemblea" en un conflicto. El juego queda en pausa.
- Pantalla de chat con 3–4 protagonistas implicados. **Cada uno es un agente** con su perfil y memoria.
- Flujo:
  1. Cada vecino expone su postura (1 mensaje cada uno).
  2. El jugador elige una propuesta (la IA genera 3) o escribe la suya.
  3. Cada vecino responde: **acepta / negocia / rechaza**, con frase propia.
  4. Hasta 2 rondas de negociación.
  5. Resultado: **consenso**, **mayoría** o **sin acuerdo**.
- Efectos (dentro del límite de ±15 de la sección 10.3):
  - Consenso: +8 a +15 a los implicados y +3 global. Recuerdo positivo.
  - Mayoría: +5 a quien acepta, −5 a quien rechaza.
  - Sin acuerdo: −5 a los implicados y el conflicto sigue activo.
- **Coste:** al cerrar la asamblea, los ingresos se reducen un 50 % durante 1 franja de juego.

### 11.4 Feed de la ciudad ("La Xarxa del Barri")
- Panel lateral plegable estilo red social.
- Cada ~30 s reales y tras cada decisión importante, la IA genera 1–3 posts de protagonistas o vecindario sobre lo que pasa (tráfico, obras nuevas, fiestas…).
- **Titular del diario local** tras cada conflicto resuelto y al alcanzar cada hito de población.

### 11.5 Organización ciudadana
- Si un colectivo pasa más de 1 día de juego por debajo del 30 % de felicidad:
  1. **Recogida de firmas:** petición formal. Atenderla: +10 al colectivo. Ignorarla: −5.
  2. Si sigue sin atenderse: **protesta**, que bloquea una calle (sin tráfico ni comercio) durante media franja de juego.

---

## 12. Progresión por población

Los hitos sustituyen a los niveles de XP. Cada hito desbloquea elementos, tipos de calle, la otra orilla y un nuevo protagonista. Los conflictos son más frecuentes y los umbrales de molestia más bajos.

| Hito | Habitantes | Desbloquea | Protagonistas | Conflictos |
|---|---|---|---|---|
| Poble | 50 | Carrer, R/C, mobiliario básico, parque pequeño | 4 | Tutorial (1 guionizado) |
| Vila | 200 | Zona de trabajo, carril bici, bus, terraza, zona infantil, fuente, escuela | 5 (+Josep) | 1 activo máx., cada ~90 s |
| Ciutat petita | 500 | Avinguda, puente, mercado, pipicán, patinetes | 6 (+Amina) | 2 activos máx., cada ~75 s |
| Ciutat | 1.000 | Calle de peatones, skatepark, escenario | 7 (+Marta) | 2 activos, cada ~60 s |
| Capital | 2.000+ | Centro cívico, punto violeta, baño, rampa, Festa Major | 8 (+Ramon) | 3 activos, cada ~50 s |

---

## 13. Economía

```
ingresos/s = (impuestos_residentes + impuestos_comercio + ingresos_servicios) × multiplicador_felicidad − Σ mantenimiento

impuestos_residentes = habitantes × TASA_R
impuestos_comercio   = Σ edificios comerciales × TASA_C × ocupación
multiplicador_felicidad = 0.5 + (felicidad_general / 100)   // 0.5x con 0 % · 1.5x con 100 %
```

- Las calles, líneas de bus y servicios tienen mantenimiento.
- Retirar un elemento devuelve el 50 %.
- La gente descontenta se va → baja la población → bajan los impuestos.
- Todos los valores en `config/balance.json`.

---

## 14. Regla de oro

> **El motor manda en los números. La IA manda en la interpretación y la narrativa.**
> La IA propone efectos acotados; el motor los valida y aplica. Así el juego es estable, equilibrable y los módulos se pueden desarrollar en paralelo.

---

## 15. Interfaz (horizontal, mobile-first)

- **HUD superior:** presupuesto, población/hito, barra de felicidad general (tocable), demanda R/C/T, reloj y velocidad (⏸ ▶ ▶▶ ▶▶▶).
- **Menú inferior de construcción:** pestañas **Carrers**, **Zones**, **Serveis**, **Mobiliari**, **Transport**. Iconos con precio; los bloqueados en gris con su hito.
- **Construir:** tocar herramienta → vista previa con coste, radio y **previsión ▲▼ por colectivo** → confirmar. Calles y zonas se arrastran.
- **Panel derecho plegable:** indicadores de ciudad (9.2), "La Xarxa del Barri" y conflictos activos.
- **Tocar un protagonista:** ficha (9.5). **Tocar un edificio:** quién vive o trabaja ahí y su felicidad.
- **Botón de capas:** ruido, luz, actividad, limpieza, accesibilidad, tráfico.
- **Cámara:** pinch para zoom, arrastrar para moverse, dos dedos para rotar. En PC: rueda, arrastrar y botón derecho.
- Feedback visual: monedas saliendo de los comercios, flechas ▲▼, bocadillos, alertas sobre el mapa, edificios que aparecen al crecer.

---

## 16. Guion de la demo (3–4 minutos)

1. Partida guardada en **Ciutat petita (~500 habitantes)**. Mostrar la ciudad viva: tráfico, buses, peatones, día/noche. Acelerar a ×4 unos segundos.
2. **Pintar una zona comercial con terraza junto a la plaza** → ingresos suben, Jordi contento, Montse y Josep reaccionan en contra (bocadillos IA). Abrir el **desglose por colectivo**. *(Requisitos 2, 3 y 4.)*
3. Pasar a la noche → salta el **conflicto de ruido** del director IA, generado por lo que acabamos de construir. *(Requisito 1.)*
4. **Convocar asamblea** con Montse, Jordi y Pau. El jurado propone una medida en voz alta y se escribe en directo. Los agentes negocian. *(Requisito 5.)*
5. Segundo conflicto: **avenida junto a la escuela** (Amina) o **calle oscura** (Laia), resuelto con una decisión directa (p. ej. crear línea de bus o poner farolas). Mostrar quién gana y quién pierde en las barras.
6. Cerrar con los indicadores de ciudad, el feed y la idea: *"No hi ha resposta correcta. Conviure és decidir."*

---

## 17. Módulos para repartir entre agentes

| Módulo | Responsabilidad | Depende de |
|---|---|---|
| `engine` | Estado, tiempo y velocidad, economía, hitos, capas, satisfacción. Puro y testeable | `config` |
| `sim` | Crecimiento de zonas y demanda R/C/T, habitantes, rutas, viajes, tráfico por calle, buses | `engine` |
| `config` | `balance.json`, `map.json`, catálogo, vecinos, conflictos guionizados | — |
| `render` | Vista 3D Three.js (adaptador sobre la cuadrícula), cámara, calles, edificios procedurales, día/noche, capas de calor | `engine` |
| `citizens` | Muestra visual de agentes (peatones, coches, buses, bicis) siguiendo las rutas de `sim` | `sim`, `render` |
| `ui` | HUD, velocidad, menú de construcción, indicadores, desglose, fichas, modales | `engine` |
| `ai-gateway` (backend) | Proxy a la API, validación de esquemas, caché, respaldo, modo demo | — |
| `ai-reactions` | Reacciones de vecinos | `ai-gateway` |
| `ai-director` | Generación y resolución de conflictos | `ai-gateway` |
| `ai-assembly` | Asambleas multiagente | `ai-gateway` |
| `ai-feed` | Feed y titulares | `ai-gateway` |

**Contratos:** cada módulo de IA expone funciones con los esquemas JSON de la sección 11. El `engine` solo consume esos objetos.

---

## 18. Orden de construcción

1. Mapa de Lleida (`map.json`) + vista 3D + cámara + trazar calles + reloj con velocidades (jugable sin IA).
2. Zonas R/C/T con crecimiento automático + demanda + economía + población.
3. Capas espaciales + satisfacción + **barras de felicidad, desglose por colectivo e indicadores**.
4. Rutas, tráfico estadístico y agentes visibles (peatones, coches); después buses y bicis.
5. Vecinos protagonistas en el mapa + reacciones IA.
6. Director de conflictos (primero guionizados, luego IA).
7. Asambleas.
8. Hitos y desbloqueos, feed, organización ciudadana, pulido visual.
9. Modo demo con respuestas cacheadas + partida guardada para la presentación.

**Si falta tiempo, recortar en este orden:** zona de trabajo (fusionar con comercial) → tipos de calle (solo carrer + avinguda) → líneas de bus (bus automático por las avenidas) → bicis.

---

## 19. Stack

Decidido (ver también `CLAUDE.md`, que manda en caso de duda):

- **Frontend:** TypeScript + Vite + **Three.js** (3D low-poly, geometría procedural, sin modelos externos obligatorios). UI en HTML/CSS normal superpuesta al canvas. Sin React.
- **Backend:** Python 3.11 + FastAPI + Pydantic + SDK oficial de Anthropic.
- **Persistencia:** sin base de datos; la partida se guarda en `localStorage`.
- **Plataforma:** web app, orientación horizontal, mobile-first (pinch-zoom, arrastre y rotación táctil).
- **Rendimiento móvil:** `InstancedMesh` para edificios, árboles y agentes; máx. ~150 agentes visibles; sombras con un solo foco.
- **Modelos de IA:** `claude-haiku-5-5` para reacciones y feed; `claude-sonnet-5-5` para director de conflictos y asambleas. Configurables en `backend/.env` (`MODEL_FAST`, `MODEL_SMART`).
- **Idiomas:** textos del juego en catalán; código y comentarios en inglés.
