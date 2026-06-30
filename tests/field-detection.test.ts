import { describe, expect, it } from "vitest";
import { scanDocument } from "@/services/field-detection";

describe("field detection", () => {
  it("extracts labels and options", () => {
    document.body.innerHTML = `
      <form>
        <label for="email">Email address</label>
        <input id="email" type="email" autocomplete="email" />
        <label>Country <select name="country"><option>United States</option></select></label>
      </form>
    `;
    const fields = scanDocument(document);
    expect(fields).toHaveLength(2);
    expect(fields[0]?.labelText).toBe("email address");
    expect(fields[1]?.options).toContain("United States");
  });
});
