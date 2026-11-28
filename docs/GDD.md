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
- **Botón "Avançar fins a la nit"** (y "fins al matí"): salta a la siguiente franja indicada a velocidad máxima. Imprescindible para la demo.
- Todo lo que el motor calcula (ingresos, crecimiento, satisfacción, penalización de conflictos) avanza en **tiempo de juego**, así que se acelera con la velocidad.
- Las llamadas a la IA **no se aceleran**: el director y el feed tienen un intervalo mínimo en **tiempo real** para no disparar llamadas a ×4.

---

## 6. Simulación de la ciudad

### 6.1 Habitantes y viajes
- Cada habitante tiene **casa**, **trabajo** (si hay) y **colectivo**.
- Rutina por franja según colectivo. Ejemplo: matí → trabajo/estudios, tarda → comercio/plaza/parque, nit → casa u ocio (jóvenes y estudiantes más ocio nocturno), matinada → casa (excepto turnos de noche).
- **Viajes de cuidados:** una parte de los habitantes (de cualquier género) encadena viajes cortos de cuidados (escuela → mercado → centro de salud → casa). Estos viajes son sensibles a la accesibilidad, la seguridad y la distancia, y cuentan en el indicador de movilidad.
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
| Rampa | 100 | Vila | 0 | 0 | ++accesibilidad (1) |
| Baño público | 350 | Vila | 0 | 0.4 | +limpieza, +accesibilidad (2) |
| Terraza | 200 | Vila | 1.5 | 0 | +actividad, +ruido tarde/noche (2), −paso en acera |
| Zona infantil | 300 | Vila | 0 | 0.2 | +familias, +ruido día (2) |
| Fuente | 150 | Vila | 0 | 0.1 | +confort, +actividad (1) |
| Escuela | 900 | Vila | 0 | 0.5 | +familias, +tráfico horas punta (3) |
| Mercado | 700 | Ciutat petita | 2 | 0.2 | +actividad mañana, +comerciantes, −limpieza (3) |
| Pipicán | 250 | Ciutat petita | 0 | 0.2 | +dueños de perros, −limpieza fuera, +limpieza aceras |
| Aparcamiento patinetes | 120 | Ciutat petita | 0.3 | 0 | +movilidad, +accesibilidad aceras (2) |
| Puente sobre el Segre | 1500 | Ciutat petita | 0 | 0.3 | Conecta orillas, +movilidad (2) |
| Punto violeta | 400 | Ciutat petita | 0 | 0.3 | +seguridad percibida mujeres noche (3) |
| Centro cívico | 1200 | Ciutat petita | 0 | 0.6 | +inclusión, +recién llegados, +mayores (3) |
| Skatepark | 600 | Ciutat | 0 | 0.3 | ++jóvenes, +ruido tarde (3), +actividad |
| Escenario de eventos | 800 | Ciutat | 4 (en eventos) | 0.5 | +++actividad, +++ruido en eventos (4) |

Todos los valores numéricos en `config/balance.json`.

> Los elementos de **género, accesibilidad e inclusión** (punto violeta, rampa, baño, centro cívico) se desbloquean como muy tarde en **Ciutat petita**, para que aparezcan en la partida de la demo (~500 habitantes).

### 7.1 Polítiques (ordenanzas)
Pestaña **Polítiques** en el menú inferior, como las políticas de Skylines. Son decisiones que no se construyen: se activan o desactivan, tienen coste por minuto y se aplican a **toda la ciudad o a un barrio** (el jugador lo elige).

| Política | Coste/min | Desbloqueo | Efectos (ejemplo, en `balance.json`) |
|---|---|---|---|
| Horario de terrazas hasta las 23 h | 0 | Vila | −ruido noche · comerciantes ▼ · gente mayor ▲ · jóvenes ▼ |
| Zona 30 km/h | 20 | Vila | −ruido tráfico, +seguridad · conductores ▼ · familias ▲ · mayores ▲ |
| Multas por incivismo | +ingresos | Vila | −incidencias · jóvenes ▼ · convivencia ▼ leve · comerciantes ▲ |
| Campañas de sensibilización | 40 | Vila | −incidencias (lento, tarda 2 días en hacer efecto) · sin perdedores claros |
| Educadores de calle | 60 | Ciutat petita | −incidencias nocturnas · jóvenes ▲ · coste alto |
| Recogida de basura nocturna | 50 | Vila | +limpieza · ruido de madrugada ▲ (Marta ▼) |
| Bus nocturno | 70 | Ciutat petita | +seguridad noche · mujeres de noche ▲ · estudiantes ▲ |
| Peatonalizar los fines de semana | 0 | Ciutat | +actividad, +comercio · conductores ▼ · movilidad reducida ▼ |

