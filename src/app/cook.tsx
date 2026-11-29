import { useEffect, useState } from "react";
import {
  Pressable,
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
import { Colors, Spacing } from "@/constants/theme";
import { useGeminiVoice } from "@/lib/use-gemini-voice";
import { getGeminiApiKey, setGeminiApiKey } from "@/lib/secure-key-store";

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

export default function CookScreen() {
  const [apiKey, setApiKeyState] = useState<string | null | undefined>(
    undefined,
  );
  const [keyInput, setKeyInput] = useState("");
  const { status, errorMessage, start, stop } = useGeminiVoice();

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
    <View style={styles.container}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.three,
    paddingHorizontal: Spacing.five,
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
});
