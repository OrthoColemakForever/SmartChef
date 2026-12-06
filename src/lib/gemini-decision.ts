// Routes a user's transcript to ask() (plain conversation) vs. a recipe-
// editing request, via Google's Gemini Decisions API (gemini-decision-1) —
// a fast, cheap (zero output tokens billed), purpose-built classification
// endpoint, not a general chat completion. This is the answer to the
// long-standing ask()-vs-editRecipe() routing question. Request/response
// shaping is kept pure and separate from the actual fetch() call so it's
// unit-testable without mocking the network.

const DECISIONS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/decisions";

export type DecisionResult = {
  isEditRequest: boolean;
  confidence: number;
};

export function buildDecisionRequestBody(transcript: string): object {
  return {
    model: "gemini-decision-1",
    input: transcript,
    questions: {
      is_edit_request: {
        type: "noul",
        instructions:
          "Is the user asking to change, add, remove, substitute, or reorder something in the recipe they're cooking (a structural edit), as opposed to asking a question or just making conversation?",
      },
    },
  };
}

export function parseDecisionResponse(raw: unknown): DecisionResult {
  const data = raw as {
    answers?: { is_edit_request?: { noul?: number; confidence?: number } };
  };

  const answer = data.answers?.is_edit_request;
  if (!answer || typeof answer.noul !== "number") {
    throw new Error("Unexpected Gemini Decisions API response shape.");
  }

  return {
    isEditRequest: answer.noul >= 0.5,
    confidence: answer.confidence ?? Math.max(answer.noul, 1 - answer.noul),
  };
}

export async function classifyIsEditRequest(
  apiKey: string,
  transcript: string,
): Promise<DecisionResult> {
  const response = await fetch(DECISIONS_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(buildDecisionRequestBody(transcript)),
  });

  if (!response.ok) {
    throw new Error(`Gemini Decisions API error: ${response.status}`);
  }

  return parseDecisionResponse(await response.json());
}
