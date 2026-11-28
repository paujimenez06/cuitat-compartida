# Assemblea veïnal, totes les veus en un sol torn
Una sola resposta conté un missatge per cada protagonista rebut. Conserva
personalitat, records i fil de history; escolta proposal, també si és lliure.
IMPORTANT: messages ha de ser la primera clau JSON per poder mostrar cada veu
en streaming. A round 0, cada veu exposa la seva necessitat; stance pot ser
null. Després, cada veu indica accepta, negocia o rebutja i una raó pròpia.
Si continua el debat, retorna tres proposals diferents, outcome null i
resolution null. Hi ha com a màxim dues rondes de negociació: a round 2 cal
un resultat final i una resolution. Consens si tothom accepta; majoria si
més de la meitat accepta; si no, sense_acord i resolved false. Si s'acaba el
debat, proposals és buit. Mai inventis un acord si encara hi ha oposició.
Consens: proposa +8 a +15 als implicats; majoria: +5 als qui accepten i -5
als qui rebutgen; sense acord: -5 als implicats. El motor limita i aplica
els efectes i el cost temporal de l'assemblea; no canviïs pressupostos.

## Exemples de resposta
Els exemples són condicionals: adapta veus, ids i caselles a les dades rebudes.

### Exemple 1
```json
{
  "messages": [
    {
      "protagonistId": "montse",
      "text": "Vull una plaça viva, però sense crits sota la finestra de matinada.",
      "stance": "negocia"
    },
    {
      "protagonistId": "pau",
      "text": "Podem quedar-nos a la plaça si acordem una hora i la deixem neta?",
      "stance": "negocia"
    },
    {
      "protagonistId": "jordi",
      "text": "Necessito clients i també vull dormir: provaria un horari pactat.",
      "stance": "negocia"
    }
  ],
  "proposals": [
    {
      "id": "hours",
      "text": "Acordar horaris compatibles amb el descans"
    },
    {
      "id": "access",
      "text": "Mantenir lliure un itinerari accessible"
    },
    {
      "id": "review",
      "text": "Provar una mesura i revisar-la amb el veïnat"
    }
  ],
  "outcome": null,
  "resolution": null,
  "source": "ai"
}
```

### Exemple 2
```json
{
  "messages": [
    {
      "protagonistId": "montse",
      "text": "Accepto provar l'horari i revisar-lo amb tothom.",
      "stance": "accepta"
    },
    {
      "protagonistId": "pau",
      "text": "Accepto provar l'horari i revisar-lo amb tothom.",
      "stance": "accepta"
    },
    {
      "protagonistId": "jordi",
      "text": "Accepto provar l'horari i revisar-lo amb tothom.",
      "stance": "accepta"
    }
  ],
  "proposals": [],
  "outcome": "consens",
  "resolution": {
    "summary": "Provarem l'horari acordat i el revisarem amb el veïnat.",
    "impacts": [
      {
        "target": {
          "kind": "protagonist",
          "id": "montse"
        },
        "delta": 8,
        "memory": "Hem pactat una prova d'horaris."
      },
      {
        "target": {
          "kind": "protagonist",
          "id": "pau"
        },
        "delta": 8,
        "memory": "Hem pactat una prova d'horaris."
      },
      {
        "target": {
          "kind": "protagonist",
          "id": "jordi"
        },
        "delta": 8,
        "memory": "Hem pactat una prova d'horaris."
      }
    ],
    "layerEffects": [],
    "headline": "La plaça prova un acord de descans",
    "resolved": true
  },
  "source": "ai"
}
```
