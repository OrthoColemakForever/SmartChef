// Proposes a structural recipe edit via Gemini 4 Carbon's structured output
// (the Gemini API's "Interactions" endpoint, JSON-schema-constrained to the
// RecipeEditOperation vocabulary from recipe-edit.ts) — invoked only after
// gemini-decision.ts has classified a transcript as an edit request. The
// proposed operations are NOT applied directly; the caller must still run
// them through validateRecipeEdit before ever touching saved data.

import { Recipe } from "@/lib/recipe-graph";
import { buildRecipeEditSchema, RecipeEditOperation } from "@/lib/recipe-edit";

const INTERACTIONS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/interactions";
// Required by the Interactions API per Google's docs as of this writing —
// unverified whether this exact revision string stays valid long-term;
// check for a newer one if requests start failing with a revision error.
const API_REVISION = "2026-05-20";

export function buildCarbonEditPrompt(
  recipe: Recipe,
  instruction: string,
): string {
  const ingredientLines = recipe.ingredients
    .map(
      (i) =>
        `- id: ${i.id}, name: "${i.name}", amount: ${i.amount ?? "null"}, unit: ${i.unit ?? "null"}`,
    )
    .join("\n");

  const stepLines = recipe.steps
    .map((s) => `- id: ${s.id}, index: ${s.index}, command: "${s.command}"`)
    .join("\n");

  return [
    "You are editing a recipe based on a user's spoken request. Propose a batch of structural edit operations.",
    "",
    `Recipe: "${recipe.name}"`,
    "",
    "Current ingredients:",
    ingredientLines,
    "",
    "Current steps:",
    stepLines,
    "",
    `User's request: "${instruction}"`,
    "",
    "Reference EXISTING ingredients/steps by their exact id shown above — never invent an id. " +
      'When adding a new step, write its command using the same ing(name)/amt(amount)/unit(unit) ' +
      'authoring syntax already used in the existing steps above (e.g. "Add amt(2) unit(tbsp) of ' +
      'ing(garlic)"), referencing ingredients by NAME in that syntax, not id.',
  ].join("\n");
}

export function buildCarbonRequestBody(
  recipe: Recipe,
  instruction: string,
): object {
  return {
    model: "gemini-4-carbon",
    input: buildCarbonEditPrompt(recipe, instruction),
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: buildRecipeEditSchema(),
    },
  };
}

// NOTE: the raw REST response envelope for POST /v1beta/interactions was
// NOT found in Google's docs during research — only SDK accessors like
// Python's `interaction.output_text` were documented, not the raw JSON. The
// field paths tried below are reasonable guesses (covering a wrapped
// `interaction.output_text`, a flat `output_text`, and a flat `outputText`),
// in priority order. If this throws once tested live, log the raw response
// body and fix this function with the real shape.
export function parseCarbonResponse(raw: unknown): RecipeEditOperation[] {
  const data = raw as Record<string, unknown>;
  const interaction = data.interaction as Record<string, unknown> | undefined;

  const outputText =
    interaction?.output_text ?? data.output_text ?? data.outputText;

  if (typeof outputText !== "string") {
    throw new Error(
      "Unexpected Gemini Interactions API response shape — no output_text field found.",
    );
  }

  const parsed = JSON.parse(outputText) as { operations?: unknown };
  if (!Array.isArray(parsed.operations)) {
    throw new Error("Carbon's response did not include an operations array.");
  }

  return parsed.operations as RecipeEditOperation[];
}

export async function proposeRecipeEdit(
  apiKey: string,
  recipe: Recipe,
  instruction: string,
): Promise<RecipeEditOperation[]> {
  const response = await fetch(INTERACTIONS_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
      "Api-Revision": API_REVISION,
    },
    body: JSON.stringify(buildCarbonRequestBody(recipe, instruction)),
  });

  if (!response.ok) {
    throw new Error(`Gemini Interactions API error: ${response.status}`);
  }

  return parseCarbonResponse(await response.json());
}
