import type { CandidateProfile, DetectedField, FieldMapping, LocalCorrection, UserSettings } from "@/shared/types";
import { getProfileValue } from "@/shared/profile-paths";
import { includesAny, normalizeText } from "@/shared/strings";
import { fieldContext } from "@/services/field-detection";
import { canAutoApprove, classifyRisk } from "@/services/risk";
import { findCorrection } from "@/services/corrections";

interface Rule {
  path: string;
  terms: string[];
  typeBoost?: string[];
  autocomplete?: string[];
}

const rules: Rule[] = [
  { path: "firstName", terms: ["first name", "given name"], autocomplete: ["given-name"] },
  { path: "middleName", terms: ["middle name"], autocomplete: ["additional-name"] },
  { path: "lastName", terms: ["last name", "surname", "family name"], autocomplete: ["family-name"] },
  { path: "fullName", terms: ["full name", "your name", "name"], autocomplete: ["name"] },
  { path: "email", terms: ["email", "e-mail"], typeBoost: ["email"], autocomplete: ["email"] },
  { path: "phone", terms: ["phone", "mobile", "cell", "telephone"], typeBoost: ["tel"], autocomplete: ["tel"] },
  { path: "address.line1", terms: ["address line 1", "street address", "address 1"], autocomplete: ["address-line1"] },
  { path: "address.line2", terms: ["address line 2", "apartment", "suite"], autocomplete: ["address-line2"] },
  { path: "address.city", terms: ["city"], autocomplete: ["address-level2"] },
  { path: "address.state", terms: ["state", "province", "region"], autocomplete: ["address-level1"] },
  { path: "address.postalCode", terms: ["zip", "postal"], autocomplete: ["postal-code"] },
  { path: "address.country", terms: ["country"], autocomplete: ["country", "country-name"] },
  { path: "links.linkedin", terms: ["linkedin"] },
  { path: "links.github", terms: ["github", "git hub"] },
  { path: "links.portfolio", terms: ["portfolio"] },
  { path: "links.website", terms: ["personal website", "website", "site"] },
  { path: "preferences.desiredSalary", terms: ["salary", "compensation", "desired pay"] },
  { path: "preferences.availabilityDate", terms: ["available start", "start date", "availability"] },
  { path: "preferences.remotePreference", terms: ["remote preference", "remote work"] },
  { path: "preferences.workAuthorization", terms: ["work authorization", "authorized to work"] },
  { path: "preferences.sponsorshipRequirement", terms: ["sponsorship", "visa sponsorship"] },
  { path: "sensitive.veteranStatus", terms: ["veteran"] },
  { path: "sensitive.disabilityStatus", terms: ["disability"] },
  { path: "sensitive.gender", terms: ["gender"] },
  { path: "sensitive.raceEthnicity", terms: ["race", "ethnicity"] },
  { path: "sensitive.pronouns", terms: ["pronouns"] },
  { path: "skills", terms: ["skills", "technologies"] }
];

export function mapFields(
  fields: DetectedField[],
  profile: CandidateProfile,
  settings: UserSettings,
  corrections: LocalCorrection[] = [],
  host = ""
): FieldMapping[] {
  return fields.map((field) => mapField(field, profile, settings, corrections, host));
}

export function mapField(
  field: DetectedField,
  profile: CandidateProfile,
  settings: UserSettings,
  corrections: LocalCorrection[] = [],
  host = ""
): FieldMapping {
  const context = fieldContext(field);
  const label = field.labelText || field.placeholder || field.name || field.domId || "Unlabeled field";
  const correction = findCorrection(corrections, host, label);
  const rule = correction ? rules.find((item) => item.path === correction.profilePath) : bestRule(field, context);
  const profilePath = correction?.profilePath ?? rule?.path;
  const savedAnswer = openEndedAnswer(profile, context);
  const suggestedValue = profilePath ? getProfileValue(profile, profilePath) : savedAnswer?.answer;
  const confidence = scoreField(field, context, rule, Boolean(correction), Boolean(savedAnswer));
  const risk = classifyRisk(context, profilePath);
  const requiresExplicitApproval = risk === "high" || confidence < 0.72 || Boolean(savedAnswer);
  const approved = !requiresExplicitApproval && canAutoApprove(risk, profilePath, confidence, settings);

  return {
    fieldId: field.id,
    fieldLabel: label,
    fieldKind: field.kind,
    profilePath,
    suggestedValue,
    confidence,
    risk,
    requiresExplicitApproval,
    approved,
    needsCustomAnswer: !suggestedValue && isOpenEnded(context),
    reason: reasonFor(field, rule, correction, savedAnswer)
  };
}

