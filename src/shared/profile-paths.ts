import type { CandidateProfile } from "@/shared/types";

export function getProfileValue(profile: CandidateProfile, path: string): string | undefined {
  const value = path.split(".").reduce<unknown>((current, part) => {
    if (current && typeof current === "object" && part in current) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, profile);

  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === "string" ? item : JSON.stringify(item))).join(", ");
  }
  return undefined;
}

export const profilePathLabels: Record<string, string> = {
  firstName: "First name",
  middleName: "Middle name",
  lastName: "Last name",
  fullName: "Full name",
  email: "Email",
  phone: "Phone",
  "address.line1": "Address line 1",
  "address.line2": "Address line 2",
  "address.city": "City",
  "address.state": "State",
  "address.postalCode": "Postal code",
  "address.country": "Country",
  "links.linkedin": "LinkedIn URL",
  "links.portfolio": "Portfolio URL",
  "links.github": "GitHub URL",
  "links.website": "Personal website",
  "preferences.workAuthorization": "Work authorization",
  "preferences.sponsorshipRequirement": "Sponsorship requirement",
  "preferences.desiredSalary": "Desired salary",
  "preferences.availabilityDate": "Availability date",
  "preferences.remotePreference": "Remote preference",
  "sensitive.veteranStatus": "Veteran status",
  "sensitive.disabilityStatus": "Disability status",
  "sensitive.gender": "Gender",
  "sensitive.raceEthnicity": "Race or ethnicity",
  "sensitive.pronouns": "Pronouns",
  skills: "Skills"
};

export const profilePathOptions = Object.entries(profilePathLabels).map(([value, label]) => ({
  value,
  label
}));
