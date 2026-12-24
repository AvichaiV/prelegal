"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  FilePlus2,
  FileText,
  FolderOpen,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { getDocumentDefinition } from "@/domain/documents/registry";
import type { SavedDocumentSummary } from "@/services/documents/documentsClient";

interface SavedDocumentsDrawerProps {
  documents: SavedDocumentSummary[];
  activeDocId: number | null;
  isLoading: boolean;
  error: string | null;
  openingId: number | null;
  deletingId: number | null;
  onClose: () => void;
  onNewDocument: () => void;
  onOpenDocument: (id: number) => void;
  onDeleteDocument: (id: number) => void;
}

function formatSavedDate(isoString: string): string {
  const normalized = isoString.includes("T")
    ? isoString
    : `${isoString.replace(" ", "T")}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

export function SavedDocumentsDrawer({
  documents,
  activeDocId,
  isLoading,
  error,
  openingId,
  deletingId,
  onClose,
  onNewDocument,
  onOpenDocument,
  onDeleteDocument,
}: SavedDocumentsDrawerProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const isBusy = openingId !== null || deletingId !== null;

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-brand-navy/40 backdrop-blur-[1px] print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="My Documents"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderOpen
              className="h-5 w-5 text-brand-blue"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-brand-navy">
              My Documents
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close My Documents"
            className="rounded-lg p-1.5 text-brand-gray transition-colors hover:bg-slate-100 hover:text-brand-navy"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-slate-100 px-5 py-3">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              setConfirmDeleteId(null);
              onNewDocument();
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-purple px-3.5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-purple/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            <span>New Agreement</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div
              role="alert"
              className="mb-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-sm text-brand-gray">
              <Loader2
                className="h-5 w-5 animate-spin text-brand-blue"
                aria-hidden="true"
              />
              <span>Loading your documents...</span>
            </div>
          ) : documents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-6 py-12 text-center">
              <FileText
                className="h-8 w-8 text-slate-300"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-medium text-brand-navy">
                No saved agreements yet
              </p>
              <p className="mt-1 text-xs text-brand-gray">
                Draft any Common Paper agreement and click Save to keep it in your account.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {documents.map((doc) => {
                const def = getDocumentDefinition(doc.document_type);
                const isActive = doc.id === activeDocId;
                const isOpening = openingId === doc.id;
                const isDeleting = deletingId === doc.id;
                const isConfirming = confirmDeleteId === doc.id;

                return (
                  <li
                    key={doc.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isActive
                        ? "border-brand-blue bg-brand-blue/5"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onOpenDocument(doc.id);
                        }}
                        className="min-w-0 flex-1 text-left disabled:opacity-60"
                      >
                        <p className="truncate text-sm font-semibold text-brand-navy">
                          {doc.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-brand-gray">
                          <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 font-medium text-brand-blue">
                            {def.shortName}
                          </span>
                          <span>Updated {formatSavedDate(doc.updated_at)}</span>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        {isOpening ? (
                          <Loader2
                            className="h-4 w-4 animate-spin text-brand-blue"
                            aria-hidden="true"
                          />
                        ) : isConfirming ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setConfirmDeleteId(null);
                                onDeleteDocument(doc.id);
                              }}
                              className="rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                            >
                              {isDeleting ? "..." : "Confirm"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(doc.id)}
                            aria-label={`Delete ${doc.title}`}
                            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
