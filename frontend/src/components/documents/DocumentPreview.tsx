"use client";

import { useMemo } from "react";
import { normalizeLookup, resolveTermValue } from "@/domain/documents/parser";
import type {
  ComposedDocument,
  TermClause,
  TermInlineSegment,
} from "@/domain/documents/types";

interface DocumentPreviewProps {
  document: ComposedDocument;
}

const LEVEL_PADDING: Record<TermClause["level"], string> = {
  1: "pl-0",
  2: "pl-5",
  3: "pl-10",
  4: "pl-14",
};

function renderSegments(
  segments: TermInlineSegment[],
  lookup: Map<string, string>,
  keyPrefix: string
) {
  return segments.map((segment, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (segment.type) {
      case "text":
        return <span key={key}>{segment.value}</span>;
      case "bold":
        return (
          <strong key={key} className="font-semibold text-slate-950">
            {renderSegments(segment.children, lookup, `${key}-b`)}
          </strong>
        );
      case "term_ref": {
        const resolved = resolveTermValue(segment.label, lookup);
        return (
          <span
            key={key}
            tabIndex={0}
            title={
              resolved
                ? `${segment.label}: ${resolved}`
                : `${segment.label} (from Cover Page)`
            }
            className="rounded-xs bg-brand-blue/12 px-1 py-0.5 font-medium text-brand-navy underline decoration-brand-blue/50 decoration-dotted underline-offset-2 focus:ring-2 focus:ring-brand-blue/40 focus:outline-none print:bg-transparent print:px-0 print:py-0 print:text-inherit print:no-underline"
          >
            {segment.label}
          </span>
        );
      }
      case "link":
        return (
          <a
            key={key}
            href={segment.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-blue underline underline-offset-2 hover:text-brand-navy print:text-inherit"
          >
            {segment.text}
          </a>
        );
    }
  });
}

export function DocumentPreview({ document }: DocumentPreviewProps) {
  const normalizedLookup = useMemo(
    () => normalizeLookup(document.coverPageLookup),
    [document.coverPageLookup]
  );

  return (
    <div className="px-4 py-6 sm:px-8 sm:py-8 print:p-0">
      <article className="legal-document mx-auto max-w-[816px] rounded-xl border border-slate-200 bg-white px-7 py-9 text-[15px] leading-relaxed text-slate-900 shadow-sm sm:px-12 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {/* Cover Page */}
        <header className="border-b-2 border-brand-navy pb-5">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-blue">
            Common Paper Standard Agreement
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-brand-navy sm:text-3xl">
            {document.title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            {document.introText}
          </p>
        </header>

        <section aria-label="Cover Page Terms" className="mt-6 space-y-5">
          {document.coverPageSections.map((section) => (
            <div
              key={section.id}
              className="border-b border-slate-200 pb-4 last:border-b-0"
            >
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-brand-navy">
                {section.heading}
              </h2>
              <div className="mt-1.5 space-y-1 text-[15px] text-slate-900">
                {section.lines.map((line, lineIdx) => (
                  <p
                    key={lineIdx}
                    className={
                      line.isPlaceholder
                        ? "italic text-brand-gray"
                        : "whitespace-pre-wrap"
                    }
                  >
                    {line.text}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Signature Block */}
        <section
          aria-label="Signature Block"
          className="mt-8 break-inside-avoid border-t border-slate-300 pt-6"
        >
          <p className="mb-4 text-sm italic text-slate-700">
            {document.signatureLeadIn}
          </p>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-slate-100 font-sans text-xs uppercase tracking-wider text-brand-navy">
                  <th className="w-36 border border-slate-300 px-3 py-2 font-semibold">
                    &nbsp;
                  </th>
                  <th className="border border-slate-300 px-3 py-2 font-semibold">
                    {document.party1Role}
                  </th>
                  <th className="border border-slate-300 px-3 py-2 font-semibold">
                    {document.party2Role}
                  </th>
                </tr>
              </thead>
              <tbody>
                {document.signatureRows.map((row) => (
                  <tr key={row.label}>
                    <th
                      scope="row"
                      className="border border-slate-300 bg-slate-50/70 px-3 py-2.5 font-sans text-xs font-semibold text-slate-700"
                    >
                      {row.label}
                    </th>
                    <td
                      className={`border border-slate-300 px-3 align-top ${
                        row.label === "Signature" ? "h-12 py-3" : "py-2.5"
                      }`}
                    >
                      {row.party1 ? (
                        <span className="whitespace-pre-wrap">{row.party1}</span>
                      ) : (
                        <span className="text-slate-300">&nbsp;</span>
                      )}
                    </td>
                    <td
                      className={`border border-slate-300 px-3 align-top ${
                        row.label === "Signature" ? "h-12 py-3" : "py-2.5"
                      }`}
                    >
                      {row.party2 ? (
                        <span className="whitespace-pre-wrap">{row.party2}</span>
                      ) : (
                        <span className="text-slate-300">&nbsp;</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Standard Terms */}
        <section
          aria-label="Standard Terms"
          className="mt-10 border-t-2 border-brand-navy pt-8 print:break-before-page"
        >
          <h2 className="text-xl font-bold tracking-tight text-brand-navy sm:text-2xl">
            {document.standardTerms.title}
          </h2>

          <div className="mt-5 space-y-3 text-[14.5px] leading-relaxed text-slate-800">
            {document.standardTerms.clauses.map((clause, idx) => {
              const isSectionHeader =
                clause.level === 1 &&
                clause.segments.length === 0 &&
                Boolean(clause.heading);

              if (isSectionHeader) {
                return (
                  <h3
                    key={`${clause.marker}-${idx}`}
                    className="pt-3 text-base font-bold text-brand-navy"
                  >
                    {clause.marker}. {clause.heading}
                  </h3>
                );
              }

              return (
                <p
                  key={`${clause.marker}-${idx}`}
                  className={LEVEL_PADDING[clause.level]}
                >
                  <span className="font-semibold text-slate-950">
                    {clause.marker}.{" "}
                    {clause.heading ? `${clause.heading}. ` : ""}
                  </span>
                  {renderSegments(
                    clause.segments,
                    normalizedLookup,
                    `clause-${idx}`
                  )}
                </p>
              );
            })}
          </div>
        </section>

        {/* CC BY 4.0 Attribution Footer */}
        <footer className="mt-10 border-t border-slate-200 pt-4 font-sans text-xs text-brand-gray">
          Common Paper {document.title}{" "}
          <a
            href={document.attribution.standardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-blue underline underline-offset-2 hover:text-brand-navy"
          >
            Version {document.attribution.standardVersion}
          </a>{" "}
          free to use under{" "}
          <a
            href={document.attribution.licenseUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-blue underline underline-offset-2 hover:text-brand-navy"
          >
            {document.attribution.licenseName}
          </a>
          .
        </footer>
      </article>
    </div>
  );
}
