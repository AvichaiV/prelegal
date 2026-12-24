"use client";

import {
  AlertCircle,
  Check,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  LogOut,
  RotateCcw,
  Save,
  Scale,
  X,
} from "lucide-react";
import { DOCUMENT_DEFINITIONS } from "@/domain/documents/registry";
import type { DocumentTypeId } from "@/domain/documents/types";
import type { SaveStatus } from "@/hooks/useSavedDocuments";
import type { UserProfile } from "@/services/auth/authClient";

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
  user?: UserProfile;
  onSignOut?: () => void;
  savedCount?: number;
  onOpenDocuments?: () => void;
  documentTitle?: string;
  suggestedTitle?: string;
  onTitleChange?: (nextTitle: string) => void;
  saveStatus?: SaveStatus;
  isDirty?: boolean;
  saveError?: string | null;
  onDismissSaveError?: () => void;
  onSave?: () => void;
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
  user,
  onSignOut,
  savedCount = 0,
  onOpenDocuments,
  documentTitle = "",
  suggestedTitle = "",
  onTitleChange,
  saveStatus = "idle",
  isDirty = false,
  saveError = null,
  onDismissSaveError,
  onSave,
}: ExportToolbarProps) {
  const displayUser = user?.name.trim() || user?.email || "";
  const isSaving = saveStatus === "saving";

  return (
    <header className="sticky top-0 z-20 shrink-0 border-b border-slate-200 bg-white print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-navy text-white">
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
            <p className="hidden text-xs text-brand-gray sm:block">
              Common Paper Standard Terms (CC BY 4.0)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {selectedDocId &&
            (missingCount > 0 ? (
              <span className="hidden rounded-full bg-brand-yellow/15 px-2.5 py-1 text-xs font-medium text-brand-navy ring-1 ring-brand-yellow/40 md:inline-flex">
                {missingCount} key {missingCount === 1 ? "field" : "fields"} blank
              </span>
            ) : (
              <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200/80 md:inline-flex">
                Ready to download
              </span>
            ))}

          {onOpenDocuments && (
            <button
              type="button"
              onClick={onOpenDocuments}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-blue/30 bg-brand-blue/8 px-2.5 py-1.5 text-xs font-medium text-brand-navy transition-colors hover:bg-brand-blue/15 sm:text-sm"
            >
              <FolderOpen
                className="h-4 w-4 text-brand-blue"
                aria-hidden="true"
              />
              <span>My Documents</span>
              {savedCount > 0 && (
                <span className="rounded-full bg-brand-navy px-1.5 py-0.5 text-[11px] font-semibold text-white">
                  {savedCount}
                </span>
              )}
            </button>
          )}

          {onSave && selectedDocId && (
            <button
              type="button"
              onClick={onSave}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-blue/40 bg-white px-2.5 py-1.5 text-xs font-medium text-brand-navy transition-colors hover:bg-brand-blue/10 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {isSaving ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-brand-blue"
                  aria-hidden="true"
                />
              ) : saveStatus === "saved" && !isDirty ? (
                <Check
                  className="h-3.5 w-3.5 text-emerald-600"
                  aria-hidden="true"
                />
              ) : (
                <Save
                  className="h-3.5 w-3.5 text-brand-blue"
                  aria-hidden="true"
                />
              )}
              <span>
                {isSaving
                  ? "Saving..."
                  : saveStatus === "saved" && !isDirty
                    ? "Saved"
                    : "Save"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            title="Reset workspace"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only lg:not-sr-only">Reset</span>
          </button>

          <button
            type="button"
            onClick={onDownloadMarkdown}
            disabled={!canExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            <FileText className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Download .md</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={!canExport || isExportingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-purple px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-brand-purple/90 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{isExportingPdf ? "Generating..." : "Download PDF"}</span>
          </button>

          {user && onSignOut && (
            <div className="ml-0.5 flex items-center gap-1.5 border-l border-slate-200 pl-2">
              <span
                className="hidden max-w-[140px] truncate text-xs font-medium text-brand-navy lg:inline"
                title={user.email}
              >
                {displayUser}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                title={`Sign out (${user.email})`}
                aria-label="Sign out"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-brand-navy"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {user && selectedDocId && onTitleChange && (
        <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-1.5 sm:px-6">
          <label
            htmlFor="document-title-input"
            className="shrink-0 text-xs font-medium text-brand-gray"
          >
            Document Title:
          </label>
          <input
            id="document-title-input"
            type="text"
            maxLength={200}
            value={documentTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={suggestedTitle}
            className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-0.5 text-xs font-medium text-brand-navy placeholder:text-brand-gray/80 hover:border-slate-200 focus:border-brand-blue focus:bg-white focus:ring-2 focus:ring-brand-blue/20 focus:outline-none"
          />
          {isDirty && (
            <span className="shrink-0 text-[11px] font-medium text-brand-gray">
              Unsaved changes
            </span>
          )}
        </div>
      )}

      {(exportError || saveError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800 sm:px-6"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{exportError ?? saveError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (exportError) onDismissError();
              if (saveError) onDismissSaveError?.();
            }}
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
