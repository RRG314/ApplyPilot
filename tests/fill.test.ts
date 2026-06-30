import { describe, expect, it } from "vitest";
import { fillApprovedFields } from "@/services/fill";
import type { DetectedField, FieldMapping } from "@/shared/types";

describe("fill service", () => {
  it("fills approved fields and never fills unapproved high-risk fields", () => {
    document.body.innerHTML = `
      <input id="first" />
      <input id="gender" />
      <button type="submit" id="submit">Submit</button>
    `;
    let submitted = false;
    document.querySelector("#submit")?.addEventListener("click", () => { submitted = true; });

    const fields: DetectedField[] = [
      { id: "first", kind: "input", tagName: "input", selector: "#first", visible: true, disabled: false, readOnly: false, confidenceMetadata: [] },
      { id: "gender", kind: "input", tagName: "input", selector: "#gender", visible: true, disabled: false, readOnly: false, confidenceMetadata: [] }
    ];
    const matches: FieldMapping[] = [
      { fieldId: "first", fieldLabel: "First", fieldKind: "input", profilePath: "firstName", suggestedValue: "Maya", confidence: 0.9, risk: "low", reason: "", requiresExplicitApproval: false, approved: true },
      { fieldId: "gender", fieldLabel: "Gender", fieldKind: "input", profilePath: "sensitive.gender", suggestedValue: "Woman", confidence: 0.9, risk: "high", reason: "", requiresExplicitApproval: true, approved: false }
    ];

    const results = fillApprovedFields(fields, matches, document);
    expect(results).toHaveLength(1);
    expect((document.querySelector("#first") as HTMLInputElement).value).toBe("Maya");
    expect((document.querySelector("#gender") as HTMLInputElement).value).toBe("");
    expect(submitted).toBe(false);
  });
});
