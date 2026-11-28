# Investigación de IPO (Interacción Persona-Ordenador)

> Objetivo: que Ciutat Compartida sea **intuitivo, poco saturado y accesible**, en PC y en móvil horizontal, sin perder nada de lo que pide el reto (GDD §1).
> Este documento explica **en qué nos basamos**, **qué falla hoy** (evaluación con un usuario simulado y con heurísticas) y **qué decidimos**. La especificación concreta está en [`UI-SPEC.md`](UI-SPEC.md) y las tareas en `docs/tasks/021–033`.
> El tutorial queda **fuera** de esta tanda: se hará al final.

---

## 1. Marco de referencia

| Principio / fuente | Qué dice | Cómo lo aplicamos |
|---|---|---|
| **10 heurísticas de usabilidad** (J. Nielsen, 1994) | Visibilidad del estado, lenguaje del usuario, control y libertad, consistencia, prevención de errores, reconocer antes que recordar, flexibilidad, diseño minimalista, ayuda a recuperarse de errores, ayuda y documentación | Evaluación heurística de §3 y criterios de aceptación de las tareas |
| **Revelación progresiva** (*progressive disclosure*) | Mostrar primero lo esencial; lo avanzado, a un toque | Tres niveles de información (GDD §15.1): siempre visible, a un toque, contextual |
| **Ley de Hick-Hyman** (Hick, 1952; Hyman, 1953) | El tiempo de decisión crece con el número de opciones | Menos botones visibles a la vez (de ~30 a ~14) y categorías en vez de listas largas |
| **Ley de Fitts** (Fitts, 1954) | Los objetivos pequeños o lejanos cuestan más de tocar | Botones grandes en bordes y esquinas; acciones frecuentes (confirmar, cancelar) cerca de donde está el dedo |
| **Carga cognitiva** (Sweller, 1988) | La memoria de trabajo es limitada | Un solo panel abierto; datos donde se usan (demanda R/C/T dentro de *Zones*) |
| **Gestalt** (proximidad, semejanza, región común) | Lo que está junto y se parece se lee como un grupo | Agrupar por función: estado arriba, herramientas abajo, contexto a la derecha, capas a la izquierda |
| **Modelo mental del género** (convenciones de los city builders) | Quien ha jugado a city builders espera barra de herramientas abajo, estado arriba, "vistas de información" para capas, WASD/QE/RF | Seguimos esas convenciones **con diseño propio** (no copiamos la interfaz de ningún juego comercial) |
| **The Gamer's Brain** (C. Hodent, 2017) | Usabilidad + "engagement": señales claras, feedback inmediato, carga cognitiva baja | Feedback después de cada acción (▲▼ flotantes, monedas, avisos en cola) |
| **WCAG 2.2** (W3C, 2023), nivel AA | Contraste ≥ 4,5:1 en texto; objetivos ≥ 24 × 24 px (2.5.8); no depender solo del color; respetar *reduce motion* | Requisitos de la tarea 029 |
| **Guías de plataforma** (Apple HIG: 44 pt; Material: 48 dp) | Tamaño táctil cómodo | Objetivo táctil de **44 px** en móvil aunque WCAG AA pida 24 px |
| **Paletas aptas para daltonismo** (Okabe & Ito, 2008; viridis/cividis) | Rojo-verde falla para ~8 % de los hombres | Mapa de diferencias en **azul-naranja** + iconos ▲▼; capas secuenciales con paleta perceptualmente uniforme |
| **Normativa pública** (RD 1112/2018 y norma EN 301 549, accesibilidad de webs y apps del sector público) | Las webs y apps públicas deben ser accesibles | Importante si la Paeria lo quiere publicar: diseñamos ya pensando en cumplirlo |

---

## 2. Usuarios y contextos

| Persona | Contexto | Necesita |
|---|---|---|
| **Jurado de la Paeria** | 4–5 minutos, proyector 1280 × 720, demo guiada | Ver al instante el **impacto distinto por colectivo** y el uso real de IA; nada que distraiga |
| **Joven o estudiante** (taller en un centro educativo) | Móvil en horizontal, 844 × 390, sesiones de 10–20 min | Entender qué hacer sin leer mucho; táctil cómodo |
| **Persona adulta o mayor** (proceso participativo) | Tableta o PC, poca experiencia con videojuegos | Textos legibles, sin prisa, poder deshacer |
| **Persona con baja visión o daltonismo** | Cualquier dispositivo | Contraste, tamaño de letra, no depender del color |

