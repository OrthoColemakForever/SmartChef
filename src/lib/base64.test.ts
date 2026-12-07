import {
  base64ToUint8Array,
  uint8ArrayToBase64,
  utf8BytesToString,
} from "@/lib/base64";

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

describe("utf8BytesToString", () => {
  it("decodes plain ASCII, including JSON", () => {
    const bytes = new Uint8Array([
      123, 34, 97, 34, 58, 49, 125, // {"a":1}
    ]);
    expect(utf8BytesToString(bytes)).toBe('{"a":1}');
  });

  it("decodes a 2-byte UTF-8 character", () => {
    // "café" — é is U+00E9, encoded as 0xC3 0xA9
    const bytes = new Uint8Array([99, 97, 102, 0xc3, 0xa9]);
    expect(utf8BytesToString(bytes)).toBe("café");
  });

  it("decodes a 3-byte UTF-8 character", () => {
    // "中" is U+4E2D, encoded as 0xE4 0xB8 0xAD
    const bytes = new Uint8Array([0xe4, 0xb8, 0xad]);
    expect(utf8BytesToString(bytes)).toBe("中");
  });

  it("decodes a 4-byte UTF-8 character as a surrogate pair", () => {
    // "😀" is U+1F600, encoded as 0xF0 0x9F 0x98 0x80
    const bytes = new Uint8Array([0xf0, 0x9f, 0x98, 0x80]);
    expect(utf8BytesToString(bytes)).toBe("😀");
  });
});
