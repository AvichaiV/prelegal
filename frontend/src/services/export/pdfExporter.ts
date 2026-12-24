import type { jsPDF as JsPDFInstance } from "jspdf";
import { adaptLegacyMndaStandardTerms } from "@/domain/documents/composer";
import { legalSegmentsToPlainText } from "@/domain/documents/parser";
import type { ComposedDocument } from "@/domain/documents/types";
import type { ComposedMndaDocument } from "@/domain/mnda/types";

const PAGE_WIDTH = 612; // US Letter in pt
const PAGE_HEIGHT = 792;
const MARGIN_X = 54;
const MARGIN_TOP = 54;
const MARGIN_BOTTOM = 68;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

interface TextOptions {
  fontSize?: number;
  fontStyle?: "normal" | "bold" | "italic";
  lineHeight?: number;
  color?: [number, number, number];
  gapAfter?: number;
  indentX?: number;
}

interface PdfWriter {
  pdf: JsPDFInstance;
  getY: () => number;
  setY: (nextY: number) => void;
  ensureSpace: (neededHeight: number) => boolean;
  drawDivider: () => void;
  writeWrappedText: (text: string, options?: TextOptions) => void;
}

const LATIN_TRANSLITERATION_MAP: Record<string, string> = {
  "\u0141": "L", // Ł
  "\u0142": "l", // ł
  "\u0110": "D", // Đ
  "\u0111": "d", // đ
  "\u0152": "OE", // Œ
  "\u0153": "oe", // œ
  "\u0131": "i", // ı
  "\u0126": "H", // Ħ
  "\u0127": "h", // ħ
  "\u0166": "T", // Ŧ
  "\u0167": "t", // ŧ
  "\u014A": "N", // Ŋ
  "\u014B": "n", // ŋ
  "\u0138": "k", // ĸ
};

function isPdfSafeCodePoint(cp: number): boolean {
  return cp === 10 || (cp >= 32 && cp <= 126) || (cp >= 160 && cp <= 255);
}

/**
 * Normalizes Unicode punctuation, strips control/variation chars, and folds
 * non-Latin-1 diacritics for jsPDF's built-in WinAnsi "times" font so PDF
 * output never corrupts bytes.
 * Note: non-Latin scripts (e.g., CJK/Cyrillic) are replaced cleanly with "?"
 * unless a custom Unicode TTF font is embedded.
 */
export function toPdfSafeText(input: string): string {
  const normalized = input
    .normalize("NFC")
    .replace(/\r\n|\r/g, "\n")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s*\u2014\s*/g, " - ")
    .replace(/\u2013/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/\u2122/g, "(TM)")
    .replace(/\u20AC/g, "EUR")
    .replace(/[\u00AD\u200B-\u200D\uFE00-\uFE0F\uFEFF]/g, "")
    .replace(/\t/g, "  ")
    .replace(/\u00A0/g, " ");

  return Array.from(normalized, (ch) => {
    const mapped = LATIN_TRANSLITERATION_MAP[ch];
    if (mapped) return mapped;

    const cp = ch.codePointAt(0) ?? 0;
    if (isPdfSafeCodePoint(cp)) return ch;

    // Drop C0/DEL/C1 control characters and standalone combining marks
    if (cp < 32 || (cp >= 127 && cp <= 159) || /\p{Mn}/u.test(ch)) {
      return "";
    }

    const asciiFolded = ch.normalize("NFKD").replace(/\p{Mn}/gu, "");
    if (
      asciiFolded.length > 0 &&
      Array.from(asciiFolded).every((c) =>
        isPdfSafeCodePoint(c.codePointAt(0) ?? 0)
      )
    ) {
      return asciiFolded;
    }
    return "?";
  }).join("");
}

function createPdfWriter(pdf: JsPDFInstance): PdfWriter {
  let y = MARGIN_TOP;

  const ensureSpace = (neededHeight: number): boolean => {
    if (y + neededHeight > PAGE_HEIGHT - MARGIN_BOTTOM) {
      pdf.addPage();
      y = MARGIN_TOP;
      return true;
    }
    return false;
  };

  const drawDivider = () => {
    pdf.setDrawColor(212, 212, 216);
    pdf.setLineWidth(0.75);
    pdf.line(MARGIN_X, y, PAGE_WIDTH - MARGIN_X, y);
    y += 14;
  };

  const writeWrappedText = (text: string, options: TextOptions = {}) => {
    const fontSize = options.fontSize ?? 10.5;
    const fontStyle = options.fontStyle ?? "normal";
    const lineHeight = options.lineHeight ?? fontSize * 1.4;
    const [r, g, b] = options.color ?? [24, 24, 27];
    const gapAfter = options.gapAfter ?? 8;
    const indentX = options.indentX ?? 0;

    pdf.setFont("times", fontStyle);
    pdf.setFontSize(fontSize);
    pdf.setTextColor(r, g, b);

    const lines = pdf.splitTextToSize(
      toPdfSafeText(text),
      CONTENT_WIDTH - indentX
    ) as string[];

    for (const line of lines) {
      ensureSpace(lineHeight);
      pdf.text(line, MARGIN_X + indentX, y);
      y += lineHeight;
    }

    y += gapAfter;
  };

  return {
    pdf,
    getY: () => y,
    setY: (nextY: number) => {
      y = nextY;
    },
    ensureSpace,
    drawDivider,
    writeWrappedText,
  };
}

