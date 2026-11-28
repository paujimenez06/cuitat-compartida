# Ciutat Compartida — Documento de diseño (GDD) para desarrollo

> Juego para el reto **"Convivència en joc"** del Ajuntament de Lleida (HackEPS 2026).
> Este documento es la especificación para los agentes de desarrollo. Ante cualquier duda, priorizar los **requisitos del reto** (sección 1) y la **regla de oro** (sección 12).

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

City builder casual estilo **Hay Day / Township / Cities: Skylines muy simplificado**. El jugador gestiona **un barrio** inspirado en Lleida: genera dinero cada segundo, compra elementos urbanos en un menú inferior y los coloca en el mapa. Cada elemento cambia el barrio (ruido, luz, actividad, limpieza, accesibilidad), y los vecinos, **agentes de IA con personalidad**, reaccionan a los cambios. Su felicidad determina los ingresos. Al crecer el barrio surgen **conflictos de convivencia** que se resuelven con decisiones y **asambleas vecinales**.

**Idea central para el jugador:** no puedes contentar a todo el mundo. Cada mejora para unos es un coste para otros.

**Idioma de la interfaz:** catalán (recomendado: el jurado es el Ayuntamiento de Lleida). Textos generados por IA también en catalán.

---

## 3. Bucle principal

```
Ingresos por segundo → Comprar elemento → Colocarlo en el mapa
      ↑                                          ↓
Felicidad media  ←  Reacciones de los vecinos (IA) + cálculo del motor
      ↑                                          ↓
Asambleas / decisiones  ←  Conflictos de convivencia (director IA)
```

- Más felicidad → más ingresos → más elementos → más nivel.
- Más nivel → más vecinos, más exigentes y más conflictos (más dificultad).

---

## 4. Mapa y cámara

- **Un barrio mediano** con varias calles, una plaza central, un parque, viviendas, comercios y solares edificables. Referencia de tamaño: una granja de Hay Day.
- **Cuadrícula isométrica 2D** de unas **40 × 28 casillas** (ajustable).
- **Orientación horizontal** en móvil. Con el zoom mínimo, el barrio entero cabe en la pantalla.
- **Pinch para zoom** y **arrastrar para moverse**. En PC: rueda y arrastrar con ratón.
- Zonas fijas del mapa inicial:
  - Casco antiguo: calles estrechas, viviendas densas, bares.
  - Plaza central: punto de encuentro, conflictos de ruido y uso.
  - Parque: actividad diurna, problemas de seguridad nocturna.
  - Zona residencial: familias y personas mayores.
  - Eje comercial: comercios, tráfico peatonal.
  - Solares vacíos que se desbloquean con el nivel.
- Calles con aceras transitables. Las casillas de calle forman la red de recorridos de los vecinos.

---

## 5. Economía

- **Dinero (€)** que se acumula en tiempo real.
- **Ingresos por segundo:**

```
ingresos/s = (BASE + Σ ingresos de elementos) × multiplicador_felicidad − Σ mantenimiento

BASE = 1 €/s
multiplicador_felicidad = 0.5 + (felicidad_media / 100)   // 0.5x con 0 % · 1.5x con 100 %
```

- Los elementos tienen **coste de compra** y algunos **mantenimiento por segundo**.
- Los comercios y el ocio generan ingresos, pero también ruido o suciedad: dilema constante.
- El jugador puede **vender o retirar** un elemento (recupera el 50 %).
- Todos los valores numéricos en `config/balance.json` para poder ajustarlos sin tocar código.

---

## 6. Niveles y dificultad

- **XP** por: colocar elementos, resolver conflictos y mantener la felicidad por encima de 60 %.
- Cada nivel:
  - desbloquea nuevos elementos del catálogo;
  - desbloquea solares del mapa;
  - hace llegar **nuevos vecinos** (más perfiles y más necesidades enfrentadas);
  - aumenta la **frecuencia y gravedad** de los conflictos;
  - sube las exigencias (los umbrales de molestia bajan).

