// Formats a decimal amount as a recipe-style cooking fraction (e.g. "1 1/2",
// "1/8", "2") instead of a raw decimal — used wherever a scaled ingredient
// amount or step quantity is displayed.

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
