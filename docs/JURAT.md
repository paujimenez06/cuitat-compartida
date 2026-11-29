# Estrategia para el jurado (Ajuntament de Lleida · reto "Convivència en joc")

> Qué valora previsiblemente un jurado municipal, qué tenemos ya y qué implementaciones y reflexiones **ejemplares** nos diferencian del resto.
> Las tareas que salen de aquí son la 030 y la 031 (ver `docs/tasks/README.md`).

---

## 1. Qué valora un jurado de un ayuntamiento

| Valor público | Por qué le importa a la Paeria | Cómo lo demostramos |
|---|---|---|
| **Convivencia y civismo** (el reto) | Es el objetivo del encargo | Decisiones con ganadores y perdedores, conflictos que nacen de lo que construyes, asambleas, "No hi ha resposta correcta" |
| **Perspectiva de género** en el urbanismo | Las marxes exploratòries son una práctica real del urbanismo feminista en ayuntamientos catalanes | Marxa exploratòria con Laia/Marta, punt lila, capa de seguridad percibida de noche |
| **Accesibilidad** | Las webs y apps públicas deben ser accesibles (RD 1112/2018, EN 301 549) | Modo accesible, contraste AA, apto para daltonismo, objetivos táctiles grandes (tarea 029) |
| **Inclusión y no estigmatización** | Riesgo reputacional enorme si un juego municipal estigmatiza un barrio o un colectivo | Guía de tono, ningún barrio real es "conflictivo", la riqueza sale de las decisiones y no del nombre del barrio |
| **Transparencia** (y la futura obligación del Reglamento europeo de IA de avisar cuando se habla con una IA) | Administración pública = rendir cuentas | Etiqueta "✦ IA" y explicación "Per què?" en cada texto generado (tarea 031) |
| **Privacidad (RGPD)** | No pueden publicar algo que recoja datos personales sin base legal | Sin cuentas, sin datos personales, partida solo en el dispositivo, sin seguimiento |
| **Uso educativo y participativo** | Talleres en institutos, procesos participativos, consejos de barrio | "Informe del mandat" imprimible y guía para facilitar un taller (tarea 031) |
| **Identidad local** | Que se sienta Lleida | Seu Vella, Segre, Gardeny, Festa Major, Aplec del Caragol, Paeria, Mercat del Pla, huerta |
| **Escalabilidad y reutilización** | ¿Se puede usar con la Lleida real y en una app? | Plan de futuro creíble (`docs/FUTUR.md`) y arquitectura preparada |
| **IA responsable** | Miedo a la IA que "inventa" o decide | La IA propone y el motor decide (regla de oro), respuestas validadas, respaldo sin IA, sin estereotipos |

---

## 2. Implementaciones ejemplares (lo que nos hace ganar)

### E1 — Transparencia de la IA (tarea 031)
- Cada texto generado lleva **✦ IA**, y si es respaldo sin IA, **⚙ Text local**.
- **"Per què?"** al lado de cada reacción o conflicto: muestra *qué datos ha mirado* la IA (capas de la zona, decisión reciente, colectivos implicados) y recuerda que **la IA no cambia los números: los calcula el motor**.
- **"Com funciona la IA"** en Ajuda: una página corta en lenguaje sencillo (qué modelos, qué datos, qué no hace, qué límites tiene).

**Mensaje al jurado:** *"Una IA municipal ha de ser explicable. Aquí cada frase diu d'on surt."*

### E2 — Accesibilidad AA (tarea 029)
Contraste, tamaño de letra, modo alto contraste, paleta apta para daltonismo, teclado completo, lectores de pantalla y *reduce motion*.

**Mensaje:** *"Està pensat perquè la Paeria el pugui publicar complint la normativa d'accessibilitat."*

