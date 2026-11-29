# Vídeo de presentació: Ciutat Compartida (60–75 s)

Tràiler per obrir la presentació. Les eines de vídeo amb IA (Sora, Veo, Runway, Kling…) generen clips de 5–10 s. La manera que dona millor resultat és aquesta:

1. Genera cada pla per separat amb el **prompt d'estil** + el **prompt del pla**. Els prompts són en anglès perquè els models hi responen millor. La veu en off és en català.
2. Els plans de **joc real** no els generis: grava'ls de la pantalla amb OBS, a 1920×1080 i 60 fps. Una IA no reprodueix bé la interfície del joc i el jurat ha de veure el joc de veritat. Per a cada pla s'indica quin URL obrir.
3. Munta-ho amb la veu, la música i els rètols (CapCut, DaVinci Resolve o Premiere).

> Abans de publicar-lo, revisa que cap pla generat imiti logotips o marques reals (ni l'escut de l'Ajuntament). La Seu Vella sí que hi pot sortir: és el monument, no una marca.

---

## Prompt d'estil (enganxa'l al davant de cada pla generat)

```text
Style: warm, hopeful civic-tech trailer. Stylised low-poly 3D diorama of a Mediterranean inland city,
soft tilt-shift miniature look, golden-hour light, gentle volumetric haze, pastel terracotta roofs, ochre
stone, olive and orchard greens, a calm river. Smooth slow camera moves (crane, dolly, orbit), no shaky
cam, no fast cuts. Clean composition with negative space for titles. No text, no logos, no watermarks,
no real brand signage. People are small, diverse, friendly stylised figures (all ages, wheelchair users,
families, students, shop owners), never caricatures. 16:9, 24 fps, cinematic, high detail.
```

## Plans

| # | Durada | Origen | Pla |
|---|---|---|---|
| 1 | 0:00–0:07 | IA | Obertura: la Seu Vella sobre el turó a l'alba |
| 2 | 0:07–0:14 | Gravació | La maqueta 3D de la Lleida real (`/lleida.html`, recorregut guiat) |
| 3 | 0:14–0:22 | IA | El poble petit que creix |
| 4 | 0:22–0:32 | Gravació | Construir al joc: carrers, zones, edificis que creixen |
| 5 | 0:32–0:42 | Gravació | Veïns amb nom: reaccions, capes i «Veure la ciutat com…» |
| 6 | 0:42–0:52 | Gravació | Conflicte i assemblea veïnal |
| 7 | 0:52–1:02 | Gravació + IA | Molt de Lleida: boira, Lo Marraco, Aplec del Caragol |
| 8 | 1:02–1:12 | IA + rètol | Final: «Lleida t'estima» |

### Pla 1 — La Seu Vella a l'alba (IA)

```text
Dawn over a hilltop Gothic cathedral with a tall octagonal bell tower and a cloister, standing on a
fortified hill above a quiet river plain, in the stylised low-poly diorama look. Mist lies over the river
and the orchards. The camera rises slowly from the river bank, revealing the cathedral against a peach
and lavender sky, then holds. Birds cross the frame. Calm, majestic, hopeful.
```

### Pla 2 — La Lleida real (gravació)

Obre `http://localhost:5173/lleida.html`, prem **H** per amagar el panell i **Espai** per al recorregut guiat. Grava la sortida des de la Seu Vella cap als barris. Rètol: «Lleida real: relleu, carrers i edificis».

### Pla 3 — El poble que creix (IA)

```text
Time-lapse of a tiny village at the foot of a hilltop cathedral, beside a river: a few houses, a small
square with a café terrace and trees. Straight streets draw themselves across farmland like ink lines,
and new homes, shops and small parks pop up gently along them in a playful build animation. The camera
orbits slowly while morning turns into afternoon. Miniature, cosy, optimistic.
```

### Pla 4 — Construir (gravació)

Obre `http://localhost:5173/?demo` (la partida de demo, Ciutat petita). Traça un carrer, pinta una zona residencial i posa una terrassa a la plaça. Mostra la previsió ▲▼ abans de confirmar.

### Pla 5 — Veïns i capes (gravació)

Toca el nom de la Montse i després el d'en Jordi. Després obre **Capes → Veure la ciutat com… → Gent gran** i a continuació **Joves**: la mateixa plaça surt vermella per als uns i verda per als altres.

### Pla 6 — Conflicte i assemblea (gravació)

Amb el panell del guió de `?demo`, prem «Avançar fins a la nit»: salta «Soroll a la plaça de nit». Convoca l'assemblea i grava els veïns parlant. Proposa una mesura mixta perquè hi hagi consens.

### Pla 7 — Molt de Lleida (gravació + IA)

