import { routeTranscript } from "@/lib/edit-routing";
import { classifyIsEditRequest } from "@/lib/gemini-decision";
import { proposeRecipeEdit } from "@/lib/gemini-carbon";
import { Recipe } from "@/lib/recipe-graph";

jest.mock("@/lib/gemini-decision");
jest.mock("@/lib/gemini-carbon");

const mockClassify = classifyIsEditRequest as jest.MockedFunction<
  typeof classifyIsEditRequest
>;
const mockPropose = proposeRecipeEdit as jest.MockedFunction<
  typeof proposeRecipeEdit
>;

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

beforeEach(() => {
  mockClassify.mockReset();
  mockPropose.mockReset();
});

describe("routeTranscript", () => {
  it("reports not_an_edit without calling anything when there's no active recipe", async () => {
    const result = await routeTranscript("key", "what's next", null);
    expect(result).toEqual({ kind: "not_an_edit" });
    expect(mockClassify).not.toHaveBeenCalled();
  });

  it("reports not_an_edit when Decision 1 classifies it as a plain question", async () => {
    mockClassify.mockResolvedValue({ isEditRequest: false, confidence: 0.9 });
    const result = await routeTranscript("key", "how do I know it's done?", makeRecipe());
    expect(result).toEqual({ kind: "not_an_edit" });
    expect(mockPropose).not.toHaveBeenCalled();
  });

  it("proposes and applies a valid edit when classified as an edit request", async () => {
    mockClassify.mockResolvedValue({ isEditRequest: true, confidence: 0.95 });
    mockPropose.mockResolvedValue([
      { type: "add_ingredient", name: "garlic", amount: 2, unit: "clove" },
    ]);

    const result = await routeTranscript("key", "add some garlic", makeRecipe());

    expect(result.kind).toBe("edit_applied");
    if (result.kind === "edit_applied") {
      expect(result.recipe.ingredients.map((i) => i.name)).toEqual([
        "spaghetti",
        "garlic",
      ]);
    }
  });

  it("reports edit_invalid when Carbon proposes an operation that fails validation", async () => {
    mockClassify.mockResolvedValue({ isEditRequest: true, confidence: 0.95 });
    mockPropose.mockResolvedValue([
      { type: "remove_ingredient", ingredient_id: "does-not-exist" },
    ]);

    const result = await routeTranscript("key", "remove something", makeRecipe());
    expect(result.kind).toBe("edit_invalid");
  });

  it("reports an error if Decision 1 itself throws", async () => {
    mockClassify.mockRejectedValue(new Error("network down"));
    const result = await routeTranscript("key", "add garlic", makeRecipe());
    expect(result).toEqual({ kind: "error", message: "network down" });
  });

  it("reports an error if Carbon itself throws", async () => {
    mockClassify.mockResolvedValue({ isEditRequest: true, confidence: 0.9 });
    mockPropose.mockRejectedValue(new Error("Carbon timed out"));
    const result = await routeTranscript("key", "add garlic", makeRecipe());
    expect(result).toEqual({ kind: "error", message: "Carbon timed out" });
  });
});
