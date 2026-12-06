import {
  formatAsCookingFraction,
  scaleAmountDisplay,
  scaleIngredientDisplay,
  simplifyVolumeUnit,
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

describe("simplifyVolumeUnit", () => {
  it("converts tbsp up to cup when it lands on a standard measuring line", () => {
    expect(simplifyVolumeUnit(12, "tbsp")).toEqual({ amount: 0.75, unit: "cup" });
    expect(simplifyVolumeUnit(16, "tbsp")).toEqual({ amount: 1, unit: "cup" });
    expect(simplifyVolumeUnit(8, "tbsp")).toEqual({ amount: 0.5, unit: "cup" });
  });

  it("converts tsp up to cup the same way", () => {
    // 48 tsp = 1 cup
    expect(simplifyVolumeUnit(36, "tsp")).toEqual({ amount: 0.75, unit: "cup" });
  });

  it("leaves tbsp alone when the cup equivalent isn't a standard line", () => {
    // 6 tbsp = 3/8 cup, not a real measuring-cup marking
    expect(simplifyVolumeUnit(6, "tbsp")).toEqual({ amount: 6, unit: "tbsp" });
  });

  it("leaves non-volume units (and already-cup amounts) untouched", () => {
    expect(simplifyVolumeUnit(3, "clove")).toEqual({ amount: 3, unit: "clove" });
    expect(simplifyVolumeUnit(2, "cup")).toEqual({ amount: 2, unit: "cup" });
    expect(simplifyVolumeUnit(5, null)).toEqual({ amount: 5, unit: null });
  });
});

describe("scaleIngredientDisplay", () => {
  it("scales, simplifies the unit, and formats the amount together", () => {
    expect(scaleIngredientDisplay("4", "tbsp", 3)).toEqual({
      amount: "3/4",
      unit: "cup",
    });
  });

  it("stays in the original unit when simplification doesn't apply", () => {
    expect(scaleIngredientDisplay("2", "tbsp", 1)).toEqual({
      amount: "2",
      unit: "tbsp",
    });
  });

  it("leaves non-numeric amounts untouched, including the unit", () => {
    expect(scaleIngredientDisplay("a pinch", "tbsp", 2)).toEqual({
      amount: "a pinch",
      unit: "tbsp",
    });
  });
});
