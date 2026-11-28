# Reglas de convivencia

Reglas deterministas que validan y aplican las propuestas de IA. Reciben el motor
y su bus; el factory `createConvivencia` conecta también los servicios de `ai/`.

| Archivo                            | Responsabilidad                                                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `effects.ts`                       | Impactos acotados, diez recuerdos por protagonista, resoluciones y registro de decisiones. Devuelve los deltas realmente aceptados. |
| `constants.ts`                     | Tabla de efectos, infraestructuras y constantes provisionales que no existen en `balance.json`.                                     |
| `shared.ts`                        | Reloj de juego, distancias, IDs, registro y generador pseudoaleatorio con `state.randomSeed`.                                       |
| `incidents.ts`                     | Cinco tipos, riesgo por capas/franja, acumulación por zona, educación diferida e infraestructura validada.                          |
| `petitions.ts`                     | Tiempo de descontento, firmas, respuestas, protestas temporales y consulta de bloqueos.                                             |
| `index.ts`                         | Factory y exportaciones públicas.                                                                                                   |
| `cards.css`                        | Estilos de las tres tarjetas nuevas; botones de al menos 44 px y adaptación a pantallas bajas.                                      |
| `preview.ts`                       | Montaje aislado de las tres tarjetas desde `frontend/civic-preview.html`.                                                           |
| `test-support.ts`                  | Motor y peticiones de prueba con datos reales del catálogo/mapa.                                                                    |
| `effects.test.ts`, `civic.test.ts` | Efectos/economía, incidencias, firmas y protestas.                                                                                  |

## Números y decisiones

Los límites ±15 proceden de `balance.ai`. Los recuerdos almacenan el efecto aceptado
sin sumarlo de nuevo a `aiModifier`; se conservan los diez más recientes y se recorta
el total, incluso al retirar un recuerdo antiguo de signo contrario. Los objetivos
de satisfacción suman `groupModifiers` y siguen en 0–100. Los `incomeModifiers`
multiplican los ingresos, no el mantenimiento; caducan al **llegar** a su día/franja.
Su array se actualiza en el sitio para que también caduquen desde las copias de estado
usadas por la integración económica del motor.

Constantes adicionales (config no se modifica por el límite de alcance): recuperación
de modificadores sin conflicto a 0,02/s de juego; máximo tres incidencias; zona de
repetición 4×4 y escalado tras tres apariciones; educación 40 € y una franja; espera
de una franja antes de protesta, tres casillas conectadas y firmas del 60 % del grupo
(redondeo superior, mínimo una). Umbral/días de firmas, deltas +10/−5 y duración de
protesta (media franja con el balance actual) sí vienen de `balance.json`.

| Respuesta       | Deltas por colectivo                               |
| --------------- | -------------------------------------------------- |
| Sancionar       | Joves −3, Nouvinguts −2, Comerciants +2            |
| Educar          | Joves +2, Famílies +1, Nouvinguts +2               |
| Infraestructura | Mobilitat reduïda +3, Famílies +2, Dones de nit +1 |
| Ignorar         | Famílies −2, Gent gran −2, Comerciants −1          |

Infraestructura: basura → `bin`, excrementos → `dog_park`, pintadas → `streetlight`,
patinetes → `scooter_parking`, gritos → `civic_center`. Comprueba desbloqueo, dinero,
terreno, tamaño, edificios y acceso a calle antes de `engine.buyItem`. Si falla,
no cobra ni elimina la incidencia. La educación cobra una vez y resuelve tras una
franja de juego; puede sustituirse por otra respuesta sin devolver el coste invertido.

Resolver añade limpieza +6 (ignorar −3), o ruido −5 para gritos (ignorar +3), radio 2.
Estos efectos se guardan en el registro existente de resoluciones con un conflicto
cívico sintético, porque las capas ya leen ese registro. Se acumulan decisiones de
ignorar; no desaparecen por ocultar la tarjeta. Las propuestas de capas se recortan
a ±15 por efecto y radio máximo 8. Los textos describen conductas sin atribuir culpas.

