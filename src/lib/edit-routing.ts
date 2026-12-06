// The ask()-vs-editRecipe() router: classifies a user's transcript with
// Gemini Decision 1, and if it's an edit request, proposes a structured
// edit with Gemini 4 Carbon, validates it against the real recipe, and
// returns the result — never applying anything the caller doesn't choose
// to persist.

import { classifyIsEditRequest } from "@/lib/gemini-decision";
import { proposeRecipeEdit } from "@/lib/gemini-carbon";
import { applyRecipeEdit, validateRecipeEdit } from "@/lib/recipe-edit";
import { Recipe } from "@/lib/recipe-graph";

export type RouteResult =
  | { kind: "not_an_edit" }
  | { kind: "edit_applied"; recipe: Recipe }
  | { kind: "edit_invalid"; errors: string[] }
  | { kind: "error"; message: string };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * `recipe` is null when no cooking session is active — in that case there's
 * nothing to edit, so this always reports "not_an_edit" without spending a
 * Decision-1 call at all; Live's own conversational response handles
 * whatever the user said.
 */
export async function routeTranscript(
  apiKey: string,
  transcript: string,
  recipe: Recipe | null,
): Promise<RouteResult> {
  if (!recipe) {
    return { kind: "not_an_edit" };
  }

  let isEditRequest: boolean;
  try {
    isEditRequest = (await classifyIsEditRequest(apiKey, transcript)).isEditRequest;
  } catch (error) {
    return { kind: "error", message: errorMessage(error) };
  }

  if (!isEditRequest) {
    return { kind: "not_an_edit" };
  }

  let operations;
  try {
    operations = await proposeRecipeEdit(apiKey, recipe, transcript);
  } catch (error) {
    return { kind: "error", message: errorMessage(error) };
  }

  const validation = validateRecipeEdit(recipe, operations);
  if (!validation.valid) {
    return { kind: "edit_invalid", errors: validation.errors };
  }

  return { kind: "edit_applied", recipe: applyRecipeEdit(recipe, operations) };
}