| Nivel | Desbloquea | Vecinos protagonistas | Conflictos |
|---|---|---|---|
| 1 | Banco, farola, papelera, árbol | 4 | Tutorial (1 guionizado) |
| 2 | Terraza, zona infantil, fuente | 5 | 1 activo máx., cada ~90 s |
| 3 | Bar, pipicán, aparcamiento de patinetes | 6 | 2 activos máx., cada ~75 s |
| 4 | Skatepark, escenario, carril bici | 7 | 2 activos, cada ~60 s |
| 5 | Centro cívico, punto violeta, baño público, rampa | 8 | 3 activos, cada ~50 s |
| 6+ | Eventos de ciudad (Festa Major, Aplec del Caragol) | 8 + vecindario | Director a máxima tensión |

---

## 7. Catálogo de elementos (valores iniciales)

Cada elemento emite valores a las **capas espaciales** (sección 8) dentro de un radio, y algunos dependen de la franja día/noche.

| Elemento | Coste | Nivel | Ingresos/s | Mant./s | Efectos principales (radio) |
|---|---|---|---|---|---|
| Banco | 50 | 1 | 0 | 0 | +descanso, +actividad leve (1) |
| Banco con respaldo | 80 | 1 | 0 | 0 | +accesibilidad, +descanso mayores (1) |
| Farola | 60 | 1 | 0 | 0.1 | +luz noche (2) |
| Papelera | 30 | 1 | 0 | 0.05 | +limpieza (2) |
| Árbol | 40 | 1 | 0 | 0 | +sombra, −ruido leve (1) |
| Terraza | 200 | 2 | 1.5 | 0 | +actividad, +ruido tarde/noche (2), −paso en acera |
| Zona infantil | 300 | 2 | 0 | 0.2 | +familias, +ruido día (2) |
| Fuente | 150 | 2 | 0 | 0.1 | +confort, +actividad (1) |
| Bar | 400 | 3 | 3 | 0 | +actividad noche, ++ruido noche (3), −limpieza |
| Pipicán | 250 | 3 | 0 | 0.2 | +dueños de perros, −limpieza fuera del recinto, +limpieza aceras |
| Aparcamiento patinetes | 120 | 3 | 0.3 | 0 | +movilidad, +accesibilidad aceras (2) |
| Skatepark | 600 | 4 | 0 | 0.3 | ++jóvenes, +ruido tarde (3), +actividad |
| Escenario de eventos | 800 | 4 | 4 (en eventos) | 0.5 | +++actividad, +++ruido en eventos (4) |
| Carril bici | 100/casilla | 4 | 0 | 0 | +movilidad, −espacio peatonal |
| Centro cívico | 1200 | 5 | 0 | 0.6 | +inclusión, +recién llegados, +mayores (3) |
| Punto violeta | 400 | 5 | 0 | 0.3 | +seguridad percibida mujeres noche (3) |
| Baño público | 350 | 5 | 0 | 0.4 | +limpieza, +accesibilidad (2) |
| Rampa | 100 | 5 | 0 | 0 | ++accesibilidad (1) |

---

## 8. Capas espaciales (la "física" del barrio)

Mapas por casilla, recalculados al colocar o quitar elementos y al cambiar de franja horaria:

- **Ruido** (0–100)
- **Luz** (0–100; solo relevante de noche)
- **Actividad** (0–100)
- **Limpieza** (0–100)
- **Accesibilidad** (0–100 + red transitable para movilidad reducida)

Cada elemento suma su valor con atenuación lineal hasta su radio.
Debe existir un **modo de visualización de capas** (botón en la UI) que pinte el mapa de calor elegido.

### Ciclo día/noche
- 1 día de juego = **4 minutos reales**: mañana, tarde, noche, madrugada (1 min cada franja).
- El mapa cambia de iluminación. De noche, la luz pasa a ser clave para la seguridad percibida, y el ruido molesta mucho más.

---

## 9. Vecinos

### 9.1 Protagonistas (agentes de IA)

Se desbloquean por nivel (ver sección 6). Cada uno tiene:

