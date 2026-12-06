import {
  buildDecisionRequestBody,
  parseDecisionResponse,
} from "@/lib/gemini-decision";

describe("buildDecisionRequestBody", () => {
  it("poses a single yes/no question with the transcript as input", () => {
    const body = buildDecisionRequestBody(
      "Add a tablespoon of garlic to the sauce",
    ) as {
      model: string;
      input: string;
      questions: Record<string, { type: string; instructions: string }>;
    };

    expect(body.model).toBe("gemini-decision-1");
    expect(body.input).toBe("Add a tablespoon of garlic to the sauce");
    expect(body.questions.is_edit_request.type).toBe("noul");
    expect(body.questions.is_edit_request.instructions.length).toBeGreaterThan(0);
  });
});

describe("parseDecisionResponse", () => {
  it("treats a high noul probability as an edit request", () => {
    const result = parseDecisionResponse({
      answers: { is_edit_request: { noul: 0.95, confidence: 0.95 } },
    });
    expect(result).toEqual({ isEditRequest: true, confidence: 0.95 });
  });

  it("treats a low noul probability as not an edit request", () => {
    const result = parseDecisionResponse({
      answers: { is_edit_request: { noul: 0.05, confidence: 0.95 } },
    });
    expect(result).toEqual({ isEditRequest: false, confidence: 0.95 });
  });

  it("treats exactly 0.5 as an edit request (the >= boundary)", () => {
    const result = parseDecisionResponse({
      answers: { is_edit_request: { noul: 0.5, confidence: 0.5 } },
    });
    expect(result.isEditRequest).toBe(true);
  });

  it("derives confidence from noul when confidence is missing", () => {
    const result = parseDecisionResponse({
      answers: { is_edit_request: { noul: 0.1 } },
    });
    expect(result.confidence).toBeCloseTo(0.9);
  });

  it("throws on an unexpected response shape", () => {
    expect(() => parseDecisionResponse({})).toThrow();
    expect(() => parseDecisionResponse({ answers: {} })).toThrow();
    expect(() =>
      parseDecisionResponse({ answers: { is_edit_request: {} } }),
    ).toThrow();
  });
});
