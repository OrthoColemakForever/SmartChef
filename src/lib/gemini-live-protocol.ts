// Pure message building/parsing for the Gemini Live API's BidiGenerateContent
// WebSocket protocol — kept separate from gemini-live-session.ts (the actual
// WebSocket I/O) so the protocol logic is unit-testable without a real socket.

export const GEMINI_LIVE_INPUT_SAMPLE_RATE = 16000;
export const GEMINI_LIVE_OUTPUT_SAMPLE_RATE = 24000;

export function buildLiveWebSocketUrl(apiKey: string): string {
  return (
    "wss://generativelanguage.googleapis.com/ws/" +
    "google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent" +
    `?key=${encodeURIComponent(apiKey)}`
  );
}

export function buildSetupMessage(model: string): object {
  return {
    setup: {
      model,
      generationConfig: {
        responseModalities: ["AUDIO"],
      },
    },
  };
}

export function buildAudioInputMessage(base64Pcm: string): object {
  return {
    realtimeInput: {
      audio: {
        data: base64Pcm,
        mimeType: `audio/pcm;rate=${GEMINI_LIVE_INPUT_SAMPLE_RATE}`,
      },
    },
  };
}

export type LiveServerEvent =
  | { type: "setupComplete" }
  | { type: "audio"; base64Pcm: string }
  | { type: "turnComplete" }
  | { type: "interrupted" }
  | { type: "unknown"; raw: unknown };

export function parseLiveServerMessage(raw: unknown): LiveServerEvent {
  if (typeof raw !== "object" || raw === null) {
    return { type: "unknown", raw };
  }

  const message = raw as Record<string, unknown>;

  if ("setupComplete" in message) {
    return { type: "setupComplete" };
  }

  const serverContent = message.serverContent as Record<string, unknown> | undefined;
  if (serverContent) {
    if (serverContent.interrupted === true) {
      return { type: "interrupted" };
    }

    const modelTurn = serverContent.modelTurn as Record<string, unknown> | undefined;
    const parts = modelTurn?.parts as Array<Record<string, unknown>> | undefined;
    const audioPart = parts?.find((part) => {
      const inlineData = part.inlineData as Record<string, unknown> | undefined;
      return typeof inlineData?.mimeType === "string" && inlineData.mimeType.startsWith("audio/");
    });
    if (audioPart) {
      const inlineData = audioPart.inlineData as Record<string, unknown>;
      return { type: "audio", base64Pcm: inlineData.data as string };
    }

    if (serverContent.turnComplete === true) {
      return { type: "turnComplete" };
    }
  }

  return { type: "unknown", raw };
}
