"use client";

import { AlertCircle, Download, FileText, RotateCcw, Scale, X } from "lucide-react";
import { DOCUMENT_DEFINITIONS } from "@/domain/documents/registry";
import type { DocumentTypeId } from "@/domain/documents/types";

interface ExportToolbarProps {
  selectedDocId?: DocumentTypeId | null;
  onSelectDocument?: (docId: DocumentTypeId | null) => void;
  canExport?: boolean;
  isExportingPdf: boolean;
  missingCount: number;
  exportError: string | null;
  onDismissError: () => void;
  onDownloadMarkdown: () => void;
  onDownloadPdf: () => void;
  onReset: () => void;
}

export function ExportToolbar({
  selectedDocId = "mutual-nda",
  onSelectDocument,
  canExport = true,
  isExportingPdf,
  missingCount,
  exportError,
  onDismissError,
  onDownloadMarkdown,
  onDownloadPdf,
  onReset,
}: ExportToolbarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-navy text-white">
            <Scale className="h-4 w-4 text-brand-yellow" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-brand-navy">
                Prelegal
              </h1>
              {onSelectDocument ? (
                <select
                  aria-label="Document type"
                  value={selectedDocId ?? ""}
                  onChange={(e) =>
                    onSelectDocument(
                      e.target.value ? (e.target.value as DocumentTypeId) : null
                    )
                  }
                  className="rounded-lg border border-brand-blue/30 bg-brand-blue/8 px-2.5 py-0.5 text-xs font-medium text-brand-navy focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/25 focus:outline-none"
                >
                  <option value="">All Templates (11)</option>
                  {DOCUMENT_DEFINITIONS.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.shortName}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="rounded-full bg-brand-blue/12 px-2 py-0.5 text-xs font-medium text-brand-blue">
                  Mutual NDA
                </span>
              )}
            </div>
            <p className="text-xs text-brand-gray">
              Common Paper Standard Terms (CC BY 4.0)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedDocId &&
            (missingCount > 0 ? (
              <span className="hidden rounded-full bg-brand-yellow/15 px-2.5 py-1 text-xs font-medium text-brand-navy ring-1 ring-brand-yellow/40 sm:inline-flex">
                {missingCount} key {missingCount === 1 ? "field" : "fields"} blank
              </span>
            ) : (
              <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200/80 sm:inline-flex">
                Ready to download
              </span>
            ))}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            title="Reset workspace"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Reset</span>
          </button>

          <button
            type="button"
            onClick={onDownloadMarkdown}
            disabled={!canExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileText className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Download .md</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={!canExport || isExportingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-purple px-3.5 py-1.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-purple/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{isExportingPdf ? "Generating PDF..." : "Download PDF"}</span>
          </button>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800 sm:px-6"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{exportError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error"
            className="rounded p-0.5 hover:bg-red-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </header>
  );
}
