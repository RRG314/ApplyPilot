import { describe, expect, it } from "vitest";
import { mapFields } from "@/services/mapping";
import { emptyProfile, defaultSettings, type DetectedField } from "@/shared/types";

const baseField: DetectedField = {
  id: "field-1",
  kind: "input",
  tagName: "input",
  visible: true,
  disabled: false,
  readOnly: false,
  selector: "#first",
  confidenceMetadata: []
};

describe("mapping engine", () => {
  it("maps common contact fields deterministically", () => {
    const profile = { ...emptyProfile, firstName: "Maya", lastName: "Chen", fullName: "Maya Chen", email: "maya@example.com" };
    const matches = mapFields([
      { ...baseField, id: "first", labelText: "First name", selector: "#first" },
      { ...baseField, id: "email", inputType: "email", labelText: "Email address", selector: "#email" }
    ], profile, defaultSettings);

    expect(matches[0]?.profilePath).toBe("firstName");
    expect(matches[0]?.suggestedValue).toBe("Maya");
    expect(matches[0]?.approved).toBe(true);
    expect(matches[1]?.profilePath).toBe("email");
  });

  it("keeps high-risk fields unapproved by default", () => {
    const profile = { ...emptyProfile, sensitive: { veteranStatus: "Prefer not to answer" } };
    const [match] = mapFields([{ ...baseField, labelText: "Veteran status" }], profile, defaultSettings);
    expect(match?.risk).toBe("high");
    expect(match?.approved).toBe(false);
  });
});
