# Entrega a Devpost: HackEPS 2026

- **Pàgina:** https://hackeps2026.devpost.com/
- **Termini:** **29 Nov 2026 @ 11:00am GMT+1**.
- **Passos:**
  1. Cada membre de l'equip fa «Join hackathon».
  2. Un membre crea el projecte a «My projects»: https://devpost.com/submit-to/32160-hackeps2026/manage/submissions
  3. Convida la resta de l'equip al projecte.
- **Premi a triar:** **Premi La Paeria - Ajuntament de Lleida** (repte «Convivència en joc»). També **Premi Universitat de Lleida**.

## Camps (copiar i enganxar)

**Nom del projecte:** Ciutat Compartida

**Elevator pitch (≤ 200 caràcters):**
Un city builder sobre la Lleida real on fer créixer la ciutat no n'hi ha prou: cada decisió agrada a uns veïns i en molesta d'altres, i el joc t'ho fa veure.

**Enllaços:**
- **Prova-ho:** https://ciutat-compartida-lleida.web.app/demo
- **Maqueta 3D:** https://ciutat-compartida-lleida.web.app/maqueta
- **Partida nova:** https://ciutat-compartida-lleida.web.app/nova
- **Codi:** https://github.com/paujimenez06/cuitat-compartida

**Built with:** typescript, three.js, vite, python, fastapi, pydantic, claude, anthropic, openstreetmap, catastro, ign, firebase-hosting, vitest, playwright

### Inspiració
La convivència no es veu als mapes. Una terrassa nova és vida per al bar d'en Jordi i insomni per a la Montse. Volíem un joc on l'alcaldia de Lleida no pogués contentar tothom i on el jugador veiés, abans de decidir, qui hi guanya i qui hi perd.

### Què fa
- **Construir:** comences amb un poble al peu de la Seu Vella, al costat del Segre. Traces carrers, pintes zones residencials, comercials i de treball, i hi poses serveis i mobiliari.
- **Veïns:** vuit col·lectius (joves, gent gran, famílies, comerciants, dones de nit, mobilitat reduïda, nouvinguts i estudiants) i protagonistes amb nom, rutina i memòria. Reaccionen a les decisions amb IA en català i sense estereotips.
- **Previsió:** abans de construir, el joc mostra qui hi guanya i qui hi perd (▲▼).
- **«Veure la ciutat com…»:** el mapa amb els ulls de cada col·lectiu. La mateixa plaça surt verda per als joves i vermella per a la gent gran.
- **Conflictes i assemblees:** els conflictes neixen del que construeixes. Es resolen amb decisions o en assemblees on els veïns negocien amb tu.
- **Lleida:** la boira, Lo Marraco, l'Aplec del Caragol, la Festa Major i el diari El Pregó de Ponent.
- **La Lleida real:**
  - **Maqueta 3D:** relleu LiDAR de l'IGN, els 47.363 edificis del Cadastre i tots els carrers d'OpenStreetMap amb el seu nom, amb la Seu Vella modelada a mà.
  - **Demo:** tota la ciutat convertida a la quadrícula del joc.

### Com l'hem fet
- **Frontend:** TypeScript i Three.js amb geometria procedural, sense assets.
- **Motor:** pur (economia, capes de soroll, llum, neteja, accessibilitat i trànsit, satisfacció per col·lectiu, valor del sòl i lloguers), separat del render i amb més de 400 proves.
- **Backend:** FastAPI amb Claude per a les reaccions, el director de conflictes i les assemblees en streaming. Totes les respostes es validen amb JSON i el motor limita els efectes. Hi ha respostes de respaldo si no hi ha connexió.
- **Lleida real:** scripts en Node que descarreguen i converteixen les dades de l'IGN, el Cadastre i OSM.

### Reptes
- Que la IA no decidís mai els números: només proposa efectes acotats, i el motor els valida i els aplica.
- Encaixar la Lleida real (carrers corbs, relleu) en un joc de quadrícula sense perdre-la.
- Mantenir-ho fluid amb milers d'edificis.

### Del que estem orgullosos
- La previsió ▲▼ i «Veure la ciutat com…» fan visible la convivència.
- Ningú no és «el problema»: cap col·lectiu ni cap barri real no queda etiquetat.
- La Seu Vella i tota Lleida reconstruïdes amb dades obertes.

### Què hem après
Que dissenyar per a la convivència vol dir mostrar els compromisos, no amagar-los.

### Què ve ara
- Serveis amb capacitat.
- Pressupost per departaments.
- Comprar barris reals.
- Connexions amb l'A-2 i l'estació.
- Reconstruir la Lleida real seguint el seu traçat.

Detalls a `docs/AUDITORIA-GAME-DESIGN.md`.
