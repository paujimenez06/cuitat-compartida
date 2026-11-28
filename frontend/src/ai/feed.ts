import type { ChronicleResponse, FeedPost } from "../core/contracts";
import type { Engine } from "../engine";
import type { EventBus } from "../core/events";
import { AIClient, client as defaultClient } from "./client";
import { buildContext } from "./context";
import { contextProvenance } from "./provenance";

export class FeedService {
  private readonly timer: ReturnType<typeof setInterval>;
  private readonly off: Array<() => void>;
  private readonly abort = new AbortController();
  private posts: FeedPost[] = [];
  private pending: Promise<void> | null = null;
  private queued: string | null = null;
  private disposed = false;
  constructor(
    private readonly engine: Engine,
    private readonly bus: EventBus = engine.bus,
    private readonly api: AIClient = defaultClient,
  ) {
    this.timer = setInterval(() => {
      void this.request("periodic");
    }, engine.config.balance.ai.feedIntervalRealSeconds * 1000);
    this.off = [
      bus.on("conflictResolved", () => {
        void this.request("resolution");
      }),
      bus.on("gameLoaded", () => {
        this.posts = [];
        this.queued = null;
      }),
    ];
  }
  getPosts(): readonly FeedPost[] {
    return structuredClone(this.posts);
  }
  async request(trigger = "decision"): Promise<void> {
    if (this.disposed) return;
    if (this.pending) {
      this.queued = trigger;
      return this.pending;
    }
    const state = this.engine.state;
    this.pending = (async () => {
      const context = buildContext(this.engine);
      const response = await this.api.feed(
        {
          context,
          protagonists: structuredClone(state.protagonists),
          trigger,
        },
        this.abort.signal,
      );
      if (this.disposed || state !== this.engine.state) return;
      for (const post of response.posts) {
        this.posts = this.posts.filter((existing) => existing.id !== post.id);
        this.posts.push(structuredClone(post));
      }
      this.posts = this.posts.slice(-30);
      if (response.posts.length || response.headline)
        this.bus.emit("feedPosted", { ...response, provenance: contextProvenance(response.source, context) });
    })().finally(() => {
      this.pending = null;
      if (this.queued && !this.disposed) {
        const next = this.queued;
        this.queued = null;
        void this.request(next);
      }
    });
    return this.pending;
  }
  requestChronicle(): Promise<ChronicleResponse> {
    const state = this.engine.state;
    return this.api.chronicle(
      {
        context: buildContext(this.engine),
        protagonists: structuredClone(state.protagonists),
        decisions: structuredClone(state.decisions),
        happinessHistory: structuredClone(state.happinessHistory),
      },
      this.abort.signal,
    );
  }
  dispose(): void {
    this.disposed = true;
    clearInterval(this.timer);
    this.abort.abort();
    this.off.forEach((off) => off());
    this.posts = [];
    this.queued = null;
  }
}
