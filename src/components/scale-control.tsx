import { Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Spacing } from "@/constants/theme";

export const SCALE_PRESETS = [0.5, 1, 2, 3];

type ScaleControlProps = {
  value: number;
  onChange: (value: number) => void;
};

function formatMultiplierLabel(multiplier: number): string {
  return `${multiplier % 1 === 0 ? multiplier : multiplier.toFixed(1)}x`;
}

export function ScaleControl({ value, onChange }: ScaleControlProps) {
  const currentIndex = SCALE_PRESETS.indexOf(value);
  const atStart = currentIndex <= 0;
  const atEnd = currentIndex >= SCALE_PRESETS.length - 1;

  function step(offset: number) {
    const nextIndex = currentIndex + offset;
    if (nextIndex < 0 || nextIndex >= SCALE_PRESETS.length) return;
    onChange(SCALE_PRESETS[nextIndex]);
  }

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => step(-1)}
        disabled={atStart}
        hitSlop={Spacing.two}
      >
        <Text style={[styles.arrow, atStart && styles.arrowDisabled]}>
          {"<"}
        </Text>
      </Pressable>

      <View style={styles.segments}>
        {SCALE_PRESETS.map((preset) => {
          const isSelected = preset === value;
          return (
            <Pressable
              key={preset}
              onPress={() => onChange(preset)}
              style={[styles.segment, isSelected && styles.segmentSelected]}
            >
              <Text
                style={[
                  styles.segmentText,
                  isSelected && styles.segmentTextSelected,
                ]}
              >
                {formatMultiplierLabel(preset)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => step(1)} disabled={atEnd} hitSlop={Spacing.two}>
        <Text style={[styles.arrow, atEnd && styles.arrowDisabled]}>
          {">"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  arrow: {
    fontSize: 34,
    fontWeight: "700",
    color: Colors.accent,
  },
  arrowDisabled: {
    color: Colors.backgroundSelected,
  },
  segments: {
    flexDirection: "row",
    backgroundColor: Colors.backgroundElement,
    borderRadius: Spacing.three,
    borderWidth: 1,
    borderColor: Colors.backgroundSelected,
    overflow: "hidden",
  },
  segment: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  segmentSelected: {
    backgroundColor: Colors.accent,
  },
  segmentText: {
    fontSize: 24,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  segmentTextSelected: {
    color: "#ffffff",
  },
});
