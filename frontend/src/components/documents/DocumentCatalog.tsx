"use client";

import { ArrowRight, FileText } from "lucide-react";
import { DOCUMENT_DEFINITIONS } from "@/domain/documents/registry";
import type { DocumentTypeId } from "@/domain/documents/types";

interface DocumentCatalogProps {
  onSelectDocument: (docId: DocumentTypeId) => void;
}

export function DocumentCatalog({ onSelectDocument }: DocumentCatalogProps) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="mb-6">
        <h2 className="text-xl font-bold tracking-tight text-brand-navy">
          Choose a Legal Agreement
        </h2>
        <p className="mt-1 text-sm text-brand-gray">
          Select any of our 11 Common Paper standard templates below, or describe what you need in the AI Chat and we will pick the right one for you.
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {DOCUMENT_DEFINITIONS.map((doc) => (
          <button
            key={doc.id}
            type="button"
            onClick={() => onSelectDocument(doc.id)}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-brand-blue hover:shadow-md focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/25 focus:outline-none"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue/10 px-2.5 py-0.5 text-[11px] font-medium text-brand-blue">
                  <FileText className="h-3 w-3" aria-hidden="true" />
                  {doc.category}
                </span>
                <ArrowRight
                  className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-blue"
                  aria-hidden="true"
                />
              </div>

              <h3 className="mt-2.5 text-sm font-semibold text-brand-navy group-hover:text-brand-blue">
                {doc.name}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-brand-gray">
                {doc.description}
              </p>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
              <span>
                {doc.party1Role} &amp; {doc.party2Role}
              </span>
              <span className="font-medium text-brand-navy/80">
                Common Paper v{doc.standardVersion}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
