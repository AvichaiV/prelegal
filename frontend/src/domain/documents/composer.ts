import { composeMndaDocument, formatDisplayDate } from "@/domain/mnda/composer";
import type {
  CoverPageSection,
  MndaFormValues,
  ParsedStandardTerms,
  SignatureTableRow,
} from "@/domain/mnda/types";
import type {
  ComposedDocument,
  DocumentDefinition,
  GenericDocumentValues,
  ParsedLegalTerms,
  TermInlineSegment,
} from "./types";

function convertMndaInlineSegments(
  segments: ParsedStandardTerms["clauses"][number]["segments"]
): TermInlineSegment[] {
  return segments.map((seg) => {
    switch (seg.type) {
      case "text":
        return { type: "text", value: seg.value };
      case "bold":
        return { type: "bold", children: [{ type: "text", value: seg.value }] };
      case "coverpage_link":
        return { type: "term_ref", label: seg.label };
      case "link":
        return { type: "link", text: seg.text, url: seg.url };
    }
  });
}

export function adaptMndaToComposedDocument(
  values: MndaFormValues,
  parsedTerms: ParsedLegalTerms
): ComposedDocument {
  // Build a ParsedStandardTerms view for the proven MNDA composer
  const standardTerms: ParsedStandardTerms = {
    title: parsedTerms.title,
    clauses: parsedTerms.clauses.map((clause, index) => ({
      number: Number.parseInt(clause.marker, 10) || index + 1,
      heading: clause.heading ?? "",
      segments: [],
    })),
    attribution: parsedTerms.attribution,
  };

  const composed = composeMndaDocument(values, standardTerms);

  return {
    documentType: "mutual-nda",
    title: composed.title,
    introHeading: composed.introHeading,
    introText: composed.introText,
    coverPageSections: composed.coverPageSections,
    coverPageLookup: composed.coverPageLookup,
    party1Role: "Party 1",
    party2Role: "Party 2",
    signatureLeadIn: composed.signatureLeadIn,
    signatureRows: composed.signatureRows,
    standardTerms: parsedTerms,
    attribution: composed.attribution,
  };
}

export function adaptLegacyMndaStandardTerms(
  legacy: ParsedStandardTerms
): ParsedLegalTerms {
  return {
    title: legacy.title,
    clauses: legacy.clauses.map((clause) => ({
      level: 1,
      marker: String(clause.number),
      heading: clause.heading,
      segments: convertMndaInlineSegments(clause.segments),
    })),
    attribution: legacy.attribution,
  };
}

export function composeGenericDocument(
  docDef: DocumentDefinition,
  values: GenericDocumentValues,
  standardTerms: ParsedLegalTerms
): ComposedDocument {
  const coverPageSections: CoverPageSection[] = [];
  const coverPageLookup: Record<string, string> = {};

  const p1Company = values.party1.company.trim();
  const p2Company = values.party2.company.trim();
  if (p1Company) coverPageLookup[docDef.party1Role] = p1Company;
  if (p2Company) coverPageLookup[docDef.party2Role] = p2Company;

  const notices = [values.party1.noticeAddress.trim(), values.party2.noticeAddress.trim()]
    .filter(Boolean)
    .join(" / ");
  if (notices) coverPageLookup["Notice Address"] = notices;

  for (const field of docDef.fields) {
    const raw = (values.fields[field.key] ?? "").trim();
    const isModifications = field.key === "modifications";
    const displayValue =
      field.type === "date" ? formatDisplayDate(raw) : raw;

    const lineText = displayValue
      ? displayValue
      : isModifications
        ? "None."
        : `[${field.label}]`;

    coverPageSections.push({
      id: field.key,
      heading: field.label,
      lines: [
        {
          text: lineText,
          isPlaceholder: !displayValue && !isModifications,
        },
      ],
    });

    if (displayValue && field.lookupLabels) {
      for (const label of field.lookupLabels) {
        coverPageLookup[label] = displayValue;
      }
    }
  }

  const signatureRows: SignatureTableRow[] = [
    { label: "Signature", party1: "", party2: "" },
    {
      label: "Print Name",
      party1: values.party1.printName.trim(),
      party2: values.party2.printName.trim(),
    },
    {
      label: "Title",
      party1: values.party1.title.trim(),
      party2: values.party2.title.trim(),
    },
    {
      label: "Company",
      party1: p1Company,
      party2: p2Company,
    },
    {
      label: "Notice Address",
      party1: values.party1.noticeAddress.trim(),
      party2: values.party2.noticeAddress.trim(),
    },
    {
      label: "Date",
      party1: formatDisplayDate(values.party1.date),
      party2: formatDisplayDate(values.party2.date),
    },
  ];

  return {
    documentType: docDef.id,
    title: docDef.name,
    introHeading: "Cover Page & Key Terms",
    introText: `This ${docDef.name} incorporates the Common Paper ${docDef.name} Standard Terms (Version ${standardTerms.attribution.standardVersion}) below. Capitalized terms have the meanings defined in the Standard Terms or this Cover Page.`,
    coverPageSections,
    coverPageLookup,
    party1Role: docDef.party1Role,
    party2Role: docDef.party2Role,
    signatureLeadIn: `By signing this Cover Page, each party agrees to enter into this ${docDef.name} as of the Effective Date.`,
    signatureRows,
    standardTerms,
    attribution: standardTerms.attribution,
  };
}
