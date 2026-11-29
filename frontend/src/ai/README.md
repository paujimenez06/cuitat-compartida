# IA y orquestación

Cliente tipado del backend y servicios que reciben `Engine` y su mismo `EventBus`.
No requieren Three.js, no contienen claves y no modifican `app.ts`.

| Archivo                                   | Responsabilidad                                                                                                                                                                         |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client.ts`                               | Las siete rutas JSON y `assemblyStream` (`POST /api/assembly/stream`). `AIClient` permite inyectar URL, `fetch` y plazo para pruebas. También exporta funciones sobre un cliente común. |
| `validation.ts`                           | Valida cada campo de las respuestas en ejecución antes de usarlas.                                                                                                                      |
| `fallbacks.ts`                            | Director guionizado adaptado a capas/personas presentes, resoluciones moderadas y respuestas locales de las demás rutas.                                                                |
| `context.ts`                              | Contexto de ciudad: extremos habitados, estado, conflictos y diez decisiones recientes.                                                                                                 |
| `reactions.ts`                            | Agrupa cambios próximos a casas/rutinas con debounce real; conserva capas antes/después y aplica recuerdos.                                                                             |
| `director.ts`                             | Intervalos y máximo por hito, precalentamiento de tarde, tutorial nocturno, penalización y resolución.                                                                                  |
| `feed.ts`                                 | Feed periódico y tras decisiones, últimos 30 posts en memoria y `requestChronicle()`.                                                                                                   |
| `index.ts`                                | Exportaciones públicas.                                                                                                                                                                 |
| `client.test.ts`, `orchestration.test.ts` | Red simulada, SSE, plazos, contexto, batching y relojes.                                                                                                                                |

## Red y respaldo

La URL por defecto es `import.meta.env.VITE_API_URL ?? 'http://localhost:8000'`.
Cada operación tiene un plazo total de **10 s reales**, incluidos lectura JSON o streaming.
Un JSON inválido se reintenta una vez dentro de ese mismo plazo. Un fallo de red/HTTP
usa respaldo directamente. Los reintentos de generación del modelo y los eventos SSE
`reset` son responsabilidad del backend.

El stream decodifica UTF-8 incremental y tramas CRLF; entrega `message`, `reset` y
`final`. `reset` significa borrar mensajes provisionales. Solo el `final` validado
puede aplicarse al estado; los mensajes nunca aplican efectos. El primer `final`
termina la lectura. Un stream inválido, truncado o bloqueado limpia lo provisional
y entrega un turno local completo. Pasar `AbortSignal` permite cancelar; al desmontar
la UI, ignorar sus callbacks después de cancelar.

Todos los respaldos mantienen `source: 'fallback'`. Reacciones y feed vacíos no
producen avisos de error. Si el backend sin clave devuelve una resolución válida pero
vacía (`resolved: false`, sin impactos ni capas), el cliente sustituye esa respuesta
por las reglas locales de `localResolve`; así la demo permite decidir sin clave.
Estas reglas no interpretan libremente el texto como un modelo: usan la opción,
los colectivos implicados y palabras de descanso/soroll para una reducción nocturna.

El contexto toma diez casas con más ruido, diez con menos limpieza y, de noche,
diez con menos luz; deduplica casillas (máximo 30). Las repeticiones de incidencias
se transmiten como decisiones `incidentEscalation`, sin ampliar `CityContext`.

## Cómo conectarlo en app.ts

Crear **una sola** instancia de convivencia con el bus del motor:

```ts
import { createConvivencia } from "./civic";
import { ConflictCard } from "./ui/ConflictCard";

const civic = createConvivencia(engine, engine.bus);
const card = new ConflictCard((id, choice) =>
  civic.director.resolve(id, choice),
);
card.mount(conflictContainer);
const offOpen = engine.bus.on("conflictOpened", (conflict) => {
  card.update({ conflict, protagonists: engine.state.protagonists });
});

// During application teardown:
offOpen();
card.destroy();
civic.dispose();
```

El callback de la tarjeta ya muestra la resolución devuelta. Para resoluciones
originadas fuera de ella, escuchar `conflictResolved` y actualizar la tarjeta con
`resolution`. Este evento cierra la pausa de decisión incluso si `resolved` es
`false`: comprobar ese campo antes de retirar la alerta. “No fer res” mantiene
el conflicto activo. “Assemblea” conserva el conflicto y emite `assemblyOpened`;
la tarea 009 gestionará el diálogo, efectos finales y `assemblyClosed`.

`reactionsReceived` alimenta los bocadillos. `feedPosted` entrega `{ posts, headline }`;
`civic.feed.getPosts()` devuelve los últimos 30. El balance del mandato puede llamar
`await civic.feed.requestChronicle()`. Para asamblea y marxa se exportan los métodos
del cliente sin imponer una UI. Cada servicio también puede instanciarse por separado;
no duplicar suscripciones usando a la vez el factory y constructores individuales.

Los servicios se suscriben al tiempo del motor: no llamar `tick` desde `app.ts`.
Las penalizaciones y recuperación usan segundos de juego; debounce, director y feed
usan segundos reales. Las respuestas de partidas reemplazadas y servicios desmontados
no se aplican. `dispose()` cancela temporizadores y elimina suscripciones.

## Pruebas

Desde `frontend`: `npm test -- src/ai src/civic` y `npm run build`.
`npm run dev -- --host` sirve `/civic-preview.html`; para el backend habitual no hace
falta definir `VITE_API_URL`. La preview monta las tres tarjetas sin tocar el arranque
de la aplicación. El README de `civic/` explica incidencias, firmas y bloqueos.


## Transparency (task 031)
`provenance.ts` builds `AiProvenance` (who wrote a text and what it looked at) from the request the game already sends: `conflictProvenance` (layers around the conflict via `zoneValues`, last player decision, groups), `reactionsProvenance`, `contextProvenance`. The director emits `conflictProvenance` just before `conflictOpened`; reactions and feed carry it in their events. Frontend only: the backend schemas do not change.

**Respaldo sin IA (29-11):** en la asamblea, cada vecino habla desde su necesidad principal (o la siguiente, o con otras palabras, si otro ya la ha dicho) y las respuestas a una propuesta explican qué ganan, qué piden o qué pierden; solo la primera cita la propuesta. `localChronicle` cita para cada voz la decisión que más le ha ayudado y la que más le ha costado; también se usa cuando el backend sin clave responde con su crónica genérica. Prueba: `assemblyFallback.test.ts`.

**Más respaldo local (29-11):** `localReactions` (cada vecino comenta el mayor cambio en lo que le importa alrededor de su casa; sin modificador de memoria, porque el motor ya cuenta las capas), `localFeed` (la última decisión contada por quien sale ganando y quien sale perdiendo) y `localWalk` (qué parte del camino está a oscuras, incidencias y aceras difíciles). `client.ts` usa estas versiones locales también cuando el backend sin clave responde con sus frases genéricas (`source: "fallback"`) en `reactions`, `feed`, `walk` y `chronicle`. `reactions.ts` compara el entorno de la casa (radio 2) ahora y esta noche, y envía el momento en que el cambio se nota más.
