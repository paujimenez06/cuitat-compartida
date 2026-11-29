# Demo para el jurado — guion y checklist

> Duración: **4–5 minutos**. Se proyecta desde el **portátil** (1280 × 720 o más).
> Todo funciona **sin conexión y sin clave**: si la IA no responde, el juego usa respuestas de respaldo y la demo sigue igual.
> Guion alineado con `docs/JURAT.md` §4 (actualizado el 29-11, después de la interfaz de juego y los toques de Lleida).

## Antes de empezar (10 min antes)

```bash
cd frontend && npm install && npm run dev
```

1. Abre **`http://localhost:5173/?demo`**. Carga siempre la misma partida: Lleida en **Ciutat petita (~850 habitantes)**, **dimarts 9 de maig** por la mañana, **2 días antes de la Festa Major**, con Montse, Pau, Jordi, Laia, Josep y Amina. No toca la partida normal del navegador.
2. La pantalla arranca **limpia**: sin cajón de construcción abierto, con los **Controls** plegados en la pestaña ⌨ (abajo a la derecha; `H` los abre). En `?demo` no hay niebla aleatoria ni el Aplec del Caragol salta al cargar.
3. Abajo a la izquierda está el **panel de guion** (solo con `?demo`): `1 · Terrassa a la plaça`, `2 · Avançar fins a la nit`, `3 · 🎉 Avançar fins a la festa`, `4 · Balanç del mandat`. Hacen lo mismo que los botones normales (previsión ▲▼ y "Confirmar"); solo evitan apuntar con el ratón en directo.
4. **IA real (recomendado si hay clave y wifi):** en otra terminal
   ```bash
   cd backend && .venv/bin/uvicorn app.main:app --port 8000
   ```
   con `ANTHROPIC_API_KEY` en `backend/.env`. Los textos de IA llevan la insignia **✦ IA**; los de respaldo, **⚙ Text local**. Sin backend todo sigue funcionando.
5. Recarga la página justo antes de salir a presentar (vuelve al estado inicial).

## Guion

| Tiempo | Qué haces | Qué dices | Requisito |
|---|---|---|---|
| 0:00 | Pantalla inicial con la ciudad | *"Sou l'alcaldia de Lleida. La ciutat creix… i no podeu contentar tothom. No hi ha resposta correcta: conviure és decidir."* | — |
| 0:20 | Botón **👁** (arriba a la izquierda) → **Veure la ciutat com… → Gent gran**, y después **Joves** | Solo se tiñe la ciudad construida. **Amarillo = mejor, azul oscuro = peor** para esa persona. Para la gente mayor salen peor las calles con más ruido y tráfico, y mejor las tranquilas; para los jóvenes, al revés: buscan ambiente. Es lo que hemos construido, no cómo es un barrio. *"Una mateixa ciutat, mirades diferents."* Vuelve a **Sense capa**. | 2, 4 |
| 0:45 | **`1 · Terrassa a la plaça`** → enseñar la previsión → **Confirmar** | Se abre sola la capa **Soroll** solo alrededor de la plaza (azul = mejor, naranja = peor) y "Afecta 3 cases". Previsión: **Montse ▼ −2, Pau ▲, Jordi ▲**. Tras confirmar, las flechas ▲▼ se quedan 3 s sobre el mapa. *"El bar guanya clients; la Montse perd el descans."* | 3, 4 |
| 1:20 | **`2 · Avançar fins a la nit`** | La ciudad se ilumina de noche y salta **"Soroll a la plaça de nit"**: lo ha creado lo que acabamos de construir. Tocar **Per què?** para enseñar de dónde sale (✦ IA o ⚙ Text local). | 1, 5 |
| 1:35 | **Convocar una assemblea veïnal** | Montse, Jordi y Pau exponen su postura, cada uno desde lo que necesita (descanso, vida en la plaza…). | 5 |
| 2:00 | **Pedir una medida al jurado** y escribirla en "Proposa la teva mesura" | Los vecinos aceptan, negocian o rechazan, explicando qué ganan o pierden. Resultado: consenso, mayoría o sin acuerdo, con ▲▼ por colectivo. | 3, 4, 5 |
| 2:20 | Tocar la **fecha con 🎉** de la barra superior ("Veure la festa") → **preparativos** (neteja, punt lila, bus nocturn, horari de concerts) con ▲/▼ → contratar uno | *"Preparar la festa també és triar."* | 3, 4 |
| 2:40 | **`3 · 🎉 Avançar fins a la festa`** | Dijous 11 de maig, Festa Major. Suele abrirse **"Els lloguers del barri"** (sube el valor del suelo y algunas llars se van): habitatge assequible, limitar lloguers o ajuts. | 1, 3, 4, 5 |
| 3:10 | **☰ Menú → 🚶 Marxa exploratòria** | Laia vuelve a casa de noche: dónde se siente segura y dónde no. Perspectiva de género (reflexión 4). | 2, 4 |
| 3:40 | **`4 · Balanç del mandat`** → **Imprimir informe** | Radar sin nota única, las decisiones con quién ganó y quién perdió, y tres voces que citan lo que más les ayudó y lo que más les costó. Leer: *"No hi ha resposta correcta. Conviure és decidir."* El informe impreso sirve para el **mode taller**. | 4 |
| 4:10 | **☰ → Ajustos → Mode accessible** (un clic) | Texto grande, alto contraste y menos movimiento. Cerrar con la diapositiva de futuro (`docs/FUTUR.md`). | — |

