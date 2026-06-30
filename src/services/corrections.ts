import type { LocalCorrection } from "@/shared/types";
import { normalizeText } from "@/shared/strings";

export function findCorrection(corrections: LocalCorrection[], host: string, label: string) {
  const normalizedLabel = normalizeText(label);
  return corrections.find((correction) => correction.host === host && correction.normalizedLabel === normalizedLabel);
}

export function upsertCorrection(corrections: LocalCorrection[], correction: LocalCorrection) {
  const filtered = corrections.filter(
    (item) => !(item.host === correction.host && item.normalizedLabel === correction.normalizedLabel)
  );
  return [correction, ...filtered].slice(0, 250);
}
