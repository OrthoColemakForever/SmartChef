import {
  buildAudioInputMessage,
  buildLiveWebSocketUrl,
  buildSetupMessage,
  parseLiveServerMessage,
} from "@/lib/gemini-live-protocol";

describe("buildLiveWebSocketUrl", () => {
  it("embeds the API key as a query param", () => {
    const url = buildLiveWebSocketUrl("my-secret-key");
    expect(url).toContain("wss://generativelanguage.googleapis.com/ws/");
    expect(url).toContain("key=my-secret-key");
  });

  it("URL-encodes special characters in the key", () => {
    const url = buildLiveWebSocketUrl("key with spaces&stuff");
    expect(url).toContain(encodeURIComponent("key with spaces&stuff"));
  });
});

describe("buildSetupMessage", () => {
  it("requests audio-only responses for the given model", () => {
    expect(buildSetupMessage("models/gemini-3.8-live")).toEqual({
      setup: {
        model: "models/gemini-3.8-live",
        generationConfig: { responseModalities: ["AUDIO"] },
      },
    });
  });
});

describe("buildAudioInputMessage", () => {
  it("wraps base64 PCM at the 16kHz input rate", () => {
    expect(buildAudioInputMessage("abc123")).toEqual({
      realtimeInput: {
        audio: { data: "abc123", mimeType: "audio/pcm;rate=16000" },
      },
    });
  });
});

describe("parseLiveServerMessage", () => {
  it("recognizes setupComplete", () => {
    expect(parseLiveServerMessage({ setupComplete: {} })).toEqual({
      type: "setupComplete",
    });
  });

  it("extracts an audio chunk from modelTurn parts", () => {
    const message = {
      serverContent: {
        modelTurn: {
          parts: [
            { inlineData: { mimeType: "audio/pcm;rate=24000", data: "xyz==" } },
          ],
        },
      },
    };
    expect(parseLiveServerMessage(message)).toEqual({
      type: "audio",
      base64Pcm: "xyz==",
    });
  });

  it("skips non-audio parts and finds the audio one among them", () => {
    const message = {
      serverContent: {
        modelTurn: {
          parts: [
            { text: "some caption" },
            { inlineData: { mimeType: "audio/pcm;rate=24000", data: "real-audio" } },
          ],
        },
      },
    };
    expect(parseLiveServerMessage(message)).toEqual({
      type: "audio",
      base64Pcm: "real-audio",
    });
  });

  it("recognizes turnComplete", () => {
    const message = { serverContent: { turnComplete: true } };
    expect(parseLiveServerMessage(message)).toEqual({ type: "turnComplete" });
  });

  it("recognizes an interruption, even over an in-progress turn", () => {
    const message = {
      serverContent: {
        interrupted: true,
        modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "x" } }] },
      },
    };
    expect(parseLiveServerMessage(message)).toEqual({ type: "interrupted" });
  });

  it("falls back to unknown for unrecognized shapes", () => {
    expect(parseLiveServerMessage({ somethingElse: true })).toEqual({
      type: "unknown",
      raw: { somethingElse: true },
    });
    expect(parseLiveServerMessage(null)).toEqual({ type: "unknown", raw: null });
    expect(parseLiveServerMessage("not an object")).toEqual({
      type: "unknown",
      raw: "not an object",
    });
  });
});
