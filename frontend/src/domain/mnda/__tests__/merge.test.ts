import { describe, expect, it } from "vitest";
import { createDefaultMndaValues } from "../types";
import { applyMndaUpdates, describeMndaUpdates } from "../merge";

describe("applyMndaUpdates", () => {
  it("merges scalar, term, and partial party fields without clobbering untouched fields", () => {
    const base = createDefaultMndaValues("2026-12-24");
    base.party1.printName = "Alice Smith";

    const next = applyMndaUpdates(base, {
      purpose: "Evaluating an AI integration.",
      governingLaw: "Delaware",
      mndaTerm: { kind: "expires", years: 3 },
      confidentialityTerm: { kind: "perpetuity" },
      party1: { company: "Acme Corp" },
      party2: { company: "Beta LLC", title: "CTO" },
    });

    expect(next.purpose).toBe("Evaluating an AI integration.");
    expect(next.effectiveDate).toBe("2026-12-24");
    expect(next.governingLaw).toBe("Delaware");
    expect(next.mndaTerm).toEqual({ kind: "expires", years: 3 });
    expect(next.confidentialityTerm).toEqual({ kind: "perpetuity" });
    expect(next.party1).toEqual({
      company: "Acme Corp",
      printName: "Alice Smith",
      title: "",
      noticeAddress: "",
      date: "2026-12-24",
    });
    expect(next.party2.company).toBe("Beta LLC");
    expect(next.party2.title).toBe("CTO");
  });

  it("clamps out-of-range term years and supports explicit empty-string clears", () => {
    const base = createDefaultMndaValues("2026-12-24");
    base.modifications = "Existing note";

    const next = applyMndaUpdates(base, {
      mndaTerm: { kind: "expires", years: 200 },
      confidentialityTerm: { kind: "fixed", years: 0 },
      modifications: "",
    });

    expect(next.mndaTerm).toEqual({ kind: "expires", years: 99 });
    expect(next.confidentialityTerm).toEqual({ kind: "fixed", years: 1 });
    expect(next.modifications).toBe("");
  });
});

describe("describeMndaUpdates", () => {
  it("returns readable labels only for populated update keys", () => {
    expect(
      describeMndaUpdates({
        purpose: "Partnership",
        governingLaw: "California",
        party1: { company: "Acme" },
        party2: {},
      })
    ).toEqual(["Purpose", "Governing Law", "Party 1"]);
  });
});
