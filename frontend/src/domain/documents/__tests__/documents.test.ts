import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { composeGenericDocument } from "../composer";
import { renderDocumentMarkdown } from "../markdown";
import {
  applyGenericUpdates,
  createDefaultGenericValues,
  describeGenericUpdates,
} from "../merge";
import {
  legalSegmentsToPlainText,
  parseLegalTemplate,
  resolveTermValue,
} from "../parser";
import { DOCUMENT_DEFINITIONS, getDocumentDefinition } from "../registry";
import { generateDocumentPdfBytes } from "@/services/export/pdfExporter";

const TEMPLATES_DIR = path.resolve(process.cwd(), "..", "templates");

describe("Universal Common Paper template parser across all 11 document types", () => {
  it("parses all 11 real template files cleanly with zero leaked HTML span tags", async () => {
    expect(DOCUMENT_DEFINITIONS).toHaveLength(11);

    for (const def of DOCUMENT_DEFINITIONS) {
      const raw = await readFile(path.join(TEMPLATES_DIR, def.filename), "utf-8");
      const parsed = parseLegalTemplate(raw, def);

      expect(parsed.clauses.length, `${def.id} should parse clauses`).toBeGreaterThan(5);
      expect(parsed.attribution.licenseName).toBe("CC BY 4.0");
      expect(parsed.attribution.standardUrl).toMatch(/^https:\/\/commonpaper\.com\//);

      for (const clause of parsed.clauses) {
        const text = legalSegmentsToPlainText(clause.segments);
        expect(text, `${def.id} clause ${clause.marker} leaked <span>`).not.toContain("<span");
        expect(text, `${def.id} clause ${clause.marker} leaked </span>`).not.toContain("</span>");
      }
    }
  });

  it("normalizes exact, possessive, and plural lookup labels", () => {
    const lookup = {
      Customer: "Beta Corp",
      "Subscription Period": "12 months",
      Deliverable: "API integration",
    };

    expect(resolveTermValue("Customer", lookup)).toBe("Beta Corp");
    expect(resolveTermValue("Customer's", lookup)).toBe("Beta Corp");
    expect(resolveTermValue("Customer\u2019s", lookup)).toBe("Beta Corp");
    expect(resolveTermValue("Subscription Periods", lookup)).toBe("12 months");
    expect(resolveTermValue("Deliverables", lookup)).toBe("API integration");
    expect(resolveTermValue("Unknown Field", lookup)).toBeUndefined();
  });

  it("composes, renders Markdown, and generates valid PDF for nested templates (CSA)", async () => {
    const csaDef = getDocumentDefinition("csa");
    const raw = await readFile(path.join(TEMPLATES_DIR, csaDef.filename), "utf-8");
    const parsed = parseLegalTemplate(raw, csaDef);

    const base = createDefaultGenericValues(csaDef, "2026-12-24");
    const updated = applyGenericUpdates(
      base,
      {
        fields: {
          subscriptionPeriod: "12 months",
          governingLaw: "Delaware",
          chosenCourts: "New Castle County, Delaware",
          unknownField: "ignored",
        },
        party1: { company: "CloudCo Inc." },
        party2: { company: "Enterprise Buyer LLC" },
      },
      csaDef
    );

    expect(
      describeGenericUpdates(
        {
          fields: { subscriptionPeriod: "12 months", governingLaw: "Delaware" },
          party1: { company: "CloudCo Inc." },
        },
        csaDef
      )
    ).toEqual(["Subscription Period", "Governing Law (State)", "Provider"]);

    const composed = composeGenericDocument(csaDef, updated, parsed);
    expect(composed.party1Role).toBe("Provider");
    expect(composed.party2Role).toBe("Customer");
    expect(composed.coverPageLookup["Provider"]).toBe("CloudCo Inc.");
    expect(composed.coverPageLookup["Customer"]).toBe("Enterprise Buyer LLC");

    const markdown = renderDocumentMarkdown(composed);
    expect(markdown).toContain("# Cloud Service Agreement (CSA)");
    expect(markdown).toContain("| | PROVIDER | CUSTOMER |");
    expect(markdown).toContain("| Company | CloudCo Inc. | Enterprise Buyer LLC |");
    expect(markdown).toContain("CC BY 4.0");

    const pdfBytes = await generateDocumentPdfBytes(composed);
    expect(pdfBytes.byteLength).toBeGreaterThan(2000);
    const pdfText = Buffer.from(pdfBytes).toString("latin1");
    expect(pdfText.slice(0, 5)).toBe("%PDF-");
    expect(pdfText).toContain("CloudCo Inc.");
    expect(pdfText).toContain("PROVIDER");
    expect(pdfText).toContain("CUSTOMER");
  });
});
