import { api } from "@/lib/api";

export async function loadRecords<T>(
  endpoint: string,
  signal: AbortSignal | undefined,
  params?: Record<string, string | boolean>,
) {
  const records: T[] = [];
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    const result = await api<T[]>(endpoint, {
      signal,
      params: { ...params, page, limit: 100 },
    });
    pages = result.meta?.totalPages ?? 1;
    records.push(...result.data);
  }
  return records;
}
