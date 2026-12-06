import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSQLiteContext } from "expo-sqlite";
import { Colors, Spacing } from "@/constants/theme";
import { useGeminiVoice } from "@/lib/use-gemini-voice";
import { getGeminiApiKey, setGeminiApiKey } from "@/lib/secure-key-store";
import { useCookingSessionStore } from "@/lib/cooking-session-store";
import { StepText } from "@/components/step-text";
import { cancelTimer } from "@/lib/timers";
import { formatRemainingTime, remainingMillis } from "@/lib/timer-format";

const BAR_COUNT = 5;
const MIN_HEIGHT = 12;
const MAX_HEIGHT = 72;
const DURATION = 500;

function WaveformBar({ delay }: { delay: number }) {
  const height = useSharedValue(MIN_HEIGHT);

  useEffect(() => {
    height.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(MAX_HEIGHT, { duration: DURATION }),
          withTiming(MIN_HEIGHT, { duration: DURATION }),
        ),
        -1,
        false,
      ),
    );
  }, [delay, height]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value,
  }));

  return <Animated.View style={[styles.bar, animatedStyle]} />;
}

function CookingSession() {
  const recipe = useCookingSessionStore((state) => state.recipe)!;
  const scaleMultiplier = useCookingSessionStore((state) => state.scaleMultiplier);
  const currentStepIndex = useCookingSessionStore((state) => state.currentStepIndex);
  const timers = useCookingSessionStore((state) => state.timers);
  const nextStep = useCookingSessionStore((state) => state.nextStep);
  const previousStep = useCookingSessionStore((state) => state.previousStep);
  const removeTimer = useCookingSessionStore((state) => state.removeTimer);
  const endSession = useCookingSessionStore((state) => state.endSession);

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (timers.length === 0) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [timers.length]);

  async function handleEndCooking() {
    await Promise.all(timers.map((timer) => cancelTimer(timer)));
    endSession();
  }

  async function handleCancelTimer(timerId: string) {
    const timer = timers.find((t) => t.id === timerId);
    if (timer) await cancelTimer(timer);
    removeTimer(timerId);
  }

  const step = recipe.steps[currentStepIndex];

  return (
    <View style={styles.sessionContainer}>
      <Text style={styles.recipeName}>{recipe.name}</Text>
      <Text style={styles.stepCounter}>
        Step {currentStepIndex + 1} of {recipe.steps.length}
      </Text>

      {step && (
        <StepText
          command={step.command}
          scaleMultiplier={scaleMultiplier}
          style={styles.stepText}
          valueStyle={styles.stepTextValue}
        />
      )}

      <View style={styles.stepNav}>
        <Pressable
          onPress={previousStep}
          disabled={currentStepIndex === 0}
          style={[styles.navButton, currentStepIndex === 0 && styles.navButtonDisabled]}
        >
          <Text style={styles.navButtonText}>Previous</Text>
        </Pressable>
        <Pressable
          onPress={nextStep}
          disabled={currentStepIndex === recipe.steps.length - 1}
          style={[
            styles.navButton,
            currentStepIndex === recipe.steps.length - 1 && styles.navButtonDisabled,
          ]}
        >
          <Text style={styles.navButtonText}>Next</Text>
        </Pressable>
      </View>

      {timers.length > 0 && (
        <View style={styles.timersBox}>
          {timers.map((timer) => (
            <View key={timer.id} style={styles.timerRow}>
              <Text style={styles.timerLabel}>{timer.label}</Text>
              <Text style={styles.timerValue}>
                {formatRemainingTime(
                  remainingMillis(timer.startedAt, timer.durationSeconds, now),
                )}
              </Text>
              <Pressable onPress={() => handleCancelTimer(timer.id)}>
                <Text style={styles.timerCancel}>Cancel</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <Pressable onPress={handleEndCooking}>
        <Text style={styles.endCooking}>End Cooking</Text>
      </Pressable>
    </View>
  );
}

export default function CookScreen() {
  const [apiKey, setApiKeyState] = useState<string | null | undefined>(
    undefined,
  );
  const [keyInput, setKeyInput] = useState("");
  const db = useSQLiteContext();
  const { status, errorMessage, start, stop } = useGeminiVoice(db);
  const hasSession = useCookingSessionStore((state) => state.recipe !== null);

  useEffect(() => {
    getGeminiApiKey().then(setApiKeyState);
  }, []);

  async function handleSaveKey() {
    const trimmed = keyInput.trim();
    if (trimmed === "") return;
    await setGeminiApiKey(trimmed);
    setApiKeyState(trimmed);
    setKeyInput("");
  }

  if (apiKey === undefined) {
    return <View style={styles.container} />;
  }

  if (!apiKey) {
    return (
      <View style={styles.container}>
        <Text style={styles.label}>Enter your Gemini API key</Text>
        <TextInput
          value={keyInput}
          onChangeText={setKeyInput}
          placeholder="Gemini API key"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          style={styles.input}
        />
        <Pressable onPress={handleSaveKey} style={styles.button}>
          <Text style={styles.buttonText}>Save</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      style={{ backgroundColor: Colors.background }}
    >
      {hasSession && <CookingSession />}

      {status === "connected" ? (
        <View style={styles.waveform}>
          {Array.from({ length: BAR_COUNT }, (_, index) => (
            <WaveformBar key={index} delay={index * 120} />
          ))}
        </View>
      ) : (
        <Text style={styles.label}>
          {status === "connecting" ? "Connecting…" : "Tap to start talking"}
        </Text>
      )}

      {errorMessage && <Text style={styles.error}>{errorMessage}</Text>}

      <Pressable
        onPress={status === "connected" ? stop : start}
        style={styles.button}
      >
        <Text style={styles.buttonText}>
          {status === "connected" ? "Stop" : "Start Talking"}
        </Text>
      </Pressable>

      <Pressable
        onPress={() => {
          setApiKeyState(null);
        }}
      >
        <Text style={styles.changeKey}>Change API key</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.three,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.five,
  },
  waveform: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
    height: MAX_HEIGHT,
  },
  bar: {
    width: 10,
    borderRadius: 5,
    backgroundColor: Colors.accent,
  },
  label: {
    fontSize: 22,
    color: Colors.textSecondary,
  },
  error: {
    fontSize: 16,
    color: "#c44536",
    textAlign: "center",
  },
  input: {
    width: "100%",
    maxWidth: 420,
    borderWidth: 1,
    borderColor: Colors.backgroundSelected,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 18,
    color: Colors.text,
  },
  button: {
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.three,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "600",
  },
  changeKey: {
    color: Colors.textSecondary,
    fontSize: 14,
    textDecorationLine: "underline",
  },
  sessionContainer: {
    width: "100%",
    maxWidth: 560,
    alignItems: "center",
    gap: Spacing.three,
    backgroundColor: Colors.backgroundElement,
    borderRadius: Spacing.three,
    padding: Spacing.four,
    marginBottom: Spacing.three,
  },
  recipeName: {
    fontSize: 28,
    fontWeight: "700",
    color: Colors.text,
  },
  stepCounter: {
    fontSize: 16,
    color: Colors.textSecondary,
  },
  stepText: {
    fontSize: 24,
    color: Colors.text,
    textAlign: "center",
  },
  stepTextValue: {
    fontWeight: "700",
  },
  stepNav: {
    flexDirection: "row",
    gap: Spacing.three,
  },
  navButton: {
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  navButtonDisabled: {
    backgroundColor: Colors.backgroundSelected,
  },
  navButtonText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "600",
  },
  timersBox: {
    width: "100%",
    gap: Spacing.two,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.background,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  timerLabel: {
    fontSize: 18,
    color: Colors.text,
    flex: 1,
  },
  timerValue: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.accent,
    marginRight: Spacing.three,
  },
  timerCancel: {
    color: Colors.textSecondary,
    fontSize: 14,
    textDecorationLine: "underline",
  },
  endCooking: {
    color: "#c44536",
    fontSize: 16,
    fontWeight: "600",
  },
});
