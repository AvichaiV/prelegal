"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Loader2, MessageSquare, SlidersHorizontal } from "lucide-react";
import {
  adaptMndaToComposedDocument,
  composeGenericDocument,
} from "@/domain/documents/composer";
import {
  applyGenericUpdates,
  createDefaultGenericValues,
  describeGenericUpdates,
  validateGenericValues,
} from "@/domain/documents/merge";
import { getDocumentDefinition } from "@/domain/documents/registry";
import type {
  ComposedDocument,
  DocumentTypeId,
  GenericDocumentUpdates,
  GenericDocumentValues,
  ParsedLegalTerms,
} from "@/domain/documents/types";
import {
  applyMndaUpdates,
  describeMndaUpdates,
  type MndaFieldUpdates,
} from "@/domain/mnda/merge";
import {
  createDefaultMndaValues,
  validateMndaValues,
  type MndaFormValues,
  type PartyInfo,
} from "@/domain/mnda/types";
import {
  suggestDocumentTitle,
  useSavedDocuments,
} from "@/hooks/useSavedDocuments";
import { ApiError } from "@/services/api";
import type { UserProfile } from "@/services/auth/authClient";
import { sendChatMessage, type ChatTurn } from "@/services/chat/chatClient";
import { downloadDocumentMarkdown } from "@/services/export/markdownExporter";
import { downloadDocumentPdf } from "@/services/export/pdfExporter";
import { buildDocumentExportFilenameBase } from "@/services/export/types";
import { fetchParsedTemplate } from "@/services/templates/templateClient";
import { SplitPane } from "@/components/ui/SplitPane";
import { ExportToolbar } from "@/components/mnda/ExportToolbar";
import {
  MndaChat,
  type ChatUiMessage,
  type SendMessageStatus,
} from "@/components/mnda/MndaChat";
import { MndaForm } from "@/components/mnda/MndaForm";
import { DocumentCatalog } from "./DocumentCatalog";
import { DocumentPreview } from "./DocumentPreview";
import { GenericDocumentForm } from "./GenericDocumentForm";
import { SavedDocumentsDrawer } from "./SavedDocumentsDrawer";

interface DocumentWorkspaceProps {
  user?: UserProfile;
  onSignOut?: () => void;
  onUnauthorized?: () => void;
}

const MAX_HISTORY_MESSAGES = 50;

const WELCOME_MESSAGE: ChatUiMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I can help you draft any of our 11 Common Paper legal agreements (such as a Mutual NDA, Cloud Service Agreement, DPA, BAA, Pilot Agreement, or PSA). Tell me what agreement you need—or click a template on the right—and I will guide you through filling it out live.",
};

const DRAFT_MODES = [
  { id: "chat" as const, label: "AI Chat", Icon: MessageSquare },
  { id: "form" as const, label: "Manual Form", Icon: SlidersHorizontal },
];

function getLocalIsoDate(): string {
  return new Intl.DateTimeFormat("en-CA").format(new Date());
}

function toChatHistory(messages: ChatUiMessage[]): ChatTurn[] {
  return messages
    .filter((msg) => msg.id !== WELCOME_MESSAGE.id)
    .map((msg) => ({ role: msg.role, content: msg.content }));
}

