"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MessageSquare, SlidersHorizontal } from "lucide-react";
import { composeMndaDocument } from "@/domain/mnda/composer";
import {
  applyMndaUpdates,
  describeMndaUpdates,
  type MndaFieldUpdates,
} from "@/domain/mnda/merge";
import {
  createDefaultMndaValues,
  validateMndaValues,
  type MndaFormValues,
  type ParsedStandardTerms,
} from "@/domain/mnda/types";
import { sendChatMessage, type ChatTurn } from "@/services/chat/chatClient";
import { downloadMndaMarkdown } from "@/services/export/markdownExporter";
import { downloadMndaPdf } from "@/services/export/pdfExporter";
import { buildExportFilenameBase } from "@/services/export/types";
import { SplitPane } from "@/components/ui/SplitPane";
import { ExportToolbar } from "./ExportToolbar";
import {
  MndaChat,
  type ChatUiMessage,
  type SendMessageStatus,
} from "./MndaChat";
import { MndaForm } from "./MndaForm";
import { MndaPreview } from "./MndaPreview";

interface MndaWorkspaceProps {
  standardTerms: ParsedStandardTerms;
}

const MAX_HISTORY_MESSAGES = 50;

const WELCOME_MESSAGE: ChatUiMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I can help you draft your Mutual NDA. Tell me about the two companies involved, the purpose of the agreement, or your preferred terms and governing law, and I will populate the document live as we chat.",
};

const DRAFT_MODES = [
  { id: "chat" as const, label: "AI Chat", Icon: MessageSquare },
  { id: "form" as const, label: "Manual Form", Icon: SlidersHorizontal },
];

function getLocalIsoDate(): string {
  return new Intl.DateTimeFormat("en-CA").format(new Date());
}

export function MndaWorkspace({ standardTerms }: MndaWorkspaceProps) {
  const [values, setValues] = useState<MndaFormValues>(() =>
    createDefaultMndaValues("")
  );
  const [leftMode, setLeftMode] = useState<"chat" | "form">("chat");
  const [messages, setMessages] = useState<ChatUiMessage[]>([WELCOME_MESSAGE]);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const hasEditedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const messageCounterRef = useRef(0);

  const nextMessageId = (role: "user" | "assistant"): string => {
    messageCounterRef.current += 1;
    return `${role}-${messageCounterRef.current}`;
  };

  useEffect(() => {
    const today = getLocalIsoDate();
    if (!hasEditedRef.current) {
      setValues((prev) =>
        prev.effectiveDate ? prev : createDefaultMndaValues(today)
      );
    }
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const errors = useMemo(() => validateMndaValues(values), [values]);
  const missingCount = Object.keys(errors).length;

  const composedDoc = useMemo(
    () => composeMndaDocument(values, standardTerms),
    [values, standardTerms]
  );

  const handleChange = (next: MndaFormValues) => {
    hasEditedRef.current = true;
    setValues(next);
  };

  const handleSendChatMessage = async (
    content: string
  ): Promise<SendMessageStatus> => {
    if (abortControllerRef.current) {
      return "aborted";
    }

    setChatError(null);
    const userMessage: ChatUiMessage = {
      id: nextMessageId("user"),
      role: "user",
      content,
    };

    const nextHistory: ChatTurn[] = [
      ...messages
        .filter((msg) => msg.id !== WELCOME_MESSAGE.id)
        .map((msg) => ({ role: msg.role, content: msg.content })),
      { role: "user" as const, content },
    ].slice(-MAX_HISTORY_MESSAGES);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setMessages((prev) => [...prev, userMessage]);
    setIsSendingChat(true);

    try {
      const reply = await sendChatMessage(
        nextHistory,
        "mutual-nda",
        values,
        controller.signal
      );
      const mndaUpdates = reply.updates as MndaFieldUpdates;
      const updatedLabels = describeMndaUpdates(mndaUpdates);

      hasEditedRef.current = true;
      setValues((prev) => applyMndaUpdates(prev, mndaUpdates));
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId("assistant"),
          role: "assistant",
          content: reply.assistant_message,
          updatedLabels,
        },
      ]);
      return "sent";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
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
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsSendingChat(false);
      }
    }
  };

  const handleDownloadMarkdown = () => {
    setExportError(null);
    try {
      const filenameBase = buildExportFilenameBase(values);
      downloadMndaMarkdown(composedDoc, filenameBase);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? `Could not download Markdown: ${error.message}`
          : "Could not download Markdown file."
      );
    }
  };

  const handleDownloadPdf = async () => {
    setExportError(null);
    setIsExportingPdf(true);
    try {
      const filenameBase = buildExportFilenameBase(values);
      await downloadMndaPdf(composedDoc, filenameBase);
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
      hasEditedRef.current &&
      typeof window !== "undefined" &&
      !window.confirm("Reset all Mutual NDA fields and chat back to defaults?")
    ) {
      return;
    }
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    hasEditedRef.current = false;
    setIsSendingChat(false);
    setChatError(null);
    setExportError(null);
    setMessages([WELCOME_MESSAGE]);
    setResetKey((prev) => prev + 1);
    setValues(createDefaultMndaValues(getLocalIsoDate()));
  };

  return (
    <div className="flex min-h-screen flex-col lg:h-screen print:block print:h-auto">
      <ExportToolbar
        isExportingPdf={isExportingPdf}
        missingCount={missingCount}
        exportError={exportError}
        onDismissError={() => setExportError(null)}
        onDownloadMarkdown={handleDownloadMarkdown}
        onDownloadPdf={handleDownloadPdf}
        onReset={handleReset}
      />

      <SplitPane
        leftLabel="Agreement Details"
        rightLabel="Live Preview"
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
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLeftMode(id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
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
                  ? "Chat to populate your NDA"
                  : "Edit fields directly"}
              </span>
            </div>

            {leftMode === "chat" ? (
              <MndaChat
                messages={messages}
                isSending={isSendingChat}
                chatError={chatError}
                resetKey={resetKey}
                onDismissError={() => setChatError(null)}
                onSendMessage={handleSendChatMessage}
              />
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <MndaForm
                  values={values}
                  errors={errors}
                  onChange={handleChange}
                />
              </div>
            )}
          </div>
        }
        right={<MndaPreview document={composedDoc} />}
      />
    </div>
  );
}
