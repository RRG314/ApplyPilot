import { describe, expect, it } from "vitest";
import { findCorrection, upsertCorrection } from "@/services/corrections";

describe("local corrections", () => {
  it("stores host-specific mapping corrections", () => {
    const correction = { host: "jobs.example.com", normalizedLabel: "preferred name", profilePath: "fullName", timestamp: new Date().toISOString() };
    const next = upsertCorrection([], correction);
    expect(findCorrection(next, "jobs.example.com", "Preferred Name")?.profilePath).toBe("fullName");
  });
});