**Consejo para la asamblea:** una medida mixta (p. ej. *"Una hora de silenci a la plaça a partir de les 23 h i un espai per a joves al parc"*) suele llegar a **consenso**; una medida solo restrictiva (*"Limitar l'horari de la terrassa a les 23 h"*) suele acabar **sin acuerdo** (Jordi y Pau la rechazan). Las dos sirven: el mensaje es que convivir es negociar.

## Checklist del reto (PDF)

| Requisito | Dónde se ve |
|---|---|
| 1. Dos situaciones de convivencia | Ruido nocturno en la plaza + alquileres del barrio + fiesta + incidencias cívicas |
| 2. Tres o más perfiles | Montse (gent gran), Jordi (comerciant), Pau (jove), Laia, Josep, Amina + 8 colectivos |
| 3. Decisiones del usuario | Terraza, asamblea con medida propia, preparativos, alquileres, respuesta a la incidencia |
| 4. Efectos distintos por perfil | Previsión ▲▼, desglose de felicidad, "Veure la ciutat com…", resultado de la asamblea, balance |
| 5. Uso real de IA | Reacciones, director de conflictos, interpretación de la medida libre, asamblea multiagente, crónica (✦ IA) |

## Otras cosas para enseñar si preguntan

- **Incidencias cívicas** (🔔): basura, patinetes… → *Sancionar* o *Educar*, con ganadores distintos.
- **Impostos:** tocar el dinero en la barra superior → deslizadores por zona con previsión ▲▼.
- **Toques de Lleida:** estaciones del año, **boira** (`?demo&boira` la trae al momento; se quita con fanals, soplando 20 veces o esperando), el diario **El Pregó de Ponent** (📰 Diari), **Lo Marraco** (aparece un botón rojo cuando se acumulan 3 quejas: espanta las incidencias, pero nunca las protestas, que se resuelven hablando) y el **Aplec del Caragol** al pasar de 500 habitantes jugando (`?demo&aplec` lo fuerza).
- **Carreteras:** semáforos, semàfor sonor, rotondas, pasos de cebra y atascos 🚗.
- **↶ Desfer** deshace la última decisión de la franja.
- Fuera de `?demo`, una partida nueva enseña a jugar con **13 misiones** cortas.

## Si algo falla

- **La IA tarda o falla:** el cliente corta a los 10 s y usa el respaldo (⚙ Text local); la asamblea sigue con posturas calculadas a partir de las necesidades de cada vecino.
- **El conflicto no salta:** abre 🔔 (avisos) → Conflictes; si no está, usa *Avançar fins a la nit* otra vez.
- **Hay un conflicto abierto al avanzar:** el juego ya no se pausa, baja a velocidad ×1; resuélvelo cuando toque.
- **Algo se ve raro:** recarga `?demo` (siempre vuelve al mismo inicio).
- **Proyector lento:** ☰ → Ajustos → **Qualitat gràfica: Baixa**.

## Modo demo con respuestas reales grabadas (opcional)

Para que la IA real esté disponible aunque falle la wifi:

1. Con clave: en `backend/.env`, `RECORD_DEMO=true`, arranca el backend y haz el guion completo una vez.
2. Revisa a mano los textos guardados en `backend/app/demo/` (catalán, tono, sin estereotipos).
3. En la presentación: `DEMO_MODE=true` (sin `RECORD_DEMO`). El backend responde con las grabaciones sin llamar a la API.

## Regenerar la partida de demo

Si cambia el balance o el mapa:

```bash
cd frontend && WRITE_DEMO_SAVE=1 npx vitest run src/demo
```

El test normal (`npm test`) comprueba que `src/demo/demo-save.json` sigue siendo válido (Ciutat petita, ≥ 500 habitantes, 6 protagonistas, terraza colocable en la plaza, dimarts 9 de maig con la Festa Major en 2 días).