function renderCoverPage(writer: PdfWriter, doc: ComposedDocument) {
  writer.writeWrappedText(doc.title, {
    fontSize: 18,
    fontStyle: "bold",
    lineHeight: 24,
    gapAfter: 6,
  });

  writer.drawDivider();

  writer.writeWrappedText(doc.introHeading, {
    fontSize: 9.5,
    fontStyle: "bold",
    lineHeight: 13,
    color: [82, 82, 91],
    gapAfter: 4,
  });

  writer.writeWrappedText(doc.introText, {
    fontSize: 10,
    lineHeight: 14,
    color: [39, 39, 42],
    gapAfter: 12,
  });

  for (const section of doc.coverPageSections) {
    writer.ensureSpace(36);
    writer.writeWrappedText(section.heading, {
      fontSize: 11,
      fontStyle: "bold",
      lineHeight: 15,
      color: [24, 24, 27],
      gapAfter: 2,
    });

    for (const line of section.lines) {
      writer.writeWrappedText(line.text, {
        fontSize: 10.5,
        lineHeight: 14.5,
        color: line.isPlaceholder ? [113, 113, 122] : [24, 24, 27],
        gapAfter: 4,
      });
    }
    writer.setY(writer.getY() + 4);
  }
}

function renderSignatureTable(writer: PdfWriter, doc: ComposedDocument) {
  const { pdf } = writer;
  const col1Width = 114;
  const partyColWidth = (CONTENT_WIDTH - col1Width) / 2;
  const padX = 6;
  const padY = 6;
  const lineH = 12;
  const headerCells: [string, string, string] = [
    "",
    doc.party1Role.toUpperCase(),
    doc.party2Role.toUpperCase(),
  ];

  const drawTableRow = (
    cells: [string, string, string],
    isHeader: boolean,
    minHeight: number
  ) => {
    const columns = [
      { text: cells[0], width: col1Width, bold: true },
      { text: cells[1], width: partyColWidth, bold: isHeader },
      { text: cells[2], width: partyColWidth, bold: isHeader },
    ];

    pdf.setFontSize(9.5);
    const wrapped = columns.map((col) => {
      pdf.setFont("times", col.bold ? "bold" : "normal");
      return {
        ...col,
        lines: pdf.splitTextToSize(
          toPdfSafeText(col.text),
          col.width - padX * 2
        ) as string[],
      };
    });

    const maxLines = Math.max(1, ...wrapped.map((col) => col.lines.length));
    const rowHeight = Math.max(minHeight, maxLines * lineH + padY * 2);

    const brokePage = writer.ensureSpace(rowHeight);
    if (brokePage && !isHeader) {
      drawTableRow(headerCells, true, 22);
    }

    const rowY = writer.getY();
    if (isHeader) {
      pdf.setFillColor(244, 244, 245);
      pdf.rect(MARGIN_X, rowY, CONTENT_WIDTH, rowHeight, "F");
    }

    pdf.setDrawColor(161, 161, 170);
    pdf.setLineWidth(0.5);
    pdf.setTextColor(24, 24, 27);

    let x = MARGIN_X;
    for (const col of wrapped) {
      pdf.rect(x, rowY, col.width, rowHeight);
      pdf.setFont("times", col.bold ? "bold" : "normal");
      col.lines.forEach((line, i) => {
        pdf.text(line, x + padX, rowY + padY + 9 + i * lineH);
      });
      x += col.width;
    }

    writer.setY(rowY + rowHeight);
  };

  // Reserve enough height for lead-in + header + 6 rows (~240pt minimum)
  const brokeBeforeTable = writer.ensureSpace(240);
  if (!brokeBeforeTable) {
    writer.setY(writer.getY() + 4);
  }
  writer.writeWrappedText(doc.signatureLeadIn, {
    fontSize: 10,
    fontStyle: "italic",
    lineHeight: 14,
    color: [39, 39, 42],
    gapAfter: 10,
  });

  drawTableRow(headerCells, true, 22);
  for (const row of doc.signatureRows) {
    const minHeight = row.label === "Signature" ? 34 : 24;
    drawTableRow([row.label, row.party1, row.party2], false, minHeight);
  }
}

