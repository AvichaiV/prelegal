import type {
  AttributionInfo,
  InlineSegment,
  ParsedStandardTerms,
  StandardTermClause,
} from "./types";

const INLINE_TOKEN_REGEX =
  /<span\s+class="coverpage_link">(.*?)<\/span>|\*\*(.*?)\*\*|\[([^\]]+)\]\(([^()\s]*(?:\([^()]*\)[^()\s]*)*)\)/g;

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseInlineSegments(input: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(INLINE_TOKEN_REGEX)) {
    const matchIndex = match.index ?? 0;

    if (matchIndex > lastIndex) {
      segments.push({
        type: "text",
        value: input.slice(lastIndex, matchIndex),
      });
    }

    if (match[1] !== undefined) {
      segments.push({ type: "coverpage_link", label: match[1] });
    } else if (match[2] !== undefined) {
      segments.push({ type: "bold", value: match[2] });
    } else if (match[3] !== undefined && match[4] !== undefined) {
      if (isSafeHttpUrl(match[4])) {
        segments.push({ type: "link", text: match[3], url: match[4] });
      } else {
        segments.push({ type: "text", value: match[3] });
      }
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: "text",
      value: input.slice(lastIndex),
    });
  }

  return segments;
}

export function segmentsToPlainText(segments: InlineSegment[]): string {
  return segments
    .map((segment) => {
      switch (segment.type) {
        case "text":
        case "bold":
          return segment.value;
        case "coverpage_link":
          return segment.label;
        case "link":
          return segment.text;
      }
    })
    .join("");
}

export function parseStandardTerms(rawMarkdown: string): ParsedStandardTerms {
  const lines = rawMarkdown
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  let title = "Standard Terms";
  const clauses: StandardTermClause[] = [];
  let attribution: AttributionInfo = {
    text: "Common Paper Mutual Non-Disclosure Agreement Version 1.1 free to use under CC BY 4.0.",
    standardVersion: "1.1",
    standardUrl: "https://commonpaper.com/standards/mutual-nda/1.1/",
    licenseName: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  };

  for (const line of lines) {
    if (line.startsWith("# ")) {
      title = line.slice(2).trim();
      continue;
    }

    const clauseMatch = line.match(/^(\d+)\.\s+\*\*(.+?)\*\*\.\s*(.*)$/);
    if (clauseMatch) {
      clauses.push({
        number: Number(clauseMatch[1]),
        heading: clauseMatch[2].trim(),
        segments: parseInlineSegments(clauseMatch[3]),
      });
      continue;
    }

    if (line.includes("CC BY 4.0")) {
      const versionMatch = line.match(
        /\[Version\s+([\d.]+)\]\((https?:\/\/[^)]+)\)/i
      );
      const licenseMatch = line.match(/\[(CC BY 4\.0)\]\((https?:\/\/[^)]+)\)/i);
      const standardVersion = versionMatch?.[1] ?? attribution.standardVersion;
      const standardUrl =
        versionMatch?.[2] && isSafeHttpUrl(versionMatch[2])
          ? versionMatch[2]
          : attribution.standardUrl;
      const licenseName = licenseMatch?.[1] ?? attribution.licenseName;
      const licenseUrl =
        licenseMatch?.[2] && isSafeHttpUrl(licenseMatch[2])
          ? licenseMatch[2]
          : attribution.licenseUrl;

      attribution = {
        text: `Common Paper Mutual Non-Disclosure Agreement Version ${standardVersion} free to use under ${licenseName}.`,
        standardVersion,
        standardUrl,
        licenseName,
        licenseUrl,
      };
    }
  }

  return { title, clauses, attribution };
}
