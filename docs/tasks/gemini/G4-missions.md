# G4 — Misiones cortas (tutorial) (datos)

**Archivo:** crea `frontend/src/config/missions.json` (nuevo). No toques ningún otro archivo.

## Qué hay que hacer
Un array JSON con **8 misiones** cortas que enseñan a jugar, en orden. Cada misión es un objetivo pequeño que el motor comprobará solo.

```json
{
  "id": "first_street",
  "title": "Un carrer nou",
  "text": "Traça un carrer recte des del poble cap al sud. Les cases només creixen al costat d’un carrer.",
  "goal": { "kind": "buildRoad", "count": 6 },
  "reward": 300,
  "hint": "Tria Carrers › Carrer i arrossega el dit."
}
```

- `id`: en inglés, `snake_case`, único.
- `title`: 2–4 palabras. `text`: 1–2 frases (qué hacer y por qué importa). `hint`: 1 frase (dónde tocar).
- `reward`: euros entre 100 y 800.
- `goal.kind` solo puede ser uno de estos (con su campo):
  - `buildRoad` + `count` (casillas de calle nuevas)
  - `paintZone` + `zone` (`"residential"`, `"commercial"` o `"work"`) + `count` (casillas)
  - `placeItem` + `itemId` (un id de `catalog.json`: `streetlight`, `bench`, `bin`, `tree`, `small_park`, `bus_stop`, `ramp`, `terrace`, `playground`, `school`, `market`, `purple_point`, `civic_center`…)
  - `population` + `count` (habitantes)
  - `happiness` + `count` (felicidad general mínima, 0–100)
  - `resolveConflict` (sin más campos)
  - `openLayer` + `layer` (`"noise"`, `"light"`, `"cleanliness"`, `"landValue"`…)
  - `walk` (hacer una marxa exploratòria, sin más campos)

Orden sugerido: calle → zona residencial → zona comercial → un fanal o un banco → mirar una capa → resolver un conflicto → llegar a 300 habitantes → hacer una marxa exploratòria.

## Reglas
Catalán natural y cercano, frases cortas (se leen en el móvil). Sin estereotipos: ningún colectivo es "el problema", ningún barrio real es conflictivo. Comprueba que el JSON es válido (ver `README.md`).

## Informe
*(Rellenar al terminar.)*
