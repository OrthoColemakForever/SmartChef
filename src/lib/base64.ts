// Hermes (React Native's JS engine) has no Node `Buffer`, so base64 <-> bytes
// needs its own implementation rather than assuming one exists — used for
// encoding/decoding raw PCM audio chunks sent to/from the Gemini Live API.

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let result = "";

  for (let i = 0; i < bytes.length; i += 3) {
    const byte1 = bytes[i];
    const byte2 = bytes[i + 1];
    const byte3 = bytes[i + 2];

    result += CHARS[byte1 >> 2];
    result += CHARS[((byte1 & 0x03) << 4) | (byte2 === undefined ? 0 : byte2 >> 4)];
    result += byte2 === undefined ? "=" : CHARS[((byte2 & 0x0f) << 2) | (byte3 === undefined ? 0 : byte3 >> 6)];
    result += byte3 === undefined ? "=" : CHARS[byte3 & 0x3f];
  }

  return result;
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/=+$/, "");
  const bytes: number[] = [];

  let buffer = 0;
  let bitsFilled = 0;

  for (const char of clean) {
    const value = CHARS.indexOf(char);
    if (value === -1) continue;

    buffer = (buffer << 6) | value;
    bitsFilled += 6;

    if (bitsFilled >= 8) {
      bitsFilled -= 8;
      bytes.push((buffer >> bitsFilled) & 0xff);
    }
  }

  return new Uint8Array(bytes);
}
