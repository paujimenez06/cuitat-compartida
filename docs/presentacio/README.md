# Presentació: eines de l'equip

Tot això només s'activa per URL. El joc normal no canvia i sempre comença al mapa clàssic.

| URL (`npm run dev` a `frontend/`) | Què obre |
|---|---|
| `/?presenta` | El joc amb el **panell del presentador** (🎤, a la dreta). |
| `/?tutorial` | El joc amb el **tutorial de presentació** obert (13 passos). |
| `/?demo&presenta` | La partida de demo del jurat (Ciutat petita) + el panell. |
| `/?demo&presenta&tutorial` | El mateix, començant pel tutorial. |
| `/?lleida` | Demo privada: la Lleida real sencera, amb el panell (es mostra amb 🎤 o la tecla P). |
| `/?lleida=poble` | La Lleida real començant pel poble. |
| `/lleida.html` | La maqueta 3D de la Lleida real, amb recorregut guiat. |

## Tecles del presentador

| Tecla | Acció |
|---|---|
| **P** | Mostrar o amagar el panell |
| **U** | Obrir o tancar el tutorial |
| **B** | 🌫️ Boira: la posa i, si ja hi és, la treu |
| **M** | 🐉 Lo Marraco. Si no hi ha prou queixes, la primera vegada en fa aparèixer, i surt el botó vermell. La segona vegada hi passa el drac. |
| **C** | 🐌 Aplec del Caragol: +500 turistes, +3.000 € i la decisió |
| **I** | ❤️ «Lleida t'estima» (la pantalla final) |
| **N** | 📰 El Pregó de Ponent amb la portada del moment |
| **O** | 🍂 Canviar d'estació: primavera → estiu → tardor → hivern → calendari |

Dins del tutorial: **→**, **AvPàg**, **Retorn** o **Espai** per avançar; **←** o **RePàg** per tornar; **Esc** per tancar. Un comandament de presentacions funciona tal qual, perquè envia AvPàg i RePàg.

Les tecles no fan res mentre s'escriu (per exemple, al xat de l'assemblea). Tampoc trepitgen les del joc: WASD, Q/E, R/F, T/G, H, L, Espai, 1/2/3 i Ctrl+Z.

> «Lleida t'estima» mostra els números reals de la partida (convivència, civisme, benestar). En una partida normal només surt quan la convivència arriba al 90 %. Si el dispareu abans, els números seran més baixos.

## Guió suggerit (5 min)

1. `/?demo&presenta&tutorial`: passeu el tutorial (≈ 2 min, uns 10 s per pas). Al pas «Molt de Lleida», premeu els botons de prova davant del públic.
2. Tanqueu el tutorial (Esc) i seguiu el guió de `docs/DEMO.md` (terrassa → nit → assemblea → festa → balanç).
3. Per acabar: **B** (boira) → **M**, **M** (Marraco) → **I** (Lleida t'estima).
4. Si hi ha temps: obriu `/lleida.html` o `/?lleida` i mostreu la Lleida real.

## Vídeo

Prompts, plans, veu en off i música: [VIDEO-PROMPT.md](VIDEO-PROMPT.md).

## On és el codi

- `frontend/src/presenter/`:
  - `script.ts`: els passos del tutorial, les tecles i les incidències de demo (sense DOM).
  - `index.ts`: el panell i el tutorial.
  - `presenter.test.ts`: les proves.
- `frontend/src/lleida/index.ts`: `demo`, les accions que criden el panell. Fan servir les mateixes regles i finestres que en una partida normal.
