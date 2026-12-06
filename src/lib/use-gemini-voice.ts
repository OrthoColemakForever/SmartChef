import { useCallback, useEffect, useRef, useState } from "react";
import { SQLiteDatabase } from "expo-sqlite";
import {
  bargeIn,
  initialize,
  playPCMData,
  tearDown,
  toggleRecording,
  useExpoTwoWayAudioEventListener,
  useMicrophonePermissions,
} from "@equationalapplications/expo-two-way-audio";
import { GeminiLiveSession } from "@/lib/gemini-live-session";
import { resamplePCM16 } from "@/lib/pcm-resample";
import { getGeminiApiKey } from "@/lib/secure-key-store";
import { executeToolCall } from "@/lib/gemini-tools";
import { routeTranscript } from "@/lib/edit-routing";
import { useCookingSessionStore } from "@/lib/cooking-session-store";
import { updateRecipe } from "@/lib/database";

// expo-two-way-audio is fixed to 16kHz for both mic capture and playback —
// this happens to match Gemini Live's required *input* rate exactly (no
// conversion needed there), but Gemini's *output* is 24kHz, so audio coming
// back from Gemini needs resampling down to this rate before playback.
const TWO_WAY_AUDIO_SAMPLE_RATE = 16000;

export type GeminiVoiceStatus = "idle" | "connecting" | "connected" | "error";

export function useGeminiVoice(db: SQLiteDatabase) {
  const [permission, requestPermission] = useMicrophonePermissions();
  const [status, setStatus] = useState<GeminiVoiceStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const sessionRef = useRef<GeminiLiveSession | null>(null);
  const apiKeyRef = useRef<string | null>(null);

  useEffect(() => {
    initialize();
    return () => {
      sessionRef.current?.disconnect();
      tearDown();
    };
  }, []);

  useExpoTwoWayAudioEventListener(
    "onMicrophoneData",
    useCallback((event) => {
      sessionRef.current?.sendAudioChunk(event.data);
    }, []),
  );

  const start = useCallback(async () => {
    setStatus("connecting");
    setErrorMessage(null);

    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setStatus("error");
        setErrorMessage(
          "Microphone permission is required to talk to Little Chef.",
        );
        return;
      }
    }

    const apiKey = await getGeminiApiKey();
    if (!apiKey) {
      setStatus("error");
      setErrorMessage("No Gemini API key saved yet.");
      return;
    }
    apiKeyRef.current = apiKey;

    const session = new GeminiLiveSession({
      onReady: () => {
        setStatus("connected");
        toggleRecording(true);
      },
      onAudioChunk: (pcm, sampleRate) => {
        const resampled = resamplePCM16(
          pcm,
          sampleRate,
          TWO_WAY_AUDIO_SAMPLE_RATE,
        );
        playPCMData(resampled);
      },
      onInterrupted: () => {
        bargeIn();
      },
      onToolCall: async (functionCalls) => {
        const responses = await Promise.all(
          functionCalls.map((call) => executeToolCall(call)),
        );
        sessionRef.current?.sendToolResponse(responses);
      },
      onUserTranscript: async (transcript) => {
        const apiKey = apiKeyRef.current;
        if (!apiKey) return;

        const { recipe, updateRecipeInSession } =
          useCookingSessionStore.getState();

        const result = await routeTranscript(apiKey, transcript, recipe);

        switch (result.kind) {
          case "edit_applied":
            updateRecipeInSession(result.recipe);
            try {
              await updateRecipe(db, result.recipe);
            } catch (error) {
              setErrorMessage(
                error instanceof Error
                  ? `Edit applied but failed to save: ${error.message}`
                  : "Edit applied but failed to save.",
              );
            }
            break;
          case "edit_invalid":
            setErrorMessage(
              `The assistant's proposed edit didn't look right, so it wasn't applied: ${result.errors.join("; ")}`,
            );
            break;
          case "error":
            setErrorMessage(result.message);
            break;
          case "not_an_edit":
            break;
        }
      },
      onError: (error) => {
        setStatus("error");
        setErrorMessage(error.message);
      },
      onClose: () => {
        setStatus("idle");
        toggleRecording(false);
      },
    });

    sessionRef.current = session;
    session.connect(apiKey);
  }, [permission, requestPermission]);

  const stop = useCallback(() => {
    toggleRecording(false);
    sessionRef.current?.disconnect();
    sessionRef.current = null;
    setStatus("idle");
  }, []);

  return { status, errorMessage, start, stop };
}
