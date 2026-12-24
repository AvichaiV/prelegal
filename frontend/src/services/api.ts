export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function extractApiErrorDetail(detail: unknown): string | null {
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

async function parseErrorResponse(
  response: Response,
  fallbackPrefix: string
): Promise<ApiError> {
  let message = `${fallbackPrefix} (${response.status})`;
  try {
    const data = (await response.json()) as { detail?: unknown };
    const parsed = extractApiErrorDetail(data.detail);
    if (parsed) {
      message = parsed;
    }
  } catch {
    // Keep status-based fallback message
  }
  return new ApiError(response.status, message);
}

async function request(
  url: string,
  init: RequestInit,
  fallbackPrefix: string
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    credentials: "same-origin",
    ...init,
    headers,
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, fallbackPrefix);
  }
  return response;
}

export async function requestJson<T>(
  url: string,
  init: RequestInit = {},
  fallbackPrefix = "Request failed"
): Promise<T> {
  const response = await request(url, init, fallbackPrefix);
  return (await response.json()) as T;
}

export async function requestVoid(
  url: string,
  init: RequestInit = {},
  fallbackPrefix = "Request failed"
): Promise<void> {
  await request(url, init, fallbackPrefix);
}
