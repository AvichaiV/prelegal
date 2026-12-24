import type {
  AttributionInfo,
  CoverPageSection,
  PartyInfo,
  SignatureTableRow,
} from "@/domain/mnda/types";

export type DocumentTypeId =
  | "mutual-nda"
  | "ai-addendum"
  | "baa"
  | "csa"
  | "dpa"
  | "design-partner"
  | "partnership"
  | "pilot"
  | "psa"
  | "sla"
  | "software-license";

export interface FieldDefinition {
  key: string;
  label: string;
  type: "text" | "textarea" | "date";
  placeholder: string;
  required?: boolean;
  lookupLabels?: string[];
}

export interface DocumentDefinition {
  id: DocumentTypeId;
  name: string;
  shortName: string;
  category: string;
  filename: string;
  description: string;
  party1Role: string;
  party2Role: string;
  standardVersion: string;
  standardUrl: string;
  fields: FieldDefinition[];
}

export interface GenericDocumentValues {
  fields: Record<string, string>;
  party1: PartyInfo;
  party2: PartyInfo;
}

export interface GenericDocumentUpdates {
  fields?: Record<string, string>;
  party1?: Partial<PartyInfo>;
  party2?: Partial<PartyInfo>;
}

export type TermInlineSegment =
  | { type: "text"; value: string }
  | { type: "bold"; children: TermInlineSegment[] }
  | { type: "term_ref"; label: string }
  | { type: "link"; text: string; url: string };

export interface TermClause {
  level: 1 | 2 | 3 | 4;
  marker: string;
  heading?: string;
  segments: TermInlineSegment[];
}

export interface ParsedLegalTerms {
  title: string;
  clauses: TermClause[];
  attribution: AttributionInfo;
}

export interface ComposedDocument {
  documentType: DocumentTypeId;
  title: string;
  introHeading: string;
  introText: string;
  coverPageSections: CoverPageSection[];
  coverPageLookup: Record<string, string>;
  party1Role: string;
  party2Role: string;
  signatureLeadIn: string;
  signatureRows: SignatureTableRow[];
  standardTerms: ParsedLegalTerms;
  attribution: AttributionInfo;
}
