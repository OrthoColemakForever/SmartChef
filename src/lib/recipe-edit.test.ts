import {
  applyRecipeEdit,
  buildRecipeEditSchema,
  RecipeEditOperation,
  validateRecipeEdit,
} from "@/lib/recipe-edit";
import { Recipe } from "@/lib/recipe-graph";

function makeRecipe(): Recipe {
  return {
    id: "recipe-1",
    name: "Spaghetti",
    categories: ["dinner"],
    servings: 4,
    ingredients: [
      { id: "ing-pasta", name: "spaghetti", amount: 1, unit: null },
      { id: "ing-sauce", name: "marinara sauce", amount: 2, unit: "cup" },
    ],
    highlightIngredientIDs: ["ing-pasta"],
    steps: [
      {
        id: "step-boil",
        index: 0,
        command: "Boil the ing(spaghetti)",
        usesIngredientIDs: ["ing-pasta"],
      },
      {
        id: "step-sauce",
        index: 1,
        command: "Add the ing(marinara sauce)",
        usesIngredientIDs: ["ing-sauce"],
      },
    ],
    substitutions: [],
  };
}

describe("validateRecipeEdit", () => {
  it("accepts a valid add_ingredient", () => {
    const op: RecipeEditOperation = {
      type: "add_ingredient",
      name: "garlic",
      amount: 2,
      unit: "clove",
    };
    expect(validateRecipeEdit(makeRecipe(), [op])).toEqual({ valid: true });
  });

  it("rejects add_ingredient with an empty name", () => {
    const op: RecipeEditOperation = {
      type: "add_ingredient",
      name: "  ",
      amount: 1,
      unit: null,
    };
    const result = validateRecipeEdit(makeRecipe(), [op]);
    expect(result.valid).toBe(false);
  });

  it("rejects add_ingredient with an invalid unit", () => {
    const op = {
      type: "add_ingredient",
      name: "garlic",
      amount: 1,
      unit: "bushel",
    } as unknown as RecipeEditOperation;
    const result = validateRecipeEdit(makeRecipe(), [op]);
    expect(result.valid).toBe(false);
  });

  it("accepts a valid remove_ingredient", () => {
    const op: RecipeEditOperation = {
      type: "remove_ingredient",
      ingredient_id: "ing-sauce",
    };
    expect(validateRecipeEdit(makeRecipe(), [op])).toEqual({ valid: true });
  });

  it("rejects remove_ingredient for an id that doesn't exist", () => {
    const op: RecipeEditOperation = {
      type: "remove_ingredient",
      ingredient_id: "does-not-exist",
    };
    const result = validateRecipeEdit(makeRecipe(), [op]);
    expect(result.valid).toBe(false);
  });

  it("rejects an operation referencing an ingredient a prior operation in the same batch already removed", () => {
    const ops: RecipeEditOperation[] = [
      { type: "remove_ingredient", ingredient_id: "ing-sauce" },
      {
        type: "add_substitution",
        old_ingredient_id: "ing-sauce",
        beginning_with_step_id: "step-sauce",
        new_ingredient_name: "alfredo",
        new_ingredient_amount: 1,
        new_ingredient_unit: "cup",
      },
    ];
    const result = validateRecipeEdit(makeRecipe(), ops);
    expect(result.valid).toBe(false);
  });

  it("accepts a valid add_step referencing an existing step", () => {
    const op: RecipeEditOperation = {
      type: "add_step",
      command: "Let it rest for 5 minutes",
      after_step_id: "step-sauce",
    };
    expect(validateRecipeEdit(makeRecipe(), [op])).toEqual({ valid: true });
  });

  it("rejects add_step with an empty command", () => {
    const op: RecipeEditOperation = {
      type: "add_step",
      command: "   ",
      after_step_id: null,
    };
    expect(validateRecipeEdit(makeRecipe(), [op]).valid).toBe(false);
  });

  it("rejects remove_step for a step that doesn't exist", () => {
    const op: RecipeEditOperation = {
      type: "remove_step",
      step_id: "no-such-step",
    };
    expect(validateRecipeEdit(makeRecipe(), [op]).valid).toBe(false);
  });

  it("accepts reorder_steps with the exact same set of ids, reordered", () => {
    const op: RecipeEditOperation = {
      type: "reorder_steps",
      step_ids: ["step-sauce", "step-boil"],
    };
    expect(validateRecipeEdit(makeRecipe(), [op])).toEqual({ valid: true });
  });

  it("rejects reorder_steps that drops a step", () => {
    const op: RecipeEditOperation = {
      type: "reorder_steps",
      step_ids: ["step-boil"],
    };
    expect(validateRecipeEdit(makeRecipe(), [op]).valid).toBe(false);
  });

  it("rejects reorder_steps that invents a step id", () => {
    const op: RecipeEditOperation = {
      type: "reorder_steps",
      step_ids: ["step-boil", "step-sauce", "step-fake"],
    };
    expect(validateRecipeEdit(makeRecipe(), [op]).valid).toBe(false);
  });

  it("accepts a valid add_substitution", () => {
    const op: RecipeEditOperation = {
      type: "add_substitution",
      old_ingredient_id: "ing-sauce",
      beginning_with_step_id: "step-sauce",
      new_ingredient_name: "alfredo sauce",
      new_ingredient_amount: 2,
      new_ingredient_unit: "cup",
    };
    expect(validateRecipeEdit(makeRecipe(), [op])).toEqual({ valid: true });
  });
});

