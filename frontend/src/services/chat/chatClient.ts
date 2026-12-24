import type { MndaFieldUpdates } from "@/domain/mnda/merge";
import type { MndaFormValues } from "@/domain/mnda/types";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatApiResponse {
  assistant_message: string;
  updates: MndaFieldUpdates;
}

function extractErrorDetail(detail: unknown): string | null {
  if (typeof detail === "string" && detail.trim()) {
    return detail.trim();
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item && typeof item.msg === "string"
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

export async function sendChatMessage(
  messages: ChatTurn[],
  currentValues: MndaFormValues,
  signal?: AbortSignal
): Promise<ChatApiResponse> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages,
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
    updates?: unknown;
  };
  return {
    assistant_message:
      typeof data.assistant_message === "string" ? data.assistant_message : "",
    updates:
      data.updates && typeof data.updates === "object" && !Array.isArray(data.updates)
        ? (data.updates as MndaFieldUpdates)
        : {},
  };
}
