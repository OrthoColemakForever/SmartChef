import { Text, TextStyle } from "react-native";
import { parseStepDisplaySegments, scaleStepCommand } from "@/lib/ing-syntax";

type StepTextProps = {
  command: string;
  scaleMultiplier?: number;
  style?: TextStyle;
  valueStyle?: TextStyle;
};

// Renders a saved step's text with its ing()/amt()/unit() syntax stripped
// and the referenced values bolded — shared by StepRow's non-editable view
// and the active-cooking-session display on /cook.
export function StepText({
  command,
  scaleMultiplier = 1,
  style,
  valueStyle,
}: StepTextProps) {
  return (
    <Text style={style}>
      {parseStepDisplaySegments(scaleStepCommand(command, scaleMultiplier)).map(
        (segment, i) =>
          segment.type === "value" ? (
            <Text key={i} style={valueStyle}>
              {segment.text}
            </Text>
          ) : (
            <Text key={i}>{segment.text}</Text>
          ),
      )}
    </Text>
  );
}