**Tareas principales** (en orden de frecuencia): mover la cámara → construir/pintar → leer la previsión y confirmar → entender por qué alguien no está contento → responder a un conflicto → revisar el balance.

---

## 3. Evaluación del estado actual

### 3.1 Prueba con usuario simulado (partida nueva, 1280 × 720 y 812 × 375)
Recorrido: misiones 1 y 2, acelerar, primera noche, conflicto, fichas, móvil.

| # | Hallazgo | Heurística afectada | Gravedad (0–4) |
|---|---|---|---|
| H1 | Al elegir una herramienta **todo el mapa** se tiñe de verde o naranja y la **leyenda queda debajo de la tarjeta de misión** | Visibilidad del estado; reconocer antes que recordar | 4 |
| H2 | El aviso de recompensa de misión lo tapa al instante el de construcción | Visibilidad del estado | 3 |
| H3 | De noche el mapa es casi negro; justo cuando salta el conflicto clave | Visibilidad; estética | 3 |
| H4 | En móvil, misión + ficha + menús dejan el mapa en ~⅓ de la pantalla (el GDD pide ≥ 60 %) | Diseño minimalista | 4 (móvil) |
| H5 | ~30 controles visibles a la vez con el mismo peso visual (8 bloques arriba, 8 botones, 4 pestañas, menú, misión) | Minimalismo; Hick | 3 |
| H6 | Paneles que aparecen en ~1 s y son semitransparentes mientras tanto | Visibilidad; control | 1 |
| H7 | La pestaña activa del menú inferior tarda en resaltarse | Consistencia | 1 |
| H8 | Título duplicado en las fichas de conflicto | Minimalismo | 1 |
| H9 | Muchos elementos bloqueados (🔒) mezclados con los disponibles | Minimalismo; prevención de errores | 2 |
| H10 | No se ve hacia dónde vas (hito siguiente) | Visibilidad del estado | 2 |
| H11 | Mapa de diferencias en **rojo-verde** | Accesibilidad (daltonismo) | 3 |
| H12 | Sin controles de teclado para mover la cámara en PC (solo ratón) | Flexibilidad y eficiencia | 2 |
| H13 | Pausa automática en cada conflicto: el ritmo se corta | Control y libertad | 2 |
| H14 | Tras confirmar no queda rastro de a quién afectó (el GDD §9.4 pide ▲▼ "después") | Visibilidad del estado | 2 |

Gravedad según la escala de Nielsen: 0 = no es un problema, 4 = catástrofe de usabilidad.

### 3.2 Lo que funciona bien (y hay que proteger)
- **Previsión ▲▼ antes de confirmar** y "Afecta N cases": es el corazón del reto (requisito 4).
- **Ficha de casa** con "Què li falta per pujar" y "Per què no estan contents?": diagnóstico accionable.
- **Desglose de felicidad por colectivo**.
- **Catalán cercano** y vecinos con nombre.
- **Desfer** (control y libertad).

---

## 4. Decisiones de diseño

### D1 — Tres zonas fijas y un solo panel
Pantalla dividida por función (Gestalt, región común):
- **Arriba:** estado (siempre visible, ≤ 44 px).
- **Abajo:** herramientas (lo que haces).
- **Derecha:** contexto, **un solo panel** a la vez (previsión, ficha, conflicto).
- **Izquierda:** capas, plegadas por defecto.

El mapa ocupa siempre ≥ 60 %.

### D2 — De ~30 a ~14 controles visibles
Lo que se usa poco va al menú ☰ (Balanç, Indicadors, La Xarxa, Desar, Partida nova, Ajustos, Ajuda). Las pestañas de la derecha (Indicadors, Conflictes, La Xarxa, Capes) desaparecen: conflictos y feed se avisan con una **campana con número**, y las capas tienen su botón a la izquierda.