Cada política muestra la **previsión ▲▼ por colectivo** antes de activarla, igual que al construir.

### 7.2 Incidències cíviques
Pequeños problemas de **comportamiento** (no de urbanismo) que aparecen solos en el mapa como iconos, con una probabilidad que depende de las capas, la franja y quién está en la calle:

| Incidencia | Aparece más si… |
|---|---|
| 🗑️ Basura fuera del contenedor | Bares y ocio nocturno, pocas papeleras, limpieza baja |
| 💩 Excrementos de perro | Mucha gente con perro y sin pipicán |
| 🎨 Pintadas | Calles oscuras y con poca actividad |
| 🛴 Patinetes mal aparcados | Mucha movilidad y sin aparcamiento de patinetes |
| 🔊 Gritos de madrugada | Ocio nocturno junto a viviendas, fines de semana |

Al tocarla, el jugador elige cómo responder. Cada respuesta afecta distinto:
- **Sancionar:** rápido, cuesta convivencia y molesta al colectivo señalado.
- **Educar** (campaña o educador): lento, sin perdedores claros.
- **Infraestructura** (papelera, pipicán, farola, aparcamiento): cuesta dinero y resuelve la causa.
- **Ignorar:** gratis, pero las incidencias se acumulan y bajan la limpieza y la convivencia.

Si una incidencia se repite en el mismo sitio, el director de IA puede convertirla en un **conflicto** (sección 11.2).
**Regla:** las incidencias nunca se atribuyen a un colectivo concreto en el texto que ve el jugador ("hi ha brutícia després del cap de setmana", no "els joves embruten").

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
- **Activitat** (vida en la calle y en el comercio).
- **Cost** (gasto de mantenimiento y políticas frente a ingresos).

### 9.3 Desglose por colectivo (imprescindible para el requisito 4)
Al tocar la barra de felicidad: una barra por colectivo con su tendencia (▲▼):
jóvenes, gente mayor, familias, comerciantes, mujeres de noche, movilidad reducida, recién llegados, estudiantes.

### 9.4 Feedback al construir
- **Antes de confirmar:** previsión de qué colectivos ganan o pierden (▲▼ por colectivo) y radio de efecto.
- **Después:** flechas ▲▼ flotantes sobre los edificios y vecinos afectados, y bocadillos de los protagonistas (IA).

### 9.5 Ficha de vecino
Al tocar un protagonista: avatar, satisfacción (barra), barras por necesidad, últimos recuerdos y su última frase.

### 9.6 "Veure la ciutat com…" (perspectivas)
- Selector de colectivo (o de protagonista) en el botón de capas.
- El mapa de calor muestra **cuánto le gustaría a ese colectivo vivir o pasar por cada casilla**, aplicando sus pesos de necesidades a las capas (misma fórmula que 10.3).
- La misma plaza puede salir verde para los jóvenes y roja para la gente mayor: **las percepciones distintas se ven en el mapa**.
- Es un cálculo del motor (sin IA), barato y muy visual para la demo.

### 9.7 Balanç del mandat (momento de reflexión)
- Aparece **cada 7 días de juego** y al pulsar "Tancar el mandat" (final de la demo). El juego se pausa.
- Muestra:
  1. **Radar** con los indicadores de ciudad (9.2). **No hay una puntuación única.**
  2. Las **5 decisiones con más impacto** y, para cada una, qué colectivos ganaron y cuáles perdieron.
  3. La evolución de la felicidad por colectivo (líneas).
  4. Una **crónica escrita por la IA** con 3 voces de vecinos distintos que valoran el mandato desde su punto de vista (sin juzgar al jugador).
