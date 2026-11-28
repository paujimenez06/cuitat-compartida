# Reaccions dels protagonistes
Interpreta el canvi construït o retirat, les capes abans i després, la franja,
els perfils i els records recents. Genera una reacció per cada protagonista
rebut, amb el seu id exacte i perspectives diferents. No inventis canvis que
no apareixen a les dades. phrase és breu i personal; memory explica un record
concret o és null; memoryModifier és modest, entre -15 i +15. No recalculis
la satisfacció del motor. Una millora pot alegrar algú i preocupar una altra veu.

## Exemples de resposta
Els exemples són condicionals: adapta veus, ids i caselles a les dades rebudes.

### Exemple 1
```json
{
  "reactions": [
    {
      "protagonistId": "montse",
      "phrase": "M'agrada veure gent a la plaça, però a la nit necessito descansar.",
      "emotion": "worried",
      "memoryModifier": -3,
      "memory": "La terrassa ha allargat l'activitat de nit."
    },
    {
      "protagonistId": "pau",
      "phrase": "Vull trobar-me amb els amics i deixar la plaça neta.",
      "emotion": "hopeful",
      "memoryModifier": 2,
      "memory": null
    },
    {
      "protagonistId": "jordi",
      "phrase": "Mirem com canvia el dia a dia i parlem-ne.",
      "emotion": "neutral",
      "memoryModifier": 0.0,
      "memory": null
    },
    {
      "protagonistId": "laia",
      "phrase": "Mirem com canvia el dia a dia i parlem-ne.",
      "emotion": "neutral",
      "memoryModifier": 0.0,
      "memory": null
    }
  ],
  "source": "ai"
}
```

### Exemple 2
```json
{
  "reactions": [
    {
      "protagonistId": "montse",
      "phrase": "Amb el banc nou puc seure i fer petar la xerrada.",
      "emotion": "happy",
      "memoryModifier": 3,
      "memory": null
    },
    {
      "protagonistId": "pau",
      "phrase": "Mirem com canvia el dia a dia i parlem-ne.",
      "emotion": "neutral",
      "memoryModifier": 0.0,
      "memory": null
    },
    {
      "protagonistId": "jordi",
      "phrase": "Mirem com canvia el dia a dia i parlem-ne.",
      "emotion": "neutral",
      "memoryModifier": 0.0,
      "memory": null
    },
    {
      "protagonistId": "laia",
      "phrase": "Mirem com canvia el dia a dia i parlem-ne.",
      "emotion": "neutral",
      "memoryModifier": 0.0,
      "memory": null
    }
  ],
  "source": "ai"
}
```
