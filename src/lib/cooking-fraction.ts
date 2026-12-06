// Formats a decimal amount as a recipe-style cooking fraction (e.g. "1 1/2",
// "1/8", "2") instead of a raw decimal — used wherever a scaled ingredient
// amount or step quantity is displayed.

import { Unit } from "@/lib/recipe-graph";

const COOKING_FRACTIONS: { value: number; display: string }[] = [
  { value: 0, display: "" },
  { value: 1 / 8, display: "1/8" },
  { value: 1 / 4, display: "1/4" },
  { value: 1 / 3, display: "1/3" },
  { value: 3 / 8, display: "3/8" },
  { value: 1 / 2, display: "1/2" },
  { value: 5 / 8, display: "5/8" },
  { value: 2 / 3, display: "2/3" },
  { value: 3 / 4, display: "3/4" },
  { value: 7 / 8, display: "7/8" },
  { value: 1, display: "" }, // rounds up into the whole-number part
];

export function formatAsCookingFraction(amount: number): string {
  if (amount < 0 || !Number.isFinite(amount)) return String(amount);

  let whole = Math.floor(amount);
  const remainder = amount - whole;

  let closest = COOKING_FRACTIONS[0];
  let closestDistance = Math.abs(remainder - closest.value);
  for (const candidate of COOKING_FRACTIONS) {
    const distance = Math.abs(remainder - candidate.value);
    if (distance < closestDistance) {
      closest = candidate;
      closestDistance = distance;
    }
  }

  if (closest.value === 1) {
    whole += 1;
    closest = COOKING_FRACTIONS[0];
  }

  if (closest.display === "") return String(whole);
  if (whole === 0) return closest.display;
  return `${whole} ${closest.display}`;
}

/**
 * Scales a raw, possibly-empty amount string by `multiplier` and formats the
 * result as a cooking fraction. Returns the original string unchanged if it
 * doesn't parse as a plain number (e.g. empty, or free-typed non-numeric text).
 */
export function scaleAmountDisplay(rawValue: string, multiplier: number): string {
  const parsed = Number(rawValue.trim());
  if (rawValue.trim() === "" || Number.isNaN(parsed)) return rawValue;
  return formatAsCookingFraction(parsed * multiplier);
}

// Scoped deliberately to just tsp/tbsp -> cup — the units recipes actually
// get written in. fl oz/pint/quart/gallon are valid Unit values but aren't
// simplification *targets*: converting "12 tbsp" into a fraction of a pint
// or gallon isn't how anyone actually reads a recipe, even though it's
// mathematically valid.
const TSP_PER_UNIT: Partial<Record<NonNullable<Unit>, number>> = {
  tsp: 1,
  tbsp: 3,
  cup: 48,
};

// Standard US measuring-cup markings only go down to quarters/thirds, not
// every eighth — a cup set has lines for 1/4, 1/3, 1/2, 2/3, 3/4, 1, but
// nothing for 1/8 or 3/8. Simplifying "6 tbsp" to "3/8 cup" would describe
// an amount nobody could actually measure with a real cup; staying in
// tablespoons is more useful there, even though the fraction math is exact.
const STANDARD_CUP_FRACTIONS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4];
const CUP_FRACTION_TOLERANCE = 0.01;

/**
 * If `amount unit` (tsp or tbsp only) converts to a cup amount that lands on
 * a standard measuring-cup line, returns the cup equivalent instead.
 * Otherwise returns the amount/unit unchanged.
 */
export function simplifyVolumeUnit(
  amount: number,
  unit: Unit,
): { amount: number; unit: Unit } {
  if (unit !== "tsp" && unit !== "tbsp") {
    return { amount, unit };
  }

  const amountInCups = (amount * TSP_PER_UNIT[unit]!) / TSP_PER_UNIT.cup!;
  const remainder = amountInCups - Math.floor(amountInCups);

  const isStandardLine = STANDARD_CUP_FRACTIONS.some(
    (fraction) => Math.abs(remainder - fraction) < CUP_FRACTION_TOLERANCE,
  );

  if (isStandardLine && amountInCups > 0) {
    return { amount: amountInCups, unit: "cup" };
  }

  return { amount, unit };
}

/**
 * Combines scaling, unit simplification, and fraction formatting for an
 * ingredient's amount+unit pair — e.g. ("4", "tbsp") scaled 3x becomes
 * ("3/4", "cup") rather than ("12", "tbsp"). Falls back to unscaled display
 * (via scaleAmountDisplay's own rules) if the amount or unit doesn't parse.
 */
export function scaleIngredientDisplay(
  rawAmount: string,
  rawUnit: string,
  multiplier: number,
): { amount: string; unit: string } {
  const parsedAmount = Number(rawAmount.trim());
  const parsedUnit = rawUnit.trim().toLowerCase() as Unit;

  if (rawAmount.trim() === "" || Number.isNaN(parsedAmount)) {
    return { amount: rawAmount, unit: rawUnit };
  }

  const scaled = parsedAmount * multiplier;
  const simplified = simplifyVolumeUnit(scaled, parsedUnit);

  return {
    amount: formatAsCookingFraction(simplified.amount),
    unit: simplified.unit ?? rawUnit,
  };
}