`incidentProbability` usa riesgo máximo 0,85, capas normalizadas a 0–1 y estos pesos:

| Tipo        | Probabilidad por franja                                                          |
| ----------- | -------------------------------------------------------------------------------- |
| Basura      | 0,05 + suciedad×0,45 + noche×0,15 + comercio×0,15                                |
| Excrementos | 0,25 junto a viviendas (0,03 fuera) − pipicán×0,22                               |
| Pintadas    | 0,03 + oscuridad×0,35 de noche (0,05 de día) + inactividad×0,20                  |
| Patinetes   | 0,03 + actividad×0,35 − aparcamiento×0,30                                        |
| Gritos      | Solo noche con ocio/comercio y viviendas: 0,10 + ruido×0,30 + fin de semana×0,20 |

Cada tipo prueba la calle de mayor riesgo con un desempate estable. Ocio, viviendas
e infraestructura se buscan a radio 3. Las repeticiones siguen contándose con los
tres huecos ocupados; `getEscalations()` aporta evidencia al director.

## Cómo conectarlo en app.ts

```ts
import { createConvivencia } from "./civic";
import { IncidentCard } from "./ui/IncidentCard";
import { PetitionCard } from "./ui/PetitionCard";

const civic = createConvivencia(engine, engine.bus);
const incidentCard = new IncidentCard((id, response) =>
  civic.incidents.respond(id, response),
);
const petitionCard = new PetitionCard((id, action) =>
  civic.petitions.respond(id, action),
);
incidentCard.mount(incidentContainer);
petitionCard.mount(petitionContainer);
```

Al recibir `incidentOpened`, actualizar `{ incident, infrastructureCost }` con el
coste de `INCIDENT_INFRASTRUCTURE[incident.type]` en el catálogo. `incidentResolved`
permite cerrar o marcar resuelta la tarjeta, incluida la educación diferida.
`petitionOpened` trae `petitionId`: buscarlo en `engine.state.petitions` y pasar
`{ petition, ignored: civic.petitions.wasIgnored(petitionId) }`. Las tarjetas ofrecen
`mount/update/destroy`. Desuscribir listeners, destruir tarjetas y `civic.dispose()`
al cerrar la aplicación. No duplicar el factory del ejemplo de `ai/README.md`.

Las protestas guardan casillas reales de calle en `state.protests` y las liberan al
expirar. La integración de rutas/tráfico debe consultar `civic.petitions.blockedCells()`;
el consumidor de comercio debe consultar `civic.petitions.commerceBlocked(building.cell)`.
Ambos respetan los flags de balance. También se exportan consultas puras
`blockedStreetCells/isStreetBlocked/isCommerceBlocked`. Esta tarea no edita `sim/`
ni el cálculo de impuestos comerciales: el integrador debe consumir esos bloqueos.

El reloj se conecta automáticamente a `timeTick` y límites de franja. No llamar
`tick()` desde el bucle principal. Los métodos públicos `tick()` permiten pruebas y
el avance explícito de la preview, sin duplicar el reloj real del motor.

Persisten impactos, resoluciones, decisiones, incidencias y protestas en el estado.
Las repeticiones se reconstruyen de IDs de decisiones. Los acumuladores parciales
de descontento y la educación pendiente son temporales: cargar reinicia el primero
y cancela la segunda; la incidencia sigue abierta. El plazo de una petición pendiente
se reinicia a una franja al cargar. Ver `docs/CONTRACT_REQUESTS.md` para extender esto
y validar los nuevos modificadores al cargar partidas antiguas.

## Pruebas

Desde `frontend`: `npm test -- src/ai src/civic`, `npm run build`, y
`npm run dev -- --host` → `/civic-preview.html`. Con backend sin clave, abrir el conflicto
de ejemplo, escribir en “Proposa la teva mesura” y aplicar: se muestran los deltas por
colectivo/protagonista y el contador de conflictos pasa a cero. El botón de avanzar
una franja sirve para inspeccionar educación y protestas en esta página de prueba.
