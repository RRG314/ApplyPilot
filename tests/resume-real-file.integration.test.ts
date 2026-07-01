import { basename } from "node:path";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { importResumeFile } from "@/services/resume-file-import";

const resumePath = process.env.APPLYPILOT_RESUME_FIXTURE;
const shouldRun = Boolean(resumePath);

describe.skipIf(!shouldRun)("real resume fixture import", () => {
  it("imports the provided real resume file through the local parser", async () => {
    const filePath = resumePath!;
    const fileName = basename(filePath);
    const bytes = readFileSync(filePath);
    const file = new File([bytes], fileName, { type: "application/pdf" });

    const result = await importResumeFile(file);

    console.log("Resume fixture summary:", {
      sourceType: result.sourceType,
      warnings: result.warnings,
      fullName: result.profile.fullName,
      email: result.profile.email,
      phone: result.profile.phone,
      skills: result.profile.skills?.slice(0, 12),
      projectCount: result.profile.projects?.length ?? 0,
      certificationCount: result.profile.certifications?.length ?? 0,
      educationCount: result.profile.education?.length ?? 0,
      workExperienceCount: result.profile.workExperience?.length ?? 0
    });

    expect(result.sourceType).toBe("pdf");
    expect(result.text.length).toBeGreaterThan(200);
    expect(result.profile.fullName || `${result.profile.firstName ?? ""} ${result.profile.lastName ?? ""}`.trim()).toMatch(/steven|reid/i);
    expect((result.profile.skills?.length ?? 0) + (result.profile.projects?.length ?? 0) + (result.profile.workExperience?.length ?? 0)).toBeGreaterThan(0);
  });
});
