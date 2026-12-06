import {
  buildCarbonEditPrompt,
  buildCarbonRequestBody,
  parseCarbonResponse,
} from "@/lib/gemini-carbon";
import { Recipe } from "@/lib/recipe-graph";

function makeRecipe(): Recipe {
  return {
    id: "recipe-1",
    name: "Spaghetti",
    categories: ["dinner"],
    servings: 4,
    ingredients: [{ id: "ing-pasta", name: "spaghetti", amount: 1, unit: null }],
    highlightIngredientIDs: [],
    steps: [
      {
        id: "step-boil",
        index: 0,
        command: "Boil the ing(spaghetti)",
        usesIngredientIDs: ["ing-pasta"],
      },
    ],
    substitutions: [],
  };
}

describe("buildCarbonEditPrompt", () => {
  it("includes the recipe name, ids, and the user's instruction", () => {
    const prompt = buildCarbonEditPrompt(makeRecipe(), "add some garlic");
    expect(prompt).toContain("Spaghetti");
    expect(prompt).toContain("ing-pasta");
    expect(prompt).toContain("step-boil");
    expect(prompt).toContain("add some garlic");
  });

  it("instructs the model to reference existing ids and use the ing()/amt()/unit() syntax", () => {
    const prompt = buildCarbonEditPrompt(makeRecipe(), "add some garlic");
    expect(prompt).toContain("never invent an id");
    expect(prompt.toLowerCase()).toContain("ing(name)/amt(amount)/unit(unit)".toLowerCase());
  });
});

describe("buildCarbonRequestBody", () => {
  it("targets gemini-4-carbon with a JSON response format and schema", () => {
    const body = buildCarbonRequestBody(makeRecipe(), "add some garlic") as {
      model: string;
      response_format: { type: string; mime_type: string; schema: object };
    };
    expect(body.model).toBe("gemini-4-carbon");
    expect(body.response_format.mime_type).toBe("application/json");
    expect(body.response_format.schema).toBeTruthy();
  });
});

describe("parseCarbonResponse", () => {
  const operations = [{ type: "add_ingredient", name: "garlic", amount: 2, unit: "clove" }];

  it("parses operations from interaction.output_text", () => {
    const raw = { interaction: { output_text: JSON.stringify({ operations }) } };
    expect(parseCarbonResponse(raw)).toEqual(operations);
  });

  it("falls back to a flat output_text field", () => {
    const raw = { output_text: JSON.stringify({ operations }) };
    expect(parseCarbonResponse(raw)).toEqual(operations);
  });

  it("falls back to a flat outputText field", () => {
    const raw = { outputText: JSON.stringify({ operations }) };
    expect(parseCarbonResponse(raw)).toEqual(operations);
  });

  it("throws when no recognizable output field is present", () => {
    expect(() => parseCarbonResponse({ somethingElse: true })).toThrow();
  });

  it("throws when the output text doesn't contain an operations array", () => {
    const raw = { output_text: JSON.stringify({ notOperations: [] }) };
    expect(() => parseCarbonResponse(raw)).toThrow();
  });
});