- Cierra con la frase: *"No hi ha resposta correcta. Conviure és decidir."*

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
| Ciutat petita | Amina, 34 | Llegó a Lleida hace dos años, administrativa, madre de 2 | Zona infantil, escuela, centro cívico, sentirse parte del barrio | Sentirse de fuera, falta de espacios para familias | Hace de puente entre familias del barrio; está aprendiendo catalán y ya lo usa con los vecinos |
| Ciutat | Marta, 38 | Enfermera, turno de noche | Dormir de día, seguridad de madrugada | Ruido de día (tráfico, obras), oscuridad | Usa el carril bici a diario |
| Capital | Ramon, 55 | Comerciante | Actividad, gente paseando, limpieza, calle de peatones | Suciedad y ruido delante de la tienda tras las noches de fin de semana | Organiza la asociación de comerciantes; de joven también salía hasta tarde |

**Reglas de representación (obligatorias):** ningún colectivo es "el problema". Cada perfil tiene al menos un matiz que rompe su tópico. Los barrios reales de Lleida nunca se presentan como conflictivos ni peligrosos: los conflictos se ubican en elementos construidos por el jugador (una plaza, una calle, un bar), no en el nombre del barrio.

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
5. Ruido y suciedad tras las noches de fin de semana delante de las tiendas (Ramon vs Pau vs vecinos que quieren un espacio de ocio nocturno).
6. Calle de peatones en el centro (Ramon vs Josep, que necesita llegar en coche/bus).

### 11.3 Asambleas vecinales
- Se abren al elegir "Convocar una assemblea" en un conflicto. El juego queda en pausa.
- Pantalla de chat con 3–4 protagonistas implicados. **Cada uno es un agente** con su perfil y memoria.
- **Una sola llamada por turno:** la IA recibe los perfiles de todos los implicados y devuelve los mensajes de todos a la vez (JSON con un mensaje por vecino), en lugar de una llamada por vecino. Respuesta en **streaming**; la UI muestra "Montse està escrivint…" y va revelando los mensajes uno a uno. Objetivo: < 5 s por turno.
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
- La misma ruta genera la **crónica del Balanç del mandat** (sección 9.7): 3 voces de vecinos distintos.

### 11.5 Marxa exploratòria (perspectiva de género)
- Herramienta en el menú Serveis: el jugador traza un recorrido por la red de calles y elige a **Laia** o **Marta** (y franja: normalmente nit).
- La IA recibe las capas a lo largo del recorrido (luz, actividad, visibilidad, tráfico, incidencias) y devuelve, en la voz del personaje, **los puntos donde se sentiría insegura o cómoda y por qué**, marcados en el mapa con propuestas concretas (farola, comercio abierto, bus nocturno, punto violeta).
- Es una práctica real del urbanismo con perspectiva de género. Las propuestas son sugerencias: el jugador decide si las aplica.

```json
{
  "vecino_id": "laia",
  "resumen": "...",
  "puntos": [
    {"x": 22, "y": 30, "sensacion": "insegura", "motivo": "Tram fosc al costat del parc", "propuesta": "farola"}
  ]
}
```

### 11.6 Organización ciudadana
- Si un colectivo pasa más de 1 día de juego por debajo del 30 % de felicidad:
  1. **Recogida de firmas:** petición formal. Atenderla: +10 al colectivo. Ignorarla: −5.
  2. Si sigue sin atenderse: **protesta**, que bloquea una calle (sin tráfico ni comercio) durante media franja de juego.

---

## 12. Progresión por población

Los hitos sustituyen a los niveles de XP. Cada hito desbloquea elementos, tipos de calle, políticas, la otra orilla y un nuevo protagonista. Los conflictos son más frecuentes y los umbrales de molestia más bajos.

**Para subir de hito no basta con la población: hace falta equilibrio.** Además de los habitantes, **ningún colectivo presente puede estar por debajo de su umbral** (40 % por defecto). Así crecer a costa de un grupo no funciona, y el juego no tiene un "camino óptimo" que ignore a nadie.