export function DocumentWorkspace({
  user,
  onSignOut,
  onUnauthorized,
}: DocumentWorkspaceProps = {}) {
  const [selectedDocId, setSelectedDocId] = useState<DocumentTypeId | null>(null);
  const [mndaValues, setMndaValues] = useState<MndaFormValues>(() =>
    createDefaultMndaValues("")
  );
  const [genericValues, setGenericValues] = useState<GenericDocumentValues | null>(
    null
  );
  const [parsedTerms, setParsedTerms] = useState<ParsedLegalTerms | null>(null);
  const [templateStatus, setTemplateStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [templateError, setTemplateError] = useState<string | null>(null);

  const [leftMode, setLeftMode] = useState<"chat" | "form">("chat");
  const [messages, setMessages] = useState<ChatUiMessage[]>([WELCOME_MESSAGE]);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const hasEditedRef = useRef(false);
  const chatAbortRef = useRef<AbortController | null>(null);
  const pendingUserMsgIdRef = useRef<string | null>(null);
  const templateAbortRef = useRef<AbortController | null>(null);
  const messageCounterRef = useRef(0);

  const saved = useSavedDocuments({
    enabled: Boolean(user),
    onUnauthorized,
  });
  const { startNew: resetSavedDoc, markDirty: markSavedDirty, activeDocId } =
    saved;

  const abortPendingChat = useCallback((removePendingUserMsg = false) => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
      chatAbortRef.current = null;
    }
    setIsSendingChat(false);
    const pendingId = pendingUserMsgIdRef.current;
    pendingUserMsgIdRef.current = null;
    if (removePendingUserMsg && pendingId) {
      setMessages((prev) => prev.filter((msg) => msg.id !== pendingId));
    }
  }, []);

  const nextMessageId = (role: "user" | "assistant"): string => {
    messageCounterRef.current += 1;
    return `${role}-${messageCounterRef.current}`;
  };

  useEffect(() => {
    const today = getLocalIsoDate();
    if (!hasEditedRef.current) {
      setMndaValues((prev) =>
        prev.effectiveDate ? prev : createDefaultMndaValues(today)
      );
    }
    return () => {
      chatAbortRef.current?.abort();
      templateAbortRef.current?.abort();
    };
  }, []);

  const selectedDocDef = selectedDocId
    ? getDocumentDefinition(selectedDocId)
    : null;

  const getCurrentParties = useCallback((): {
    party1: PartyInfo;
    party2: PartyInfo;
  } => {
    if (selectedDocId !== "mutual-nda" && genericValues) {
      return { party1: genericValues.party1, party2: genericValues.party2 };
    }
    return { party1: mndaValues.party1, party2: mndaValues.party2 };
  }, [selectedDocId, mndaValues, genericValues]);

  const loadTemplateForDoc = useCallback((docId: DocumentTypeId) => {
    templateAbortRef.current?.abort();
    const controller = new AbortController();
    templateAbortRef.current = controller;

    setTemplateStatus("loading");
    setTemplateError(null);
    setParsedTerms(null);

    const docDef = getDocumentDefinition(docId);
    void fetchParsedTemplate(docDef, controller.signal)
      .then((parsed) => {
        if (controller.signal.aborted || templateAbortRef.current !== controller) {
          return;
        }
        setParsedTerms(parsed);
        setTemplateStatus("ready");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || templateAbortRef.current !== controller) {
          return;
        }
        if (error instanceof Error && error.name === "AbortError") return;
        setTemplateStatus("error");
        setTemplateError(
          error instanceof Error
            ? error.message
            : `Could not load ${docDef.name} template.`
        );
      });
  }, []);

  const selectDocument = useCallback(
    (nextId: DocumentTypeId | null) => {
      if (nextId === selectedDocId) return;

      abortPendingChat(true);

      if (nextId === null) {
        templateAbortRef.current?.abort();
        templateAbortRef.current = null;
        setSelectedDocId(null);
        setParsedTerms(null);
        setTemplateStatus("idle");
        setTemplateError(null);
        setLeftMode("chat");
        resetSavedDoc();
        return;
      }

      if (activeDocId !== null) {
        resetSavedDoc();
      }

      const today = getLocalIsoDate();
      const carried = getCurrentParties();

      if (nextId === "mutual-nda") {
        setGenericValues(null);
        setMndaValues((prev) => ({
          ...createDefaultMndaValues(today),
          party1: {
            ...carried.party1,
            date: carried.party1.date || prev.party1.date || today,
          },
          party2: { ...carried.party2 },
        }));
      } else {
        const nextDef = getDocumentDefinition(nextId);
        setGenericValues(createDefaultGenericValues(nextDef, today, carried));
      }

      if (selectedDocId !== null) {
        markSavedDirty();
      }
      setSelectedDocId(nextId);
      setExportError(null);
      loadTemplateForDoc(nextId);
    },
    [
      selectedDocId,
      activeDocId,
      abortPendingChat,
      getCurrentParties,
      loadTemplateForDoc,
      resetSavedDoc,
      markSavedDirty,
    ]
  );

  const mndaErrors = useMemo(
    () => validateMndaValues(mndaValues),
    [mndaValues]
  );
  const genericErrors = useMemo(
    () =>
      selectedDocDef && selectedDocId !== "mutual-nda" && genericValues
        ? validateGenericValues(selectedDocDef, genericValues)
        : {},
    [selectedDocDef, selectedDocId, genericValues]
  );

  const missingCount =
    selectedDocId === "mutual-nda"
      ? Object.keys(mndaErrors).length
      : selectedDocId
        ? Object.keys(genericErrors).length
        : 0;

  const composedDoc: ComposedDocument | null = useMemo(() => {
    if (!selectedDocId || !parsedTerms) return null;
    if (selectedDocId === "mutual-nda") {
      return adaptMndaToComposedDocument(mndaValues, parsedTerms);
    }
    if (!selectedDocDef || !genericValues) return null;
    return composeGenericDocument(selectedDocDef, genericValues, parsedTerms);
  }, [selectedDocId, selectedDocDef, parsedTerms, mndaValues, genericValues]);

  const suggestedTitle = useMemo(() => {
    if (!selectedDocId) return "";
    const parties = getCurrentParties();
    return suggestDocumentTitle(
      selectedDocId,
      parties.party1.company,
      parties.party2.company
    );
  }, [selectedDocId, getCurrentParties]);

  const handleSendChatMessage = async (
    content: string
  ): Promise<SendMessageStatus> => {
    if (chatAbortRef.current) {
      return "aborted";
    }

    setChatError(null);
    const userMessage: ChatUiMessage = {
      id: nextMessageId("user"),
      role: "user",
      content,
    };

    const nextHistory: ChatTurn[] = [
      ...toChatHistory(messages),
      { role: "user" as const, content },
    ].slice(-MAX_HISTORY_MESSAGES);

    const currentPayload =
      selectedDocId === "mutual-nda"
        ? mndaValues
        : selectedDocId && genericValues
          ? genericValues
          : {};

    const controller = new AbortController();
    chatAbortRef.current = controller;
    pendingUserMsgIdRef.current = userMessage.id;

    setMessages((prev) => [...prev, userMessage]);
    setIsSendingChat(true);

    try {
      const reply = await sendChatMessage(
        nextHistory,
        selectedDocId,
        currentPayload,
        controller.signal
      );

      if (controller.signal.aborted || chatAbortRef.current !== controller) {
        return "aborted";
      }

      const targetDocId = reply.document_type ?? selectedDocId;
      const switched = Boolean(targetDocId && targetDocId !== selectedDocId);
      if (switched && activeDocId !== null) {
        resetSavedDoc();
      }
      const today = getLocalIsoDate();
      const carried = getCurrentParties();

      let updatedLabels: string[] = [];

      if (targetDocId === "mutual-nda") {
        const mndaUpdates = reply.updates as MndaFieldUpdates;
        updatedLabels = describeMndaUpdates(mndaUpdates);
        hasEditedRef.current = true;
        saved.markDirty();
        if (switched) {
          setGenericValues(null);
          const base = {
            ...createDefaultMndaValues(today),
            party1: { ...carried.party1, date: carried.party1.date || today },
            party2: { ...carried.party2 },
          };
          setMndaValues(applyMndaUpdates(base, mndaUpdates));
          setSelectedDocId("mutual-nda");
          loadTemplateForDoc("mutual-nda");
        } else {
          setMndaValues((prev) => applyMndaUpdates(prev, mndaUpdates));
        }
      } else if (targetDocId) {
        const targetDef = getDocumentDefinition(targetDocId);
        const genUpdates = reply.updates as GenericDocumentUpdates;
        updatedLabels = describeGenericUpdates(genUpdates, targetDef);
        hasEditedRef.current = true;
        saved.markDirty();
        if (switched || !genericValues) {
          const base = createDefaultGenericValues(targetDef, today, carried);
          setGenericValues(applyGenericUpdates(base, genUpdates, targetDef));
          setSelectedDocId(targetDocId);
          loadTemplateForDoc(targetDocId);
        } else {
          setGenericValues((prev) =>
            prev
              ? applyGenericUpdates(prev, genUpdates, targetDef)
              : createDefaultGenericValues(targetDef, today, carried)
          );
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId("assistant"),
          role: "assistant",
          content: reply.assistant_message,
          updatedLabels,
          suggestedDocId: reply.suggested_document_type ?? undefined,
        },
      ]);
      return "sent";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return "aborted";
      }
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized?.();
        return "aborted";
      }
      setMessages((prev) => prev.filter((msg) => msg.id !== userMessage.id));
      setChatError(
        error instanceof Error
          ? error.message
          : "Could not reach the AI assistant. Please try again."
      );
      return "error";
    } finally {
      if (chatAbortRef.current === controller) {
        chatAbortRef.current = null;
        pendingUserMsgIdRef.current = null;
        setIsSendingChat(false);
      }
    }
  };

  const handleSaveDocument = async () => {
    if (!selectedDocId) return;
    const parties = getCurrentParties();
    const valuesPayload =
      selectedDocId === "mutual-nda" ? mndaValues : (genericValues ?? {});
    const chatHistory = toChatHistory(messages);

    const result = await saved.save({
      documentType: selectedDocId,
      values: valuesPayload,
      messages: chatHistory,
      party1Company: parties.party1.company,
      party2Company: parties.party2.company,
    });
    if (result) {
      hasEditedRef.current = false;
    }
  };

  const confirmDiscardIfDirty = (promptText: string): boolean => {
    if (
      (saved.isDirty || hasEditedRef.current) &&
      typeof window !== "undefined" &&
      !window.confirm(promptText)
    ) {
      return false;
    }
    return true;
  };

  const handleOpenSavedDocument = async (id: number) => {
    if (
      !confirmDiscardIfDirty(
        "You have unsaved changes. Open this saved agreement and discard them?"
      )
    ) {
      return;
    }
    const detail = await saved.open(id);
    if (!detail) return;

    abortPendingChat();
    setChatError(null);
    setExportError(null);

    const today = getLocalIsoDate();
    if (detail.document_type === "mutual-nda") {
      setGenericValues(null);
      setMndaValues(
        applyMndaUpdates(
          createDefaultMndaValues(today),
          detail.values as MndaFieldUpdates
        )
      );
    } else {
      const def = getDocumentDefinition(detail.document_type);
      setGenericValues(
        applyGenericUpdates(
          createDefaultGenericValues(def, today),
          detail.values as GenericDocumentUpdates,
          def
        )
      );
    }

    const restoredMessages: ChatUiMessage[] = [
      WELCOME_MESSAGE,
      ...detail.messages.map((turn) => ({
        id: nextMessageId(turn.role),
        role: turn.role,
        content: turn.content,
      })),
    ];

    setMessages(restoredMessages);
    setResetKey((prev) => prev + 1);
    setSelectedDocId(detail.document_type);
    hasEditedRef.current = false;
    setIsDrawerOpen(false);
    loadTemplateForDoc(detail.document_type);
  };

  const handleNewDocument = () => {
    if (
      !confirmDiscardIfDirty(
        "You have unsaved changes. Start a new agreement and discard them?"
      )
    ) {
      return;
    }
    abortPendingChat();
    templateAbortRef.current?.abort();
    templateAbortRef.current = null;

    hasEditedRef.current = false;
    setChatError(null);
    setExportError(null);
    setSelectedDocId(null);
    setParsedTerms(null);
    setTemplateStatus("idle");
    setTemplateError(null);
    setLeftMode("chat");
    setMessages([WELCOME_MESSAGE]);
    setResetKey((prev) => prev + 1);
    setMndaValues(createDefaultMndaValues(getLocalIsoDate()));
    setGenericValues(null);
    resetSavedDoc();
    setIsDrawerOpen(false);
  };

  const getFilenameBase = (): string => {
    const parties = getCurrentParties();
    const effectiveDate =
      selectedDocId === "mutual-nda"
        ? mndaValues.effectiveDate
        : genericValues?.fields.effectiveDate ?? "";
    return buildDocumentExportFilenameBase({
      documentType: selectedDocId ?? "mutual-nda",
      party1Company: parties.party1.company,
      party2Company: parties.party2.company,
      effectiveDate,
    });
  };

  const handleDownloadMarkdown = () => {
    if (!composedDoc) return;
    setExportError(null);
    try {
      downloadDocumentMarkdown(composedDoc, getFilenameBase());
    } catch (error) {
      setExportError(
        error instanceof Error
          ? `Could not download Markdown: ${error.message}`
          : "Could not download Markdown file."
      );
    }
  };

  const handleDownloadPdf = async () => {
    if (!composedDoc) return;
    setExportError(null);
    setIsExportingPdf(true);
    try {
      await downloadDocumentPdf(composedDoc, getFilenameBase());
    } catch (error) {
      setExportError(
        error instanceof Error
          ? `Could not generate PDF: ${error.message}`
          : "Could not generate PDF file."
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleReset = () => {
    if (
      !confirmDiscardIfDirty(
        "Reset all agreement fields and chat back to defaults?"
      )
    ) {
      return;
    }
    abortPendingChat();
    hasEditedRef.current = false;
    setChatError(null);
    setExportError(null);
    setMessages([WELCOME_MESSAGE]);
    setResetKey((prev) => prev + 1);
    resetSavedDoc();

    const today = getLocalIsoDate();
    setMndaValues(createDefaultMndaValues(today));
    if (selectedDocDef && selectedDocId && selectedDocId !== "mutual-nda") {
      setGenericValues(createDefaultGenericValues(selectedDocDef, today));
    } else {
      setGenericValues(null);
    }
  };

  const rightPane = (() => {
    if (!selectedDocId) {
      return <DocumentCatalog onSelectDocument={selectDocument} />;
    }
    if (templateStatus === "loading") {
      return (
        <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 p-8 text-brand-gray">
          <Loader2
            className="h-6 w-6 animate-spin text-brand-blue"
            aria-hidden="true"
          />
          <p className="text-sm">
            Loading {selectedDocDef?.name ?? "agreement"} template...
          </p>
        </div>
      );
    }
    if (templateStatus === "error") {
      return (
        <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 p-8 text-center">
          <AlertCircle className="h-7 w-7 text-red-600" aria-hidden="true" />
          <p className="text-sm font-medium text-red-800">
            {templateError ?? "Could not load template."}
          </p>
          <button
            type="button"
            onClick={() => loadTemplateForDoc(selectedDocId)}
            className="rounded-lg bg-brand-purple px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-purple/90"
          >
            Retry
          </button>
        </div>
      );
    }
    if (!composedDoc) return null;
    return <DocumentPreview document={composedDoc} />;
  })();

  return (
    <div className="flex min-h-[100dvh] flex-col lg:h-[100dvh] lg:overflow-hidden print:block print:h-auto print:overflow-visible">
      <ExportToolbar
        selectedDocId={selectedDocId}
        onSelectDocument={selectDocument}
        canExport={Boolean(composedDoc)}
        isExportingPdf={isExportingPdf}
        missingCount={missingCount}
        exportError={exportError}
        onDismissError={() => setExportError(null)}
        onDownloadMarkdown={handleDownloadMarkdown}
        onDownloadPdf={handleDownloadPdf}
        onReset={handleReset}
        user={user}
        onSignOut={onSignOut}
        savedCount={saved.documents.length}
        onOpenDocuments={
          user
            ? () => {
                setIsDrawerOpen(true);
                void saved.refreshList();
              }
            : undefined
        }
        documentTitle={saved.title}
        suggestedTitle={suggestedTitle}
        onTitleChange={user ? saved.updateTitle : undefined}
        saveStatus={saved.saveStatus}
        isDirty={saved.isDirty}
        saveError={saved.saveError}
        onDismissSaveError={() => saved.setSaveError(null)}
        onSave={user ? () => void handleSaveDocument() : undefined}
      />

      <SplitPane
        leftLabel="Agreement Details"
        rightLabel={selectedDocId ? "Live Preview" : "Templates"}
        left={
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-2.5 sm:px-6">
              <div
                role="group"
                aria-label="Drafting mode"
                className="inline-flex rounded-lg bg-slate-200/70 p-0.5"
              >
                {DRAFT_MODES.map(({ id, label, Icon }) => {
                  const active = leftMode === id;
                  const disabled = id === "form" && !selectedDocId;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      title={
                        disabled
                          ? "Select an agreement first to use the Manual Form"
                          : undefined
                      }
                      onClick={() => setLeftMode(id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        active
                          ? "bg-white text-brand-navy shadow-xs ring-1 ring-brand-blue/30"
                          : "text-brand-gray hover:text-brand-navy"
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 ${
                          active ? "text-brand-blue" : ""
                        }`}
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
              <span className="hidden text-xs text-brand-gray sm:inline">
                {leftMode === "chat"
                  ? selectedDocDef
                    ? `Chat to populate your ${selectedDocDef.shortName}`
                    : "Chat to pick and draft an agreement"
                  : "Edit fields directly"}
              </span>
            </div>

            {leftMode === "chat" || !selectedDocId ? (
              <MndaChat
                messages={messages}
                isSending={isSendingChat}
                chatError={chatError}
                resetKey={resetKey}
                documentName={selectedDocDef?.shortName ?? null}
                onDismissError={() => setChatError(null)}
                onSendMessage={handleSendChatMessage}
                onSelectSuggestedDocument={selectDocument}
              />
            ) : selectedDocId === "mutual-nda" ? (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <MndaForm
                  values={mndaValues}
                  errors={mndaErrors}
                  onChange={(next) => {
                    hasEditedRef.current = true;
                    saved.markDirty();
                    setMndaValues(next);
                  }}
                />
              </div>
            ) : selectedDocDef && genericValues ? (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <GenericDocumentForm
                  docDef={selectedDocDef}
                  values={genericValues}
                  errors={genericErrors}
                  onChange={(next) => {
                    hasEditedRef.current = true;
                    saved.markDirty();
                    setGenericValues(next);
                  }}
                />
              </div>
            ) : null}
          </div>
        }
        right={rightPane}
      />

      {user && isDrawerOpen && (
        <SavedDocumentsDrawer
          documents={saved.documents}
          activeDocId={saved.activeDocId}
          isLoading={saved.isLoadingList}
          error={saved.listError}
          openingId={saved.openingId}
          deletingId={saved.deletingId}
          onClose={() => setIsDrawerOpen(false)}
          onNewDocument={handleNewDocument}
          onOpenDocument={(id) => void handleOpenSavedDocument(id)}
          onDeleteDocument={(id) => void saved.remove(id)}
        />
      )}
    </div>
  );
}