```json
{
  "id": "montse",
  "nombre": "Montse",
  "edad": 68,
  "colectivo": ["gent_gran"],
  "casa": {"x": 12, "y": 8},
  "rutina": [
    {"franja": "mañana", "destino": "mercado"},
    {"franja": "tarde", "destino": "plaza"}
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

| Nivel | Nombre | Perfil | Quiere | Le molesta | Matiz |
|---|---|---|---|---|---|
| 1 | Montse, 68 | Maestra jubilada, casco antiguo | Plaza viva de día, tranquilidad de noche | Ruido nocturno, suciedad | Defiende a los jóvenes cuando no hacen ruido |
| 1 | Pau, 17 | Estudiante, patina | Espacios para jóvenes, actividad | Que le echen de todas partes | También se queja de la suciedad |
| 1 | Jordi, 45 | Dueño de un bar | Terrazas, ocio, clientes | Restricciones de horario | Vive encima del bar: también sufre el ruido |
| 1 | Laia, 22 | Estudiante universitaria | Luz y seguridad al volver de noche | Zonas oscuras, calles vacías | Le gusta el ambiente nocturno si es seguro |
| 2 | Josep, 81 | Usa andador | Aceras despejadas, bancos con respaldo, rampas | Terrazas y patinetes en aceras | Disfruta mucho de ver gente en la plaza |
| 3 | Amina, 34 | Recién llegada, madre de 2 | Zona infantil, centro cívico, sentirse parte | Sentirse excluida, falta de espacios para familias | Habla poco catalán, aprende rápido |
| 4 | Marta, 38 | Enfermera, turno de noche | Dormir de día, seguridad de madrugada | Ruido de día, oscuridad | Usa el carril bici a diario |
| 5 | Ramon, 55 | Comerciante del eje | Actividad, gente paseando, limpieza | Botellón, suciedad delante de la tienda | Organiza la asociación de comerciantes |

### 9.2 Vecindario (sin IA individual)
- Entre 30 y 150 vecinos simulados (crece con el nivel), generados a partir de los mismos colectivos.
- Se mueven por las calles según su colectivo y la franja horaria (sprites sencillos).
- Su satisfacción se calcula con la fórmula determinista (9.3). No llaman a la IA.

### 9.3 Cálculo de satisfacción (motor determinista)

Para cada vecino, en cada recálculo:

```
para cada necesidad n:
    valor_n = media de la capa correspondiente en su casa (peso 0.6) y en sus recorridos (peso 0.4)
    // tranquilidad usa (100 − ruido); seguridad usa luz de noche + actividad moderada
