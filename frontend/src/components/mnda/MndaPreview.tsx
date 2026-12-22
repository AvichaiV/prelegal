"use client";

import { isSafeHttpUrl } from "@/domain/mnda/parser";
import type { ComposedMndaDocument, InlineSegment } from "@/domain/mnda/types";

interface MndaPreviewProps {
  document: ComposedMndaDocument;
}

function renderInlineSegment(
  segment: InlineSegment,
  index: number,
  lookup: Record<string, string>
) {
  switch (segment.type) {
    case "text":
      return <span key={index}>{segment.value}</span>;
    case "bold":
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {segment.value}
        </strong>
      );
    case "coverpage_link": {
      const liveValue = lookup[segment.label];
      return (
        <span
          key={index}
          tabIndex={0}
          title={liveValue ? `${segment.label}: ${liveValue}` : segment.label}
          className="cursor-help rounded bg-sky-50 px-1 py-0.5 font-medium text-sky-900 underline decoration-sky-300 decoration-dotted underline-offset-2 focus:outline-none focus:ring-2 focus:ring-sky-500/40 print:bg-transparent print:p-0 print:text-slate-900 print:no-underline"
        >
          {segment.label}
        </span>
      );
    }
    case "link":
      if (!isSafeHttpUrl(segment.url)) {
        return <span key={index}>{segment.text}</span>;
      }
      return (
        <a
          key={index}
          href={segment.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-700 underline underline-offset-2 hover:text-sky-900"
        >
          {segment.text}
        </a>
      );
  }
}

export function MndaPreview({ document: doc }: MndaPreviewProps) {
  const safeStandardUrl = isSafeHttpUrl(doc.attribution.standardUrl)
    ? doc.attribution.standardUrl
    : "https://commonpaper.com/standards/mutual-nda/1.1/";
  const safeLicenseUrl = isSafeHttpUrl(doc.attribution.licenseUrl)
    ? doc.attribution.licenseUrl
    : "https://creativecommons.org/licenses/by/4.0/";

  return (
    <div className="p-4 sm:p-8 print:p-0">
      <article className="legal-document mx-auto max-w-[816px] rounded-xl border border-slate-200 bg-white px-6 py-8 text-[15px] leading-relaxed text-slate-900 shadow-sm sm:px-12 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {/* Cover Page */}
        <header className="border-b-2 border-slate-900 pb-4">
          <p className="font-sans text-xs font-semibold uppercase tracking-widest text-slate-500">
            Cover Page
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            {doc.title}
          </h2>
        </header>

        <section className="mt-6">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-slate-500">
            {doc.introHeading}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            {doc.introText}
          </p>
        </section>

        <dl className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
          {doc.coverPageSections.map((section) => (
            <div key={section.id} id={section.id} className="py-4">
              <dt className="flex flex-wrap items-baseline gap-2">
                <span className="text-sm font-bold text-slate-900">
                  {section.heading}
                </span>
                {section.helperText && (
                  <span className="font-sans text-xs text-slate-500">
                    ({section.helperText})
                  </span>
                )}
              </dt>
              <dd className="mt-1.5 space-y-1 text-[15px] whitespace-pre-wrap">
                {section.lines.map((line, i) => (
                  <p
                    key={i}
                    className={
                      line.isPlaceholder
                        ? "italic text-slate-400"
                        : "text-slate-900"
                    }
                  >
                    {line.text}
                  </p>
                ))}
              </dd>
            </div>
          ))}
        </dl>

        {/* Signature Block */}
        <section className="mt-8 break-inside-avoid">
          <p className="mb-4 text-sm italic text-slate-700">
            {doc.signatureLeadIn}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-left text-sm">
              <thead>
                <tr className="bg-slate-50 font-sans text-xs uppercase tracking-wider text-slate-700">
                  <th
                    scope="col"
                    className="w-1/4 border border-slate-300 px-3 py-2.5 font-semibold"
                  >
                    <span className="sr-only">Field</span>
                  </th>
                  <th
                    scope="col"
                    className="w-[37.5%] border border-slate-300 px-3 py-2.5 font-semibold"
                  >
                    Party 1
                  </th>
                  <th
                    scope="col"
                    className="w-[37.5%] border border-slate-300 px-3 py-2.5 font-semibold"
                  >
                    Party 2
                  </th>
                </tr>
              </thead>
              <tbody>
                {doc.signatureRows.map((row) => (
                  <tr key={row.label}>
                    <th
                      scope="row"
                      className="border border-slate-300 bg-slate-50/50 px-3 py-2.5 font-sans text-xs font-semibold text-slate-700"
                    >
                      {row.label}
                    </th>
                    <td
                      className={`border border-slate-300 px-3 ${
                        row.label === "Signature" ? "h-12" : "py-2.5"
                      }`}
                    >
                      {row.party1}
                    </td>
                    <td
                      className={`border border-slate-300 px-3 ${
                        row.label === "Signature" ? "h-12" : "py-2.5"
                      }`}
                    >
                      {row.party2}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Page Break Divider */}
        <div
          aria-hidden="true"
          className="my-10 flex items-center gap-4 print:my-0 print:hidden"
        >
          <div className="h-px flex-1 bg-slate-300" />
          <span className="font-sans text-xs font-medium uppercase tracking-widest text-slate-400">
            Standard Terms
          </span>
          <div className="h-px flex-1 bg-slate-300" />
        </div>

        {/* Standard Terms */}
        <section className="print:break-before-page">
          <h2 className="border-b border-slate-300 pb-3 text-xl font-bold text-slate-950">
            {doc.standardTerms.title}
          </h2>

          <ol className="mt-5 space-y-4">
            {doc.standardTerms.clauses.map((clause) => (
              <li
                key={clause.number}
                className="break-inside-avoid text-[14.5px] leading-relaxed text-slate-800"
              >
                <span className="font-bold text-slate-950">
                  {clause.number}. {clause.heading}.
                </span>{" "}
                {clause.segments.map((segment, index) =>
                  renderInlineSegment(segment, index, doc.coverPageLookup)
                )}
              </li>
            ))}
          </ol>
        </section>

        {/* CC BY 4.0 Attribution Footer */}
        <footer className="mt-10 border-t border-slate-200 pt-4 font-sans text-xs text-slate-500">
          Common Paper Mutual Non-Disclosure Agreement{" "}
          <a
            href={safeStandardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-slate-800"
          >
            Version {doc.attribution.standardVersion}
          </a>{" "}
          free to use under{" "}
          <a
            href={safeLicenseUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-slate-800"
          >
            {doc.attribution.licenseName}
          </a>
          .
        </footer>
      </article>
    </div>
  );
}
