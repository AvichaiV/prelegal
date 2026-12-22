import type { MndaFormValues } from "@/domain/mnda/types";

function slugifySegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function buildExportFilenameBase(values: MndaFormValues): string {
  const parts = ["mutual-nda"];
  const p1 = slugifySegment(values.party1.company);
  const p2 = slugifySegment(values.party2.company);

  if (p1) parts.push(p1);
  if (p2) parts.push(p2);
  if (values.effectiveDate.trim()) {
    const dateSlug = slugifySegment(values.effectiveDate);
    if (dateSlug) parts.push(dateSlug);
  }

  return parts.join("-");
}
