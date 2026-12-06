import {
  buildAudioInputMessage,
  buildLiveWebSocketUrl,
  buildSetupMessage,
  buildToolResponseMessage,
  COOKING_TOOLS,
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
  it("requests audio-only responses and input transcription for the given model", () => {
    expect(buildSetupMessage("models/gemini-3.8-live")).toEqual({
      setup: {
        model: "models/gemini-3.8-live",
        generationConfig: { responseModalities: ["AUDIO"] },
        inputAudioTranscription: {},
      },
    });
  });

  it("includes tool declarations when given", () => {
    const message = buildSetupMessage("models/gemini-3.8-live", COOKING_TOOLS);
    expect(message).toEqual({
      setup: {
        model: "models/gemini-3.8-live",
        generationConfig: { responseModalities: ["AUDIO"] },
        inputAudioTranscription: {},
        tools: [{ functionDeclarations: COOKING_TOOLS }],
      },
    });
  });

  it("omits tools entirely when an empty array is given", () => {
    const message = buildSetupMessage("models/gemini-3.8-live", []);
    expect(message).toEqual({
      setup: {
        model: "models/gemini-3.8-live",
        generationConfig: { responseModalities: ["AUDIO"] },
        inputAudioTranscription: {},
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

  it("extracts a user input-transcription chunk", () => {
    const message = {
      serverContent: { inputTranscription: { text: "add some garlic" } },
    };
    expect(parseLiveServerMessage(message)).toEqual({
      type: "inputTranscript",
      text: "add some garlic",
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

  it("extracts a toolCall's function calls", () => {
    const message = {
      toolCall: {
        functionCalls: [
          { id: "call-1", name: "get_current_step", args: {} },
          { id: "call-2", name: "set_timer", args: { label: "pasta", duration_seconds: 600 } },
        ],
      },
    };
    expect(parseLiveServerMessage(message)).toEqual({
      type: "toolCall",
      functionCalls: [
        { id: "call-1", name: "get_current_step", args: {} },
        { id: "call-2", name: "set_timer", args: { label: "pasta", duration_seconds: 600 } },
      ],
    });
  });
});

describe("buildToolResponseMessage", () => {
  it("wraps function call responses for sending back to Gemini", () => {
    const message = buildToolResponseMessage([
      { id: "call-1", name: "get_current_step", response: { index: 0 } },
    ]);
    expect(message).toEqual({
      toolResponse: {
        functionResponses: [
          { id: "call-1", name: "get_current_step", response: { index: 0 } },
        ],
      },
    });
  });
});
