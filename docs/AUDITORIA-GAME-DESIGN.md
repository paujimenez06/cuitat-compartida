# Auditoria de game design i arquitectura: Ciutat Compartida vs *Cities: Skylines*

> Revisió del codi a la branca `task/lleida-real` (29/11/2026). Mesures fetes al navegador sobre la ciutat real sencera (`?presenta`):
> - mapa de 128 × 96 caselles;
> - 1.724 edificis, 3.602 trams de carrer i 17.647 habitants.

## Resum

**Punt fort:** la capa social és millor que la de qualsevol city builder comercial, i és el que fa que aquest joc sigui diferent. La componen:
- vuit col·lectius;
- protagonistes amb memòria;
- «Veure la ciutat com…»;
- previsió ▲▼ abans de decidir;
- conflictes i assemblees amb IA acotada;
- valor del sòl, lloguers i desplaçaments.

**Punt feble:** el nucli de city builder és prim:
- un sol recurs (diners);
- cap xarxa d'infraestructura;
- el trànsit no té conseqüències;
- el mapa és pla i tancat;
- les fites s'acaben als 2.000 habitants.

**Arquitectura:** és sòlida (motor pur, bus d'esdeveniments, llavor determinista, 418 proves), però tot es recalcula sencer. Al mapa real això ja es nota: 2,7 s per recalcular el trànsit i 0,4 s per cada previsió.

---

## 1. Estat actual i bucle de joc

### Sistemes programats

| Sistema | On és | Com funciona avui |
|---|---|---|
| Quadrícula i construcció | `engine/grid.ts`, `config/catalog.json` | Carrers rectes (carrer, avinguda, vianants), carril bici, ponts, 35 elements i 5 monuments. |
| Zonificació R/C/T | `sim/zones.ts`, `sim/demand.ts`, `sim/growth.ts` | Es pinta a ≤ 2 caselles d'un carrer. La demanda va de 0 a 100. Cada 4 s de joc surten fins a 3 edificis per zona. Només l'habitatge es densifica (satisfacció > 70 durant un dia, valor del sòl, servei a prop i lloguer assequible) i només l'habitatge s'abandona. |
| Economia | `engine/economy.ts`, `engine/land.ts`, `balance.json` | Ingressos per resident, comerç i lloc de feina, multiplicats per la felicitat. Manteniment de carrers, elements i bus. Cost de serveis per resident a partir de 100 habitants. Impostos del 0 al 25 %, que mouen la demanda i la felicitat. |
| Capes | `engine/layers.ts` | Sis capes per franja horària (soroll, llum, activitat, neteja, accessibilitat i trànsit), més valor del sòl i riquesa. Les fonts són radials. |
| Satisfacció | `engine/satisfaction.ts`, `engine/happiness.ts` | Vuit col·lectius amb pesos per necessitat. Barreja casa i ruta (0,6/0,4). Protagonistes amb modificador ±15, suavitzat en temps de joc i 9 indicadors. |
| Trànsit | `sim/traffic.ts`, `sim/routes.ts`, `sim/roads.ts` | Viatges agregats per edifici i col·lectiu, rutes per BFS i tria de mode (a peu, bus, bici, cotxe). Dona un índex de càrrega. Les cues (`jamCells`) només surten com a marcadors. |
| Convivència | `civic/`, `ai/` | Incidències, peticions amb firmes, protestes, director de conflictes (guionitzat + IA), assemblees en streaming, 11 polítiques amb horari i el balanç del mandat. |
| Lleida | `lleida/`, `engine/calendar.ts` | Estacions, boira, Lo Marraco, Aplec, diari, Festa Major i preparatius. |
| Progressió | `config/milestones.json`, `app/missions.ts` | 5 fites (50 / 200 / 500 / 1.000 / 2.000 habitants) i 13 missions. |
| Mapa | `config/map.json`, `config/map-real.json` | Clàssic de 96 × 72 fet a mà. Real de 128 × 96 generat des d'OSM, Cadastre i IGN (20 m per casella), amb la maqueta 3D al voltant. |

### El bucle i com respon

> carrer → zona → creixen edificis → població → diners i desbloquejos → les teves capes generen conflictes → decideixes o convoques assemblea → felicitat → es densifica o s'abandona

- **És divertit?** Les decisions socials ho són, i molt:
  - la previsió ▲▼ i els mapes per col·lectiu fan que cada terrassa o farola sigui un dilema;
  - els veïns amb memòria fan que les decisions pesin.

  La part de construcció, en canvi, no té fricció. Un cop el saldo és positiu, els diners s'acumulen (la ciutat real va a +12.000 €/min), i no hi ha cap limitació d'espai, de xarxes ni de recursos que obligui a planificar.
- **És equilibrat?** La demanda gairebé mai limita:
  - a la ciutat real, el comerç està a 100 i el treball a 85 de manera constant, perquè la fórmula «1 botiga per cada 25 residents» es satura;
  - el comerç i la indústria no es poden abandonar, així que una mala planificació comercial no té cost.
- **És escalable?** No gaire:
  - les fites s'acaben als 2.000 habitants: a partir d'aquí no hi ha objectius de creixement i la ciutat real ja comença «màxim»;
  - el temps de càlcul creix amb la ciutat (vegeu la taula següent).

### Colls d'ampolla al codi (mesurats al mapa real)

| Operació | Temps | Efecte |
|---|---|---|
| `computeTraffic` sense memòria cau | **2.696 ms** | El joc es congela uns segons cada cop que canvia un carrer. La prova del projecte en mesura 50 ms amb 150 edificis. |
| `forecastBuild` (previsió ▲▼) | **418 ms** | Fa `structuredClone` de tot l'estat i ho recalcula tot. L'arrossegament de la previsió va a batzegades. |
| `computeTargets` / `perspectiveHeatmap` | 51 / 50 ms | Al límit per a cada clic. |
| `computeLayers` | 3 ms | Bé. |

Altres problemes d'arquitectura:
- **Temporitzadors no desats:** els de creixement i densificació viuen en un `WeakMap` (`sim/growth.ts`) i no es desen. En carregar una partida es perd el progrés de densificació (consta a `CONTRACT_REQUESTS.md`).
- **Constants escampades:** n'hi ha a `sim/constants.ts`, `civic/constants.ts` i `RESIDENT_SHARES` a `engine/population.ts`, en lloc de ser totes a `balance.json`. Equilibrar el joc vol tocar codi.
- **Mida d'edifici única:** tots els edificis ocupen 1 casella i el creixement sempre va del centre cap enfora, en ordre determinista. Les ciutats queden previsibles i uniformes.

### Mecàniques que poden avorrir o frustrar

1. **Els diners infinits** treuen tensió a partir de la «Vila».
2. **Les cues** es veuen però no costen res: no hi ha cap motiu per arreglar el trànsit.
3. **Els serveis** no tenen capacitat: una escola serveix infinits alumnes i un CAP infinits pacients.
4. **Mapa pla i tancat:** els turons només diuen «no», i no hi ha territori nou per conquerir.
5. **Final abrupte:** la fita «Capital» arriba aviat i no hi ha res després.

---

## 2. Sistemes de *Cities: Skylines* que encaixen

**Criteri:** el motor és pur, treballa sobre la quadrícula i té el bus d'esdeveniments. Tot el que es pugui expressar com a capa, cerca a la xarxa de carrers o regla sobre l'estat hi encaixa sense refer l'arquitectura.

### Fase 1: dies, reaprofitant el que hi ha

| Sistema | Encaix |
|---|---|
| **Serveis amb capacitat i cobertura** (escola, CAP, mercat, centre cívic) | `populationByGroup` ja diu quanta gent viu a cada casella. Sumar la demanda dins del radi del servei i comparar-la amb la capacitat del catàleg és un bucle. Es converteix en una necessitat més a `needsFromLayers`. |
| **Pressupost per departament** (enllumenat, neteja, parcs, transport, serveis) | Un multiplicador del 50 al 150 % sobre el manteniment (`economy.ts`) i sobre el `delta` i el radi dels efectes (`layers.ts`). Es desa a `GameState.budget`. |
| **Polítiques de districte** | Les polítiques ja tenen `scope` per caselles i els districtes ja existeixen a `MapData`: només cal un abast de tipus `district`. |
| **Cicle de vida del comerç i la indústria** | `growth.ts` ja té l'abandonament i la recuperació per a l'habitatge. Cal estendre'ls a C i T: sense clients a l'abast (C) o sense treballadors (T), baixa l'ocupació i al final es tanca. |

### Fase 2: setmanes

| Sistema | Encaix |
|---|---|
| **Aigua, clavegueram i electricitat** | Sense dibuixar canonades: les xarxes segueixen els carrers. Es fa un *flood fill* amb `RoadNetwork` des de cada planta (potabilitzadora al Segre, depuradora, subestació o solar). Les plantes tenen capacitat. Un edifici sense servei no es densifica i acaba abandonat. |
| **Trànsit amb conseqüències** | Si el temps de viatge supera un llindar o no hi ha camí, el viatge «fracassa»: baixa l'ocupació dels llocs de feina i la felicitat de mobilitat. Es fa servir `stats` i `congestion` de `traffic.ts`. |
| **Escombraries** | Cada edifici genera residus i la neteja ja és una capa. Calen deixalleries amb capacitat i camions que segueixen rutes de `findPath`. |
| **Connexions externes** | Caselles d'entrada a la vora del mapa (A-2, N-II, estació). Fan arribar treballadors de fora quan la demanda de treball és alta, turistes cap als monuments i mercaderies per a la indústria. |

### Fase 3: complexa

| Sistema | Encaix |
|---|---|
| **Zones de baixa i alta densitat i especialitzacions** (agroalimentària, logística, turística, oficines) | Nous valors de `ZoneType` o un camp `specialty`. Afecta el contracte de `core/` (cal demanar-ho a l'integrador). |
| **Transport públic per capes** (bus amb capacitat, tram, rodalies) | `bus.ts` ja fa línies circulars: cal capacitat i freqüència i un segon tipus de via. |
| **Districtes creats pel jugador**, amb pressupost i polítiques propis | Districtes dinàmics a `GameState` en lloc de fixos a `MapData`. |
| **Riscos naturals** (riuada del Segre, onada de calor) | Necessita alçada per casella (vegeu el bloc 3). La boira ja és el patró d'esdeveniment. |

---

## 3. El mapa

### Com és ara

- **Mapa clàssic** (`map.json`): 96 × 72 fet a mà, amb quatre tipus de terreny (6.149 d'herba, 307 d'aigua, 198 de turó i 156 de parc). El riu és una corba decorativa (`riverPath`) i els districtes són llistes fixes de caselles. El render és un pla amb textura pintada i monuments low-poly.
- **Mapa real** (`map-real.json`, `scripts/lleida-real/build-game-map.mjs`):
  - 128 × 96 caselles de 20 m, girat 45°;
  - els turons es detecten per prominència;
  - el Segre és la franja a menys de 34 m de la línia del riu;
  - té 18 barris reals.

  La maqueta 3D és només decorat: el tauler continua sent pla.

### Propostes

**Topografia que juga.** Afegir `heights: Int8Array` a `MapData` amb nivells de 2 m, generats des del MDT que ja tenim (`terrain.bin`):
- **Pendent:** les avingudes no poden superar-ne un de màxim i construir en pendent costa més (terrasses).
- **Vistes:** una casella alta amb vista a la Seu o al Segre suma valor del sòl a `land.ts`.
- **Risc de riuada:** les caselles baixes al costat del riu tenen risc d'inundació.
- **Render:** `elevation.ts` ja sap fer rampes per als ponts; cal generalitzar-ho a l'alçada de cada casella.

**Recursos propis de Lleida.** Res de petroli; recursos versemblants, extrets d'OSM (`landuse=orchard/farmland`, `waterway=canal`):
- **Terra fèrtil (l'horta):** la indústria agroalimentària hi rendeix el doble, però construir-hi té un cost de convivència (pagesos i famílies).
- **Aigua (Segre, canals de Pinyana i Seròs):** les plantes d'aigua s'hi han de posar al costat.
- **Àrids de la ribera:** la construcció hi surt més barata, però amb soroll.
- **Sol de Ponent:** les plaques solars donen més energia a l'estiu.

**Connexions externes reals.** Les tenim a les dades: A-2, N-II, LL-11, C-13, l'estació Lleida-Pirineus, l'aeroport d'Alguaire i el Canal. Es pot guardar `MapData.connections[]` amb `{ cell, kind: 'autovia'|'tren'|'canal', capacity }`. Cada connexió genera fluxos:
- **A-2:** mercaderies i treballadors.
- **Estació:** turistes i estudiants.
- **Canal:** aigua.

**Expansió per barris.** El mapa real ja té 18 barris amb nom:
- **Compra:** cada barri es compra (fita + diners). Cappont només és accessible quan tens un pont i Gardeny quan tens una avinguda que hi pugi.
- **Fora del tauler:** els barris no comprats es veuen com la Lleida real «fantasma».
- **Motor:** `state.ownedDistricts`, i `canPlaceRoad` i `canZoneCell` comproven la propietat.

**Varietat visual.** Les estacions ja tenen paletes. Calen tres textures de sòl per zona (horta, secà, ribera de la Mitjana), arbres segons el tipus de zona i blocs del Cadastre com a decorat a la vora. A partir de 128 × 96, el render ha de treballar per blocs: la maqueta real ja ho fa amb blocs de 700 m i el joc ho pot copiar.

---

## 4. Full de ruta: 7 propostes per començar ja

> **Requisit tècnic previ (1–2 dies).** Sense això, cap de les propostes no escala.
> - **Trànsit en un Web Worker:** `sim/` és pur i sense DOM, així que hi entra tal qual. El càlcul de 2,7 s deixa de congelar la pantalla.
> - **Previsió incremental:** recalcular només el radi afectat en lloc de fer `structuredClone` de tot l'estat.
> - **Desar els temporitzadors de `growth.ts`** a `GameState`.
> - **Constants a `balance.json`.**

### P1. Memòria urbana: reconstruir la Lleida real

1. **Què és:** al mapa real, el traçat dels carrers reals (que ja tenim a `map-real-city.json`) es veu com un fantasma traslluït sobre el terreny.
   - Construir sobre el traçat històric dona un bonus d'identitat: valor del sòl +10 i els veïns grans més contents.
   - Hi ha missions com «Recupera el Carrer Major» o «Obre la Rambla Ferran».
2. **Per què millora el joc:** dona objectius amb sentit local a la fase mitjana. Ensenya la ciutat real sense obligar a copiar-la: es pot desviar, però costa identitat. A la presentació és un ganxo molt fort.
3. **Com implementar-ho:**
   - **Render:** nova capa d'`InstanceBatch` a `ThreeView` amb plans translúcids a les caselles de `map-real-city.json`.
   - **Motor:** una font més a `land.ts`, `sources.historic`, igual que `park` o `landmark`.
   - **Missions:** entrades noves a `missions.json`, comprovades a `app/missions.ts` contra els trams del traçat.

### P2. Serveis amb capacitat i cobertura

1. **Què és:**
   - Cada servei té capacitat: escola 120 alumnes, CAP 1.500 pacients, mercat 400 clients al dia.
   - Un panell «Cobertura» mostra el percentatge de cada col·lectiu ben atès.
   - Si un servei se satura, la seva capa perd força i surt una petició veïnal.
2. **Per què millora el joc:** és el bucle clàssic de *Cities: Skylines* de créixer → saturar → ampliar, i trenca el «construeix-ne un i ja està». A més, connecta amb la convivència: qui es queda sense plaça escolar?
3. **Com implementar-ho:**
   - **Catàleg:** camp `capacity` a `CatalogItem` (demanda de contracte a `CONTRACT_REQUESTS.md`).
   - **Funció nova:** `engine/coverage.ts`, `computeCoverage(map, state)`. Reparteix les persones de `populationByGroup` entre els serveis del seu radi i retorna l'ocupació de cada servei.
   - **Satisfacció:** `satisfaction.ts` l'afegeix com a necessitat «serveis».
   - **Peticions:** `civic/petitions.ts` crea una petició quan l'ocupació supera el 110 %.

### P3. Pressupost per departaments

1. **Què és:** cinc sliders del 50 al 150 %: enllumenat, neteja, parcs i verd, transport i serveis socials. Cada un escala el manteniment i la força de les capes.
2. **Per què millora el joc:** torna la tensió econòmica que es perd amb els diners infinits. Cada col·lectiu prioritza un departament diferent, així que també és una decisió de convivència, i té previsió ▲▼.
3. **Com implementar-ho:**
   - **Estat:** `GameState.budget: Record<Department, number>`.
   - **Economia:** `getEconomy` multiplica el manteniment de cada element segons la seva categoria.
   - **Capes:** `computeLayers` multiplica el `delta` dels efectes.
   - **Previsió:** fa servir `forecastBuild` amb una acció nova `{ kind: 'setBudget' }`.
   - **Interfície:** dins del panell d'impostos que ja hi ha (`game-finances`).

### P4. Aigua i llum pels carrers

1. **Què és:**
   - **Plantes:** potabilitzadora (al costat d'aigua), depuradora i subestació, amb capacitat.
   - **Repartiment:** el servei arriba pels carrers connectats, sense dibuixar canonades.
   - **Edificis sense servei:** surt una icona 💧 o ⚡, no pugen de nivell i, al cap de dos dies, s'abandonen.
2. **Per què millora el joc:** és la planificació d'infraestructura que avui falta. Obliga a pensar on va cada planta (la depuradora fa olor: soroll i neteja per als veïns) i crea un dilema de convivència molt clar.
3. **Com implementar-ho:**
   - **Catàleg:** elements nous `water_plant`, `sewage_plant` i `substation`.
   - **Funció nova:** `sim/utilities.ts`, `computeUtilities(map, state, network)`. És un BFS sobre `RoadNetwork` (`routes.ts`) des de cada planta, que reparteix la capacitat per distància.
   - **Creixement:** `levelUpNeeds` i l'abandonament de `growth.ts` hi afegeixen la condició.
   - **Render:** les icones van per `setMarkers('utilities', …)`, que ja existeix.

### P5. Trànsit que importa

1. **Què és:**
   - **Viatges fallits:** si un viatge a la feina dura més de 90 s de joc o no té camí, fracassa.
   - **Ocupació:** els llocs de feina amb molts viatges fallits baixen d'ocupació i, per tant, d'ingressos.
   - **Cues:** les que mostra `jamCells` passen a tenir un cost diari visible.
   - **Solucions:** les rotondes, els semàfors, el bus i el carril bici que ja hi ha arreglen el problema de veritat.
2. **Per què millora el joc:** les eines de trànsit que ja existeixen passen a tenir sentit, i neix el trencaclosques de *Cities: Skylines* de manera natural.
3. **Com implementar-ho:**
   - **Trànsit:** `computeTraffic` ja calcula temps i camins per viatge. Ha de retornar `failedTrips` per edifici de destí.
   - **Creixement:** `growth.ts` ajusta `occupancy` amb aquesta dada.
   - **Worker:** primer cal moure el càlcul a un Web Worker (requisit previ).

### P6. Portes de la ciutat: A-2, estació i turisme de la Seu

1. **Què és:**
   - **Entrades:** a la vora del mapa real hi ha les vies reals (A-2, N-II, LL-11) i l'estació. Si hi connectes un carrer, arriben treballadors de fora i mercaderies.
   - **Turisme:** la Seu Vella i els monuments atreuen turistes en funció de l'accés i dels serveis, i porten ingressos al comerç.
   - **Cost:** més trànsit i soroll per als veïns.
2. **Per què millora el joc:** la ciutat ja no és una illa, la demanda de treball té una sortida, i el turisme crea el conflicte local clàssic entre comerç i veïns del centre històric.
3. **Com implementar-ho:**
   - **Generador:** `build-game-map.mjs` ja coneix les referències de carretera d'OSM. Ha d'emetre `connections[]` a `map-real.json`.
   - **Trànsit:** `traffic.ts` afegeix viatges amb origen a la connexió.
   - **Turistes:** fan servir el multiplicador de visitants de `calendar.ts`, que ja existeix per a les festes.

### P7. Comprar barris i fites fins a 25.000 habitants

1. **Què és:**
   - **Barris:** cada un dels 18 barris reals és una parcel·la que es compra. Comences amb el Centre Històric i tens:
     - Cappont darrere del pont;
     - Gardeny, que demana una avinguda que hi pugi;
     - el Polígon el Segre, que demana la connexió A-2 (P6).
   - **Fites noves:** Ciutat mitjana (5.000), Ciutat gran (12.000), Capital de Ponent (25.000).
2. **Per què millora el joc:** dona un objectiu a llarg termini i control del ritme, i explica la història real de com va créixer Lleida. També resol el «final abrupte».
3. **Com implementar-ho:**
   - **Estat:** `state.ownedDistricts`.
   - **Regles:** `canPlaceRoad` i `canZoneCell` (`engine/grid.ts`, `sim/zones.ts`) comproven el districte de la casella. Els districtes ja són a `map.districts`.
   - **Render:** pinta els barris no comprats grisos amb un preu (un `setMarkers` per districte).
   - **Fites:** entrades noves a `milestones.json`, amb desbloquejos (P2–P6) i protagonistes nous.

---

## Ordre recomanat

1. **Requisit tècnic** (worker de trànsit, previsió incremental, desar temporitzadors).
2. **P3 i P2:** tensió econòmica i saturació, amb poc codi.
3. **P1:** l'element diferencial del projecte, sobre el mapa real.
4. **P7:** dona estructura a llarg termini.
5. **P5 i P6:** el trànsit i les portes de la ciutat.
6. **P4:** la més gran.
