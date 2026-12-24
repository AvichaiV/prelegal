import type { AttributionInfo } from "@/domain/mnda/types";
import type {
  DocumentDefinition,
  ParsedLegalTerms,
  TermClause,
  TermInlineSegment,
} from "./types";

const CC_BY_4_URL = "https://creativecommons.org/licenses/by/4.0/";

const ANCHOR_SPAN_REGEX = /<span\s+id="[^"]*">([\s\S]*?)<\/span>/g;

const INLINE_TOKEN_REGEX =
  /<span\b[^>]*\bclass="(?:coverpage_link|keyterms_link|orderform_link|businessterms_link|sow_link)"[^>]*>([\s\S]*?)<\/span>|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)|<(https?:\/\/[^>\s]+)>/g;

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function stripAnchorSpans(input: string): string {
  return input.replace(ANCHOR_SPAN_REGEX, "$1");
}

export function parseLegalInlineSegments(input: string): TermInlineSegment[] {
  const cleaned = stripAnchorSpans(input);
  const segments: TermInlineSegment[] = [];
  let lastIndex = 0;

  for (const match of cleaned.matchAll(INLINE_TOKEN_REGEX)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ type: "text", value: cleaned.slice(lastIndex, index) });
    }

    if (match[1] !== undefined) {
      segments.push({ type: "term_ref", label: match[1].trim() });
    } else if (match[2] !== undefined) {
      segments.push({
        type: "bold",
        children: parseLegalInlineSegments(match[2]),
      });
    } else if (match[3] !== undefined && match[4] !== undefined) {
      const url = match[4].trim();
      if (isSafeHttpUrl(url)) {
        segments.push({ type: "link", text: match[3], url });
      } else {
        segments.push({ type: "text", value: match[3] });
      }
    } else if (match[5] !== undefined) {
      const url = match[5].trim();
      if (isSafeHttpUrl(url)) {
        segments.push({ type: "link", text: url, url });
      } else {
        segments.push({ type: "text", value: url });
      }
    }

    lastIndex = index + match[0].length;
  }

  if (lastIndex < cleaned.length) {
    segments.push({ type: "text", value: cleaned.slice(lastIndex) });
  }

  return segments;
}

export function legalSegmentsToPlainText(segments: TermInlineSegment[]): string {
  return segments
    .map((seg) => {
      switch (seg.type) {
        case "text":
          return seg.value;
        case "bold":
          return legalSegmentsToPlainText(seg.children);
        case "term_ref":
          return seg.label;
        case "link":
          return seg.text;
      }
    })
    .join("");
}

export function normalizeLookup(
  lookup: Record<string, string>
): Map<string, string> {
  const lookupMap = new Map<string, string>();
  for (const [k, v] of Object.entries(lookup)) {
    lookupMap.set(k.trim().replace(/\u2019/g, "'").toLowerCase(), v);
  }
  return lookupMap;
}

export function resolveTermValue(
  label: string,
  lookup: Record<string, string> | Map<string, string>
): string | undefined {
  const normalized = label.trim().replace(/\u2019/g, "'").toLowerCase();
  if (!normalized) return undefined;

  const lookupMap =
    lookup instanceof Map ? lookup : normalizeLookup(lookup);

  const exact = lookupMap.get(normalized);
  if (exact) return exact;

  // Strip possessive ('s or s')
  const withoutPossessive = normalized.replace(/'s$|s'$/, (m) =>
    m === "s'" ? "s" : ""
  );
  if (withoutPossessive !== normalized) {
    const possessiveHit = lookupMap.get(withoutPossessive);
    if (possessiveHit) return possessiveHit;
  }

  // Try singular form for plural labels (e.g. "Subscription Periods" -> "Subscription Period")
  if (withoutPossessive.endsWith("s") && withoutPossessive.length > 2) {
    const singularHit = lookupMap.get(withoutPossessive.slice(0, -1));
    if (singularHit) return singularHit;
  }

  return undefined;
}

function buildAttribution(
  rawMarkdown: string,
  docDef?: DocumentDefinition
): AttributionInfo {
  const defaultName = docDef?.name ?? "Mutual Non-Disclosure Agreement";
  const defaultVersion = docDef?.standardVersion ?? "1.1";
  const defaultUrl =
    docDef?.standardUrl ?? "https://commonpaper.com/standards/mutual-nda/1.1/";

  const versionMatch = rawMarkdown.match(/Version\s+([\d.]+)/i);
  const urlMatch = rawMarkdown.match(
    /https:\/\/commonpaper\.com\/standards\/[A-Za-z0-9._/-]+/
  );

  const standardVersion = versionMatch?.[1] ?? defaultVersion;
  const rawUrl = urlMatch?.[0].replace(/[.,;:]+$/, "");
  const standardUrl =
    rawUrl && isSafeHttpUrl(rawUrl) ? rawUrl : defaultUrl;

  return {
    text: `Common Paper ${defaultName} Version ${standardVersion} free to use under CC BY 4.0.`,
    standardVersion,
    standardUrl,
    licenseName: "CC BY 4.0",
    licenseUrl: CC_BY_4_URL,
  };
}

