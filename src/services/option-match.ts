import { normalizeText } from "@/shared/strings";

export function findBestOption(value: string, options: string[] = []) {
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) return undefined;

  const exact = options.find((option) => normalizeText(option) === normalizedValue);
  if (exact) return exact;

  const contains = options.find((option) => normalizeText(option).includes(normalizedValue) || normalizedValue.includes(normalizeText(option)));
  if (contains) return contains;

  return options
    .map((option) => ({ option, score: tokenScore(normalizedValue, normalizeText(option)) }))
    .sort((a, b) => b.score - a.score)
    .find((item) => item.score >= 0.5)?.option;
}

function tokenScore(a: string, b: string) {
  const aTokens = new Set(a.split(" ").filter(Boolean));
  const bTokens = new Set(b.split(" ").filter(Boolean));
  if (!aTokens.size || !bTokens.size) return 0;
  let overlap = 0;
  for (const token of aTokens) {
    if (bTokens.has(token)) overlap += 1;
  }
  return overlap / Math.max(aTokens.size, bTokens.size);
}
