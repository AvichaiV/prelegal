import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { composeMndaDocument } from "@/domain/mnda/composer";
import { parseStandardTerms } from "@/domain/mnda/parser";
import { createDefaultMndaValues } from "@/domain/mnda/types";
import { generateMndaPdfBytes } from "../pdfExporter";
import { buildExportFilenameBase } from "../types";

describe("export services", () => {
  it("builds clean sanitized filenames", () => {
    const values = createDefaultMndaValues("2026-12-22");
    values.party1.company = "Acme, Inc.";
    values.party2.company = "Beta & Co.";

    expect(buildExportFilenameBase(values)).toBe(
      "mutual-nda-acme-inc-beta-co-2026-12-22"
    );
  });

  it("generates valid PDF bytes with CC BY 4.0 URI from the real Mutual NDA template", async () => {
    const templatePath = path.resolve(
      process.cwd(),
      "..",
      "templates",
      "Mutual-NDA.md"
    );
    const raw = await readFile(templatePath, "utf-8");
    const standardTerms = parseStandardTerms(raw);
    const values = createDefaultMndaValues("2026-12-22");
    values.governingLaw = "California";
    values.jurisdiction = "San Francisco County, California";

    const doc = composeMndaDocument(values, standardTerms);
    const bytes = await generateMndaPdfBytes(doc);

    expect(bytes.byteLength).toBeGreaterThan(2000);
    const pdfText = new TextDecoder("latin1").decode(bytes);
    expect(pdfText.slice(0, 5)).toBe("%PDF-");
    expect(pdfText).toContain("https://creativecommons.org/licenses/by/4.0/");
  });
});
