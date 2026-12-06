// A constrained, validatable vocabulary of recipe edits Gemini 4 Carbon can
// propose — deliberately NOT "regenerate the whole recipe." Each operation
// is narrow enough to validate precisely against the real Recipe before
// ever touching saved data, consistent with "never trust the model's
// output directly for a structural mutation."
//
// Note on add_step: its `command` field uses the exact same ing()/amt()/
// unit() authoring syntax as manual entry, resolved by ingredient NAME at
// apply time (not by id) — so Carbon never needs to invent ids for
// ingredients it's adding in the same batch, only to reference ALREADY-
// SAVED ingredients/steps for removal, reordering, or substitution.

import { randomUUID } from "expo-crypto";
import { Ingredient, Recipe, Step, Unit } from "@/lib/recipe-graph";
import { parseIngredientReferences } from "@/lib/ing-syntax";

const VALID_UNITS: Unit[] = [
  "tsp",
  "tbsp",
  "fl oz",
  "cup",
  "pint",
  "quart",
  "gallon",
  "oz",
  "can",
  "slice",
  "clove",
  "half",
  null,
];

export type RecipeEditOperation =
  | { type: "add_ingredient"; name: string; amount: number | null; unit: Unit }
  | { type: "remove_ingredient"; ingredient_id: string }
  | { type: "add_step"; command: string; after_step_id: string | null }
  | { type: "remove_step"; step_id: string }
  | { type: "reorder_steps"; step_ids: string[] }
  | {
      type: "add_substitution";
      old_ingredient_id: string;
      beginning_with_step_id: string;
      new_ingredient_name: string;
      new_ingredient_amount: number | null;
      new_ingredient_unit: Unit;
    };

export type RecipeEditValidation =
  | { valid: true }
  | { valid: false; errors: string[] };

/**
 * Validates a batch of operations against the recipe's state as it would
 * evolve if applied in order — e.g. an operation referencing an ingredient
 * a prior operation in the same batch just removed is a validation error,
 * not something applyRecipeEdit silently has to cope with.
 */
export function validateRecipeEdit(
  recipe: Recipe,
  operations: RecipeEditOperation[],
): RecipeEditValidation {
  const errors: string[] = [];
  const ingredientIds = new Set(recipe.ingredients.map((i) => i.id));
  const stepIds = new Set(recipe.steps.map((s) => s.id));

  for (const [index, op] of operations.entries()) {
    const where = `operation ${index} (${op.type})`;

    switch (op.type) {
      case "add_ingredient": {
        if (op.name.trim() === "") {
          errors.push(`${where}: name must not be empty.`);
        }
        if (!VALID_UNITS.includes(op.unit)) {
          errors.push(`${where}: "${op.unit}" is not a valid unit.`);
        }
        ingredientIds.add(randomUUID());
        break;
      }

      case "remove_ingredient": {
        if (!ingredientIds.has(op.ingredient_id)) {
          errors.push(`${where}: ingredient_id does not exist.`);
        } else {
          ingredientIds.delete(op.ingredient_id);
        }
        break;
      }

      case "add_step": {
        if (op.command.trim() === "") {
          errors.push(`${where}: command must not be empty.`);
        }
        if (op.after_step_id !== null && !stepIds.has(op.after_step_id)) {
          errors.push(`${where}: after_step_id does not exist.`);
        }
        stepIds.add(randomUUID());
        break;
      }

      case "remove_step": {
        if (!stepIds.has(op.step_id)) {
          errors.push(`${where}: step_id does not exist.`);
        } else {
          stepIds.delete(op.step_id);
        }
        break;
      }

      case "reorder_steps": {
        const currentIds = [...stepIds].sort();
        const givenIds = [...op.step_ids].sort();
        if (JSON.stringify(currentIds) !== JSON.stringify(givenIds)) {
          errors.push(
            `${where}: step_ids must be exactly the current set of step ids, reordered — no additions, removals, or duplicates.`,
          );
        }
        break;
      }

      case "add_substitution": {
        if (!ingredientIds.has(op.old_ingredient_id)) {
          errors.push(`${where}: old_ingredient_id does not exist.`);
        }
        if (!stepIds.has(op.beginning_with_step_id)) {
          errors.push(`${where}: beginning_with_step_id does not exist.`);
        }
        if (op.new_ingredient_name.trim() === "") {
          errors.push(`${where}: new_ingredient_name must not be empty.`);
        }
        if (!VALID_UNITS.includes(op.new_ingredient_unit)) {
          errors.push(
            `${where}: "${op.new_ingredient_unit}" is not a valid unit.`,
          );
        }
        break;
      }
    }
  }

  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}

