import { legalSegmentsToPlainText } from "./parser";
import type { ComposedDocument, TermInlineSegment } from "./types";

function escapeMarkdownTableCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function renderInlineMarkdown(
  segments: TermInlineSegment[],
  inBold = false
): string {
  return segments
    .map((segment) => {
      switch (segment.type) {
        case "text":
          return segment.value;
        case "bold": {
          const inner = renderInlineMarkdown(segment.children, true);
          return inBold ? inner : `**${inner}**`;
        }
        case "term_ref":
          return inBold ? segment.label : `**${segment.label}**`;
        case "link":
          return `[${segment.text}](${segment.url})`;
      }
    })
    .join("");
}

export function renderDocumentMarkdown(doc: ComposedDocument): string {
  const lines: string[] = [];

  lines.push(`# ${doc.title}`);
  lines.push("");
  lines.push(`## ${doc.introHeading}`);
  lines.push("");
  lines.push(doc.introText);
  lines.push("");

  for (const section of doc.coverPageSections) {
    lines.push(`### ${section.heading}`);
    lines.push("");
    for (const line of section.lines) {
      lines.push(line.text);
    }
    lines.push("");
  }

  lines.push(doc.signatureLeadIn);
  lines.push("");
  lines.push(
    `| | ${escapeMarkdownTableCell(doc.party1Role.toUpperCase())} | ${escapeMarkdownTableCell(doc.party2Role.toUpperCase())} |`
  );
  lines.push("| :--- | :--- | :--- |");
  for (const row of doc.signatureRows) {
    lines.push(
      `| ${escapeMarkdownTableCell(row.label)} | ${escapeMarkdownTableCell(row.party1)} | ${escapeMarkdownTableCell(row.party2)} |`
    );
  }
  lines.push("");
  lines.push("---");
  lines.push("");
  lines.push(`# ${doc.standardTerms.title}`);
  lines.push("");

  for (const clause of doc.standardTerms.clauses) {
    const body = renderInlineMarkdown(clause.segments).trim();

    if (clause.level === 1 && !body && clause.heading) {
      lines.push(`## ${clause.marker}. ${clause.heading}`);
      lines.push("");
      continue;
    }

    const prefix =
      clause.level === 1
        ? `${clause.marker}. `
        : `${"  ".repeat(clause.level - 2)}- **${clause.marker}.** `;

    if (clause.heading) {
      const headingText = body
        ? `**${clause.heading}.** ${body}`
        : `**${clause.heading}**`;
      lines.push(`${prefix}${headingText}`);
    } else {
      lines.push(`${prefix}${body}`);
    }
    lines.push("");
  }

  lines.push(
    `Common Paper ${doc.title} [Version ${doc.attribution.standardVersion}](${doc.attribution.standardUrl}) free to use under [${doc.attribution.licenseName}](${doc.attribution.licenseUrl}).`
  );
  lines.push("");

  return lines.join("\n");
}

export { legalSegmentsToPlainText };
