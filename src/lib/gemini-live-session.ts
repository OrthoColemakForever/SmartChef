import { base64ToUint8Array, uint8ArrayToBase64 } from "@/lib/base64";
import {
  buildAudioInputMessage,
  buildLiveWebSocketUrl,
  buildSetupMessage,
  buildToolResponseMessage,
  COOKING_TOOLS,
  FunctionCall,
  FunctionCallResponse,
  GEMINI_LIVE_OUTPUT_SAMPLE_RATE,
  parseLiveServerMessage,
} from "@/lib/gemini-live-protocol";

const MODEL = "models/gemini-3.8-live";

// React Native's Blob has no .text() method (only slice()/close()) — reading
// its contents requires FileReader's callback-based readAsText instead.
function readBlobAsText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read Blob"));
    reader.readAsText(blob);
  });
}

export type GeminiLiveCallbacks = {
  onReady?: () => void;
  onAudioChunk?: (pcm: Uint8Array, sampleRate: number) => void;
  onTurnComplete?: () => void;
  onInterrupted?: () => void;
  onToolCall?: (functionCalls: FunctionCall[]) => void;
  /** Fires once per turn, with that turn's full accumulated user transcript. */
  onUserTranscript?: (text: string) => void;
  onError?: (error: Error) => void;
  onClose?: () => void;
};

// Thin wrapper around the raw WebSocket I/O — the actual message shapes are
// in gemini-live-protocol.ts, tested there. This class isn't practically
// unit-testable without mocking the global WebSocket, so it stays minimal.
export class GeminiLiveSession {
  private socket: WebSocket | null = null;
  private callbacks: GeminiLiveCallbacks;
  // Transcript chunks may arrive incrementally within a turn (per Google's
  // own docs, this isn't confirmed either way) — accumulate and only hand
  // the caller the full text once the turn completes.
  private pendingTranscript = "";

  constructor(callbacks: GeminiLiveCallbacks = {}) {
    this.callbacks = callbacks;
  }

  connect(apiKey: string): void {
    const socket = new WebSocket(buildLiveWebSocketUrl(apiKey));
    this.socket = socket;

    socket.onopen = () => {
      socket.send(JSON.stringify(buildSetupMessage(MODEL, COOKING_TOOLS)));
    };

    socket.onmessage = async (event) => {
      try {
        // Gemini sends frames as binary, so React Native delivers event.data
        // as a Blob rather than a string — read it out before parsing.
        const raw =
          typeof event.data === "string"
            ? event.data
            : await readBlobAsText(event.data as Blob);
        const data = JSON.parse(raw);
        const parsed = parseLiveServerMessage(data);

        switch (parsed.type) {
          case "setupComplete":
            this.callbacks.onReady?.();
            break;
          case "audio":
            this.callbacks.onAudioChunk?.(
              base64ToUint8Array(parsed.base64Pcm),
              GEMINI_LIVE_OUTPUT_SAMPLE_RATE,
            );
            break;
          case "turnComplete": {
            const transcript = this.pendingTranscript.trim();
            this.pendingTranscript = "";
            if (transcript !== "") {
              this.callbacks.onUserTranscript?.(transcript);
            }
            this.callbacks.onTurnComplete?.();
            break;
          }
          case "interrupted":
            this.pendingTranscript = "";
            this.callbacks.onInterrupted?.();
            break;
          case "toolCall":
            this.callbacks.onToolCall?.(parsed.functionCalls);
            break;
          case "inputTranscript":
            this.pendingTranscript += parsed.text;
            break;
          case "unknown":
            break;
        }
      } catch (error) {
        this.callbacks.onError?.(
          error instanceof Error ? error : new Error(String(error)),
        );
      }
    };

    socket.onerror = () => {
      this.callbacks.onError?.(new Error("Gemini Live connection error"));
    };

    socket.onclose = () => {
      this.callbacks.onClose?.();
    };
  }

  sendAudioChunk(pcm16kHz: Uint8Array): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(
      JSON.stringify(buildAudioInputMessage(uint8ArrayToBase64(pcm16kHz))),
    );
  }

  sendToolResponse(responses: FunctionCallResponse[]): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify(buildToolResponseMessage(responses)));
  }

  disconnect(): void {
    this.socket?.close();
    this.socket = null;
  }
}
