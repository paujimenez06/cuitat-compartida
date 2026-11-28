import { afterEach, describe, expect, it, vi } from "vitest";
import { AIClient } from "./client";
import {
  localAssembly,
  localChronicle,
  localDirector,
  localFeed,
  localReactions,
  localResolve,
  localWalk,
} from "./fallbacks";
import { jsonResponse, requests, testEngine } from "../civic/test-support";

const engines: ReturnType<typeof testEngine>[] = [];
function fixture() {
  const engine = testEngine();
  engines.push(engine);
  return { engine, data: requests(engine) };
}
afterEach(() => {
  engines.splice(0).forEach((engine) => engine.dispose());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("typed narrative client", () => {
  it("calls every JSON route and accepts all seven complete response shapes", async () => {
    const { data } = fixture();
    const responses = [
      localReactions(),
      localDirector(data.director),
      localResolve(data.resolve),
      localAssembly(data.assembly),
      localFeed(),
      localChronicle(data.chronicle),
      localWalk(data.walk),
    ];
    const fetchMock = vi.fn<typeof fetch>();
    responses.forEach((response) =>
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ ...response, source: "ai" }),
      ),
    );
    const api = new AIClient({
      fetch: fetchMock,
      baseUrl: "http://test.local/",
    });
    for (const route of [
      "reactions",
      "director",
      "resolve",
      "assembly",
      "feed",
      "chronicle",
      "walk",
    ] as const) {
      const result = await (
        api[route] as (
          request: (typeof data)[typeof route],
        ) => Promise<{ source: string }>
      )(data[route]);
      expect(result.source).toBe("ai");
    }
    expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual(
      [
        "/api/reactions",
        "/api/director",
        "/api/director/resolve",
        "/api/assembly",
        "/api/feed",
        "/api/chronicle",
        "/api/walk",
      ].map((path) => "http://test.local" + path),
    );
    expect(
      fetchMock.mock.calls.every((call) => call[1]?.method === "POST"),
    ).toBe(true);
  });
  it("returns quiet reactions/feed and a matching scripted conflict when offline", async () => {
    const { data } = fixture();
    data.director.context.time.period = "nit";
    data.director.context.layerSamples[0].values.noise = 80;
    const api = new AIClient({
      fetch: vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline")),
    });
    expect(await api.reactions(data.reactions)).toEqual({
      source: "fallback",
      reactions: [],
    });
    expect(await api.feed(data.feed)).toEqual({
      source: "fallback",
      posts: [],
      headline: null,
    });
    const conflict = (await api.director(data.director)).conflict!;
    expect(conflict.title).toBe("Soroll a la plaça de nit");
    expect(conflict.options).toHaveLength(4);
    expect(
      conflict.protagonistIds.every((id) =>
        data.director.protagonists.some((p) => p.id === id),
      ),
    ).toBe(true);
    const resolution = await api.resolve({
      ...data.resolve,
      optionId: null,
      customMeasure: "Acordar horaris de descans",
    });
    expect(
      resolution.resolution.impacts.some((impact) => impact.delta > 0),
    ).toBe(true);
    expect(
      resolution.resolution.impacts.some((impact) => impact.delta < 0),
    ).toBe(true);
  });
  it("falls back for malformed JSON, invalid schemas and non-success HTTP responses", async () => {
    const { data } = fixture(),
      fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(new Response("{broken"))
      .mockResolvedValueOnce(new Response("{broken"))
      .mockResolvedValueOnce(
        jsonResponse({
          source: "ai",
          reactions: [{ phrase: "missing fields" }],
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ source: "ai", reactions: [{}] }))
      .mockResolvedValueOnce(jsonResponse({}, 503));
    const api = new AIClient({ fetch: fetchMock });
    for (let i = 0; i < 3; i++)
      expect((await api.reactions(data.reactions)).source).toBe("fallback");
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });
  it("retries validation once and accepts a valid second response within the same deadline", async () => {
    const { data } = fixture();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ source: "ai" }))
      .mockResolvedValueOnce(jsonResponse({ source: "ai", reactions: [] }));
    const api = new AIClient({ fetch: fetchMock });
    expect((await api.reactions(data.reactions)).source).toBe("ai");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("uses a ten-second wall-clock deadline even if a mocked fetch ignores AbortSignal", async () => {
    vi.useFakeTimers();
    const { data } = fixture();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(() => new Promise(() => {}));
    const api = new AIClient({ fetch: fetchMock });
    const pending = api.feed(data.feed);
    await vi.advanceTimersByTimeAsync(9999);
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual({
      posts: [],
      headline: null,
      source: "fallback",
    });
    expect((fetchMock.mock.calls[0][1]?.signal as AbortSignal).aborted).toBe(
      true,
    );
  });
  it("uses local moderate effects for the effect-free no-key backend resolution", async () => {
    const { data } = fixture();
    const api = new AIClient({
      fetch: vi.fn<typeof fetch>().mockResolvedValue(
        jsonResponse({
          source: "fallback",
          resolution: {
            summary: "Encara cal parlar-ne.",
            impacts: [],
            layerEffects: [],
            headline: null,
            resolved: false,
          },
        }),
      ),
    });
    const result = await api.resolve(data.resolve);
    expect(result.source).toBe("fallback");
    expect(result.resolution.impacts.length).toBeGreaterThan(0);
  });
});