### E3 — Mode taller (tarea 031)
- **Informe del mandat imprimible:** radar, decisiones con ganadores y perdedores, crónica de 3 voces y 3 preguntas de reflexión ("Qui ha guanyat amb la teva decisió? Qui no hi era a la taula?").
- **Guía para facilitar un taller** de 45 minutos (`docs/TALLER.md`): objetivos, guion, preguntas y adaptaciones para cada edad.
- **Sin datos personales**, sin cuentas.

**Mensaje:** *"No és només un joc: és una eina per a l'aula i per als processos participatius."*

### E4 — Diseño contra la estigmatización (documentar y enseñar)
- La guía de tono (`backend/app/prompts/_tone.md`) y las reglas: ningún colectivo es "el problema", ningún barrio real es conflictivo.
- La riqueza **no** viene de datos reales de renta por barrio: sale de las decisiones del jugador.

**Mensaje:** *"Vam decidir explícitament no reproduir estigmes, ni tan sols quan fem servir dades reals."*

### E5 — Ritmo y claridad (tareas 021–028, 030)
Interfaz limpia (≤ 14 controles), consecuencias visibles antes y después, ningún "¿he roto algo?".

**Mensaje:** *"Qualsevol persona pot entendre l'impacte de les seves decisions en 10 segons."*

### E6 — Preparado para la Lleida real y para una app (`docs/FUTUR.md`)
Diapositiva final con el camino: datos abiertos (OSM, ICGC, Catastro y datos abiertos municipales) → mapa de la ciudad real → app (PWA y luego tiendas).

**Mensaje:** *"El prototip ja està pensat per escalar a tota la ciutat."*

---

## 3. Reflexiones para el pitch (1 minuto)

1. **"No hi ha resposta correcta. Conviure és decidir."** No ponemos nota: mostramos a quién afecta cada decisión. Es la idea más potente y hay que decirla al principio y al final.
2. **La misma plaza, mirada por personas distintas** ("Veure la ciutat com…"): las calles con ambiente, amarillo (mejor) para los jóvenes y azul oscuro (peor) para la gente mayor.
3. **La IA da voz, no decide.** Vecinos con nombre que reaccionan y negocian, pero los números los pone un motor transparente.
4. **Escuchar a quien no está en la sala:** la marxa exploratòria y los colectivos invisibles (mujeres de noche, movilidad reducida, recién llegados).
5. **Civismo como responsabilidad compartida:** las incidencias se pueden *sancionar* o *educar*, y cada opción tiene ganadores y perdedores distintos.

---

## 4. Demo recomendada (después de las tareas 021–031)

| Tiempo | Qué | Qué decimos |
|---|---|---|
| 0:00 | Ciudad limpia, interfaz mínima | Idea central (reflexión 1) |
| 0:20 | "Veure la ciutat com…" gent gran ↔ joves | Reflexión 2 |
| 0:45 | Terraza: capa localizada + previsión ▲▼ (azul/naranja) → Confirmar → ▲▼ que se quedan 3 s | Consecuencias visibles |
| 1:20 | Noche legible → conflicto → asamblea con medida del jurado | IA multiagente; ✦ IA + "Per què?" (E1) |
| 2:20 | Fiesta + preparativos + alquileres | Decisiones con ganadores y perdedores, identidad de Lleida |
| 3:10 | Marxa exploratòria | Perspectiva de género (reflexión 4) |
| 3:40 | Balanç del mandat → **Imprimir informe** | Mode taller (E3) |
| 4:10 | Ajustos → modo accesible (1 clic) + diapositiva de futuro | E2 + E6 |

---

## 5. Riesgos con el jurado y cómo evitarlos

| Riesgo | Cómo lo evitamos |
|---|---|
| "Es demasiado complejo" | Interfaz limpia + demo con guion + mensaje "en un taller se juega por fases" |
| "¿La IA se inventa cosas?" | E1 + regla de oro + respaldo sin IA |
| "¿Estigmatiza algún barrio?" | E4 + guía de tono visible |
| "¿Funciona sin internet?" | Respaldo local y modo demo grabado |
| "¿Se puede usar de verdad?" | E3 (taller) + E6 (futuro) |
