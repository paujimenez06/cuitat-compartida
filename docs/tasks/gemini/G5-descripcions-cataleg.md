# G5 — Descripciones del catálogo (textos)

**Archivo:** crea `frontend/src/config/catalog-descriptions.json` (nuevo). No toques ningún otro archivo.

## Qué hay que hacer
Un objeto JSON con una entrada por **cada `id` de `frontend/src/config/catalog.json`** (28) y por cada `id` de `frontend/src/config/monuments.json` (5). Cada valor tiene dos campos:

```json
{
  "streetlight": {
    "text": "Il·lumina el carrer de nit i fa que tornar a casa sigui més tranquil.",
    "tradeoff": "Massa llum a prop de les finestres pot molestar."
  }
}
```

- `text`: 1 frase, qué aporta (máx. ~90 caracteres).
- `tradeoff`: 1 frase, qué hay que vigilar (todo tiene algún coste o efecto secundario; máx. ~80 caracteres). Para calles y zonas también.
- Mira los `effects` de cada elemento en el catálogo para que el texto coincida con lo que hace el juego (capa, signo y franja).

## Reglas
Catalán natural, frases cortas para móvil. Sin estereotipos: ningún colectivo es "el problema". Comprueba que el JSON es válido (ver `README.md`) y que están las 33 claves.

## Informe
*(Rellenar al terminar.)*
