import { describe, expect, it } from "vitest";
import { importResumeFile } from "@/services/resume-file-import";
import { emptyProfile } from "@/shared/types";

describe("resume file import", () => {
  it("imports plain text files", async () => {
    const file = new File(["Alex Rivera\nalex@example.com\nSkills: React, SQL"], "resume.txt", { type: "text/plain" });
    const result = await importResumeFile(file);

    expect(result.sourceType).toBe("txt");
    expect(result.profile.email).toBe("alex@example.com");
    expect(result.profile.skills).toEqual(expect.arrayContaining(["react", "sql"]));
    expect(result.profile.resumeFile?.name).toBe("resume.txt");
  });

  it("imports html files as text", async () => {
    const file = new File(["<h1>Jordan Lee</h1><p>jordan@example.com</p><p>Skills: Python</p>"], "resume.html", { type: "text/html" });
    const result = await importResumeFile(file);

    expect(result.sourceType).toBe("html");
    expect(result.text).toContain("Jordan Lee");
    expect(result.profile.email).toBe("jordan@example.com");
  });

  it("imports rtf files as text", async () => {
    const file = new File(["{\\rtf1\\ansi Taylor Smith\\par taylor@example.com\\par Skills: TypeScript}"], "resume.rtf", { type: "application/rtf" });
    const result = await importResumeFile(file);

    expect(result.sourceType).toBe("rtf");
    expect(result.profile.email).toBe("taylor@example.com");
    expect(result.profile.skills).toContain("typescript");
  });

  it("imports ApplyPilot JSON profiles", async () => {
    const file = new File([JSON.stringify({ ...emptyProfile, firstName: "Sam", lastName: "Ng", fullName: "Sam Ng", email: "sam@example.com" })], "profile.json", { type: "application/json" });
    const result = await importResumeFile(file);

    expect(result.sourceType).toBe("json");
    expect(result.profile.fullName).toBe("Sam Ng");
    expect(result.profile.resumeFile?.name).toBe("profile.json");
  });
});
