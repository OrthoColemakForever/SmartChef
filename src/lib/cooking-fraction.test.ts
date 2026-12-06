import {
  formatAsCookingFraction,
  scaleAmountDisplay,
} from "@/lib/cooking-fraction";

describe("formatAsCookingFraction", () => {
  it("formats whole numbers with no fraction", () => {
    expect(formatAsCookingFraction(2)).toBe("2");
    expect(formatAsCookingFraction(0)).toBe("0");
  });

  it("formats a clean standard fraction with no whole part", () => {
    expect(formatAsCookingFraction(0.125)).toBe("1/8");
    expect(formatAsCookingFraction(0.5)).toBe("1/2");
    expect(formatAsCookingFraction(1 / 3)).toBe("1/3");
  });

  it("formats a whole number plus a fraction", () => {
    expect(formatAsCookingFraction(1.5)).toBe("1 1/2");
    expect(formatAsCookingFraction(2.25)).toBe("2 1/4");
  });

  it("rounds a remainder close to 1 up into the whole part", () => {
    expect(formatAsCookingFraction(0.97)).toBe("1");
    expect(formatAsCookingFraction(1.97)).toBe("2");
  });

  it("rounds a remainder close to 0 down to just the whole part", () => {
    expect(formatAsCookingFraction(2.02)).toBe("2");
  });
});

describe("scaleAmountDisplay", () => {
  it("scales a numeric amount and formats it as a fraction", () => {
    expect(scaleAmountDisplay("0.25", 0.5)).toBe("1/8");
    expect(scaleAmountDisplay("4", 0.5)).toBe("2");
    expect(scaleAmountDisplay("1", 3)).toBe("3");
  });

  it("leaves an empty string untouched", () => {
    expect(scaleAmountDisplay("", 2)).toBe("");
  });

  it("leaves non-numeric free text untouched", () => {
    expect(scaleAmountDisplay("a pinch", 2)).toBe("a pinch");
  });
});
