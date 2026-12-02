import { describe, expect, it } from "bun:test";
import {
  selectQueue,
  type ReviewRow,
} from "../src/modules/constraint-review/queue.service";

const makeRow = (id: string, verdict = "pass"): ReviewRow => ({
  id,
  submissionId: `sub-${id}`,
  studentName: `Student ${id}`,
  source: "int main() { return 0; }",
  constraintId: "C1",
  constraintText: "Use recursion.",
  deduction: "2.00",
  proposedVerdict: verdict,
  proposalReason: null,
  evidence: [],
  decision: null,
  version: 0,
  required: false,
  sampledPass: false,
});

describe("Human gate: random 10% pass sampling with fixed seed", () => {
  it("draws a random ceil(10%) sample of passes (not the first ones) plus every violation and unsure", () => {
    const passes = Array.from({ length: 25 }, (_, i) =>
      makeRow(`pass-${String(i).padStart(2, "0")}`, "pass"),
    );
    const rows = [
      ...passes,
      makeRow("viol-1", "violation"),
      makeRow("viol-2", "violation"),
      makeRow("unsure-1", "unsure"),
    ];

    const seededA = selectQueue(rows, "fixed-seed-2026");
    const sampledA = seededA.filter((r) => r.sampledPass).map((r) => r.id);
    const requiredA = seededA.filter((r) => r.required).map((r) => r.id);

    // ceil(25 * 0.10) = 3 passes sampled
    expect(sampledA).toHaveLength(3);
    // Must not simply pick the first 3 passes in ID order
    expect(sampledA.slice().sort()).not.toEqual([
      "pass-00",
      "pass-01",
      "pass-02",
    ]);
    // Every violation and unsure is required
    expect(requiredA).toContain("viol-1");
    expect(requiredA).toContain("viol-2");
    expect(requiredA).toContain("unsure-1");
    expect(requiredA).toHaveLength(6);

    // Reproducible with the same fixed seed regardless of input order
    const reversedA = selectQueue([...rows].reverse(), "fixed-seed-2026")
      .filter((r) => r.sampledPass)
      .map((r) => r.id)
      .sort();
    expect(reversedA).toEqual(sampledA.slice().sort());

    // Different seed selects a different random sample
    const sampledB = selectQueue(rows, "another-seed-9999")
      .filter((r) => r.sampledPass)
      .map((r) => r.id)
      .sort();
    expect(sampledB).toHaveLength(3);
    expect(sampledB).not.toEqual(sampledA.slice().sort());
  });
});
