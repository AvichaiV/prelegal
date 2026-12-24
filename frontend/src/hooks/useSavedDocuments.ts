"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getDocumentDefinition } from "@/domain/documents/registry";
import type { DocumentTypeId } from "@/domain/documents/types";
import { ApiError } from "@/services/api";
import type { ChatTurn } from "@/services/chat/chatClient";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  updateDocument,
  type SavedDocumentDetail,
  type SavedDocumentSummary,
} from "@/services/documents/documentsClient";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export function suggestDocumentTitle(
  documentType: DocumentTypeId,
  party1Company?: string,
  party2Company?: string
): string {
  const shortName = getDocumentDefinition(documentType).shortName;
  const companies = [party1Company?.trim(), party2Company?.trim()].filter(
    (c): c is string => Boolean(c)
  );
  if (companies.length === 0) return shortName;
  return `${shortName} — ${companies.join(" & ")}`.slice(0, 160);
}

interface UseSavedDocumentsOptions {
  enabled: boolean;
  onUnauthorized?: () => void;
}

export function useSavedDocuments({
  enabled,
  onUnauthorized,
}: UseSavedDocumentsOptions) {
  const [activeDocId, setActiveDocId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  const [documents, setDocuments] = useState<SavedDocumentSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const activeDocIdRef = useRef<number | null>(null);
  const openAbortRef = useRef<AbortController | null>(null);
  const savingRef = useRef(false);
  const editVersionRef = useRef(0);

  useEffect(() => {
    activeDocIdRef.current = activeDocId;
  }, [activeDocId]);

  useEffect(() => {
    return () => {
      openAbortRef.current?.abort();
    };
  }, []);

  const handleApiError = useCallback(
    (error: unknown, fallback: string): string => {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized?.();
      }
      return error instanceof Error ? error.message : fallback;
    },
    [onUnauthorized]
  );

  const refreshList = useCallback(async () => {
    if (!enabled) return;
    setIsLoadingList(true);
    setListError(null);
    try {
      const items = await listDocuments();
      setDocuments(items);
    } catch (error) {
      setListError(handleApiError(error, "Could not load saved documents."));
    } finally {
      setIsLoadingList(false);
    }
  }, [enabled, handleApiError]);

  useEffect(() => {
    if (enabled) {
      void refreshList();
    }
  }, [enabled, refreshList]);

  const markDirty = useCallback(() => {
    editVersionRef.current += 1;
    setIsDirty(true);
    setSaveStatus((prev) => (prev === "saved" ? "idle" : prev));
  }, []);

  const updateTitle = useCallback((nextTitle: string) => {
    editVersionRef.current += 1;
    setTitle(nextTitle);
    setIsDirty(true);
    setSaveStatus((prev) => (prev === "saved" ? "idle" : prev));
  }, []);

  const save = useCallback(
    async (params: {
      documentType: DocumentTypeId;
      values: object;
      messages: ChatTurn[];
      party1Company?: string;
      party2Company?: string;
    }): Promise<SavedDocumentDetail | null> => {
      if (savingRef.current) return null;
      savingRef.current = true;
      setSaveStatus("saving");
      setSaveError(null);

      const snapshotVersion = editVersionRef.current;
      const targetId = activeDocIdRef.current;
      const effectiveTitle =
        title.trim() ||
        suggestDocumentTitle(
          params.documentType,
          params.party1Company,
          params.party2Company
        );

      const payload = {
        document_type: params.documentType,
        title: effectiveTitle,
        values: params.values,
        messages: params.messages.slice(-50),
      };

      try {
        const saved =
          targetId !== null
            ? await updateDocument(targetId, payload)
            : await createDocument(payload);

        setDocuments((prev) => {
          const summary: SavedDocumentSummary = {
            id: saved.id,
            document_type: saved.document_type,
            title: saved.title,
            created_at: saved.created_at,
            updated_at: saved.updated_at,
          };
          return [summary, ...prev.filter((d) => d.id !== saved.id)];
        });

        // Only bind activeDocId / clear dirty if user didn't edit or switch mid-save
        if (activeDocIdRef.current === targetId) {
          activeDocIdRef.current = saved.id;
          setActiveDocId(saved.id);
          if (editVersionRef.current === snapshotVersion) {
            setTitle(saved.title);
            setIsDirty(false);
            setSaveStatus("saved");
          } else {
            setSaveStatus("idle");
          }
        }
        return saved;
      } catch (error) {
        setSaveStatus("error");
        setSaveError(handleApiError(error, "Could not save document."));
        return null;
      } finally {
        savingRef.current = false;
      }
    },
    [title, handleApiError]
  );

  const open = useCallback(
    async (id: number): Promise<SavedDocumentDetail | null> => {
      openAbortRef.current?.abort();
      const controller = new AbortController();
      openAbortRef.current = controller;

      setOpeningId(id);
      setListError(null);
      try {
        const detail = await getDocument(id, controller.signal);
        if (controller.signal.aborted || openAbortRef.current !== controller) {
          return null;
        }
        activeDocIdRef.current = detail.id;
        editVersionRef.current += 1;
        setActiveDocId(detail.id);
        setTitle(detail.title);
        setIsDirty(false);
        setSaveStatus("saved");
        setSaveError(null);
        return detail;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return null;
        }
        if (openAbortRef.current === controller) {
          setListError(handleApiError(error, "Could not open document."));
        }
        return null;
      } finally {
        if (openAbortRef.current === controller) {
          openAbortRef.current = null;
          setOpeningId(null);
        }
      }
    },
    [handleApiError]
  );

  const remove = useCallback(
    async (id: number): Promise<boolean> => {
      setDeletingId(id);
      setListError(null);
      try {
        await deleteDocument(id);
        setDocuments((prev) => prev.filter((d) => d.id !== id));
        if (activeDocIdRef.current === id) {
          activeDocIdRef.current = null;
          setActiveDocId(null);
          setIsDirty(true);
          setSaveStatus("idle");
        }
        return true;
      } catch (error) {
        setListError(handleApiError(error, "Could not delete document."));
        return false;
      } finally {
        setDeletingId(null);
      }
    },
    [handleApiError]
  );

  const startNew = useCallback(() => {
    openAbortRef.current?.abort();
    openAbortRef.current = null;
    activeDocIdRef.current = null;
    editVersionRef.current += 1;
    setOpeningId(null);
    setActiveDocId(null);
    setTitle("");
    setIsDirty(false);
    setSaveStatus("idle");
    setSaveError(null);
  }, []);

  return {
    activeDocId,
    title,
    isDirty,
    saveStatus,
    saveError,
    documents,
    isLoadingList,
    listError,
    openingId,
    deletingId,
    setSaveError,
    refreshList,
    markDirty,
    updateTitle,
    save,
    open,
    remove,
    startNew,
  };
}