satisfaccion_base = Σ (peso_n × valor_n) / Σ peso_n
satisfaccion = clamp(satisfaccion_base + modificadores_memoria + efectos_asambleas, 0, 100)
```

- `modificadores_memoria` y `efectos_asambleas` vienen de la IA (secciones 10–11), **limitados a ±15 en total por vecino**.
- La satisfacción cambia de forma suave hacia el nuevo valor (interpolación de unos 3 s) para que se vea la animación de la barra.

### 9.4 Felicidad
- **Felicidad media** (barra principal en el HUD): media de todos los vecinos, con los protagonistas ponderados ×3.
- **Al tocar la barra**, se despliega la **felicidad por colectivo**: jóvenes, gente mayor, familias, comerciantes, mujeres de noche, movilidad reducida, recién llegados, estudiantes. **Este panel es imprescindible para el requisito 4 de la demo.**
- Al colocar un elemento, aparecen flechas ▲▼ flotantes por colectivo y sobre los vecinos afectados.

---

## 10. IA: roles

La IA se usa en cuatro sistemas. Todos devuelven **JSON con esquema fijo**; el motor valida, limita y aplica.

### 10.1 Reacciones de vecinos
**Cuándo:** al colocar o retirar un elemento dentro del radio de influencia de la casa o rutina de un protagonista (agrupar llamadas: debounce de 3 s, una sola llamada para todos los afectados).

**Entrada:** perfil del protagonista, memoria reciente, cambio en las capas de su casa y rutina, franja horaria.

**Salida:**
```json
{
  "reacciones": [
    {
      "vecino_id": "montse",
      "frase": "Una terrassa just sota casa? Doncs ja em puc oblidar de dormir...",
      "emocion": "enfado",
      "modificador_memoria": -3,
      "recuerdo": "El jugador va posar una terrassa sota casa seva."
    }
  ]
}
```
La frase aparece como **bocadillo** sobre el personaje en el mapa y en el feed.

### 10.2 Director de conflictos
**Cuándo:** cada N segundos (según nivel), si hay hueco de conflictos activos.

**Entrada:** estado resumido del barrio (capas por zona, felicidad por colectivo, elementos recientes, conflictos pasados, nivel).

**Lógica:** priorizar el **colectivo más descontento** y las zonas con valores extremos en alguna capa. Crear conflictos coherentes con lo que pasa en el mapa.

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

- El conflicto aparece como **icono de alerta** en el mapa sobre su ubicación.
- Si no se resuelve, **resta felicidad cada segundo** a los colectivos afectados (−0.05/s por punto de gravedad).
- **Resolución:** al elegir una opción, la IA devuelve el impacto por vecino y colectivo (mismo formato que las reacciones + `efecto_capas` opcional). El motor lo aplica con límites.
- El jugador puede escribir **una medida propia en texto libre** como opción extra: la IA la interpreta y devuelve efectos.

**Conflictos guionizados de respaldo** (siempre disponibles por si la IA falla, y para el tutorial):
1. Ruido de la terraza por la noche (Montse vs Jordi vs Pau).
2. Patinetes y terrazas en la acera (Josep vs Jordi vs Pau).
3. Parque oscuro de noche (Laia vs presupuesto vs vecinos que no quieren más luz en la ventana).
4. Botellón tras la tienda (Ramon vs jóvenes vs vecinos).
5. Pipicán y suciedad (dueños de perros vs familias de la zona infantil).

### 10.3 Asambleas vecinales
- Se abren al elegir "Convocar una assemblea" en un conflicto.
- Pantalla de chat con 3–4 protagonistas implicados. **Cada uno es un agente** con su perfil y memoria.
- Flujo:
  1. Cada vecino expone su postura (1 mensaje cada uno).
  2. El jugador elige una propuesta (la IA genera 3) o escribe la suya.
  3. Cada vecino responde: **acepta / negocia / rechaza**, con frase propia.
  4. Hasta 2 rondas de negociación.
  5. Resultado: **consenso** (todos aceptan), **mayoría** o **sin acuerdo**.
- Efectos:
  - Consenso: +8 a +15 de felicidad a los implicados y +3 global. Recuerdo positivo.
  - Mayoría: + para quien acepta, − para quien rechaza.
  - Sin acuerdo: −5 a los implicados y el conflicto sigue activo.
- **Coste:** la asamblea dura un tiempo real (60 s de juego) durante el cual los ingresos se reducen un 50 %.

### 10.4 Feed del barrio ("La Xarxa del Barri")
- Panel lateral plegable estilo red social.
- Cada ~30 s y tras cada decisión importante, la IA genera 1–3 posts de protagonistas o vecindario, con opiniones variadas sobre lo que está pasando.
- Incluye un **titular del diario del barrio** tras cada conflicto resuelto.

### 10.5 Organización ciudadana
- Si un colectivo pasa más de 60 s por debajo del 30 % de felicidad:
  1. **Recogida de firmas:** aparece una petición formal. Si se atiende, sube la felicidad del colectivo; si se ignora, baja.
  2. Si sigue sin atenderse: **protesta**, que bloquea una zona del mapa (no genera ingresos) durante 45 s.

---

## 11. Integración con la IA (reglas técnicas)

- Todas las llamadas pasan por el **backend** (la API key nunca va en el cliente).
- Prompts en archivos separados en `/prompts`, uno por rol.
- **Esquema JSON validado** en cada respuesta. Si la validación falla: un reintento; si vuelve a fallar, usar una **respuesta de respaldo** del contenido guionizado.
- **Límites:** cualquier modificador de felicidad devuelto por la IA se recorta a su rango permitido antes de aplicarse.
- **Caché de respuestas** por situación similar, para ahorrar llamadas y tener una **demo offline** (modo demo que reproduce respuestas reales grabadas).
- Prompt de sistema común: tono cercano, en catalán, personajes con matices, **sin estereotipos ni caricaturas**, sin juzgar al jugador, sin respuestas "correctas".

---

## 12. Regla de oro

> **El motor manda en los números. La IA manda en la interpretación y la narrativa.**
> La IA propone efectos acotados; el motor los valida y aplica. Así el juego es estable, equilibrable y los módulos se pueden desarrollar en paralelo.

---

## 13. Interfaz (horizontal, mobile-first)

- **HUD superior:** dinero, ingresos/s, nivel con barra de XP, **barra de felicidad media** (tocable para el desglose por colectivo), reloj día/noche.
- **Menú inferior de construcción:** pestañas por categoría (Mobiliari, Oci, Serveis, Mobilitat). Iconos con precio; los bloqueados aparecen en gris con su nivel.
- **Colocación:** tocar elemento → vista previa en el mapa con su radio de efecto y una **previsión** de qué colectivos ganan o pierden → confirmar.
- **Panel derecho plegable:** "La Xarxa del Barri" y conflictos activos.
- **Tocar un vecino:** ficha con nombre, foto/avatar, satisfacción, necesidades, últimos recuerdos y su última frase.
- **Botón de capas:** alternar los mapas de calor.
- Feedback visual: monedas saliendo de los comercios, flechas ▲▼ de felicidad, bocadillos, alertas sobre el mapa.

---

## 14. Guion de la demo (3–4 minutos)

1. Barrio en nivel 3 ya preparado (guardado de demo). Mostrar el HUD y los vecinos moviéndose.
2. **Colocar una terraza en la plaza** → ingresos suben, Jordi contento, Montse y Josep reaccionan en contra (bocadillos IA). Abrir el desglose por colectivo. *(Requisitos 2, 3 y 4.)*
3. Pasar a la noche → salta el **conflicto de ruido** del director IA. *(Requisito 1.)*
4. **Convocar asamblea** con Montse, Jordi y Pau. El jurado propone una medida en voz alta y se escribe en directo. Los agentes negocian. *(Requisito 5.)*
5. Segundo conflicto (parque oscuro, Laia) resuelto con una decisión directa. Mostrar quién gana y quién pierde.
6. Cerrar con el feed del barrio y la idea: *"No hi ha resposta correcta. Conviure és decidir."*

---

## 15. Módulos para repartir entre agentes

| Módulo | Responsabilidad | Depende de |
|---|---|---|
| `engine` | Estado del juego, economía, niveles, capas, satisfacción, tiempo. Puro y testeable | `config` |
| `config` | `balance.json`, catálogo, vecinos, conflictos guionizados | — |
| `render` | Mapa isométrico, cámara con zoom y arrastre, sprites, día/noche, capas de calor | `engine` |
| `ui` | HUD, menú de construcción, paneles, fichas, modales | `engine` |
| `citizens` | Movimiento de vecinos por la red de calles, rutinas | `engine`, `render` |
| `ai-gateway` (backend) | Proxy a la API, validación de esquemas, caché, respaldo, modo demo | — |
| `ai-reactions` | Reacciones de vecinos | `ai-gateway` |
| `ai-director` | Generación y resolución de conflictos | `ai-gateway` |
| `ai-assembly` | Asambleas multiagente | `ai-gateway` |
| `ai-feed` | Feed y titulares | `ai-gateway` |
| `assets` | Tiles, edificios, avatares, iconos (packs CC0 o generados) | — |

**Contratos:** cada módulo de IA expone funciones con los esquemas JSON de la sección 10. El `engine` solo consume esos objetos.

---

## 16. Orden de construcción

1. Mapa + cámara + colocar elementos + economía básica (jugable sin IA).
2. Capas espaciales + satisfacción determinista + barra de felicidad y desglose.
3. Vecinos protagonistas en el mapa + reacciones IA.
4. Director de conflictos (primero los guionizados, luego la IA).
5. Asambleas.
6. Niveles y desbloqueos.
7. Feed del barrio, organización ciudadana, pulido visual.
8. Modo demo con respuestas cacheadas + partida guardada para la presentación.

---

## 17. Stack

*Por decidir.*
