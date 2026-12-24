"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Loader2,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { getDocumentDefinition } from "@/domain/documents/registry";
import type { DocumentTypeId } from "@/domain/documents/types";

export type SendMessageStatus = "sent" | "error" | "aborted";

export interface ChatUiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  updatedLabels?: string[];
  suggestedDocId?: DocumentTypeId;
}

interface MndaChatProps {
  messages: ChatUiMessage[];
  isSending: boolean;
  chatError: string | null;
  resetKey: number;
  documentName?: string | null;
  onDismissError: () => void;
  onSendMessage: (content: string) => Promise<SendMessageStatus>;
  onSelectSuggestedDocument?: (docId: DocumentTypeId) => void;
}

const MAX_MESSAGE_LENGTH = 4000;

export function MndaChat({
  messages,
  isSending,
  chatError,
  resetKey,
  documentName = "Mutual NDA",
  onDismissError,
  onSendMessage,
  onSelectSuggestedDocument,
}: MndaChatProps) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraft("");
  }, [resetKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages.length, isSending]);

  const submitDraft = async () => {
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft("");
    const result = await onSendMessage(trimmed);
    if (result === "error") {
      setDraft((current) => (current ? current : trimmed));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitDraft();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitDraft();
    }
  };

  const placeholder = documentName
    ? `Describe details for your ${documentName} (parties, dates, terms, governing law)...`
    : "Tell me what agreement you need (e.g. Mutual NDA, SaaS CSA, DPA, Pilot Agreement)...";

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div
        role="log"
        aria-label="AI drafting conversation"
        aria-live="polite"
        className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6"
      >
        {messages.map((message) => {
          const isUser = message.role === "user";
          const suggestedDef = message.suggestedDocId
            ? getDocumentDefinition(message.suggestedDocId)
            : null;

          return (
            <div
              key={message.id}
              className={`flex items-start gap-3 ${
                isUser ? "flex-row-reverse" : "flex-row"
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  isUser
                    ? "bg-brand-navy text-white"
                    : "bg-brand-blue/15 text-brand-blue"
                }`}
              >
                {isUser ? (
                  <User className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Bot className="h-4 w-4" aria-hidden="true" />
                )}
              </div>

              <div
                className={`flex max-w-[85%] flex-col space-y-2 ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? "bg-brand-navy text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  {message.content}
                </div>

                {message.updatedLabels && message.updatedLabels.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-gray">
                      <Sparkles
                        className="h-3 w-3 text-brand-yellow"
                        aria-hidden="true"
                      />
                      Updated:
                    </span>
                    {message.updatedLabels.map((label) => (
                      <span
                        key={label}
                        className="rounded-full bg-brand-yellow/15 px-2 py-0.5 text-[11px] font-medium text-brand-navy ring-1 ring-brand-yellow/40"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                )}

                {suggestedDef && onSelectSuggestedDocument && (
                  <button
                    type="button"
                    onClick={() => onSelectSuggestedDocument(suggestedDef.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand-blue/40 bg-brand-blue/10 px-3 py-1.5 text-xs font-medium text-brand-navy transition-colors hover:bg-brand-blue/20"
                  >
                    <span>Draft {suggestedDef.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-brand-blue" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-blue/15 text-brand-blue">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-brand-gray">
              <Loader2 className="h-4 w-4 animate-spin text-brand-blue" aria-hidden="true" />
              <span>
                {documentName
                  ? `Updating your ${documentName}...`
                  : "Thinking..."}
              </span>
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {chatError && (
        <div
          role="alert"
          className="mx-5 mb-2 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 sm:mx-6"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{chatError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss chat error"
            className="rounded p-0.5 hover:bg-red-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 sm:px-6"
      >
        <label htmlFor="mnda-chat-input" className="sr-only">
          Message the AI drafting assistant
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="mnda-chat-input"
            rows={2}
            maxLength={MAX_MESSAGE_LENGTH}
            value={draft}
            disabled={isSending}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="min-h-[44px] max-h-32 flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-brand-gray focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/25 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isSending || !draft.trim()}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-brand-purple px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-purple/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-brand-gray">
          Press Enter to send, Shift+Enter for a new line. AI drafts from Common Paper templates and does not provide legal advice.
        </p>
      </form>
    </div>
  );
}
