import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  isSafeHttpUrl,
  parseInlineSegments,
  parseStandardTerms,
  segmentsToPlainText,
} from "../parser";

describe("parseStandardTerms", () => {
  it("parses the real templates/Mutual-NDA.md file cleanly", async () => {
    const templatePath = path.resolve(
      import.meta.dirname,
      "../../../../../templates/Mutual-NDA.md"
    );
    const raw = await readFile(templatePath, "utf-8");
    const parsed = parseStandardTerms(raw);

    expect(parsed.title).toBe("Standard Terms");
    expect(parsed.clauses).toHaveLength(11);
    expect(parsed.clauses[0]?.number).toBe(1);
    expect(parsed.clauses[0]?.heading).toBe("Introduction");
    expect(parsed.clauses[10]?.number).toBe(11);
    expect(parsed.clauses[10]?.heading).toBe("General");

    const coverPageLinks = parsed.clauses.flatMap((c) =>
      c.segments.filter((s) => s.type === "coverpage_link")
    );
    expect(coverPageLinks).toHaveLength(10);

    const uniqueLabels = new Set(
      coverPageLinks.map((s) => (s.type === "coverpage_link" ? s.label : ""))
    );
    expect(uniqueLabels).toEqual(
      new Set([
        "Purpose",
        "Effective Date",
        "MNDA Term",
        "Term of Confidentiality",
        "Governing Law",
        "Jurisdiction",
      ])
    );

    expect(parsed.attribution.standardVersion).toBe("1.1");
    expect(parsed.attribution.licenseName).toBe("CC BY 4.0");
    expect(parsed.attribution.licenseUrl).toBe(
      "https://creativecommons.org/licenses/by/4.0/"
    );
  });

  it("strips markup cleanly in segmentsToPlainText", () => {
    const parsed = parseStandardTerms(
      '# Standard Terms\n\n1. **Intro**. See <span class="coverpage_link">Purpose</span> and **MNDA**.'
    );
    expect(segmentsToPlainText(parsed.clauses[0].segments)).toBe(
      "See Purpose and MNDA."
    );
  });

  it("rejects non-http(s) link protocols", () => {
    expect(isSafeHttpUrl("https://commonpaper.com")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,hi")).toBe(false);

    const segments = parseInlineSegments(
      "Click [here](javascript:alert(1)) or [safe](https://example.com)."
    );
    expect(segments).toEqual([
      { type: "text", value: "Click " },
      { type: "text", value: "here" },
      { type: "text", value: " or " },
      { type: "link", text: "safe", url: "https://example.com" },
      { type: "text", value: "." },
    ]);
  });
});
