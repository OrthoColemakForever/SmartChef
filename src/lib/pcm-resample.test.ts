import { resamplePCM16 } from "@/lib/pcm-resample";

function int16SamplesToBytes(samples: number[]): Uint8Array {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  samples.forEach((sample, i) => view.setInt16(i * 2, sample, true));
  return bytes;
}

function bytesToInt16Samples(bytes: Uint8Array): number[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const samples: number[] = [];
  for (let i = 0; i < bytes.byteLength / 2; i++) {
    samples.push(view.getInt16(i * 2, true));
  }
  return samples;
}

describe("resamplePCM16", () => {
  it("returns the input unchanged when rates match", () => {
    const bytes = int16SamplesToBytes([100, -200, 300]);
    expect(resamplePCM16(bytes, 16000, 16000)).toBe(bytes);
  });

  it("returns empty output for empty input", () => {
    expect(resamplePCM16(new Uint8Array(0), 24000, 16000).byteLength).toBe(0);
  });

  it("keeps a constant signal constant when downsampling 24kHz -> 16kHz", () => {
    const samples = new Array(30).fill(1000);
    const input = int16SamplesToBytes(samples);
    const output = resamplePCM16(input, 24000, 16000);
    const outputSamples = bytesToInt16Samples(output);

    expect(outputSamples.length).toBe(20); // 30 samples at 1.5x ratio -> 20
    for (const sample of outputSamples) {
      expect(sample).toBe(1000);
    }
  });

  it("reproduces a linear ramp exactly (interpolation is exact for linear data)", () => {
    const samples = Array.from({ length: 31 }, (_, i) => i * 10);
    const input = int16SamplesToBytes(samples);
    const output = resamplePCM16(input, 24000, 16000);
    const outputSamples = bytesToInt16Samples(output);

    outputSamples.forEach((sample, i) => {
      const expected = Math.round(i * 1.5 * 10);
      expect(sample).toBe(expected);
    });
  });

  it("upsamples 16kHz -> 24kHz to more samples than it started with", () => {
    const samples = Array.from({ length: 20 }, (_, i) => i * 5);
    const input = int16SamplesToBytes(samples);
    const output = resamplePCM16(input, 16000, 24000);
    const outputSamples = bytesToInt16Samples(output);

    expect(outputSamples.length).toBeGreaterThan(samples.length);
  });
});
