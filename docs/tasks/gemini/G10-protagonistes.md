# G10 — Repaso de los protagonistas

**Archivo:** `frontend/src/config/protagonists.json`. **Solo** los campos de texto `personality` y los valores de `relationships`. No toques ids, nombres, edades, colectivos, casas, rutinas, necesidades ni nada más.

## Qué hacer
Los protagonistas alimentan a la IA (reacciones, asambleas, conflictos), así que su descripción marca cómo hablan.
- `personality`: 2–3 frases en catalán natural: qué hace, qué quiere del barrio, una contradicción o matiz (nadie es solo "el que se queja"), y cómo habla (más formal, más directo, con humor…). Que **cada uno suene distinto**.
- `relationships`: frases cortas y concretas sobre la relación con otro protagonista (aprecio, tensión por algo concreto, favor pendiente…). Coherentes en ambos sentidos.
- Sin estereotipos: ni joves "incívics", ni nouvinguts "problema", ni gent gran "queixosa". Ningún barrio real como conflictivo.
- Puedes conectar alguno con lo nuevo del juego (alquileres, fiestas, mercado, la ribera) si encaja con su perfil.

Valida el JSON con Node y luego `cd frontend && npm test`.

## Informe
*(Rellenar al terminar.)*
