// The single place the frontend talks to the backend. Every request goes through apiGet/apiSend
// so error handling, the /api prefix and (later) auth cookies are handled the same way.

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError(0, "Cannot reach the MyWay server.");
  }
  if (!response.ok) {
    throw new ApiError(response.status, `Request failed (${response.status}).`);
  }
  return (await response.json()) as T;
}