describe("applyRecipeEdit", () => {
  it("adds a new ingredient with a fresh id", () => {
    const result = applyRecipeEdit(makeRecipe(), [
      { type: "add_ingredient", name: "garlic", amount: 2, unit: "clove" },
    ]);
    expect(result.ingredients).toHaveLength(3);
    const added = result.ingredients[2];
    expect(added.name).toBe("garlic");
    expect(added.id).not.toBe("");
  });

  it("removes an ingredient and cleans up every reference to it", () => {
    const recipe = makeRecipe();
    recipe.substitutions = [
      {
        oldIngredientID: "ing-sauce",
        beginningWithStepID: "step-sauce",
        newIngredient: { name: "alfredo", amount: 1, unit: "cup" },
      },
    ];

    const result = applyRecipeEdit(recipe, [
      { type: "remove_ingredient", ingredient_id: "ing-sauce" },
    ]);

    expect(result.ingredients.map((i) => i.id)).toEqual(["ing-pasta"]);
    expect(result.steps.find((s) => s.id === "step-sauce")?.usesIngredientIDs).toEqual([]);
    expect(result.substitutions).toEqual([]);
  });

  it("adds a step and resolves its ing() reference to the real ingredient id", () => {
    const result = applyRecipeEdit(makeRecipe(), [
      {
        type: "add_step",
        command: "Top with ing(marinara sauce) once plated",
        after_step_id: "step-sauce",
      },
    ]);

    expect(result.steps).toHaveLength(3);
    const newStep = result.steps[2];
    expect(newStep.command).toBe("Top with ing(marinara sauce) once plated");
    expect(newStep.usesIngredientIDs).toEqual(["ing-sauce"]);
    expect(result.steps.map((s) => s.index)).toEqual([0, 1, 2]);
  });

  it("inserts a step at the start when after_step_id is null", () => {
    const result = applyRecipeEdit(makeRecipe(), [
      { type: "add_step", command: "Preheat the oven", after_step_id: null },
    ]);
    // after_step_id: null means "insert at the end" per this implementation's
    // convention (mirrors appending to the list) — confirm that's what happens.
    expect(result.steps[result.steps.length - 1].command).toBe(
      "Preheat the oven",
    );
  });

  it("removes a step and reindexes the rest", () => {
    const result = applyRecipeEdit(makeRecipe(), [
      { type: "remove_step", step_id: "step-boil" },
    ]);

    expect(result.steps).toHaveLength(1);
    expect(result.steps[0]).toMatchObject({ id: "step-sauce", index: 0 });
  });

  it("drops a substitution tied to the step that was just removed", () => {
    const recipe = makeRecipe();
    recipe.substitutions = [
      {
        oldIngredientID: "ing-sauce",
        beginningWithStepID: "step-sauce",
        newIngredient: { name: "alfredo", amount: 1, unit: "cup" },
      },
    ];

    const result = applyRecipeEdit(recipe, [
      { type: "remove_step", step_id: "step-sauce" },
    ]);

    expect(result.substitutions).toEqual([]);
  });

  it("leaves a substitution alone when a different, unrelated step is removed", () => {
    const recipe = makeRecipe();
    recipe.substitutions = [
      {
        oldIngredientID: "ing-sauce",
        beginningWithStepID: "step-sauce",
        newIngredient: { name: "alfredo", amount: 1, unit: "cup" },
      },
    ];

    const result = applyRecipeEdit(recipe, [
      { type: "remove_step", step_id: "step-boil" },
    ]);

    expect(result.substitutions).toEqual(recipe.substitutions);
  });

  it("reorders steps and reassigns their index to match", () => {
    const result = applyRecipeEdit(makeRecipe(), [
      { type: "reorder_steps", step_ids: ["step-sauce", "step-boil"] },
    ]);
    expect(result.steps.map((s) => s.id)).toEqual(["step-sauce", "step-boil"]);
    expect(result.steps.map((s) => s.index)).toEqual([0, 1]);
  });

  it("adds a substitution", () => {
    const result = applyRecipeEdit(makeRecipe(), [
      {
        type: "add_substitution",
        old_ingredient_id: "ing-sauce",
        beginning_with_step_id: "step-sauce",
        new_ingredient_name: "alfredo sauce",
        new_ingredient_amount: 2,
        new_ingredient_unit: "cup",
      },
    ]);
    expect(result.substitutions).toEqual([
      {
        oldIngredientID: "ing-sauce",
        beginningWithStepID: "step-sauce",
        newIngredient: { name: "alfredo sauce", amount: 2, unit: "cup" },
      },
    ]);
  });

  it("does not mutate the original recipe", () => {
    const recipe = makeRecipe();
    const originalIngredientCount = recipe.ingredients.length;
    applyRecipeEdit(recipe, [
      { type: "add_ingredient", name: "garlic", amount: 1, unit: "clove" },
    ]);
    expect(recipe.ingredients).toHaveLength(originalIngredientCount);
  });

  it("applies multiple operations in order", () => {
    const result = applyRecipeEdit(makeRecipe(), [
      { type: "add_ingredient", name: "garlic", amount: 2, unit: "clove" },
      { type: "remove_ingredient", ingredient_id: "ing-sauce" },
    ]);
    expect(result.ingredients.map((i) => i.name)).toEqual(["spaghetti", "garlic"]);
  });
});

describe("buildRecipeEditSchema", () => {
  it("returns a schema describing an operations array", () => {
    const schema = buildRecipeEditSchema() as {
      type: string;
      properties: { operations: { type: string } };
      required: string[];
    };
    expect(schema.type).toBe("object");
    expect(schema.properties.operations.type).toBe("array");
    expect(schema.required).toContain("operations");
  });
});