/**
 * Applies an already-validated batch of operations, returning a new Recipe
 * — never mutates the input. Callers must call validateRecipeEdit first;
 * this function assumes the operations are valid and doesn't re-check.
 */
export function applyRecipeEdit(
  recipe: Recipe,
  operations: RecipeEditOperation[],
): Recipe {
  let ingredients: Ingredient[] = [...recipe.ingredients];
  let steps: Step[] = [...recipe.steps];
  let substitutions = [...recipe.substitutions];
  let highlightIngredientIDs = [...recipe.highlightIngredientIDs];

  function reindexSteps(list: Step[]): Step[] {
    return list.map((step, index) => ({ ...step, index }));
  }

  for (const op of operations) {
    switch (op.type) {
      case "add_ingredient": {
        ingredients = [
          ...ingredients,
          { id: randomUUID(), name: op.name, amount: op.amount, unit: op.unit },
        ];
        break;
      }

      case "remove_ingredient": {
        ingredients = ingredients.filter((i) => i.id !== op.ingredient_id);
        highlightIngredientIDs = highlightIngredientIDs.filter(
          (id) => id !== op.ingredient_id,
        );
        steps = steps.map((step) => ({
          ...step,
          usesIngredientIDs: step.usesIngredientIDs.filter(
            (id) => id !== op.ingredient_id,
          ),
        }));
        substitutions = substitutions.filter(
          (s) => s.oldIngredientID !== op.ingredient_id,
        );
        break;
      }

      case "add_step": {
        const names = ingredients.map((i) => i.name);
        const resolvedNames = parseIngredientReferences(op.command, names);
        const usesIngredientIDs = ingredients
          .filter((i) =>
            resolvedNames.some(
              (name) => name.toLowerCase() === i.name.trim().toLowerCase(),
            ),
          )
          .map((i) => i.id);

        const insertAt =
          op.after_step_id === null
            ? steps.length
            : steps.findIndex((s) => s.id === op.after_step_id) + 1;

        const newStep: Step = {
          id: randomUUID(),
          index: insertAt,
          command: op.command,
          usesIngredientIDs,
        };

        steps = reindexSteps([
          ...steps.slice(0, insertAt),
          newStep,
          ...steps.slice(insertAt),
        ]);
        break;
      }

      case "remove_step": {
        steps = reindexSteps(steps.filter((s) => s.id !== op.step_id));
        substitutions = substitutions.filter(
          (s) => s.beginningWithStepID !== op.step_id,
        );
        break;
      }

      case "reorder_steps": {
        const byId = new Map(steps.map((step) => [step.id, step]));
        steps = op.step_ids.map((id, index) => ({
          ...byId.get(id)!,
          index,
        }));
        break;
      }

      case "add_substitution": {
        substitutions = [
          ...substitutions,
          {
            oldIngredientID: op.old_ingredient_id,
            beginningWithStepID: op.beginning_with_step_id,
            newIngredient: {
              name: op.new_ingredient_name,
              amount: op.new_ingredient_amount,
              unit: op.new_ingredient_unit,
            },
          },
        ];
        break;
      }
    }
  }

  return {
    ...recipe,
    ingredients,
    steps,
    substitutions,
    highlightIngredientIDs,
  };
}

/** The JSON Schema handed to Carbon's response_format for a batch of edits. */
export function buildRecipeEditSchema(): object {
  const unitSchema = { type: ["string", "null"], enum: VALID_UNITS };

  return {
    type: "object",
    properties: {
      operations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: {
              type: "string",
              enum: [
                "add_ingredient",
                "remove_ingredient",
                "add_step",
                "remove_step",
                "reorder_steps",
                "add_substitution",
              ],
            },
            name: { type: "string" },
            amount: { type: ["number", "null"] },
            unit: unitSchema,
            ingredient_id: { type: "string" },
            command: { type: "string" },
            after_step_id: { type: ["string", "null"] },
            step_id: { type: "string" },
            step_ids: { type: "array", items: { type: "string" } },
            old_ingredient_id: { type: "string" },
            beginning_with_step_id: { type: "string" },
            new_ingredient_name: { type: "string" },
            new_ingredient_amount: { type: ["number", "null"] },
            new_ingredient_unit: unitSchema,
          },
          required: ["type"],
        },
      },
    },
    required: ["operations"],
  };
}
