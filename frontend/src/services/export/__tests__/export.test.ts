import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { composeMndaDocument } from "@/domain/mnda/composer";
import { parseStandardTerms } from "@/domain/mnda/parser";
import { createDefaultMndaValues } from "@/domain/mnda/types";
import { generateMndaPdfBytes, toPdfSafeText } from "../pdfExporter";
import { buildExportFilenameBase } from "../types";

async function loadRealStandardTerms() {
  const templatePath = path.resolve(
    import.meta.dirname,
    "../../../../../templates/Mutual-NDA.md"
  );
  const raw = await readFile(templatePath, "utf-8");
  return parseStandardTerms(raw);
}

describe("export services", () => {
  it("builds clean sanitized filenames across edge cases", () => {
    const values = createDefaultMndaValues("2026-12-22");
    values.party1.company = "Acme, Inc.";
    values.party2.company = "Beta & Co.";
    expect(buildExportFilenameBase(values)).toBe(
      "mutual-nda-acme-inc-beta-co-2026-12-22"
    );

    const minimal = createDefaultMndaValues("");
    expect(buildExportFilenameBase(minimal)).toBe("mutual-nda");

    const longName = createDefaultMndaValues("2026-12-22");
    longName.party1.company = "A".repeat(60);
    expect(buildExportFilenameBase(longName)).toBe(
      `mutual-nda-${"a".repeat(32)}-2026-12-22`
    );
  });

  it("normalizes Unicode, non-decomposing Latin letters, NFD input, and control chars safely", () => {
    expect(toPdfSafeText("Café™ — €100,000 & Łódź…")).toBe(
      "Café(TM) - EUR100,000 & Lódz..."
    );
    // Pre-decomposed NFD "Cafe\u0301" should normalize to "Café", not "Cafe?"
    expect(toPdfSafeText("Cafe\u0301")).toBe("Café");
    // Strip C0/DEL/C1 control chars and variation selectors, preserve \n
    expect(toPdfSafeText("Line 1\r\nLine\u0000\u007F\u0085 2")).toBe(
      "Line 1\nLine 2"
    );
    expect(toPdfSafeText("⚖️")).toBe("?");
  });

  it("generates valid PDF bytes with CC BY 4.0 URI from the real Mutual NDA template", async () => {
    const standardTerms = await loadRealStandardTerms();
    const values = createDefaultMndaValues("2026-12-22");
    values.governingLaw = "California";
    values.jurisdiction = "San Francisco County, California";

    const doc = composeMndaDocument(values, standardTerms);
    const bytes = await generateMndaPdfBytes(doc);

    expect(bytes.byteLength).toBeGreaterThan(2000);
    // jsPDF defaults to compress: false so stream text can be inspected directly
    const pdfText = new TextDecoder("latin1").decode(bytes);
    expect(pdfText.slice(0, 5)).toBe("%PDF-");
    expect(pdfText).toContain("California");
    expect(pdfText).toContain("https://creativecommons.org/licenses/by/4.0/");
  });

  it("handles long modifications, multi-line signature cells, and Unicode characters across multiple PDF pages", async () => {
    const standardTerms = await loadRealStandardTerms();
    const values = createDefaultMndaValues("2026-12-22");
    values.governingLaw = "New York";
    values.jurisdiction = "New York County, New York";
    values.modifications = Array.from(
      { length: 25 },
      (_, i) =>
        `Modification ${i + 1}: Special clause for Café™ — €100,000 cap & Łódź office…`
    ).join("\n");
    values.party1 = {
      company: "Café Łódź Technologies™, GmbH",
      printName: "José García-López",
      title: "VP of Engineering & Strategic Partnerships",
      noticeAddress:
        "123 Very Long Boulevard, Suite 4500, Floor 12, New York, NY 10001 / legal@cafelodz.example.com",
      date: "2026-12-22",
    };

    const doc = composeMndaDocument(values, standardTerms);
    const bytes = await generateMndaPdfBytes(doc);

    expect(bytes.byteLength).toBeGreaterThan(4000);
    const pdfText = new TextDecoder("latin1").decode(bytes);
    expect(pdfText.slice(0, 5)).toBe("%PDF-");
    expect(pdfText).toContain("Page 1 of ");
    expect(pdfText).toContain("Page 3 of ");
    expect(pdfText).toContain("EUR100,000");
    expect(pdfText).toContain("L");
    expect(pdfText).toContain("https://creativecommons.org/licenses/by/4.0/");
  });
});
