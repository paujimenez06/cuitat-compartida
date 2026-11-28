# Demo para el jurado — guion y checklist

> Duración: **3–4 minutos**. Se proyecta desde el **portátil** (1280 × 720 o más).
> Todo funciona **sin conexión y sin clave**: si la IA no responde, el juego usa respuestas de respaldo y la demo sigue igual.

## Antes de empezar (10 min antes)

```bash
cd frontend && npm install && npm run dev
```

1. Abre **`http://localhost:5173/?demo`**. Carga siempre la misma partida: Lleida en **Ciutat petita (~520 habitantes)**, día 3 por la mañana, con Montse, Pau, Jordi, Laia, Josep y Amina. No toca la partida normal del navegador.
2. Abajo a la izquierda aparece el **panel de guion** (solo con `?demo`): `1 · Terrassa a la plaça`, `2 · Avançar fins a la nit`, `3 · Balanç del mandat`. Hacen lo mismo que los botones normales (con previsión ▲▼ y "Confirmar"); solo evitan apuntar con el ratón en directo.
3. **IA real (recomendado si hay clave y wifi):** en otra terminal
   ```bash
   cd backend && .venv/bin/uvicorn app.main:app --port 8000
   ```
   con `ANTHROPIC_API_KEY` en `backend/.env`. Sin backend, el juego usa el respaldo local sin errores visibles.
4. Recarga la página justo antes de salir a presentar (vuelve al estado inicial).

## Guion

| Tiempo | Qué haces | Qué dices | Requisito |
|---|---|---|---|
| 0:00 | Pantalla inicial con la ciudad | *"Sou l'alcaldia de Lleida. La ciutat creix… i no podeu contentar tothom."* | — |
| 0:20 | **Capes → Veure la ciutat com… → Gent gran**, y después **Joves** | La misma plaza: roja para la gente mayor, verde para los jóvenes. *"Una mateixa ciutat, mirades diferents."* | 2, 4 |
| 0:45 | **`1 · Terrassa a la plaça`** → mostrar la previsión antes de confirmar → **Confirmar** | Previsión: **Montse ▼ −2, Pau ▲, Jordi ▲**. *"El bar guanya clients; la Montse perd el descans."* Abrir la barra de **Felicitat** para el desglose por colectivo. | 3, 4 |
| 1:20 | **`2 · Avançar fins a la nit`** | Salta **"Soroll a la plaça de nit"**: lo ha creado lo que acabamos de construir. | 1 |
| 1:35 | **Convocar una assemblea veïnal** | Montse, Jordi y Pau exponen su postura (IA, uno a uno). | 5 |
| 2:00 | **Pedir una medida al jurado** y escribirla en "Proposa la teva mesura" | Los vecinos aceptan, negocian o rechazan. Resultado: consenso, mayoría o sin acuerdo, con ▲▼. | 3, 4, 5 |
| 2:45 | (Si da tiempo) Panel **Conflictes**: una **incidència cívica** (basura, patinetes…) → elegir *Sancionar* o *Educar* | Mismo problema, respuestas distintas, ganadores distintos. | 1, 4 |
| 3:10 | **`3 · Balanç del mandat`** | Radar sin puntuación única, decisiones con quién ganó y quién perdió. Leer: *"No hi ha resposta correcta. Conviure és decidir."* | 4 |

**Consejo para la asamblea:** una medida mixta (p. ej. *"Una hora de silenci a la plaça a partir de les 23 h i un espai per a joves al parc"*) suele llegar a **consenso**; una medida solo restrictiva (*"Limitar l'horari de la terrassa"*) suele acabar **sin acuerdo**. Las dos sirven: el mensaje es que convivir es negociar.

## Checklist del reto (PDF)

| Requisito | Dónde se ve |
|---|---|
| 1. Dos situaciones de convivencia | Ruido nocturno en la plaza + incidencia cívica (o segundo conflicto) |
| 2. Tres o más perfiles | Montse (gent gran), Jordi (comerciant), Pau (jove), Laia, Josep, Amina + 8 colectivos |
| 3. Decisiones del usuario | Terraza, asamblea con medida propia, respuesta a la incidencia |
| 4. Efectos distintos por perfil | Previsión ▲▼, desglose de felicidad, "Veure la ciutat com…", resultado de la asamblea, balance |
| 5. Uso real de IA | Reacciones, director de conflictos, interpretación de la medida libre, asamblea multiagente, crónica |

## Si algo falla

- **La IA tarda o falla:** el cliente corta a los 10 s y usa el respaldo; la asamblea sigue con posturas calculadas a partir de las necesidades de cada vecino.
- **El conflicto no salta:** abre el panel **Conflictes**; si no está, usa *Avançar fins a la nit* otra vez.
- **Algo se ve raro:** recarga `?demo` (siempre vuelve al mismo inicio).
- **Proyector lento:** botón **Alta → Baixa** (calidad gráfica).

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

El test normal (`npm test`) comprueba que `src/demo/demo-save.json` sigue siendo válido (Ciutat petita, ≥ 500 habitantes, 6 protagonistas, terraza colocable en la plaza).
