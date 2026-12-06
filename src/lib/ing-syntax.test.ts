import {
  applyIngredientSelection,
  filterIngredientNames,
  findOpenIngContext,
  findUnresolvedReferences,
  levenshteinDistance,
  parseIngredientReferences,
  parseStepDisplaySegments,
  scaleStepCommand,
  stepCommandToPlainText,
} from "@/lib/ing-syntax";

describe("findOpenIngContext", () => {
  it("detects an open ing( right at the cursor", () => {
    const text = "Add ing(chick";
    const context = findOpenIngContext(text, text.length);
    expect(context).toEqual({ start: 8, query: "chick" });
  });

  it("returns null when there's no ing( at all", () => {
    const text = "Bake for 10 minutes";
    expect(findOpenIngContext(text, text.length)).toBeNull();
  });

  it("returns null once the ing( has already been closed", () => {
    const text = "Add ing(chicken) to the pan";
    expect(findOpenIngContext(text, text.length)).toBeNull();
  });

  it("isn't fooled by an unrelated ing( later in the text", () => {
    const text = "Add ing(chicken) then ing(salt";
    const cursorRightAfterFirstClose = "Add ing(chicken) then ".length;
    expect(findOpenIngContext(text, cursorRightAfterFirstClose)).toBeNull();
  });
});

describe("applyIngredientSelection", () => {
  it("splices the chosen name in and closes the parenthesis", () => {
    const text = "Add ing(chick";
    const context = findOpenIngContext(text, text.length)!;
    const result = applyIngredientSelection(
      text,
      context,
      text.length,
      "chicken breasts",
    );
    expect(result.text).toBe("Add ing(chicken breasts)");
    expect(result.cursorPosition).toBe(result.text.length);
  });

  it("preserves text typed after the cursor", () => {
    const text = "Add ing(chick to the pan";
    const cursor = "Add ing(chick".length;
    const context = findOpenIngContext(text, cursor)!;
    const result = applyIngredientSelection(text, context, cursor, "chicken");
    expect(result.text).toBe("Add ing(chicken) to the pan");
  });
});

describe("filterIngredientNames", () => {
  const names = ["chicken breasts", "chicken broth", "salt", ""];

  it("matches by substring, case-insensitively", () => {
    expect(filterIngredientNames(names, "CHICK")).toEqual([
      "chicken breasts",
      "chicken broth",
    ]);
  });

  it("returns every non-empty name when the query is blank", () => {
    expect(filterIngredientNames(names, "")).toEqual([
      "chicken breasts",
      "chicken broth",
      "salt",
    ]);
  });

  it("returns nothing when nothing matches", () => {
    expect(filterIngredientNames(names, "zzz")).toEqual([]);
  });
});

describe("parseIngredientReferences", () => {
  const names = ["chicken breasts", "salt"];

  it("resolves references that exactly match, case-insensitively", () => {
    const text = "Season the ing(Chicken Breasts) with ing(salt)";
    expect(parseIngredientReferences(text, names)).toEqual([
      "chicken breasts",
      "salt",
    ]);
  });

  it("skips references that don't match anything", () => {
    const text = "Add ing(pepper) to taste";
    expect(parseIngredientReferences(text, names)).toEqual([]);
  });
});

describe("findUnresolvedReferences", () => {
  const names = ["chicken breasts", "salt"];

  it("finds no issues when every reference resolves", () => {
    const text = "Cook the ing(chicken breasts)";
    expect(findUnresolvedReferences(text, names)).toEqual([]);
  });

  it("flags a reference that doesn't match, with a close-match suggestion", () => {
    const text = "Cook the ing(chiken breasts)";
    const result = findUnresolvedReferences(text, names);
    expect(result).toEqual([
      { raw: "chiken breasts", suggestion: "chicken breasts" },
    ]);
  });

  it("suggests nothing when no ingredient is close enough", () => {
    const text = "Add ing(xyz)";
    const result = findUnresolvedReferences(text, names);
    expect(result).toEqual([{ raw: "xyz", suggestion: null }]);
  });
});

describe("parseStepDisplaySegments", () => {
  it("strips the keyword and parens, keeping the inner value as its own segment", () => {
    const text = "Bake amt(2) unit(lbs) of ing(chicken) in the oven";
    expect(parseStepDisplaySegments(text)).toEqual([
      { type: "text", text: "Bake " },
      { type: "value", text: "2" },
      { type: "text", text: " " },
      { type: "value", text: "lbs" },
      { type: "text", text: " of " },
      { type: "value", text: "chicken" },
      { type: "text", text: " in the oven" },
    ]);
  });

  it("returns a single text segment when there's no keyword at all", () => {
    expect(parseStepDisplaySegments("Preheat the oven")).toEqual([
      { type: "text", text: "Preheat the oven" },
    ]);
  });

  it("handles a keyword at the very start or end of the string", () => {
    expect(parseStepDisplaySegments("ing(salt) to taste")).toEqual([
      { type: "value", text: "salt" },
      { type: "text", text: " to taste" },
    ]);
    expect(parseStepDisplaySegments("Add the ing(salt)")).toEqual([
      { type: "text", text: "Add the " },
      { type: "value", text: "salt" },
    ]);
  });
});

describe("scaleStepCommand", () => {
  it("scales a numeric amt() value and reformats it as a cooking fraction", () => {
    const text = "Bake amt(2) unit(cups) of ing(flour)";
    expect(scaleStepCommand(text, 0.5)).toBe("Bake amt(1) unit(cups) of ing(flour)");
  });

  it("leaves everything unchanged at 1x", () => {
    const text = "Bake amt(2) unit(cups) of ing(flour)";
    expect(scaleStepCommand(text, 1)).toBe(text);
  });

  it("scales multiple amt() occurrences independently", () => {
    const text = "Use amt(0.25) unit(cup) now and amt(0.75) unit(cup) later";
    expect(scaleStepCommand(text, 2)).toBe(
      "Use amt(1/2) unit(cup) now and amt(1 1/2) unit(cup) later",
    );
  });

  it("leaves a non-numeric amt() value untouched", () => {
    const text = "Add amt(a pinch) unit(salt)";
    expect(scaleStepCommand(text, 2)).toBe(text);
  });

  it("never touches ing() or unit()", () => {
    const text = "ing(sugar) amt(1) unit(tbsp)";
    expect(scaleStepCommand(text, 3)).toBe("ing(sugar) amt(3) unit(tbsp)");
  });
});

describe("stepCommandToPlainText", () => {
  it("strips the syntax and flattens to plain text", () => {
    const text = "Bake amt(2) unit(cups) of ing(flour) in the oven";
    expect(stepCommandToPlainText(text, 1)).toBe(
      "Bake 2 cups of flour in the oven",
    );
  });

  it("applies scaling before flattening", () => {
    const text = "Add amt(0.25) unit(cup) of ing(sugar)";
    expect(stepCommandToPlainText(text, 2)).toBe("Add 1/2 cup of sugar");
  });
});

describe("levenshteinDistance", () => {
  it("is zero for identical strings", () => {
    expect(levenshteinDistance("chicken", "chicken")).toBe(0);
  });

  it("counts a single substitution as distance 1", () => {
    expect(levenshteinDistance("chiken", "chicken")).toBe(1);
  });

  it("counts insertions and deletions correctly", () => {
    expect(levenshteinDistance("cat", "cats")).toBe(1);
    expect(levenshteinDistance("cats", "cat")).toBe(1);
  });
});
