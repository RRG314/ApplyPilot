import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { detectField, scanDocument } from "@/services/field-detection";
import { fillApprovedFields } from "@/services/fill";
import { mapFields, overrideFieldMapping } from "@/services/mapping";
import { defaultSettings, emptyProfile } from "@/shared/types";

const fixtureRoot = resolve(process.cwd(), "fixtures");

function loadFixture(name: string) {
  document.body.innerHTML = readFileSync(resolve(fixtureRoot, name), "utf8");
}

describe("fixture workflows", () => {
  it("maps and fills a basic application form end to end", () => {
    loadFixture("basic-form.html");
    const fields = scanDocument(document);
    const profile = {
      ...emptyProfile,
      firstName: "Maya",
      lastName: "Chen",
      fullName: "Maya Chen",
      email: "maya@example.com",
      phone: "555-0101"
    };

    const matches = mapFields(fields, profile, defaultSettings);
    const approvedMatches = matches.filter((match) => match.approved);
    const results = fillApprovedFields(fields, approvedMatches, document);

    expect(results.every((result) => result.ok)).toBe(true);
    expect((document.querySelector("#first") as HTMLInputElement | null)?.value).toBe("Maya");
    expect((document.querySelector("#email") as HTMLInputElement | null)?.value).toBe("maya@example.com");
  });

  it("keeps high-risk demographic fields skipped by default in a realistic fixture", () => {
    loadFixture("high-risk-demographics.html");
    const fields = scanDocument(document);
    const profile = {
      ...emptyProfile,
      fullName: "Maya Chen",
      sensitive: {
        veteranStatus: "Prefer not to answer",
        gender: "Woman"
      }
    };

    const matches = mapFields(fields, profile, defaultSettings);
    expect(matches.some((match) => match.risk === "high" && match.approved)).toBe(false);
  });

  it("lets the user override a mapping and then fill the corrected field", () => {
    document.body.innerHTML = `
      <form>
        <label for="preferred-name">Preferred name</label>
        <input id="preferred-name" />
      </form>
    `;
    const field = detectField(document.querySelector("#preferred-name") as HTMLElement, 0);
    const profile = {
      ...emptyProfile,
      fullName: "Maya Chen"
    };

    const corrected = overrideFieldMapping(field, profile, defaultSettings, "fullName");
    expect(corrected.suggestedValue).toBe("Maya Chen");

    const [result] = fillApprovedFields([field], [{ ...corrected, approved: true }], document);
    expect(result?.ok).toBe(true);
    expect((document.querySelector("#preferred-name") as HTMLInputElement | null)?.value).toBe("Maya Chen");
  });

  it("re-finds unnamed repeated inputs by a stable DOM path instead of a loose nth selector", () => {
    document.body.innerHTML = `
      <form>
        <div><input type="text" /></div>
        <section>
          <div><input type="text" /></div>
          <div><input type="text" /></div>
        </section>
      </form>
    `;

    const fields = scanDocument(document);
    const target = fields[2];
    if (!target) {
      throw new Error("Expected a third scanned field.");
    }

    const [result] = fillApprovedFields(
      fields,
      [
        {
          fieldId: target.id,
          fieldLabel: "Unnamed field",
          fieldKind: target.kind,
          profilePath: "fullName",
          suggestedValue: "Maya Chen",
          confidence: 0.95,
          reason: "test mapping",
          risk: "low",
          requiresExplicitApproval: false,
          approved: true
        }
      ],
      document
    );

    const inputs = Array.from(document.querySelectorAll("input")) as HTMLInputElement[];
    expect(result?.ok).toBe(true);
    expect(inputs[0]?.value).toBe("");
    expect(inputs[1]?.value).toBe("");
    expect(inputs[2]?.value).toBe("Maya Chen");
  });
});
