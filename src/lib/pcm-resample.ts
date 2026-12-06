// Resamples 16-bit little-endian mono PCM between sample rates — used to
// bring Gemini Live's 24kHz output down to the 16kHz this project's audio
// playback module (expo-two-way-audio) supports, without touching native code.

export function resamplePCM16(
  input: Uint8Array,
  inputRate: number,
  outputRate: number,
): Uint8Array {
  if (inputRate === outputRate) return input;

  const inputView = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const inputSampleCount = Math.floor(input.byteLength / 2);
  if (inputSampleCount === 0) return new Uint8Array(0);

  const ratio = inputRate / outputRate;
  const outputSampleCount = Math.floor((inputSampleCount - 1) / ratio) + 1;

  const output = new Uint8Array(outputSampleCount * 2);
  const outputView = new DataView(output.buffer);

  for (let i = 0; i < outputSampleCount; i++) {
    const sourcePosition = i * ratio;
    const indexBefore = Math.floor(sourcePosition);
    const indexAfter = Math.min(indexBefore + 1, inputSampleCount - 1);
    const fraction = sourcePosition - indexBefore;

    const sampleBefore = inputView.getInt16(indexBefore * 2, true);
    const sampleAfter = inputView.getInt16(indexAfter * 2, true);
    const interpolated = Math.round(
      sampleBefore + (sampleAfter - sampleBefore) * fraction,
    );

    outputView.setInt16(i * 2, interpolated, true);
  }

  return output;
}
