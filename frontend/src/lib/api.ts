export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: unknown;
  errors?: unknown;
  message?: string;
  meta?: Pagination;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type SearchParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export async function api<T>(
  path: string,
  options: {
    method?: "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    params?: SearchParams;
    signal?: AbortSignal;
  } = {},
): Promise<{ data: T; meta?: Pagination; message?: string }> {
  const url = new URL(`/api/v1${path}`, window.location.origin);
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value != null && value !== "") url.searchParams.set(key, String(value));
  }
  const response = await fetch(url, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    signal: options.signal,
    headers:
      options.body === undefined
        ? undefined
        : { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });


  const payload = (await response
    .json()
    .catch(() => null)) as ApiEnvelope<T> | null;

    
  if (!response.ok || !payload?.success || payload.data === undefined) {
    throw new ApiError(
      response.status,
      payload?.message ?? "The asset management service is unavailable.",
      payload?.error ?? payload?.errors,
    );
  }
  return { data: payload.data, meta: payload.meta, message: payload.message };
}

export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Try again.";
}