Obre `http://localhost:5173/?presenta` (la Lleida real) i grava les reaccions en directe amb les tecles:
- **B**: entra la boira.
- **M** dues vegades: apareixen queixes i Lo Marraco hi passa.
- **C**: comença l'Aplec del Caragol.

Si vols un tall de transició generat, fes servir aquest:

```text
Thick winter tule fog rolls over a stylised miniature city by a river until only rooftops and street
lamps glow through it; then a friendly cartoon festival dragon made of papier-mâché, green and red,
parades through the streets and the fog parts behind it, revealing a lively square full of people and
snail-shaped festival decorations. Joyful, folkloric, no scary elements.
```

### Pla 8 — Final (IA + rètol)

```text
Golden evening over the same miniature riverside city, now grown and lively: the hilltop cathedral lit
warmly, lights coming on in windows, people of all ages sharing a square — elders on benches, kids
playing, a wheelchair user crossing a level street, shop owners closing up. The camera pulls back slowly
and high, the whole city glowing like a living model. Warm, emotional, hopeful ending.
```

Rètol final: **«Ciutat Compartida — Fer ciutat és fer comunitat»**. A sota, petit: «HackEPS 2026 · Repte Convivència en joc».

---

## Veu en off (català, to proper, ~140 paraules)

| Temps | Text |
|---|---|
| 0:00 | «Lleida. Una ciutat amb història… i amb molts veïns diferents.» |
| 0:08 | «A Ciutat Compartida en sou l'alcaldia, sobre la Lleida de veritat.» |
| 0:15 | «Comenceu amb un poble al peu de la Seu Vella. Traceu carrers, pinteu barris… i la ciutat creix.» |
| 0:23 | «Però créixer no ho és tot.» |
| 0:28 | «La Montse vol dormir. En Jordi vol que el bar vagi bé. Els joves volen un lloc on trobar-se.» |
| 0:35 | «Cada decisió agrada a uns i molesta a uns altres. I el joc t'ho ensenya.» |
| 0:43 | «Quan hi ha un conflicte, el podeu portar a l'assemblea: els veïns hi parlen, negocien i voten.» |
| 0:53 | «I és Lleida: la boira, Lo Marraco, l'Aplec del Caragol…» |
| 1:03 | «Perquè fer ciutat és, sobretot, fer comunitat.» |
| 1:08 | «Ciutat Compartida.» |

Per generar la veu amb IA (ElevenLabs o similar), demana: *«Catalan (central), warm, natural, mid-tempo, documentary narrator, slight smile in the voice, no exaggerated emphasis»*. Fes-ne la prova amb una persona de l'equip: sovint queda més autèntic gravar la veu vosaltres.

## Música

Fes servir una pista sense drets d'autor (biblioteca d'àudio de YouTube, Pixabay Music) o generada (Suno, Udio):

```text
Warm acoustic indie-folk instrumental, 92 BPM, ukulele and soft piano, light hand percussion, subtle
Mediterranean guitar, builds gently from 0:20, small lift at 0:50, warm resolving ending at 1:10.
Hopeful, community, no vocals.
```

## Prompt únic (per a eines que accepten prompts llargs i generen àudio, com Veo 3)

```text
A 60-second warm civic-tech trailer for "Ciutat Compartida", a city-building game set in Lleida.
Stylised low-poly 3D diorama, tilt-shift miniature look, golden-hour light, pastel terracotta and ochre,
calm river, slow cinematic crane and orbit moves, 16:9.
Scene 1: dawn over a fortified hill crowned by a Gothic cathedral with an octagonal bell tower, mist on
the river. Scene 2: a tiny village at the foot of the hill; straight streets draw themselves across
orchards and homes, shops and parks grow gently. Scene 3: small diverse stylised neighbours (elders,
kids, students, a wheelchair user, shop owners) share a square with a café terrace; little floating
up and down arrows show who gains and who loses from each change. Scene 4: neighbours gather in a
round town-hall assembly, talking calmly and raising hands. Scene 5: thick winter fog rolls in, then a
friendly papier-mâché festival dragon parades through and the fog clears over a festive square.
Scene 6: golden evening, the grown city glowing, the cathedral lit, the camera pulls back high.
Narration in Catalan, warm and natural: "A Ciutat Compartida en sou l'alcaldia. Cada decisió agrada a
uns i molesta a uns altres. Perquè fer ciutat és, sobretot, fer comunitat."
Gentle acoustic folk music. No on-screen text, no logos, no watermarks.
```

## Rètols (afegeix-los al muntatge, no al prompt)

- 0:08 · «La Lleida real: relleu LiDAR, 47.363 edificis del Cadastre, tots els carrers»
- 0:28 · «8 col·lectius · veïns amb memòria · IA en català»
- 0:43 · «Assemblees veïnals»
- 1:08 · «Ciutat Compartida — Fer ciutat és fer comunitat»