export function parseLegalTemplate(
  rawMarkdown: string,
  docDef?: DocumentDefinition
): ParsedLegalTerms {
  const rawLines = rawMarkdown.replace(/\r\n/g, "\n").split("\n");
  let title = docDef?.name ?? "Standard Terms";
  const clauses: TermClause[] = [];
  let currentSectionNum = 0;

  for (const rawLine of rawLines) {
    if (!rawLine.trim()) continue;

    const trimmed = rawLine.trim();
    if (trimmed.startsWith("# ")) {
      title = trimmed.slice(2).trim();
      continue;
    }

    if (trimmed.includes("CC BY 4.0")) {
      continue;
    }

    const indent = rawLine.length - rawLine.trimStart().length;

    // Level 1: Mutual NDA flat clause (`1. **Heading**. Body`)
    if (indent < 2) {
      const mndaMatch = trimmed.match(/^(\d+)\.\s+\*\*(.+?)\*\*\.\s*(.*)$/);
      if (mndaMatch) {
        currentSectionNum = Number.parseInt(mndaMatch[1], 10);
        clauses.push({
          level: 1,
          marker: `${currentSectionNum}`,
          heading: mndaMatch[2].trim(),
          segments: parseLegalInlineSegments(mndaMatch[3].trim()),
        });
        continue;
      }

      // Level 1: Common Paper section (`1. <span class="header_2"...>Section</span>`)
      const h2Match = trimmed.match(
        /^(\d+)\.\s+<span\b[^>]*\bclass="header_2"[^>]*>(.*?)<\/span>\s*(.*)$/
      );
      if (h2Match) {
        currentSectionNum = Number.parseInt(h2Match[1], 10);
        clauses.push({
          level: 1,
          marker: `${currentSectionNum}`,
          heading: stripAnchorSpans(h2Match[2]).trim(),
          segments: h2Match[3].trim()
            ? parseLegalInlineSegments(h2Match[3].trim())
            : [],
        });
        continue;
      }

      // Level 1: Plain numbered section heading (e.g. `11. Definitions` in Software License)
      const plainSectionMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
      if (plainSectionMatch) {
        currentSectionNum = Number.parseInt(plainSectionMatch[1], 10);
        clauses.push({
          level: 1,
          marker: `${currentSectionNum}`,
          heading: stripAnchorSpans(plainSectionMatch[2]).trim(),
          segments: [],
        });
        continue;
      }
    }

    // Level 4: Roman numeral list item at deep indent (e.g. 12 spaces in DPA.md)
    if (indent >= 10) {
      const romanMatch = trimmed.match(/^([ivx]+)\.\s+(.*)$/i);
      if (romanMatch) {
        clauses.push({
          level: 4,
          marker: romanMatch[1],
          segments: parseLegalInlineSegments(romanMatch[2].trim()),
        });
        continue;
      }
    }

    // Level 3: Lettered list item at ~8 spaces (`a. ...`, optionally with `header_3`)
    if (indent >= 6) {
      const letterH3Match = trimmed.match(
        /^([a-z])\.\s+<span\b[^>]*\bclass="header_3"[^>]*>(.*?)<\/span>\s*(.*)$/
      );
      if (letterH3Match) {
        clauses.push({
          level: 3,
          marker: letterH3Match[1],
          heading: stripAnchorSpans(letterH3Match[2]).trim().replace(/\.$/, ""),
          segments: parseLegalInlineSegments(letterH3Match[3].trim()),
        });
        continue;
      }

      const letterMatch = trimmed.match(/^([a-z])\.\s+(.*)$/);
      if (letterMatch) {
        clauses.push({
          level: 3,
          marker: letterMatch[1],
          segments: parseLegalInlineSegments(letterMatch[2].trim()),
        });
        continue;
      }
    }

    // Level 2: Numbered subclause at ~4 spaces (`1. <span class="header_3">...</span> Body` or `1. Body`)
    if (indent >= 2) {
      const h3Match = trimmed.match(
        /^(\d+)\.\s+<span\b[^>]*\bclass="header_3"[^>]*>(.*?)<\/span>\s*(.*)$/
      );
      if (h3Match) {
        const subNum = h3Match[1];
        const heading = stripAnchorSpans(h3Match[2]).trim().replace(/\.$/, "");
        clauses.push({
          level: 2,
          marker: currentSectionNum > 0 ? `${currentSectionNum}.${subNum}` : subNum,
          heading,
          segments: parseLegalInlineSegments(h3Match[3].trim()),
        });
        continue;
      }

      const plainSubMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (plainSubMatch) {
        const subNum = plainSubMatch[1];
        clauses.push({
          level: 2,
          marker: currentSectionNum > 0 ? `${currentSectionNum}.${subNum}` : subNum,
          segments: parseLegalInlineSegments(plainSubMatch[2].trim()),
        });
        continue;
      }
    }

    // Continuation paragraph: append to previous clause if present
    if (clauses.length > 0) {
      const prev = clauses[clauses.length - 1];
      prev.segments = [
        ...prev.segments,
        { type: "text", value: " " },
        ...parseLegalInlineSegments(trimmed),
      ];
    }
  }

  return {
    title,
    clauses,
    attribution: buildAttribution(rawMarkdown, docDef),
  };
}
