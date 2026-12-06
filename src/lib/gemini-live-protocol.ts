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

export type FunctionDeclaration = {
  name: string;
  description: string;
  parameters?: {
    type: "object";
    properties: Record<string, { type: string; description?: string }>;
    required?: string[];
  };
};

// The tools exposed to Gemini Live for an active cooking session. Deliberately
// just reads/simple navigation + timers — structural recipe edits (adding,
// removing, substituting ingredients/steps) go through the separate, more
// deliberate Decision-1/Carbon pipeline instead of Live's own function
// calling, since those mutate saved data and need schema validation first.
export const COOKING_TOOLS: FunctionDeclaration[] = [
  {
    name: "get_current_step",
    description:
      "Returns the current step of the recipe currently being cooked, including its position and instruction text.",
  },
  {
    name: "go_to_next_step",
    description: "Advances to the next step of the recipe being cooked.",
  },
  {
    name: "go_to_previous_step",
    description: "Goes back to the previous step of the recipe being cooked.",
  },
  {
    name: "set_timer",
    description:
      "Starts a named countdown timer and alerts the user when it finishes.",
    parameters: {
      type: "object",
      properties: {
        label: {
          type: "string",
          description: 'A short name for the timer, e.g. "pasta" or "sauce".',
        },
        duration_seconds: {
          type: "number",
          description: "How long the timer should run, in seconds.",
        },
      },
      required: ["label", "duration_seconds"],
    },
  },
  {
    name: "cancel_timer",
    description: "Cancels a previously-started timer by its label.",
    parameters: {
      type: "object",
      properties: {
        label: {
          type: "string",
          description: "The label of the timer to cancel.",
        },
      },
      required: ["label"],
    },
  },
];

export function buildSetupMessage(
  model: string,
  tools?: FunctionDeclaration[],
): object {
  return {
    setup: {
      model,
      generationConfig: {
        responseModalities: ["AUDIO"],
      },
      // NOTE: the exact placement of this field as a sibling of
      // generationConfig (rather than nested inside it) is inferred from
      // Google's SDK samples (inputAudioTranscription / input_audio_
      // transcription), not confirmed against raw wire JSON — check this
      // first if user transcripts never arrive once tested live.
      inputAudioTranscription: {},
      ...(tools && tools.length > 0
        ? { tools: [{ functionDeclarations: tools }] }
        : {}),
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

export type FunctionCall = {
  id: string;
  name: string;
  args: Record<string, unknown>;
};

export type FunctionCallResponse = {
  id: string;
  name: string;
  response: Record<string, unknown>;
};

export type LiveServerEvent =
  | { type: "setupComplete" }
  | { type: "audio"; base64Pcm: string }
  | { type: "turnComplete" }
  | { type: "interrupted" }
  | { type: "toolCall"; functionCalls: FunctionCall[] }
  | { type: "inputTranscript"; text: string }
  | { type: "unknown"; raw: unknown };

export function parseLiveServerMessage(raw: unknown): LiveServerEvent {
  if (typeof raw !== "object" || raw === null) {
    return { type: "unknown", raw };
  }

  const message = raw as Record<string, unknown>;

  if ("setupComplete" in message) {
    return { type: "setupComplete" };
  }

  const toolCall = message.toolCall as Record<string, unknown> | undefined;
  if (toolCall && Array.isArray(toolCall.functionCalls)) {
    return {
      type: "toolCall",
      functionCalls: toolCall.functionCalls as FunctionCall[],
    };
  }

  const serverContent = message.serverContent as Record<string, unknown> | undefined;
  if (serverContent) {
    if (serverContent.interrupted === true) {
      return { type: "interrupted" };
    }

    // NOTE: exact field path (serverContent.inputTranscription.text) is
    // inferred from Google's SDK samples, not confirmed against raw wire
    // JSON — check this first if transcripts never arrive once tested
    // live. Checked before audio/turnComplete since a transcript chunk
    // likely arrives in its own message, separate from audio data.
    const inputTranscription = serverContent.inputTranscription as
      | Record<string, unknown>
      | undefined;
    if (typeof inputTranscription?.text === "string") {
      return { type: "inputTranscript", text: inputTranscription.text };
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

// NOTE: unlike every other message shape in this file, the outer wrapper key
// here ("toolResponse") is INFERRED, not directly confirmed against docs —
// only the payload type name (BidiGenerateContentToolResponse) and the SDK
// method (sendToolResponse) were found during research, not the raw wire
// JSON. It follows the same camelCase-of-the-type-name pattern every other
// message here uses (setup, realtimeInput, serverContent, toolCall), but if
// tool responses don't seem to reach the model once this is tested live,
// check this field name FIRST.
export function buildToolResponseMessage(
  responses: FunctionCallResponse[],
): object {
  return {
    toolResponse: {
      functionResponses: responses,
    },
  };
}
