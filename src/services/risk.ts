import type { RiskLevel, UserSettings } from "@/shared/types";
import { includesAny } from "@/shared/strings";

const highRiskTerms = [
  "disability",
  "veteran",
  "race",
  "ethnicity",
  "gender",
  "pronouns",
  "criminal",
  "background check",
  "voluntary self identification",
  "equal employment",
  "eeo",
  "reference"
];

const salaryTerms = ["salary", "compensation", "pay expectation", "desired pay"];
const legalTerms = ["work authorization", "authorized to work", "sponsorship", "visa", "legal"];

export function classifyRisk(context: string, profilePath?: string): RiskLevel {
  if (profilePath?.startsWith("sensitive.") || includesAny(context, highRiskTerms)) {
    return "high";
  }
  if (profilePath?.startsWith("references") || includesAny(context, salaryTerms) || includesAny(context, legalTerms)) {
    return "high";
  }
  if (includesAny(context, ["available", "start date", "remote", "location"])) {
    return "medium";
  }
  return "low";
}

export function canAutoApprove(risk: RiskLevel, profilePath: string | undefined, confidence: number, settings: UserSettings) {
  if (!profilePath || confidence < 0.72) return false;
  if (risk === "low") return true;
  if (risk === "medium") return settings.autoSelectMediumRisk;
  if (profilePath.startsWith("sensitive.")) return settings.allowSensitiveAutofill;
  if (profilePath.startsWith("references")) return settings.allowReferenceAutofill;
  if (profilePath === "preferences.desiredSalary") return settings.allowSalaryAutofill;
  if (profilePath === "preferences.workAuthorization" || profilePath === "preferences.sponsorshipRequirement") {
    return settings.allowLegalAutofill;
  }
  return false;
}
