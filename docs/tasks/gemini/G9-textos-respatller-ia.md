# G9 — Textos de respaldo de la IA y glosario

**Archivos:** `backend/app/routes/fallbacks.py` (**solo los textos entre comillas** que lee el jugador), `backend/app/prompts/_glossary.md` y `frontend/src/config/events.json` (solo la corrección indicada). No cambies ids, enums, estructura ni lógica.

## Qué hacer
1. **`fallbacks.py`:** son las respuestas cuando la IA no está disponible. Ahora son genéricas ("Mirem com canvia el dia a dia i parlem-ne."). Hazlas más naturales y variadas, en catalán cercano y sin estereotipos, manteniendo el sentido (no prometen resultados ni dicen que un conflicto está resuelto). Si un texto se repite para todos los protagonistas, puedes ofrecer una pequeña lista de frases y elegir con `hash(p.id) % len(lista)` (eso sí puedes añadirlo).
2. **`_glossary.md`:** añade los términos nuevos del juego con su identificador: valor del sòl (`landValue`), riquesa (`wealth`: renda baixa / mitjana / alta), lloguer, impostos per zona, habitatge assequible (`habitatge_assequible`), limitar els lloguers (`limitar_lloguers`), ajuts al lloguer (`ajuts_lloguer`), Festa Major (`festa_major`), Aplec del Caragol (`aplec_del_caragol`), preparatius, monuments (Pont Vell, la Paeria, Mercat del Pla, Auditori Enric Granados, Castell de Gardeny, Seu Vella). Recuerda que **ningún barrio real** se presenta como pobre, ric o conflictiu.
3. **`events.json`:** en `aplec_punt_lila`, la descripción dice "Punt violeta"; el glosario dice que siempre es **punt lila**. Corrígelo.

## Cómo probar
```bash
cd backend && .venv/bin/pytest -q
```
(si no tienes `.venv`: `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`). Todo en verde. Valida `events.json` con Node como en G2.

## Informe
- Millorats els textos de `backend/app/routes/fallbacks.py` amb català natural, proper i sense estereotips, i afegides llistes de frases variades seleccionades per `hash(p.id) % len(...)` a `reactions`, `assembly` i `chronicle` sense prometre resolucions.
- Ampliat `backend/app/prompts/_glossary.md` amb `landValue`, `wealth` (renda baixa/mitjana/alta), `lloguer`, `impostos per zona`, polítiques d'habitatge, festes (`festa_major`, `aplec_del_caragol`, preparatius) i monuments, recordant que cap barri real es presenta com a pobre, ric ni conflictiu.
- Corregit «Punt violeta» → «Punt lila» a `aplec_punt_lila` dins `frontend/src/config/events.json` i validat el JSON (`ok`).
- Passats `.venv/bin/pytest -q` al backend i `npm run build` + `npm test` al frontend.
