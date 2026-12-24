"use client";

import type {
  DocumentDefinition,
  GenericDocumentValues,
} from "@/domain/documents/types";
import type { PartyInfo } from "@/domain/mnda/types";

interface GenericDocumentFormProps {
  docDef: DocumentDefinition;
  values: GenericDocumentValues;
  errors: Record<string, string>;
  onChange: (next: GenericDocumentValues) => void;
}

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-brand-gray focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20";

const PARTY_FIELDS: {
  key: keyof PartyInfo;
  label: string;
  hint?: string;
  type: "text" | "date";
  placeholder?: string;
  fullWidth?: boolean;
}[] = [
  { key: "company", label: "Company", type: "text", placeholder: "Acme Corp." },
  { key: "printName", label: "Print Name", type: "text", placeholder: "Jane Doe" },
  { key: "title", label: "Title", type: "text", placeholder: "Chief Executive Officer" },
  { key: "date", label: "Signing Date", type: "date" },
  {
    key: "noticeAddress",
    label: "Notice Address",
    hint: "(email or postal address)",
    type: "text",
    placeholder: "legal@acme.com",
    fullWidth: true,
  },
];

function PartyGroup({
  title,
  idPrefix,
  party,
  onChange,
}: {
  title: string;
  idPrefix: string;
  party: PartyInfo;
  onChange: (next: PartyInfo) => void;
}) {
  return (
    <fieldset className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <legend className="px-1 text-sm font-semibold text-brand-navy">
        {title}
      </legend>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {PARTY_FIELDS.map((field) => {
          const inputId = `${idPrefix}-${field.key}`;
          return (
            <div
              key={field.key}
              className={field.fullWidth ? "sm:col-span-2" : undefined}
            >
              <label
                htmlFor={inputId}
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {field.label}{" "}
                {field.hint && (
                  <span className="font-normal text-brand-gray">
                    {field.hint}
                  </span>
                )}
              </label>
              <input
                id={inputId}
                type={field.type}
                value={party[field.key]}
                onChange={(e) =>
                  onChange({ ...party, [field.key]: e.target.value })
                }
                placeholder={field.placeholder}
                className={INPUT_CLASS}
              />
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

export function GenericDocumentForm({
  docDef,
  values,
  errors,
  onChange,
}: GenericDocumentFormProps) {
  const updateField = (key: string, value: string) => {
    onChange({
      ...values,
      fields: {
        ...values.fields,
        [key]: value,
      },
    });
  };

  return (
    <div className="space-y-6 px-5 py-6 sm:px-6">
      <div>
        <h2 className="text-base font-semibold text-brand-navy">
          {docDef.name} Details
        </h2>
        <p className="mt-0.5 text-xs text-brand-gray">
          Fill in the key business terms and party information below. Changes appear immediately in the live preview.
        </p>
      </div>

      <fieldset className="space-y-4">
        <legend className="text-xs font-semibold uppercase tracking-wide text-brand-navy">
          1. Key Business Terms
        </legend>

        {docDef.fields.map((field) => {
          const inputId = `${docDef.id}-${field.key}`;
          const value = values.fields[field.key] ?? "";
          const error = errors[field.key];

          return (
            <div key={field.key}>
              <label
                htmlFor={inputId}
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {field.label}
              </label>

              {field.type === "textarea" ? (
                <textarea
                  id={inputId}
                  rows={3}
                  value={value}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className={INPUT_CLASS}
                />
              ) : (
                <input
                  id={inputId}
                  type={field.type}
                  value={value}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className={INPUT_CLASS}
                />
              )}

              {error && (
                <p className="mt-1 text-xs text-amber-700">{error}</p>
              )}
            </div>
          );
        })}
      </fieldset>

      <div className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-navy">
          2. Parties &amp; Signatures
        </h3>

        <PartyGroup
          title={docDef.party1Role}
          idPrefix={`${docDef.id}-party1`}
          party={values.party1}
          onChange={(party1) => onChange({ ...values, party1 })}
        />

        <PartyGroup
          title={docDef.party2Role}
          idPrefix={`${docDef.id}-party2`}
          party={values.party2}
          onChange={(party2) => onChange({ ...values, party2 })}
        />
      </div>
    </div>
  );
}
