import { DOCUMENT_MAP } from "@/domain/documents/registry";
import type {
  DocumentTypeId,
  GenericDocumentUpdates,
  GenericDocumentValues,
} from "@/domain/documents/types";
import type { MndaFieldUpdates } from "@/domain/mnda/merge";
import type { MndaFormValues } from "@/domain/mnda/types";
import { requestJson } from "@/services/api";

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
  const data = await requestJson<{
    assistant_message?: unknown;
    document_type?: unknown;
    suggested_document_type?: unknown;
    updates?: unknown;
  }>(
    "/api/chat",
    {
      method: "POST",
      body: JSON.stringify({
        messages,
        document_type: documentType,
        current_values: currentValues,
      }),
      signal,
    },
    "Chat request failed"
  );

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
