import type { DocumentTypeId } from "@/domain/documents/types";
import { requestJson, requestVoid } from "@/services/api";
import type { ChatTurn } from "@/services/chat/chatClient";

export interface SavedDocumentSummary {
  id: number;
  document_type: DocumentTypeId;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface SavedDocumentDetail extends SavedDocumentSummary {
  values: Record<string, unknown>;
  messages: ChatTurn[];
}

export interface SaveDocumentInput {
  document_type: DocumentTypeId;
  title: string;
  values: object;
  messages: ChatTurn[];
}

export async function listDocuments(
  signal?: AbortSignal
): Promise<SavedDocumentSummary[]> {
  return requestJson<SavedDocumentSummary[]>(
    "/api/documents",
    { method: "GET", signal },
    "Could not load saved documents"
  );
}

export async function getDocument(
  id: number,
  signal?: AbortSignal
): Promise<SavedDocumentDetail> {
  return requestJson<SavedDocumentDetail>(
    `/api/documents/${id}`,
    { method: "GET", signal },
    "Could not load document"
  );
}

export async function createDocument(
  payload: SaveDocumentInput
): Promise<SavedDocumentDetail> {
  return requestJson<SavedDocumentDetail>(
    "/api/documents",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    "Could not save document"
  );
}

export async function updateDocument(
  id: number,
  payload: SaveDocumentInput
): Promise<SavedDocumentDetail> {
  return requestJson<SavedDocumentDetail>(
    `/api/documents/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
    "Could not update document"
  );
}

export async function deleteDocument(id: number): Promise<void> {
  await requestVoid(
    `/api/documents/${id}`,
    { method: "DELETE" },
    "Could not delete document"
  );
}