### D3 — Información en el punto de uso
- **Demanda R/C/T:** sale de la barra superior y aparece **dentro del panel de Zones**, donde se decide qué pintar.
- **Calidad gráfica:** va a Ajustos.
- **Fiesta:** se integra en la fecha (🎉 junto al día) y avisa en cola.

### D4 — Capas contextuales y localizadas
Al elegir herramienta, la capa relevante se muestra **solo dentro del radio de efecto**, con leyenda visible al lado del botón de capas. El mapa completo de una capa solo aparece si el jugador la abre a propósito.

### D5 — Feedback en tres tiempos
- **Antes:** previsión ▲▼ y radio.
- **Al confirmar:** sonido o vibración suave y aviso.
- **Después:** ▲▼ flotantes 3 s sobre casas y vecinos, monedas en comercios y animación al subir de nivel.

Los avisos van **en cola** (máximo 2 a la vez, 4 s, prioridad: conflicto > recompensa > información).

### D6 — Controles de cámara del género
- **PC:** WASD o flechas para moverse, Q/E para girar, R/F para el zoom, rueda, botón derecho para girar, Shift para ir más rápido.
- **Atajos:** Espacio = pausa, 1/2/3 = velocidad, Esc = cancelar, Ctrl+Z = desfer.
- **Táctil:** un dedo mueve, pellizco hace zoom, dos dedos giran, toque selecciona y una pulsación larga muestra información.

Las teclas **no actúan** si hay un campo de texto con el foco (por ejemplo, en la asamblea).

### D7 — Accesibilidad AA desde el diseño
- **Contraste:** ≥ 4,5:1.
- **Objetivos táctiles:** ≥ 44 px en móvil.
- **Color:** diferencias en azul-naranja + ▲▼; nada depende solo del color.
- **Movimiento:** `prefers-reduced-motion`.
- **Ajustes:** tamaño de letra y alto contraste.
- **Lectores de pantalla:** cada botón con icono tiene nombre accesible.

### D8 — Ritmo sin interrupciones duras
- **Conflictos:** no pausan, avisan y bajan a ×1.
- **Decisiones:** solo pausan las de construir y las fichas que piden respuesta.
- **Resumen diario:** "Com ho estic fent?", un resumen de 1 línea al empezar el día, sin nota.

### D9 — Noche legible
Más luz ambiente y suelo más claro, manteniendo ventanas, farolas y cielo nocturno. El objetivo es que de noche se lean calles y edificios.

### D10 — Lo bloqueado, al final
En el cajón de cada categoría lo disponible va primero. Lo bloqueado se agrupa en un bloque **"Properament (Vila)"** plegable.

---

## 5. Métricas para validar (antes/después)

| Métrica | Hoy | Objetivo |
|---|---|---|
| Controles visibles en reposo (1280 × 720) | ~30 | ≤ 14 |
| % de pantalla para el mapa en móvil con un panel abierto | ~35 % | ≥ 60 % |
| Altura de la barra superior | 52–60 px | ≤ 44 px |
| Paneles abiertos a la vez | hasta 3 | 1 |
| Tiempo hasta trazar la primera calle (usuario nuevo) | ~20 s | ≤ 15 s |
| Contraste mínimo de texto | sin medir | ≥ 4,5:1 |
| Objetivo táctil mínimo en móvil | ~30 px | ≥ 44 px |

**Prueba con personas** (cuando esté hecho): 5 participantes (regla de Nielsen y Landauer: 5 usuarios encuentran ~85 % de los problemas), 3 tareas (trazar calle y zona, resolver un conflicto, encontrar por qué una casa no está contenta), cuestionario **SUS** (System Usability Scale, 10 preguntas). Objetivo: SUS ≥ 68 (por encima de la media).

---

## 6. Pensando en el futuro
- **Lleida real:** el mapa será mucho más grande. La interfaz debe funcionar con **búsqueda de lugares**, **minimapa** y zoom por barrios sin cambiar su estructura. Las tres zonas fijas (D1) escalan bien.
- **App móvil:** todas las decisiones ya son *mobile-first* (objetivos de 44 px, gestos, hoja inferior). Ver [`docs/FUTUR.md`](../FUTUR.md).
