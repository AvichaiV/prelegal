import { describe, expect, it } from "vitest";
import { composeMndaDocument, formatDisplayDate } from "../composer";
import { renderMndaMarkdown } from "../markdown";
import { parseStandardTerms } from "../parser";
import { createDefaultMndaValues, validateMndaValues } from "../types";

const SAMPLE_TERMS = parseStandardTerms(
  `# Standard Terms

1. **Introduction**. Applies to <span class="coverpage_link">Purpose</span> under “**MNDA**”.

Common Paper Mutual Non-Disclosure Agreement [Version 1.1](https://commonpaper.com/standards/mutual-nda/1.1/) free to use under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).`
);

describe("composeMndaDocument & renderMndaMarkdown", () => {
  it("formats valid ISO dates and rejects invalid calendar rollovers", () => {
    expect(formatDisplayDate("2026-12-22")).toBe("December 22, 2026");
    expect(formatDisplayDate("2026-02-31")).toBe("2026-02-31");
    expect(formatDisplayDate("")).toBe("");
  });

  it("composes filled values into cover page, signature table, and markdown", () => {
    const values = createDefaultMndaValues("2026-12-22");
    values.purpose = "Evaluating a joint software integration.";
    values.mndaTerm = { kind: "expires", years: 2 };
    values.confidentialityTerm = { kind: "perpetuity" };
    values.governingLaw = "Delaware";
    values.jurisdiction = "New Castle County, Delaware";
    values.modifications = "Section 6(b) destruction period is 10 business days.";
    values.party1 = {
      company: "Acme \\| Corp",
      printName: "Alice Smith",
      title: "CEO",
      noticeAddress: "legal@acme.com",
      date: "2026-12-22",
    };
    values.party2 = {
      company: "Beta LLC",
      printName: "Bob Jones",
      title: "CTO",
      noticeAddress: "legal@beta.io",
      date: "2026-12-23",
    };

    const doc = composeMndaDocument(values, SAMPLE_TERMS);
    const md = renderMndaMarkdown(doc);

    expect(doc.coverPageLookup["Governing Law"]).toBe("Delaware");
    expect(doc.coverPageLookup["Term of Confidentiality"]).toBe(
      "In perpetuity."
    );
    expect(md).toContain("Evaluating a joint software integration.");
    expect(md).toContain("Expires 2 years from Effective Date.");
    expect(md).toContain("In perpetuity.");
    expect(md).toContain("Governing Law: Delaware");
    expect(md).toContain("Jurisdiction: New Castle County, Delaware");
    expect(md).toContain("Section 6(b) destruction period is 10 business days.");
    expect(md).toContain("| Company | Acme \\\\\\| Corp | Beta LLC |");
    expect(md).toContain("# Standard Terms");
    expect(md).not.toContain("<span");
    expect(md).toContain("CC BY 4.0");
  });

  it("tracks per-line placeholders and validates integer term years", () => {
    const values = createDefaultMndaValues("2026-12-22");
    values.governingLaw = "Delaware";
    values.mndaTerm = { kind: "expires", years: 2.5 };

    const doc = composeMndaDocument(values, SAMPLE_TERMS);
    const lawSection = doc.coverPageSections.find(
      (s) => s.id === "governing-law-jurisdiction"
    );
    expect(lawSection?.lines[0]?.isPlaceholder).toBe(false);
    expect(lawSection?.lines[1]?.isPlaceholder).toBe(true);

    const errors = validateMndaValues(values);
    expect(errors.governingLaw).toBeUndefined();
    expect(errors.jurisdiction).toBeDefined();
    expect(errors.mndaTermYears).toBeDefined();
  });
});