export function overrideFieldMapping(
  field: DetectedField,
  profile: CandidateProfile,
  settings: UserSettings,
  profilePath?: string
): FieldMapping {
  const context = fieldContext(field);
  const label = field.labelText || field.placeholder || field.name || field.domId || "Unlabeled field";
  const suggestedValue = profilePath ? getProfileValue(profile, profilePath) : undefined;
  const confidence = profilePath ? 0.96 : (isOpenEnded(context) ? 0.35 : 0.16);
  const risk = classifyRisk(context, profilePath);
  const requiresExplicitApproval = risk === "high" || confidence < 0.72;
  const approved = !requiresExplicitApproval && canAutoApprove(risk, profilePath, confidence, settings);

  return {
    fieldId: field.id,
    fieldLabel: label,
    fieldKind: field.kind,
    profilePath,
    suggestedValue,
    confidence,
    risk,
    requiresExplicitApproval,
    approved,
    needsCustomAnswer: !suggestedValue && isOpenEnded(context),
    reason: profilePath
      ? "Adjusted by you for this field and remembered locally for future scans on this site."
      : "No mapping selected. The field will stay skipped unless you enter a value."
  };
}

function bestRule(field: DetectedField, context: string) {
  const matches = rules
    .map((rule) => ({ rule, score: scoreRule(field, context, rule) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  return matches[0]?.rule;
}

function scoreRule(field: DetectedField, context: string, rule: Rule) {
  let score = 0;
  if (includesAny(context, rule.terms)) score += 0.55;
  if (field.autocomplete && rule.autocomplete?.some((item) => normalizeText(item) === normalizeText(field.autocomplete))) score += 0.35;
  if (field.inputType && rule.typeBoost?.includes(field.inputType)) score += 0.2;
  if (field.name && includesAny(field.name, rule.terms)) score += 0.15;
  if (field.domId && includesAny(field.domId, rule.terms)) score += 0.15;
  if (field.labelText && includesAny(field.labelText, rule.terms)) score += 0.2;
  return Math.min(score, 1);
}

function scoreField(field: DetectedField, context: string, rule?: Rule, hasCorrection = false, hasSavedAnswer = false) {
  if (hasCorrection) return 0.98;
  if (hasSavedAnswer) return 0.72;
  if (!rule) return isOpenEnded(context) ? 0.35 : 0.1;
  let score = scoreRule(field, context, rule);
  if (field.visible) score += 0.05;
  if (field.disabled || field.readOnly) score -= 0.4;
  if (field.kind === "file") score -= 0.5;
  if (ambiguous(context)) score -= 0.18;
  return Math.max(0, Math.min(1, score));
}

function reasonFor(field: DetectedField, rule?: Rule, correction?: LocalCorrection, savedAnswer?: { answer: string }) {
  if (correction) return "Used your saved correction for this site's field label.";
  if (savedAnswer) return "Matched an open-ended question to a saved answer.";
  if (!rule) return field.kind === "file" ? "File inputs are detected but not filled in this MVP." : "No confident deterministic profile match was found.";
  return `Matched ${rule.path} from label, attributes, and surrounding context.`;
}

function ambiguous(context: string) {
  return includesAny(context, ["other", "additional", "optional", "name of", "contact name"]);
}

function isOpenEnded(context: string) {
  return includesAny(context, [
    "why are you interested",
    "tell us about yourself",
    "why do you want",
    "describe your experience",
    "cover letter",
    "additional information"
  ]);
}

function openEndedAnswer(profile: CandidateProfile, context: string) {
  if (!isOpenEnded(context)) return undefined;
  return profile.savedAnswers.find((answer) => includesAny(context, [answer.question, ...(answer.tags ?? [])]));
}