describe("assembly SSE", () => {
  it("accepts only the first final frame and cancels a stalled stream at the deadline", async () => {
    vi.useFakeTimers();
    const { data } = fixture(),
      final = { ...localAssembly(data.assembly), source: "ai" as const };
    const frame = `event: final\ndata: ${JSON.stringify(final)}\n\n`;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(frame + frame));
    const api = new AIClient({ fetch: fetchMock }),
      onFinal = vi.fn();
    expect(await api.assemblyStream(data.assembly, { final: onFinal })).toEqual(
      final,
    );
    expect(onFinal).toHaveBeenCalledOnce();
    const cancel = vi.fn();
    fetchMock.mockResolvedValueOnce(
      new Response(new ReadableStream({ cancel })),
    );
    const reset = vi.fn();
    const pending = api.assemblyStream(data.assembly, { reset });
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await pending).source).toBe("fallback");
    expect(cancel).toHaveBeenCalledOnce();
    expect(reset).toHaveBeenCalledOnce();
  });
  it("decodes split UTF-8/CRLF frames, resets provisional messages and returns only the final validated turn", async () => {
    const { data } = fixture(),
      final = { ...localAssembly(data.assembly), source: "ai" as const };
    const encoded = new TextEncoder().encode(
      `event: message\r\ndata: ${JSON.stringify(final.messages[0])}\r\n\r\nevent: reset\r\ndata: {}\r\n\r\nevent: message\r\ndata: ${JSON.stringify(final.messages[1])}\r\n\r\nevent: final\r\ndata: ${JSON.stringify(final)}\r\n\r\n`,
    );
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < encoded.length; i += 7)
          controller.enqueue(encoded.slice(i, i + 7));
        controller.close();
      },
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(body));
    const api = new AIClient({ fetch: fetchMock }),
      message = vi.fn(),
      reset = vi.fn(),
      onFinal = vi.fn();
    const result = await api.assemblyStream(data.assembly, {
      message,
      reset,
      final: onFinal,
    });
    expect(result).toEqual(final);
    expect(message).toHaveBeenCalledTimes(2);
    expect(reset).toHaveBeenCalledOnce();
    expect(onFinal).toHaveBeenCalledExactlyOnceWith(final);
  });
  it("resets and supplies fallback messages/final after a truncated or invalid stream", async () => {
    const { data } = fixture();
    const api = new AIClient({
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response('event: final\ndata: {"source":"ai"}\n\n'),
        ),
    });
    const reset = vi.fn(),
      final = vi.fn();
    const result = await api.assemblyStream(data.assembly, { reset, final });
    expect(result.source).toBe("fallback");
    expect(reset).toHaveBeenCalledOnce();
    expect(final).toHaveBeenCalledOnce();
  });
});