| Hito | Habitantes | Equilibrio mínimo | Desbloquea | Protagonistas | Conflictos |
|---|---|---|---|---|---|
| Poble | 50 | — | Carrer, R/C, mobiliario básico, parque pequeño | 4 | Tutorial (1 guionizado) |
| Vila | 200 | Todos ≥ 35 | Zona de trabajo, carril bici, bus, terraza, zona infantil, fuente, escuela, rampa, baño, primeras políticas | 5 (+Josep) | 1 activo máx., cada ~90 s |
| Ciutat petita | 500 | Todos ≥ 40 | Avinguda, puente, mercado, pipicán, patinetes, punto violeta, centro cívico, marxa exploratòria | 6 (+Amina) | 2 activos máx., cada ~75 s |
| Ciutat | 1.000 | Todos ≥ 40 | Calle de peatones, skatepark, escenario | 7 (+Marta) | 2 activos, cada ~60 s |
| Capital | 2.000+ | Todos ≥ 45 | Festa Major, Aplec del Caragol | 8 (+Ramon) | 3 activos, cada ~50 s |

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
- **Menú inferior de construcción:** pestañas **Carrers**, **Zones**, **Serveis**, **Mobiliari**, **Transport**, **Polítiques**. Iconos con precio; los bloqueados en gris con su hito.
- **Construir:** tocar herramienta → vista previa con coste, radio y **previsión ▲▼ por colectivo** → confirmar. Calles y zonas se arrastran.
- **Panel derecho plegable:** indicadores de ciudad (9.2), "La Xarxa del Barri" y conflictos activos.
- **Tocar un protagonista:** ficha (9.5). **Tocar un edificio:** quién vive o trabaja ahí y su felicidad.
- **Botón de capas:** ruido, luz, actividad, limpieza, accesibilidad, tráfico, y **"Veure la ciutat com…"** (9.6).

### 15.1 Jerarquía de información en móvil horizontal
Para no saturar la pantalla, la información se reparte en 3 niveles:

| Nivel | Qué | Dónde |
|---|---|---|
| **Siempre visible** | Presupuesto, población, felicidad general, reloj y velocidad, alertas sobre el mapa | Franja superior fina (≤ 44 px) |
| **A un toque** | Desglose por colectivo, indicadores de ciudad, demanda R/C/T, feed, conflictos | Paneles plegables (derecha) y desplegable de la barra de felicidad |
| **Contextual** | Previsión ▲▼, radio de efecto, ficha de vecino o edificio | Solo mientras se construye o se toca algo |

- Como máximo **un panel abierto a la vez**; el mapa siempre ocupa al menos el 60 % de la pantalla.
- Bocadillos de IA: máximo 2 en pantalla a la vez; el resto va al feed.
- Diseñar primero a **844 × 390** (móvil horizontal típico) y luego escalar a tablet y PC.
- **Cámara:** pinch para zoom, arrastrar para moverse, dos dedos para rotar. En PC: rueda, arrastrar y botón derecho.
- Feedback visual: monedas saliendo de los comercios, flechas ▲▼, bocadillos, alertas sobre el mapa, edificios que aparecen al crecer.

---

## 16. Guion de la demo (3–4 minutos)

**Regla:** el primer minuto es **convivencia**, no construcción. La ciudad 3D es el escenario, no el protagonista.

1. *(0:00)* Partida guardada en **Ciutat petita (~500 habitantes)**. Frase de apertura: "Ets l'alcalde. No pots contentar tothom." Tocar la plaza: **"Veure la ciutat com…"** gente gran → plaza roja; jóvenes → plaza verde. *(Requisito 2 y 4 en 20 segundos.)*
2. *(0:30)* **Colocar una terraza junto a la plaza** → ingresos suben, Jordi contento, Montse y Josep reaccionan en contra (bocadillos IA). Abrir el **desglose por colectivo**. *(Requisitos 3 y 4.)*
3. *(1:15)* **"Avançar fins a la nit"** → salta el **conflicto de ruido** del director IA, generado por lo que acabamos de construir. *(Requisito 1.)*
4. *(1:30)* **Convocar asamblea** con Montse, Jordi y Pau. El jurado propone una medida en voz alta y se escribe en directo. Los agentes negocian. *(Requisito 5.)*
5. *(2:30)* Segunda situación, **cívica**: incidencia de basura tras la noche → elegir entre multa o campaña (política) y ver quién gana y quién pierde. Alternativa: **marxa exploratòria** de Laia por la calle oscura.
6. *(3:15)* **"Tancar el mandat"** → Balanç del mandat: radar, ganadores y perdedores, crónica de 3 vecinos y *"No hi ha resposta correcta. Conviure és decidir."*

Durante toda la demo, el tráfico, los buses y el día/noche se ven de fondo, sin dedicarles tiempo.

---

