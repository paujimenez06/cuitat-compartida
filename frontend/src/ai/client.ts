import type {
  AssemblyMessage,
  AssemblyTurnRequest,
  AssemblyTurnResponse,
  ChronicleRequest,
  DirectorRequest,
  FeedRequest,
  ReactionsRequest,
  ResolveRequest,
  WalkRequest,
} from "../core/contracts";
import { assemblyMessage, validate, type Responses } from "./validation";
import {
  localAssembly,
  localChronicle,
  localDirector,
  localFeed,
  localReactions,
  localResolve,
  localWalk,
} from "./fallbacks";

export interface Requests {
  reactions: ReactionsRequest;
  director: DirectorRequest;
  resolve: ResolveRequest;
  assembly: AssemblyTurnRequest;
  feed: FeedRequest;
  chronicle: ChronicleRequest;
  walk: WalkRequest;
}
export interface StreamCallbacks {
  message?: (message: AssemblyMessage) => void;
  reset?: () => void;
  final?: (response: AssemblyTurnResponse) => void;
}
export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}
const paths = {
  reactions: "/api/reactions",
  director: "/api/director",
  resolve: "/api/director/resolve",
  assembly: "/api/assembly",
  feed: "/api/feed",
  chronicle: "/api/chronicle",
  walk: "/api/walk",
};
const fallbacks: {
  [K in keyof Requests]: (request: Requests[K]) => Responses[K];
} = {
  reactions: localReactions,
  director: localDirector,
  resolve: localResolve,
  assembly: localAssembly,
  feed: localFeed,
  chronicle: localChronicle,
  walk: localWalk,
};

