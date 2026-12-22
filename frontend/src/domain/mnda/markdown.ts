import type { ComposedMndaDocument, InlineSegment } from "./types";

function renderSegmentsToMarkdown(segments: InlineSegment[]): string {
  return segments
    .map((segment) => {
      switch (segment.type) {
        case "text":
          return segment.value;
        case "bold":
          return `**${segment.value}**`;
        case "coverpage_link":
          return segment.label;
        case "link":
          return `[${segment.text}](${segment.url})`;
      }
    })
    .join("");
}

function escapeTableCell(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ");
}

function normalizeLineEndings(value: string): string {
  return value.replace(/\r\n/g, "\n");
}

export function renderMndaMarkdown(doc: ComposedMndaDocument): string {
  const parts: string[] = [];

  parts.push(`# ${doc.title}`);
  parts.push("");
  parts.push(`## ${doc.introHeading}`);
  parts.push("");
  parts.push(doc.introText);
  parts.push("");

  for (const section of doc.coverPageSections) {
    parts.push(`### ${section.heading}`);
    parts.push("");
    for (const line of section.lines) {
      parts.push(normalizeLineEndings(line.text));
      parts.push("");
    }
  }

  parts.push(doc.signatureLeadIn);
  parts.push("");
  parts.push("| | PARTY 1 | PARTY 2 |");
  parts.push("| :--- | :--- | :--- |");
  for (const row of doc.signatureRows) {
    parts.push(
      `| ${escapeTableCell(row.label)} | ${escapeTableCell(row.party1)} | ${escapeTableCell(row.party2)} |`
    );
  }
  parts.push("");
  parts.push("---");
  parts.push("");
  parts.push(`# ${doc.standardTerms.title}`);
  parts.push("");

  for (const clause of doc.standardTerms.clauses) {
    const body = renderSegmentsToMarkdown(clause.segments);
    parts.push(`${clause.number}. **${clause.heading}**. ${body}`);
    parts.push("");
  }

  parts.push(
    `Common Paper Mutual Non-Disclosure Agreement [Version ${doc.attribution.standardVersion}](${doc.attribution.standardUrl}) free to use under [${doc.attribution.licenseName}](${doc.attribution.licenseUrl}).`
  );
  parts.push("");

  return parts.join("\n");
}