## 17. Módulos para repartir entre agentes

| Módulo | Responsabilidad | Depende de |
|---|---|---|
| `engine` | Estado, tiempo y velocidad, economía, hitos con equilibrio, capas, satisfacción, políticas, perspectivas (9.6), datos del balance (9.7). Puro y testeable | `config` |
| `sim` | Crecimiento de zonas y demanda R/C/T, habitantes, rutas, viajes (incl. cuidados), tráfico por calle, buses, incidencias cívicas | `engine` |
| `config` | `balance.json`, `map.json`, catálogo, vecinos, conflictos guionizados | — |
| `render` | Vista 3D Three.js (adaptador sobre la cuadrícula), cámara, calles, edificios procedurales, día/noche, capas de calor | `engine` |
| `citizens` | Muestra visual de agentes (peatones, coches, buses, bicis) siguiendo las rutas de `sim` | `sim`, `render` |
| `ui` | HUD, velocidad, menú de construcción, indicadores, desglose, fichas, modales | `engine` |
| `ai-gateway` (backend) | Proxy a la API, validación de esquemas, caché, respaldo, modo demo | — |
| `ai-reactions` | Reacciones de vecinos | `ai-gateway` |
| `ai-director` | Generación y resolución de conflictos | `ai-gateway` |
| `ai-assembly` | Asambleas multiagente | `ai-gateway` |
| `ai-feed` | Feed, titulares y crónica del balance | `ai-gateway` |
| `ai-walk` | Marxa exploratòria | `ai-gateway` |

**Contratos:** cada módulo de IA expone funciones con los esquemas JSON de la sección 11. El `engine` solo consume esos objetos.

---

## 18. Orden de construcción

Ver el plan por horas y los recortes en la sección 21. Orden general:

0. **Contratos** (`core/contracts.ts`, `core/events.ts`, `backend/app/schemas.py`) y `balance.json` inicial. Nada más empieza hasta que esto exista.
1. Mapa de Lleida (`map.json`) + vista 3D + cámara + trazar calles + reloj con velocidades (jugable sin IA).
2. Zonas R/C/T con crecimiento automático + demanda + economía + población.
3. Capas espaciales + satisfacción + **barras de felicidad, desglose por colectivo, indicadores y "Veure la ciutat com…"**.
4. Vecinos protagonistas + reacciones IA.
5. Director de conflictos (primero guionizados, luego IA) + políticas.
6. Asambleas.
7. Incidencias cívicas + Balanç del mandat.
8. Rutas, tráfico estadístico y agentes visibles; después buses y bicis.
9. Marxa exploratòria, hitos con equilibrio, feed, organización ciudadana, pulido visual.
10. Modo demo con respuestas cacheadas + partida guardada para la presentación.

> El tráfico visible (paso 8) va **después** de lo que pide el reto: da ambiente, pero no puntúa en la evaluación.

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

---

## 20. Riesgos y soluciones