export class AIClient {
  readonly baseUrl: string;
  private readonly requestFetch: typeof fetch;
  private readonly timeoutMs: number;
  constructor(options: ClientOptions = {}) {
    this.baseUrl = (
      options.baseUrl ??
      import.meta.env.VITE_API_URL ??
      "http://localhost:8000"
    ).replace(/\/$/, "");
    this.requestFetch = options.fetch ?? ((...args) => fetch(...args));
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }
  private async withDeadline<T>(
    work: (signal: AbortSignal) => Promise<T>,
    external?: AbortSignal,
  ): Promise<T> {
    const controller = new AbortController();
    const aborted = (): void => controller.abort();
    external?.addEventListener("abort", aborted, { once: true });
    if (external?.aborted) controller.abort();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      const cancel = (): void =>
        reject(new Error("Narrative request cancelled"));
      controller.signal.addEventListener("abort", cancel, { once: true });
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("Narrative request timed out"));
      }, this.timeoutMs);
      if (controller.signal.aborted) cancel();
    });
    try {
      return await Promise.race([work(controller.signal), deadline]);
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", aborted);
      controller.abort();
    }
  }
  private fallback<K extends keyof Requests>(
    route: K,
    request: Requests[K],
  ): Responses[K] {
    // Each route's public method fixes both sides of this generic dispatch.
    return fallbacks[route](request);
  }
  private async post<K extends keyof Requests>(
    route: K,
    request: Requests[K],
    signal?: AbortSignal,
  ): Promise<Responses[K]> {
    try {
      const result = await this.withDeadline(async (abort) => {
        for (let attempt = 0; attempt < 2; attempt++) {
          const response = await this.requestFetch(
            this.baseUrl + paths[route],
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(request),
              signal: abort,
            },
          );
          if (!response.ok) throw new Error("Narrative HTTP error");
          try {
            return validate(route, await response.json());
          } catch (error) {
            // One validation retry shares the original ten-second deadline.
            if (attempt || abort.aborted) throw error;
          }
        }
        throw new Error("Invalid narrative response");
      }, signal);
      // The no-key backend scaffold returns a valid but effect-free resolution.
      // Supply the same explicit local rules as a network fallback for a playable demo.
      if (route === "resolve") {
        const resolved = result as Responses["resolve"];
        if (
          resolved.source === "fallback" &&
          !resolved.resolution.impacts.length &&
          !resolved.resolution.layerEffects.length &&
          !resolved.resolution.resolved
        )
          return this.fallback(route, request);
      }
      // Without a key the backend's chronicle is generic; the local one quotes this game's own decisions.
      if ((route === "chronicle" || route === "walk" || route === "reactions" || route === "feed")
        && (result as Responses["chronicle" | "walk" | "reactions" | "feed"]).source === "fallback")
        return this.fallback(route, request);
      return result;
    } catch {
      return this.fallback(route, request);
    }
  }
  reactions(request: ReactionsRequest, signal?: AbortSignal) {
    return this.post("reactions", request, signal);
  }
  director(request: DirectorRequest, signal?: AbortSignal) {
    return this.post("director", request, signal);
  }
  resolve(request: ResolveRequest, signal?: AbortSignal) {
    return this.post("resolve", request, signal);
  }
  assembly(request: AssemblyTurnRequest, signal?: AbortSignal) {
    return this.post("assembly", request, signal);
  }
  feed(request: FeedRequest, signal?: AbortSignal) {
    return this.post("feed", request, signal);
  }
  chronicle(request: ChronicleRequest, signal?: AbortSignal) {
    return this.post("chronicle", request, signal);
  }
  walk(request: WalkRequest, signal?: AbortSignal) {
    return this.post("walk", request, signal);
  }

  async assemblyStream(
    request: AssemblyTurnRequest,
    callbacks: StreamCallbacks = {},
    signal?: AbortSignal,
  ): Promise<AssemblyTurnResponse> {
    try {
      return await this.withDeadline(async (abort) => {
        const response = await this.requestFetch(
          this.baseUrl + "/api/assembly/stream",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "text/event-stream",
            },
            body: JSON.stringify(request),
            signal: abort,
          },
        );
        if (!response.ok || !response.body)
          throw new Error("Invalid SSE response");
        const reader = response.body.getReader(),
          decoder = new TextDecoder();
        const cancel = (): void => {
          void reader.cancel().catch(() => {});
        };
        abort.addEventListener("abort", cancel, { once: true });
        let buffer = "",
          result: AssemblyTurnResponse | undefined;
        const dispatch = (frame: string): void => {
          if (abort.aborted) throw new Error("Assembly stream cancelled");
          let event = "message";
          const lines: string[] = [];
          for (const line of frame.split("\n")) {
            if (line.startsWith("event:")) event = line.slice(6).trim();
            if (line.startsWith("data:")) lines.push(line.slice(5).trimStart());
          }
          if (event === "reset") {
            callbacks.reset?.();
            return;
          }
          if (!lines.length) return;
          const value: unknown = JSON.parse(lines.join("\n"));
          if (event === "message") {
            const message = assemblyMessage(value);
            if (
              !request.protagonists.some(
                (person) => person.id === message.protagonistId,
              )
            )
              throw new Error("Unknown assembly speaker");
            callbacks.message?.(message);
          } else if (event === "final") {
            result = validate("assembly", value);
            if (
              result.messages.some(
                (message) =>
                  !request.protagonists.some(
                    (person) => person.id === message.protagonistId,
                  ),
              ) ||
              new Set(result.messages.map((message) => message.protagonistId))
                .size !== result.messages.length
            )
              throw new Error("Invalid assembly voices");
            callbacks.final?.(result);
          }
        };
        try {
          while (true) {
            const { value, done } = await reader.read();
            buffer += done
              ? decoder.decode()
              : decoder.decode(value, { stream: true });
            buffer = buffer.replace(/\r\n/g, "\n");
            if (buffer.length > 1_000_000)
              throw new Error("SSE response too large");
            let boundary: number;
            while ((boundary = buffer.indexOf("\n\n")) >= 0) {
              dispatch(buffer.slice(0, boundary));
              buffer = buffer.slice(boundary + 2);
              if (result) break;
            }
            if (result) return result;
            if (done) {
              if (buffer.trim()) dispatch(buffer);
              break;
            }
          }
        } finally {
          abort.removeEventListener("abort", cancel);
          await reader.cancel().catch(() => {});
          reader.releaseLock();
        }
        if (!result) throw new Error("Missing SSE final response");
        return result;
      }, signal);
    } catch {
      callbacks.reset?.();
      const result = localAssembly(request);
      result.messages.forEach((message) => callbacks.message?.(message));
      callbacks.final?.(result);
      return result;
    }
  }
}
export const client = new AIClient();
export const reactions = client.reactions.bind(client);
export const director = client.director.bind(client);
export const resolve = client.resolve.bind(client);
export const assembly = client.assembly.bind(client);
export const assemblyStream = client.assemblyStream.bind(client);
export const feed = client.feed.bind(client);
export const chronicle = client.chronicle.bind(client);
export const walk = client.walk.bind(client);
