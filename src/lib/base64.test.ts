import { base64ToUint8Array, uint8ArrayToBase64 } from "@/lib/base64";

describe("uint8ArrayToBase64 / base64ToUint8Array", () => {
  it("round-trips arbitrary bytes, including ones that need padding", () => {
    const cases: number[][] = [
      [],
      [0],
      [1, 2],
      [1, 2, 3],
      [1, 2, 3, 4],
      [255, 0, 128, 64, 32, 16, 8, 4, 2, 1],
    ];

    for (const values of cases) {
      const bytes = new Uint8Array(values);
      const encoded = uint8ArrayToBase64(bytes);
      const decoded = base64ToUint8Array(encoded);
      expect(Array.from(decoded)).toEqual(values);
    }
  });

  it("matches a known base64 encoding", () => {
    // "Man" -> "TWFu" is the classic base64 worked example.
    const bytes = new Uint8Array([0x4d, 0x61, 0x6e]);
    expect(uint8ArrayToBase64(bytes)).toBe("TWFu");
    expect(Array.from(base64ToUint8Array("TWFu"))).toEqual([0x4d, 0x61, 0x6e]);
  });

  it("round-trips a realistic PCM-sized chunk", () => {
    const bytes = new Uint8Array(3200); // 100ms of 16kHz 16-bit mono PCM
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = (i * 37) % 256;
    }
    const decoded = base64ToUint8Array(uint8ArrayToBase64(bytes));
    expect(Array.from(decoded)).toEqual(Array.from(bytes));
  });
});
