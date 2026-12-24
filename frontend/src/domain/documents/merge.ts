import { createEmptyParty, type PartyInfo } from "@/domain/mnda/types";
import type {
  DocumentDefinition,
  GenericDocumentUpdates,
  GenericDocumentValues,
} from "./types";

const PARTY_KEYS: (keyof PartyInfo)[] = [
  "company",
  "printName",
  "title",
  "noticeAddress",
  "date",
];

function pickString(next: unknown, fallback: string): string {
  return typeof next === "string" ? next : fallback;
}

function mergeParty(current: PartyInfo, patch?: Partial<PartyInfo>): PartyInfo {
  if (!patch || typeof patch !== "object") return current;
  return {
    company: pickString(patch.company, current.company),
    printName: pickString(patch.printName, current.printName),
    title: pickString(patch.title, current.title),
    noticeAddress: pickString(patch.noticeAddress, current.noticeAddress),
    date: pickString(patch.date, current.date),
  };
}

export function createDefaultGenericValues(
  docDef: DocumentDefinition,
  defaultDate = "",
  carriedParties?: { party1: PartyInfo; party2: PartyInfo }
): GenericDocumentValues {
  const fields: Record<string, string> = {};
  for (const field of docDef.fields) {
    fields[field.key] = field.key === "effectiveDate" ? defaultDate : "";
  }

  return {
    fields,
    party1: carriedParties
      ? { ...carriedParties.party1, date: carriedParties.party1.date || defaultDate }
      : createEmptyParty(defaultDate),
    party2: carriedParties ? { ...carriedParties.party2 } : createEmptyParty(""),
  };
}

export function validateGenericValues(
  docDef: DocumentDefinition,
  values: GenericDocumentValues
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of docDef.fields) {
    if (field.required && !(values.fields[field.key] ?? "").trim()) {
      errors[field.key] = `${field.label} is recommended before signing.`;
    }
  }
  return errors;
}

export function applyGenericUpdates(
  current: GenericDocumentValues,
  updates: GenericDocumentUpdates,
  docDef: DocumentDefinition
): GenericDocumentValues {
  if (!updates || typeof updates !== "object") return current;

  const allowedKeys = new Set(docDef.fields.map((f) => f.key));
  const nextFields = { ...current.fields };
  if (updates.fields && typeof updates.fields === "object") {
    for (const [key, value] of Object.entries(updates.fields)) {
      if (allowedKeys.has(key) && typeof value === "string") {
        nextFields[key] = value;
      }
    }
  }

  return {
    fields: nextFields,
    party1: mergeParty(current.party1, updates.party1),
    party2: mergeParty(current.party2, updates.party2),
  };
}

export function describeGenericUpdates(
  updates: GenericDocumentUpdates,
  docDef: DocumentDefinition
): string[] {
  if (!updates || typeof updates !== "object") return [];
  const labels: string[] = [];
  const fieldLabelMap = new Map(docDef.fields.map((f) => [f.key, f.label]));

  if (updates.fields && typeof updates.fields === "object") {
    for (const [key, value] of Object.entries(updates.fields)) {
      const label = fieldLabelMap.get(key);
      if (label && typeof value === "string") {
        labels.push(label);
      }
    }
  }

  if (
    updates.party1 &&
    PARTY_KEYS.some((key) => typeof updates.party1?.[key] === "string")
  ) {
    labels.push(docDef.party1Role);
  }
  if (
    updates.party2 &&
    PARTY_KEYS.some((key) => typeof updates.party2?.[key] === "string")
  ) {
    labels.push(docDef.party2Role);
  }

  return labels;
}