| # | Riesgo | Solución |
|---|---|---|
| 1 | **Alcance enorme** para una hackathon y un equipo nuevo en el stack | MVP cerrado en 3 niveles (sección 21). Cada módulo tiene una versión "mínima" que ya sirve para la demo. Revisión de alcance en cada punto de control: si algo va tarde, se recorta según la lista, sin discutir. |
| 2 | **El city builder tapa el mensaje** de convivencia | Guion de demo con el primer minuto dedicado a convivencia (sección 16). Orden de construcción: lo que pide el reto antes que el tráfico. Frase de apertura y cierre fijas. |
| 3 | **Demasiada información** en un móvil horizontal | Jerarquía en 3 niveles y un solo panel abierto (sección 15.1). Diseñar a 844 × 390 desde el principio. |
| 4 | **Latencia de la IA** en la demo (asambleas) | Una llamada por turno para todos los vecinos + streaming + "està escrivint…" (sección 11.3). Precalentar: lanzar la llamada del director al entrar en la tarde, antes de que el jugador avance a la noche. Timeout de 8 s → respuesta de respaldo sin que se note. |
| 5 | **Estereotipos y estigmas** ante el Ayuntamiento | Reglas de representación (sección 10.1). Guía de tono común en `backend/app/prompts/_tone.md` incluida en todos los prompts. Revisión humana de los perfiles y de 20 respuestas de muestra antes de grabar el modo demo. Validador que rechaza respuestas que atribuyen culpas a un colectivo (lista de patrones) → reintento. |
| 6 | **Equilibrio**: la IA no se nota o descontrola el juego | Toda cifra en `balance.json`. **Panel de depuración** (tecla `D` o triple toque en el logo): capas, satisfacción por necesidad, origen de cada modificador (motor vs IA), fuerza el siguiente conflicto. Prueba de juego de 10 min en cada punto de control. Los efectos de la IA se muestran siempre con su origen en la ficha del vecino ("+5 per l'assemblea") para que se note. |
| 7 | **Rendimiento** de Three.js en móviles | Presupuesto: 60 fps en PC, ≥ 30 fps en un móvil de gama media. `InstancedMesh` para todo lo repetido, una sola luz con sombras, ≤ 150 agentes. **Selector de calidad** (alta/baja: sin sombras, menos agentes, `pixelRatio` 1). Probar en un móvil real desde el primer día. |
| 8 | **Catalán** de baja calidad en textos de IA | Prompts escritos en catalán, con 3 ejemplos buenos por rol. Glosario de términos del juego (`_glossary.md`). Si Haiku falla en calidad, el feed pasa a Sonnet (variable `MODEL_FAST`). Las respuestas del modo demo se revisan a mano. |
| 9 | **Sin contratos** no se puede trabajar en paralelo | Paso 0 del orden de construcción: el integrador escribe `contracts.ts`, `events.ts` y `schemas.py` en las primeras horas, con mocks de cada módulo. Hasta entonces el resto prepara `balance.json`, `map.json`, prompts y assets. |
| 10 | Nombre del repo (`cuitat-compartida`) distinto del juego | Renombrar el repo en GitHub a `ciutat-compartida` (GitHub redirige el nombre antiguo). Decisión del equipo. |
| 11 | **La wifi o la API fallan** en la presentación | Modo demo con respuestas reales grabadas y conflictos guionizados (sección 11). Interruptor visible solo en el panel de depuración. Ensayar la demo completa **sin conexión** al menos una vez. |

---

## 21. MVP y plan por horas

> Supuesto: **24 horas** de hackathon. Si la duración es otra, escalar los bloques en proporción.

### 21.1 Niveles de alcance

| Nivel | Contenido | Sin esto… |
|---|---|---|
| **MVP (obligatorio)** | Mapa de Lleida 3D, calles rectas, zonas R/C, servicios básicos, reloj con velocidades, capas, satisfacción, barras y desglose por colectivo, "Veure la ciutat com…", 4 protagonistas con reacciones IA, director de conflictos (guionizado + IA), asamblea, 2 políticas, Balanç del mandat, partida guardada de demo | …no se cumple el reto |
| **Objetivo** | Zona de trabajo, incidencias cívicas, más políticas, 8 protagonistas, hitos con equilibrio, feed, agentes visibles (peatones y coches), marxa exploratòria | …la demo es más pobre, pero cumple |
| **Extra** | Buses y líneas, bicis, avenida y calle de peatones, organización ciudadana, Festa Major, edificios con densidad | …no pasa nada |

### 21.2 Plan (24 h)

| Horas | Bloque | Punto de control al final |
|---|---|---|
| 0–2 | Contratos, `balance.json`, `map.json`, esqueleto de frontend y backend que arrancan | `npm run build` y `uvicorn` sin errores |
| 2–8 | Mapa 3D + calles + zonas + economía + reloj · Backend: gateway, reacciones, director | Se puede construir y el dinero sube |
| 8–12 | Capas + satisfacción + barras + perspectivas · Asamblea en backend · UI del HUD | **Primera prueba de juego de 10 min.** Decidir qué del nivel "Objetivo" entra |
| 12–18 | Protagonistas e IA integrados, conflictos, asamblea en UI, políticas, balance | **Demo completa de principio a fin**, aunque fea |
| 18–21 | Nivel "Objetivo" según el tiempo, pulido visual, rendimiento en móvil | Prueba en móvil real |
| 21–23 | Partida guardada, grabar el modo demo, revisar textos | **Ensayo de la demo** (con y sin conexión) |
| 23–24 | Congelar el código. Solo arreglos críticos | — |

**Regla de congelación:** a partir de la hora 21 no entra ninguna funcionalidad nueva.
