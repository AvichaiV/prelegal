"use client";

import { useEffect, useState, type ReactNode } from "react";
import type {
  MndaFormValues,
  PartyInfo,
  ValidationErrors,
} from "@/domain/mnda/types";

interface MndaFormProps {
  values: MndaFormValues;
  errors: ValidationErrors;
  onChange: (next: MndaFormValues) => void;
}

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-brand-gray focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20";

interface PartyFieldConfig {
  key: keyof PartyInfo;
  label: string;
  hint?: string;
  type: "text" | "date";
  placeholder?: string;
  fullWidth?: boolean;
}

const PARTY_FIELD_CONFIGS: PartyFieldConfig[] = [
  { key: "company", label: "Company", type: "text", placeholder: "Acme Corp." },
  { key: "printName", label: "Print Name", type: "text", placeholder: "Jane Doe" },
  {
    key: "title",
    label: "Title",
    type: "text",
    placeholder: "Chief Executive Officer",
  },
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

function PartyFields({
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
        {PARTY_FIELD_CONFIGS.map((field) => {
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
                  <span className="font-normal text-slate-500">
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

function YearsNumberInput({
  id,
  ariaLabel,
  disabled,
  value,
  onCommit,
}: {
  id: string;
  ariaLabel: string;
  disabled: boolean;
  value: number;
  onCommit: (years: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const clampYears = (raw: string): number => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return 1;
    return Math.min(99, parsed);
  };

  return (
    <input
      id={id}
      type="number"
      min={1}
      max={99}
      step={1}
      inputMode="numeric"
      aria-label={ariaLabel}
      disabled={disabled}
      value={draft}
      onChange={(e) => {
        const nextRaw = e.target.value;
        setDraft(nextRaw);
        if (/^\d+$/.test(nextRaw)) {
          const num = Number.parseInt(nextRaw, 10);
          if (num >= 1 && num <= 99) {
            onCommit(num);
          }
        }
      }}
      onBlur={() => {
        const clamped = clampYears(draft);
        setDraft(String(clamped));
        onCommit(clamped);
      }}
      className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
    />
  );
}

function RadioOptionCard({
  id,
  name,
  checked,
  onSelect,
  children,
}: {
  id: string;
  name: string;
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
        checked
          ? "border-brand-blue bg-brand-blue/5"
          : "border-slate-200 hover:bg-slate-50"
      }`}
    >
      <input
        id={id}
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="mt-1 h-4 w-4 cursor-pointer accent-brand-blue"
      />
      <div className="flex flex-1 flex-wrap items-center gap-2 text-sm text-slate-800">
        {children}
      </div>
    </div>
  );
}

export function MndaForm({ values, errors, onChange }: MndaFormProps) {
  const update = <K extends keyof MndaFormValues>(
    key: K,
    value: MndaFormValues[K]
  ) => {
    onChange({ ...values, [key]: value });
  };

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className="mx-auto max-w-2xl space-y-8 p-5 sm:p-8"
      noValidate
    >
      {/* Business Terms */}
      <fieldset className="space-y-5">
        <legend className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          1. Key Business Terms
        </legend>

        <div>
          <label
            htmlFor="mnda-purpose"
            className="mb-1 block text-sm font-medium text-slate-800"
          >
            Purpose
          </label>
          <p className="mb-1.5 text-xs text-slate-500">
            How Confidential Information may be used.
          </p>
          <textarea
            id="mnda-purpose"
            rows={3}
            value={values.purpose}
            onChange={(e) => update("purpose", e.target.value)}
            aria-invalid={Boolean(errors.purpose)}
            aria-describedby={errors.purpose ? "mnda-purpose-error" : undefined}
            placeholder="Evaluating whether to enter into a business relationship with the other party."
            className={INPUT_CLASS}
          />
          {errors.purpose && (
            <p id="mnda-purpose-error" className="mt-1 text-xs text-amber-700">
              {errors.purpose}
            </p>
          )}
        </div>

        <div className="sm:max-w-xs">
          <label
            htmlFor="mnda-effective-date"
            className="mb-1 block text-sm font-medium text-slate-800"
          >
            Effective Date
          </label>
          <input
            id="mnda-effective-date"
            type="date"
            value={values.effectiveDate}
            onChange={(e) => update("effectiveDate", e.target.value)}
            aria-invalid={Boolean(errors.effectiveDate)}
            aria-describedby={
              errors.effectiveDate ? "mnda-effective-date-error" : undefined
            }
            className={INPUT_CLASS}
          />
          {errors.effectiveDate && (
            <p
              id="mnda-effective-date-error"
              className="mt-1 text-xs text-amber-700"
            >
              {errors.effectiveDate}
            </p>
          )}
        </div>

        {/* MNDA Term */}
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-slate-800">
            MNDA Term
          </legend>
          <p className="text-xs text-slate-500">The length of this MNDA.</p>

          <div className="space-y-2">
            <RadioOptionCard
              id="mnda-term-expires"
              name="mndaTermKind"
              checked={values.mndaTerm.kind === "expires"}
              onSelect={() =>
                update("mndaTerm", {
                  kind: "expires",
                  years:
                    values.mndaTerm.kind === "expires"
                      ? values.mndaTerm.years
                      : 1,
                })
              }
            >
              <label htmlFor="mnda-term-expires" className="cursor-pointer">
                Expires
              </label>
              <YearsNumberInput
                id="mnda-term-years"
                ariaLabel="MNDA term in years"
                disabled={values.mndaTerm.kind !== "expires"}
                value={
                  values.mndaTerm.kind === "expires" ? values.mndaTerm.years : 1
                }
                onCommit={(years) =>
                  update("mndaTerm", { kind: "expires", years })
                }
              />
              <label htmlFor="mnda-term-expires" className="cursor-pointer">
                year(s) from Effective Date.
              </label>
            </RadioOptionCard>

            <RadioOptionCard
              id="mnda-term-until-terminated"
              name="mndaTermKind"
              checked={values.mndaTerm.kind === "until_terminated"}
              onSelect={() =>
                update("mndaTerm", { kind: "until_terminated" })
              }
            >
              <label
                htmlFor="mnda-term-until-terminated"
                className="cursor-pointer"
              >
                Continues until terminated in accordance with the terms of the
                MNDA.
              </label>
            </RadioOptionCard>
          </div>
          {errors.mndaTermYears && (
            <p className="text-xs text-amber-700">{errors.mndaTermYears}</p>
          )}
        </fieldset>

        {/* Term of Confidentiality */}
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-slate-800">
            Term of Confidentiality
          </legend>
          <p className="text-xs text-slate-500">
            How long Confidential Information is protected.
          </p>

          <div className="space-y-2">
            <RadioOptionCard
              id="conf-term-fixed"
              name="confidentialityTermKind"
              checked={values.confidentialityTerm.kind === "fixed"}
              onSelect={() =>
                update("confidentialityTerm", {
                  kind: "fixed",
                  years:
                    values.confidentialityTerm.kind === "fixed"
                      ? values.confidentialityTerm.years
                      : 1,
                })
              }
            >
              <YearsNumberInput
                id="conf-term-years"
                ariaLabel="Confidentiality term in years"
                disabled={values.confidentialityTerm.kind !== "fixed"}
                value={
                  values.confidentialityTerm.kind === "fixed"
                    ? values.confidentialityTerm.years
                    : 1
                }
                onCommit={(years) =>
                  update("confidentialityTerm", { kind: "fixed", years })
                }
              />
              <label htmlFor="conf-term-fixed" className="cursor-pointer">
                year(s) from Effective Date (trade secrets protected as long as
                they remain trade secrets).
              </label>
            </RadioOptionCard>

            <RadioOptionCard
              id="conf-term-perpetuity"
              name="confidentialityTermKind"
              checked={values.confidentialityTerm.kind === "perpetuity"}
              onSelect={() =>
                update("confidentialityTerm", { kind: "perpetuity" })
              }
            >
              <label htmlFor="conf-term-perpetuity" className="cursor-pointer">
                In perpetuity.
              </label>
            </RadioOptionCard>
          </div>
          {errors.confidentialityTermYears && (
            <p className="text-xs text-amber-700">
              {errors.confidentialityTermYears}
            </p>
          )}
        </fieldset>
      </fieldset>

      <hr className="border-slate-200" />

      {/* Governing Law & Jurisdiction */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          2. Governing Law &amp; Jurisdiction
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="mnda-governing-law"
              className="mb-1 block text-sm font-medium text-slate-800"
            >
              Governing Law (State)
            </label>
            <input
              id="mnda-governing-law"
              type="text"
              value={values.governingLaw}
              onChange={(e) => update("governingLaw", e.target.value)}
              aria-invalid={Boolean(errors.governingLaw)}
              aria-describedby={
                errors.governingLaw ? "mnda-governing-law-error" : undefined
              }
              placeholder="e.g., Delaware"
              className={INPUT_CLASS}
            />
            {errors.governingLaw && (
              <p
                id="mnda-governing-law-error"
                className="mt-1 text-xs text-amber-700"
              >
                {errors.governingLaw}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="mnda-jurisdiction"
              className="mb-1 block text-sm font-medium text-slate-800"
            >
              Jurisdiction (City/County &amp; State)
            </label>
            <input
              id="mnda-jurisdiction"
              type="text"
              value={values.jurisdiction}
              onChange={(e) => update("jurisdiction", e.target.value)}
              aria-invalid={Boolean(errors.jurisdiction)}
              aria-describedby={
                errors.jurisdiction ? "mnda-jurisdiction-error" : undefined
              }
              placeholder="e.g., New Castle County, Delaware"
              className={INPUT_CLASS}
            />
            {errors.jurisdiction && (
              <p
                id="mnda-jurisdiction-error"
                className="mt-1 text-xs text-amber-700"
              >
                {errors.jurisdiction}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <hr className="border-slate-200" />

      {/* Optional Modifications */}
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          3. MNDA Modifications{" "}
          <span className="font-normal normal-case text-slate-400">
            (Optional)
          </span>
        </legend>
        <div>
          <label htmlFor="mnda-modifications" className="sr-only">
            MNDA Modifications
          </label>
          <textarea
            id="mnda-modifications"
            rows={3}
            value={values.modifications}
            onChange={(e) => update("modifications", e.target.value)}
            placeholder="List any modifications to the Standard Terms. Leave blank if none."
            className={INPUT_CLASS}
          />
        </div>
      </fieldset>

      <hr className="border-slate-200" />

      {/* Parties / Signature Block */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          4. Parties &amp; Signature Block
        </legend>

        <PartyFields
          title="Party 1"
          idPrefix="party1"
          party={values.party1}
          onChange={(next) => update("party1", next)}
        />

        <PartyFields
          title="Party 2"
          idPrefix="party2"
          party={values.party2}
          onChange={(next) => update("party2", next)}
        />
      </fieldset>
    </form>
  );
}
