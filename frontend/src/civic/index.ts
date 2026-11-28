import type { Engine } from "../engine";
import type { EventBus } from "../core/events";
import { AIClient, client as defaultClient } from "../ai/client";
import { ReactionsService } from "../ai/reactions";
import { ConflictDirector } from "../ai/director";
import { FeedService } from "../ai/feed";
import { IncidentsService } from "./incidents";
import { PetitionsService } from "./petitions";

export { applyImpacts, applyResolution } from "./effects";
export { IncidentsService } from "./incidents";
export {
  PetitionsService,
  blockedStreetCells,
  isStreetBlocked,
  isCommerceBlocked,
} from "./petitions";
export function createConvivencia(
  engine: Engine,
  bus: EventBus = engine.bus,
  api: AIClient = defaultClient,
) {
  const incidents = new IncidentsService(engine, bus);
  const petitions = new PetitionsService(engine, bus);
  const reactions = new ReactionsService(engine, bus, api);
  const director = new ConflictDirector(engine, bus, api, () =>
    incidents.getEscalations(),
  );
  const feed = new FeedService(engine, bus, api);
  return {
    incidents,
    petitions,
    reactions,
    director,
    feed,
    dispose() {
      feed.dispose();
      director.dispose();
      reactions.dispose();
      petitions.dispose();
      incidents.dispose();
    },
  };
}