function renderStandardTerms(writer: PdfWriter, doc: ComposedDocument) {
  writer.pdf.addPage();
  writer.setY(MARGIN_TOP);

  writer.writeWrappedText(doc.standardTerms.title, {
    fontSize: 16,
    fontStyle: "bold",
    lineHeight: 22,
    gapAfter: 6,
  });

  writer.drawDivider();

  for (const clause of doc.standardTerms.clauses) {
    const bodyText = legalSegmentsToPlainText(clause.segments).trim();
    const indentX = (clause.level - 1) * 14;
    const isSectionHeader = clause.level === 1 && !bodyText && Boolean(clause.heading);
    const fullParagraph = clause.heading
      ? bodyText
        ? `${clause.marker}. ${clause.heading}. ${bodyText}`
        : `${clause.marker}. ${clause.heading}`
      : `${clause.marker}. ${bodyText}`;

    if (isSectionHeader) {
      writer.ensureSpace(40);
    }

    writer.writeWrappedText(fullParagraph, {
      fontSize: isSectionHeader ? 11.5 : 10,
      fontStyle: isSectionHeader ? "bold" : "normal",
      lineHeight: isSectionHeader ? 16 : 14.2,
      color: [24, 24, 27],
      gapAfter: isSectionHeader ? 4 : 7,
      indentX,
    });
  }
}

function renderFooters(pdf: JsPDFInstance, doc: ComposedDocument) {
  const totalPages = pdf.getNumberOfPages();
  const { standardVersion, standardUrl, licenseName, licenseUrl } =
    doc.attribution;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    pdf.setPage(pageNum);
    pdf.setFont("times", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(113, 113, 122);

    const line1Y = PAGE_HEIGHT - 36;
    const line2Y = PAGE_HEIGHT - 24;

    const pageLabel = `Page ${pageNum} of ${totalPages}`;
    const pageLabelWidth = pdf.getTextWidth(pageLabel);
    const maxAttrWidth = CONTENT_WIDTH - pageLabelWidth - 12;

    const attrPrefix = toPdfSafeText(
      `Common Paper ${doc.title} Version ${standardVersion} — free to use under ${licenseName}.`
    );
    const truncatedPrefix =
      pdf.getTextWidth(attrPrefix) > maxAttrWidth
        ? (pdf.splitTextToSize(attrPrefix, maxAttrWidth) as string[])[0]
        : attrPrefix;

    pdf.text(truncatedPrefix, MARGIN_X, line1Y);
    pdf.text(pageLabel, PAGE_WIDTH - MARGIN_X - pageLabelWidth, line1Y);

    // Clickable CC BY 4.0 and Common Paper standard URIs (CC BY 4.0 Sec. 3(a)(1)(C))
    pdf.setTextColor(3, 105, 161);
    const standardLabel = toPdfSafeText(`Standard: ${standardUrl}`);
    const licenseLabel = toPdfSafeText(`License: ${licenseUrl}`);
    const combinedWidth =
      pdf.getTextWidth(standardLabel) + 14 + pdf.getTextWidth(licenseLabel);
    if (combinedWidth > CONTENT_WIDTH) {
      pdf.setFontSize(7);
    }
    pdf.textWithLink(standardLabel, MARGIN_X, line2Y, { url: standardUrl });
    const gapX = MARGIN_X + pdf.getTextWidth(standardLabel) + 14;
    pdf.textWithLink(licenseLabel, gapX, line2Y, { url: licenseUrl });
  }
}

function toComposedDocument(
  doc: ComposedDocument | ComposedMndaDocument
): ComposedDocument {
  if ("documentType" in doc) {
    return doc;
  }
  return {
    documentType: "mutual-nda",
    title: doc.title,
    introHeading: doc.introHeading,
    introText: doc.introText,
    coverPageSections: doc.coverPageSections,
    coverPageLookup: doc.coverPageLookup,
    party1Role: "Party 1",
    party2Role: "Party 2",
    signatureLeadIn: doc.signatureLeadIn,
    signatureRows: doc.signatureRows,
    standardTerms: adaptLegacyMndaStandardTerms(doc.standardTerms),
    attribution: doc.attribution,
  };
}

async function buildJsPdfDocument(
  input: ComposedDocument | ComposedMndaDocument
) {
  const doc = toComposedDocument(input);
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "letter",
  });

  const writer = createPdfWriter(pdf);
  renderCoverPage(writer, doc);
  renderSignatureTable(writer, doc);
  renderStandardTerms(writer, doc);
  renderFooters(pdf, doc);

  return pdf;
}

export async function generateDocumentPdfBytes(
  doc: ComposedDocument
): Promise<Uint8Array> {
  const pdf = await buildJsPdfDocument(doc);
  const buffer = pdf.output("arraybuffer");
  return new Uint8Array(buffer);
}

export async function downloadDocumentPdf(
  doc: ComposedDocument,
  filenameBase: string
): Promise<void> {
  const pdf = await buildJsPdfDocument(doc);
  pdf.save(`${filenameBase}.pdf`);
}

export async function generateMndaPdfBytes(
  doc: ComposedMndaDocument
): Promise<Uint8Array> {
  const pdf = await buildJsPdfDocument(doc);
  const buffer = pdf.output("arraybuffer");
  return new Uint8Array(buffer);
}

export async function downloadMndaPdf(
  doc: ComposedMndaDocument,
  filenameBase: string
): Promise<void> {
  const pdf = await buildJsPdfDocument(doc);
  pdf.save(`${filenameBase}.pdf`);
}
