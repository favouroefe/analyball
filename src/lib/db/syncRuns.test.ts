import { describe, expect, it } from "vitest";
import { resumeFrom } from "./syncRuns.ts";

const TEAMS = 20;

describe("resumeFrom", () => {
  it("starts at 1 when there has never been a run", () => {
    expect(resumeFrom(null, TEAMS)).toBe(1);
  });

  it("starts a fresh pass after a run that succeeded", () => {
    expect(resumeFrom({ status: "succeeded", progressDone: 20, progressTotal: 20 }, TEAMS)).toBe(1);
  });

  it("continues after the last finished unit of a stopped or failed run", () => {
    expect(resumeFrom({ status: "stopped", progressDone: 7, progressTotal: 20 }, TEAMS)).toBe(8);
    expect(resumeFrom({ status: "failed", progressDone: 12, progressTotal: 20 }, TEAMS)).toBe(13);
  });

  it("continues after a run that was killed (still 'running')", () => {
    expect(resumeFrom({ status: "running", progressDone: 5, progressTotal: 20 }, TEAMS)).toBe(6);
  });

  it("starts at 1 when the previous run failed before finishing any unit", () => {
    expect(resumeFrom({ status: "failed", progressDone: null, progressTotal: null }, TEAMS)).toBe(1);
  });

  it("starts fresh when every unit was done but the run was never marked succeeded", () => {
    expect(resumeFrom({ status: "running", progressDone: 20, progressTotal: 20 }, TEAMS)).toBe(1);
  });

  it("ignores progress that counted something else (3 of 57 pages is not 3 of 20 teams)", () => {
    expect(resumeFrom({ status: "failed", progressDone: 3, progressTotal: 57 }, TEAMS)).toBe(1);
  });
});
