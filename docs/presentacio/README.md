# Presentació: eines de l'equip

## Online (Firebase Hosting)

**https://ciutat-compartida-lleida.web.app**

| Enllaç | Què obre |
|---|---|
| [/demo](https://ciutat-compartida-lleida.web.app/demo) | Demo de tota Lleida amb el tutorial i el panell del presentador (`/?presenta&tutorial`). |
| [/lleida](https://ciutat-compartida-lleida.web.app/lleida) | La Lleida real sencera per jugar (`/?lleida`). |
| [/maqueta](https://ciutat-compartida-lleida.web.app/maqueta) | La maqueta 3D completa de Lleida (`/lleida.html`), amb recorregut guiat. |
| [/nova](https://ciutat-compartida-lleida.web.app/nova) | Partida nova de zero al mapa clàssic (`/?nova`, ignora la partida desada). |
| [/](https://ciutat-compartida-lleida.web.app/) | El joc normal (continua la partida desada, si n'hi ha). |

La IA en directe no està publicada: el backend Python no és a Firebase. Les reaccions, el director i les assemblees fan servir les respostes locals de respaldo, igual que sense connexió.

**Per tornar a publicar** (cal tenir la sessió de Firebase iniciada amb el compte del projecte `ciutat-compartida-lleida`), des de `frontend/`: `npm run deploy`.

Qualsevol persona que tingui l'enllaç hi pot entrar. Al joc no hi ha cap enllaç cap a la demo.

## En local

Tot això només s'activa per URL. El joc normal no canvia i sempre comença al mapa clàssic.

| URL (`npm run dev` a `frontend/`) | Què obre |
|---|---|
| `/?presenta` | **Mode presentació a la Lleida real**: la ciutat sencera i el **panell del presentador** (🎤, a dalt a la dreta). Sempre comença de zero, sense carregar cap partida desada. |
| `/?presenta&tutorial` | El mateix, començant pel **tutorial de presentació** (13 passos). |
| `/?tutorial` | La Lleida real amb el tutorial obert (el panell queda com a botó 🎤). |
| `/?demo&presenta` | La partida de demo del jurat al mapa clàssic (Ciutat petita) + el panell. |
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

1. `/?presenta&tutorial`: passeu el tutorial (≈ 2 min, uns 10 s per pas). Al pas «Molt de Lleida», premeu els botons de prova davant del públic. El tutorial s'aparta perquè es pugui fer servir la finestra que s'obre (la boira, l'Aplec…); per tornar-hi, cliqueu la píndola «🎓 Tornar al tutorial» o premeu AvPàg.
2. Tanqueu el tutorial (Esc) i jugueu una mica a la ciutat. Si voleu el guió de `docs/DEMO.md` (terrassa → nit → assemblea → festa → balanç), feu-lo a `/?demo&presenta`, perquè els seus botons estan pensats per a la partida de demo del mapa clàssic.
3. Per acabar: **B** (boira) → **M**, **M** (Marraco) → **I** (Lleida t'estima).
4. Si hi ha temps: obriu `/lleida.html` i feu el recorregut guiat per la maqueta 3D.

La maqueta real triga uns 10 s a carregar. Obriu la pàgina abans de començar a parlar.

## Vídeo

Prompts, plans, veu en off i música: [VIDEO-PROMPT.md](VIDEO-PROMPT.md).

## On és el codi

- `frontend/src/presenter/`:
  - `script.ts`: els passos del tutorial, les tecles i les incidències de demo (sense DOM).
  - `index.ts`: el panell i el tutorial.
  - `presenter.test.ts`: les proves.
- `frontend/src/lleida/index.ts`: `demo`, les accions que criden el panell. Fan servir les mateixes regles i finestres que en una partida normal.
