import type {
  AssemblyMessage,
  AssemblyTurnResponse,
  ChronicleResponse,
  Conflict,
  DirectorResponse,
  FeedResponse,
  ReactionsResponse,
  Resolution,
  ResolveResponse,
  WalkResponse,
} from "../core/contracts";
import { COLECTIVOS } from "../core/contracts";

type Check = (value: unknown) => boolean;
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const number: Check = (value) =>
  typeof value === "number" && Number.isFinite(value);
const text: Check = (value) => typeof value === "string";
const boolean: Check = (value) => typeof value === "boolean";
const oneOf =
  (values: readonly unknown[]): Check =>
  (value) =>
    values.includes(value);
const nullable =
  (check: Check): Check =>
  (value) =>
    value === null || check(value);
const array =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check);
const shape =
  (fields: Record<string, Check>): Check =>
  (value) =>
    object(value) &&
    Object.entries(fields).every(([key, check]) => check(value[key]));
const source = oneOf(["ai", "fallback", "demo"]);
const cell = shape({
  x: (value) => number(value) && Number.isInteger(value) && Number(value) >= 0,
  y: (value) => number(value) && Number.isInteger(value) && Number(value) >= 0,
});
const period = oneOf(["mati", "tarda", "nit", "matinada"]);
const layer = oneOf([
  "noise",
  "light",
  "activity",
  "cleanliness",
  "accessibility",
  "traffic",
]);
const target: Check = (value) =>
  object(value) &&
  ((value.kind === "protagonist" && text(value.id)) ||
    (value.kind === "colectivo" && oneOf(COLECTIVOS)(value.id)));
const impact = shape({ target, delta: number, memory: nullable(text) });
export const isResolution: Check = shape({
  summary: text,
  impacts: array(impact),
  layerEffects: array(
    shape({
      layer,
      center: cell,
      radius: (value) => number(value) && Number(value) >= 0,
      delta: number,
      periods: array(period),
    }),
  ),
  headline: nullable(text),
  resolved: boolean,
});
export const isConflict: Check = shape({
  id: text,
  title: text,
  description: text,
  cell,
  protagonistIds: array(text),
  groupIds: array(oneOf(COLECTIVOS)),
  severity: (value) =>
    number(value) && Number(value) >= 1 && Number(value) <= 3,
  options: (value) =>
    Array.isArray(value) &&
    value.length === 4 &&
    array(
      shape({
        id: text,
        text,
        cost: (v) => number(v) && Number(v) >= 0,
        action: oneOf(["measure", "assembly", "ignore"]),
      }),
    )(value),
});
export const isAssemblyMessage: Check = shape({
  protagonistId: text,
  text,
  stance: nullable(oneOf(["accepta", "negocia", "rebutja"])),
});
export const validators = {
  reactions: shape({
    source,
    reactions: array(
      shape({
        protagonistId: text,
        phrase: text,
        emotion: oneOf(["happy", "angry", "worried", "hopeful", "neutral"]),
        memoryModifier: number,
        memory: nullable(text),
      }),
    ),
  }),
  director: shape({ source, conflict: nullable(isConflict) }),
  resolve: shape({ source, resolution: isResolution }),
  assembly: shape({
    source,
    messages: array(isAssemblyMessage),
    proposals: array(shape({ id: text, text })),
    outcome: nullable(oneOf(["consens", "majoria", "sense_acord"])),
    resolution: nullable(isResolution),
  }),
  feed: shape({
    source,
    posts: array(
      shape({ id: text, authorId: nullable(text), authorName: text, text }),
    ),
    headline: nullable(text),
  }),
  chronicle: shape({
    source,
    title: text,
    voices: array(shape({ protagonistId: text, text })),
    closing: text,
  }),
  walk: shape({
    source,
    protagonistId: text,
    summary: text,
    points: array(
      shape({
        cell,
        feeling: oneOf(["safe", "unsafe", "comfortable"]),
        reason: text,
        proposalItemId: nullable(text),
      }),
    ),
  }),
};
export interface Responses {
  reactions: ReactionsResponse;
  director: DirectorResponse;
  resolve: ResolveResponse;
  assembly: AssemblyTurnResponse;
  feed: FeedResponse;
  chronicle: ChronicleResponse;
  walk: WalkResponse;
}
export function validate<K extends keyof Responses>(
  route: K,
  value: unknown,
): Responses[K] {
  if (!validators[route](value)) throw new Error("Invalid narrative response");
  return value as Responses[K];
}
export function assemblyMessage(value: unknown): AssemblyMessage {
  if (!isAssemblyMessage(value)) throw new Error("Invalid assembly message");
  return value as AssemblyMessage;
}
export type { Conflict, Resolution };
