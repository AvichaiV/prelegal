import { DOCUMENT_MAP } from "@/domain/documents/registry";
import type {
  DocumentTypeId,
  GenericDocumentUpdates,
  GenericDocumentValues,
} from "@/domain/documents/types";
import type { MndaFieldUpdates } from "@/domain/mnda/merge";
import type { MndaFormValues } from "@/domain/mnda/types";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatApiResponse {
  assistant_message: string;
  document_type: DocumentTypeId | null;
  suggested_document_type: DocumentTypeId | null;
  updates: MndaFieldUpdates | GenericDocumentUpdates;
}

function extractErrorDetail(detail: unknown): string | null {
  if (typeof detail === "string" && detail.trim()) {
    return detail.trim();
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) =>
        item &&
        typeof item === "object" &&
        "msg" in item &&
        typeof item.msg === "string"
          ? item.msg
          : null
      )
      .filter((msg): msg is string => Boolean(msg));
    if (messages.length > 0) {
      return messages.join("; ");
    }
  }
  return null;
}

function parseDocumentTypeId(value: unknown): DocumentTypeId | null {
  if (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(DOCUMENT_MAP, value)
  ) {
    return value as DocumentTypeId;
  }
  return null;
}

export async function sendChatMessage(
  messages: ChatTurn[],
  documentType: DocumentTypeId | null,
  currentValues: MndaFormValues | GenericDocumentValues | Record<string, never>,
  signal?: AbortSignal
): Promise<ChatApiResponse> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages,
      document_type: documentType,
      current_values: currentValues,
    }),
    signal,
  });

  if (!response.ok) {
    let detail = `Chat request failed (${response.status})`;
    try {
      const data = (await response.json()) as { detail?: unknown };
      const parsed = extractErrorDetail(data.detail);
      if (parsed) {
        detail = parsed;
      }
    } catch {
      // Fall back to status-based message
    }
    throw new Error(detail);
  }

  const data = (await response.json()) as {
    assistant_message?: unknown;
    document_type?: unknown;
    suggested_document_type?: unknown;
    updates?: unknown;
  };
  return {
    assistant_message:
      typeof data.assistant_message === "string" ? data.assistant_message : "",
    document_type: parseDocumentTypeId(data.document_type),
    suggested_document_type: parseDocumentTypeId(data.suggested_document_type),
    updates:
      data.updates &&
      typeof data.updates === "object" &&
      !Array.isArray(data.updates)
        ? (data.updates as MndaFieldUpdates | GenericDocumentUpdates)
        : {},
  };
}
