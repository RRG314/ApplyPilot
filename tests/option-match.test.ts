import { describe, expect, it } from "vitest";
import { findBestOption } from "@/services/option-match";

describe("option matching", () => {
  it("finds exact and fuzzy options", () => {
    expect(findBestOption("United States", ["Canada", "United States"])).toBe("United States");
    expect(findBestOption("remote", ["On site", "Remote work", "Hybrid"])).toBe("Remote work");
  });
});
