import type {
  ComposedMndaDocument,
  CoverPageSection,
  MndaFormValues,
  ParsedStandardTerms,
  SignatureTableRow,
} from "./types";

function pluralizeYear(years: number): string {
  const safe =
    Number.isFinite(years) && years >= 1
      ? Math.min(99, Math.floor(years))
      : 1;
  return `${safe} ${safe === 1 ? "year" : "years"}`;
}

export function formatDisplayDate(isoDate: string): string {
  const trimmed = isoDate.trim();
  if (!trimmed) return "";

  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return trimmed;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));

  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month ||
    date.getUTCDate() !== day
  ) {
    return trimmed;
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function describeMndaTerm(values: MndaFormValues): string {
  if (values.mndaTerm.kind === "expires") {
    return `Expires ${pluralizeYear(values.mndaTerm.years)} from Effective Date.`;
  }
  return "Continues until terminated in accordance with the terms of the MNDA.";
}

export function describeConfidentialityTerm(values: MndaFormValues): string {
  if (values.confidentialityTerm.kind === "fixed") {
    return `${pluralizeYear(values.confidentialityTerm.years)} from Effective Date, but in the case of trade secrets until Confidential Information is no longer considered a trade secret under applicable laws.`;
  }
  return "In perpetuity.";
}

export function composeMndaDocument(
  values: MndaFormValues,
  standardTerms: ParsedStandardTerms
): ComposedMndaDocument {
  const purposeTrimmed = values.purpose.trim();
  const effectiveDateTrimmed = values.effectiveDate.trim();
  const governingLawTrimmed = values.governingLaw.trim();
  const jurisdictionTrimmed = values.jurisdiction.trim();
  const modificationsTrimmed = values.modifications.trim();

  const purposeText =
    purposeTrimmed ||
    "[Evaluating whether to enter into a business relationship with the other party.]";
  const effectiveDateText =
    formatDisplayDate(effectiveDateTrimmed) || "[Today's date]";
  const mndaTermText = describeMndaTerm(values);
  const confidentialityTermText = describeConfidentialityTerm(values);
  const governingLawText = governingLawTrimmed || "[Fill in state]";
  const jurisdictionText =
    jurisdictionTrimmed ||
    "[Fill in city or county and state, e.g., New Castle County, Delaware]";
  const modificationsText = modificationsTrimmed || "None.";

  const coverPageSections: CoverPageSection[] = [
    {
      id: "purpose",
      heading: "Purpose",
      helperText: "How Confidential Information may be used",
      lines: [{ text: purposeText, isPlaceholder: !purposeTrimmed }],
    },
    {
      id: "effective-date",
      heading: "Effective Date",
      lines: [{ text: effectiveDateText, isPlaceholder: !effectiveDateTrimmed }],
    },
    {
      id: "mnda-term",
      heading: "MNDA Term",
      helperText: "The length of this MNDA",
      lines: [{ text: mndaTermText }],
    },
    {
      id: "term-of-confidentiality",
      heading: "Term of Confidentiality",
      helperText: "How long Confidential Information is protected",
      lines: [{ text: confidentialityTermText }],
    },
    {
      id: "governing-law-jurisdiction",
      heading: "Governing Law & Jurisdiction",
      lines: [
        {
          text: `Governing Law: ${governingLawText}`,
          isPlaceholder: !governingLawTrimmed,
        },
        {
          text: `Jurisdiction: ${jurisdictionText}`,
          isPlaceholder: !jurisdictionTrimmed,
        },
      ],
    },
    {
      id: "mnda-modifications",
      heading: "MNDA Modifications",
      lines: [{ text: modificationsText }],
    },
  ];

  const coverPageLookup: Record<string, string> = {
    Purpose: purposeText,
    "Effective Date": effectiveDateText,
    "MNDA Term": mndaTermText,
    "Term of Confidentiality": confidentialityTermText,
    "Governing Law": governingLawText,
    Jurisdiction: jurisdictionText,
  };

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
      party1: values.party1.company.trim(),
      party2: values.party2.company.trim(),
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

  const { standardVersion, standardUrl } = standardTerms.attribution;

  return {
    title: "Mutual Non-Disclosure Agreement",
    introHeading: "USING THIS MUTUAL NON-DISCLOSURE AGREEMENT",
    introText: `This Mutual Non-Disclosure Agreement (the "MNDA") consists of: (1) this Cover Page ("Cover Page") and (2) the Common Paper Mutual NDA Standard Terms Version ${standardVersion} ("Standard Terms") attached below and identical to those posted at ${standardUrl}. Any modifications of the Standard Terms should be made on the Cover Page, which will control over conflicts with the Standard Terms.`,
    coverPageSections,
    coverPageLookup,
    signatureLeadIn:
      "By signing this Cover Page, each party agrees to enter into this MNDA as of the Effective Date.",
    signatureRows,
    standardTerms,
    attribution: standardTerms.attribution,
  };
}
