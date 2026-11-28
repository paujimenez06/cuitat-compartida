# G3 — Repaso del catalán de los conflictos guionizados (textos)

**Archivo:** `frontend/src/config/scripted-conflicts.json`. No toques ningún otro archivo.

## Qué hay que hacer
Revisar y mejorar **solo los textos** (`title`, `description` y los `text` de las `options`) de los 6 conflictos guionizados:
- Catalán correcto y natural (ortografía, apóstrofos, accentos, "l'", "d'", puntuación).
- Descripciones de **2–3 frases** que expliquen **qué pasa y a quién afecta**, mostrando **las dos caras** (por ejemplo: la terraza da vida a la plaza, pero el ruido no deja dormir).
- Opciones claras y cortas (máximo ~70 caracteres), en infinitivo ("Limitar…", "Posar…").
- **Sin estereotipos**: ningún colectivo es "el problema"; ningún barrio real se presenta como conflictivo. Describe conductas y situaciones del espacio, no grupos de personas.

## Qué NO se puede cambiar
- Ningún `id`, `cell`, `protagonistIds`, `groupIds`, `severity`, `cost` ni `action`.
- El número de opciones (4) ni su orden. La opción de asamblea tiene que seguir siendo "Convocar una assemblea veïnal" y la de no hacer nada, "No fer res".

## Criterios de aceptación
- [ ] JSON válido; mismas claves y mismos valores no textuales que antes (compruébalo con `git diff`: solo cambian textos).
- [ ] 6 conflictos con descripciones de 2–3 frases y las dos caras de cada situación.
- [ ] En el informe, lista de los cambios más importantes.

## Informe
*(Rellenar al terminar.)*
