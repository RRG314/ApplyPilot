import { describe, expect, it } from "vitest";
import { extractProfileFromResumeText } from "@/services/resume-import";

describe("resume import", () => {
  it("extracts obvious profile fields", () => {
    const profile = extractProfileFromResumeText(`Maya Chen
maya@example.com
(555) 123-4567
https://github.com/maya
Skills: TypeScript, React, SQL`);

    expect(profile.fullName).toBe("Maya Chen");
    expect(profile.email).toBe("maya@example.com");
    expect(profile.phone).toContain("555");
    expect(profile.links?.github).toContain("github.com");
    expect(profile.skills).toContain("typescript");
  });

  it("extracts uppercase names, location, and operational skills", () => {
    const profile = extractProfileFromResumeText(`STEVEN REID
Manchester, MD 21102 | (410) 555-1212 | person@example.com
PROFESSIONAL SUMMARY
Facility Engineer with HVAC, plumbing, electrical systems, compliance, customer service, and team leadership experience.
EXPERIENCE
Facility Engineer
EDUCATION
Example Technical College`);

    expect(profile.fullName).toBe("Steven Reid");
    expect(profile.address?.city).toBe("Manchester");
    expect(profile.address?.state).toBe("MD");
    expect(profile.skills).toEqual(expect.arrayContaining(["hvac", "plumbing", "electrical", "compliance", "customer service", "team leadership"]));
    expect(profile.workExperience?.[0]?.title).toContain("Facility Engineer");
    expect(profile.education?.[0]?.school).toContain("Example Technical College");
  });
});
