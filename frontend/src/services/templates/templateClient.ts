import { parseLegalTemplate } from "@/domain/documents/parser";
import type {
  DocumentDefinition,
  ParsedLegalTerms,
} from "@/domain/documents/types";

interface TemplateApiResponse {
  entry: {
    name: string;
    description: string;
    filename: string;
  };
  content: string;
}

const parsedCache = new Map<string, ParsedLegalTerms>();

export function clearTemplateCache(): void {
  parsedCache.clear();
}

export async function fetchParsedTemplate(
  docDef: DocumentDefinition,
  signal?: AbortSignal
): Promise<ParsedLegalTerms> {
  const cached = parsedCache.get(docDef.filename);
  if (cached) {
    return cached;
  }

  const response = await fetch(
    `/api/templates/${encodeURIComponent(docDef.filename)}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error(
      `Could not load ${docDef.name} template (${response.status}).`
    );
  }

  const data = (await response.json()) as Partial<TemplateApiResponse>;
  if (typeof data.content !== "string") {
    throw new Error(`Invalid template response for ${docDef.name}.`);
  }

  const parsed = parseLegalTemplate(data.content, docDef);
  parsedCache.set(docDef.filename, parsed);
  return parsed;
}
