import type { DocumentTypeId } from "@/domain/documents/types";
import type { MndaFormValues } from "@/domain/mnda/types";

function slugifySegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function buildDocumentExportFilenameBase(params: {
  documentType: DocumentTypeId;
  party1Company?: string;
  party2Company?: string;
  effectiveDate?: string;
}): string {
  const parts: string[] = [params.documentType];
  const p1 = slugifySegment(params.party1Company ?? "");
  const p2 = slugifySegment(params.party2Company ?? "");

  if (p1) parts.push(p1);
  if (p2) parts.push(p2);
  if (params.effectiveDate?.trim()) {
    const dateSlug = slugifySegment(params.effectiveDate);
    if (dateSlug) parts.push(dateSlug);
  }

  return parts.join("-");
}

export function buildExportFilenameBase(values: MndaFormValues): string {
  return buildDocumentExportFilenameBase({
    documentType: "mutual-nda",
    party1Company: values.party1.company,
    party2Company: values.party2.company,
    effectiveDate: values.effectiveDate,
  });
}
