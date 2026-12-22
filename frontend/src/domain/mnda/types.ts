export type MndaTerm =
  | { kind: "expires"; years: number }
  | { kind: "until_terminated" };

export type ConfidentialityTerm =
  | { kind: "fixed"; years: number }
  | { kind: "perpetuity" };

export interface PartyInfo {
  company: string;
  printName: string;
  title: string;
  noticeAddress: string;
  date: string;
}

export interface MndaFormValues {
  purpose: string;
  effectiveDate: string;
  mndaTerm: MndaTerm;
  confidentialityTerm: ConfidentialityTerm;
  governingLaw: string;
  jurisdiction: string;
  modifications: string;
  party1: PartyInfo;
  party2: PartyInfo;
}

export type InlineSegment =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "coverpage_link"; label: string }
  | { type: "link"; text: string; url: string };

export interface StandardTermClause {
  number: number;
  heading: string;
  segments: InlineSegment[];
}

export interface AttributionInfo {
  text: string;
  standardVersion: string;
  standardUrl: string;
  licenseName: string;
  licenseUrl: string;
}

export interface ParsedStandardTerms {
  title: string;
  clauses: StandardTermClause[];
  attribution: AttributionInfo;
}

export interface CoverPageLine {
  text: string;
  isPlaceholder?: boolean;
}

export interface CoverPageSection {
  id: string;
  heading: string;
  helperText?: string;
  lines: CoverPageLine[];
}

export interface SignatureTableRow {
  label: string;
  party1: string;
  party2: string;
}

export interface ComposedMndaDocument {
  title: string;
  introHeading: string;
  introText: string;
  coverPageSections: CoverPageSection[];
  coverPageLookup: Record<string, string>;
  signatureLeadIn: string;
  signatureRows: SignatureTableRow[];
  standardTerms: ParsedStandardTerms;
  attribution: AttributionInfo;
}

export interface ValidationErrors {
  purpose?: string;
  effectiveDate?: string;
  mndaTermYears?: string;
  confidentialityTermYears?: string;
  governingLaw?: string;
  jurisdiction?: string;
}

export function isValidTermYears(years: number): boolean {
  return Number.isInteger(years) && years >= 1 && years <= 99;
}

export function createEmptyParty(defaultDate = ""): PartyInfo {
  return {
    company: "",
    printName: "",
    title: "",
    noticeAddress: "",
    date: defaultDate,
  };
}

export function createDefaultMndaValues(defaultDate = ""): MndaFormValues {
  return {
    purpose:
      "Evaluating whether to enter into a business relationship with the other party.",
    effectiveDate: defaultDate,
    mndaTerm: { kind: "expires", years: 1 },
    confidentialityTerm: { kind: "fixed", years: 1 },
    governingLaw: "",
    jurisdiction: "",
    modifications: "",
    party1: createEmptyParty(defaultDate),
    party2: createEmptyParty(""),
  };
}

export function validateMndaValues(values: MndaFormValues): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!values.purpose.trim()) {
    errors.purpose = "Please describe the purpose of confidential disclosures.";
  }

  if (!values.effectiveDate.trim()) {
    errors.effectiveDate = "Effective date is required.";
  }

  if (
    values.mndaTerm.kind === "expires" &&
    !isValidTermYears(values.mndaTerm.years)
  ) {
    errors.mndaTermYears = "Enter a whole number of years between 1 and 99.";
  }

  if (
    values.confidentialityTerm.kind === "fixed" &&
    !isValidTermYears(values.confidentialityTerm.years)
  ) {
    errors.confidentialityTermYears =
      "Enter a whole number of years between 1 and 99.";
  }

  if (!values.governingLaw.trim()) {
    errors.governingLaw = "Governing law state is recommended before signing.";
  }

  if (!values.jurisdiction.trim()) {
    errors.jurisdiction = "Jurisdiction is recommended before signing.";
  }

  return errors;
}
