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
- Revisats i ampliats tots 6 conflictes a `frontend/src/config/scripted-conflicts.json` sense modificar cap `id`, `cell`, `protagonistIds`, `groupIds`, `severity`, `cost`, `action` ni l'ordre/text de les opcions d'assemblea i de no fer res.
- Canvis principals:
  - Ampliades `night_noise` i `school_traffic` d'una sola frase a 2 frases clares amb les dues cares de cada situació i els col·lectius afectats.
  - Millorada la redacció i concreció de `blocked_sidewalk`, `dark_park`, `weekend_cleanup` i `pedestrian_access` perquè expliquin què passa, a qui afecta i mantinguin un to sense estereotips.
  - Polit el redactat de dues opcions (`dark_park` b: «Impulsar activitat al vespre i un punt lila»; `pedestrian_access` a: «Mantenir la zona de vianants amb parada accessible»).
- Validat el JSON amb `node -e "JSON.parse(require('fs').readFileSync('src/config/scripted-conflicts.json','utf8')); console.log('ok')"` → `ok`.
