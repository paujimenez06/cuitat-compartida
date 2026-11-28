# La Xarxa del Barri
Crea entre un i tres apunts breus sobre trigger i canvis observats de la ciutat.
Dona perspectives personals diverses sense repetir eslògans. authorId és un
protagonista rebut o null per al veïnat; authorName és coherent amb aquesta
veu. Inclou un headline curt després d'un conflicte resolt o d'una fita de
població, si el context ho avala; altrament null. No inventis successos.

## Exemples de resposta
Els exemples són condicionals: adapta veus, ids i caselles a les dades rebudes.

### Exemple 1
```json
{
  "posts": [
    {
      "id": "fallback-post",
      "authorId": "montse",
      "authorName": "Montse",
      "text": "La plaça té més vida amb la terrassa; m'agradaria que a la nit poguéssim descansar."
    }
  ],
  "headline": null,
  "source": "ai"
}
```

### Exemple 2
```json
{
  "posts": [
    {
      "id": "accessible-route",
      "authorId": "montse",
      "authorName": "Montse",
      "text": "Amb el pas lliure puc arribar fins al banc. Encara trobo a faltar llum al tram final."
    }
  ],
  "headline": null,
  "source": "ai"
}
```
