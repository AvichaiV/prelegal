import type {
  ConfidentialityTerm,
  MndaFormValues,
  MndaTerm,
  PartyInfo,
} from "./types";

export type PartyFieldUpdates = Partial<PartyInfo>;

export interface MndaFieldUpdates {
  purpose?: string;
  effectiveDate?: string;
  mndaTerm?: MndaTerm;
  confidentialityTerm?: ConfidentialityTerm;
  governingLaw?: string;
  jurisdiction?: string;
  modifications?: string;
  party1?: PartyFieldUpdates;
  party2?: PartyFieldUpdates;
}

const PARTY_KEYS: (keyof PartyInfo)[] = [
  "company",
  "printName",
  "title",
  "noticeAddress",
  "date",
];

const SCALAR_LABELS: [
  keyof Pick<
    MndaFieldUpdates,
    | "purpose"
    | "effectiveDate"
    | "governingLaw"
    | "jurisdiction"
    | "modifications"
  >,
  string,
][] = [
  ["purpose", "Purpose"],
  ["effectiveDate", "Effective Date"],
  ["governingLaw", "Governing Law"],
  ["jurisdiction", "Jurisdiction"],
  ["modifications", "Modifications"],
];

function clampYears(years: number): number {
  if (!Number.isFinite(years)) return 1;
  return Math.max(1, Math.min(99, Math.round(years)));
}

function pickString(next: unknown, fallback: string): string {
  return typeof next === "string" ? next : fallback;
}

function hasPartyStringUpdate(patch?: PartyFieldUpdates): boolean {
  if (!patch || typeof patch !== "object") return false;
  return PARTY_KEYS.some((key) => typeof patch[key] === "string");
}

function mergeParty(current: PartyInfo, patch?: PartyFieldUpdates): PartyInfo {
  if (!patch || typeof patch !== "object") return current;
  return {
    company: pickString(patch.company, current.company),
    printName: pickString(patch.printName, current.printName),
    title: pickString(patch.title, current.title),
    noticeAddress: pickString(patch.noticeAddress, current.noticeAddress),
    date: pickString(patch.date, current.date),
  };
}

function mergeMndaTerm(current: MndaTerm, next?: MndaTerm): MndaTerm {
  if (!next || typeof next !== "object") return current;
  if (next.kind === "expires") {
    return { kind: "expires", years: clampYears(next.years) };
  }
  if (next.kind === "until_terminated") {
    return { kind: "until_terminated" };
  }
  return current;
}

function mergeConfidentialityTerm(
  current: ConfidentialityTerm,
  next?: ConfidentialityTerm
): ConfidentialityTerm {
  if (!next || typeof next !== "object") return current;
  if (next.kind === "fixed") {
    return { kind: "fixed", years: clampYears(next.years) };
  }
  if (next.kind === "perpetuity") {
    return { kind: "perpetuity" };
  }
  return current;
}

export function applyMndaUpdates(
  current: MndaFormValues,
  updates: MndaFieldUpdates
): MndaFormValues {
  if (!updates || typeof updates !== "object") return current;
  return {
    purpose: pickString(updates.purpose, current.purpose),
    effectiveDate: pickString(updates.effectiveDate, current.effectiveDate),
    mndaTerm: mergeMndaTerm(current.mndaTerm, updates.mndaTerm),
    confidentialityTerm: mergeConfidentialityTerm(
      current.confidentialityTerm,
      updates.confidentialityTerm
    ),
    governingLaw: pickString(updates.governingLaw, current.governingLaw),
    jurisdiction: pickString(updates.jurisdiction, current.jurisdiction),
    modifications: pickString(updates.modifications, current.modifications),
    party1: mergeParty(current.party1, updates.party1),
    party2: mergeParty(current.party2, updates.party2),
  };
}

export function describeMndaUpdates(updates: MndaFieldUpdates): string[] {
  if (!updates || typeof updates !== "object") return [];
  const labels: string[] = [];

  for (const [key, label] of SCALAR_LABELS) {
    if (typeof updates[key] === "string") {
      labels.push(label);
    }
  }
  if (
    updates.mndaTerm &&
    (updates.mndaTerm.kind === "expires" ||
      updates.mndaTerm.kind === "until_terminated")
  ) {
    labels.push("MNDA Term");
  }
  if (
    updates.confidentialityTerm &&
    (updates.confidentialityTerm.kind === "fixed" ||
      updates.confidentialityTerm.kind === "perpetuity")
  ) {
    labels.push("Confidentiality Term");
  }
  if (hasPartyStringUpdate(updates.party1)) labels.push("Party 1");
  if (hasPartyStringUpdate(updates.party2)) labels.push("Party 2");

  return labels;
}
