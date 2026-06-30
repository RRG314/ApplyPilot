import { describe, expect, it } from "vitest";
import { profileSchema } from "@/shared/schema";

describe("profile validation", () => {
  it("accepts a minimal local profile", () => {
    const profile = profileSchema.parse({ firstName: "Maya", lastName: "Chen", fullName: "Maya Chen", email: "maya@example.com" });
    expect(profile.email).toBe("maya@example.com");
    expect(profile.skills).toEqual([]);
  });
});
