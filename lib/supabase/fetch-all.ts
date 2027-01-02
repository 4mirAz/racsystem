import type { PostgrestError } from "@supabase/supabase-js";

// PostgREST hadkan setiap permintaan kepada max-rows (Supabase default 1,000), jadi select tanpa had
// boleh terpotong tanpa ralat. Ambil berperingkat ikut id menaik (keyset): susunan tetap, tiada baris
// berulang atau tertinggal walaupun ada insert semasa membaca. Setiap table yang dibaca mesti ada lajur id.
export const FETCH_PAGE_SIZE = 1000;

type PageResult = { data: unknown; error: PostgrestError | null };

export async function fetchAllRows(
  fetchPage: (afterId: string | null, limit: number) => PromiseLike<PageResult>,
): Promise<{ data: unknown[]; error: PostgrestError | null }> {
  const rows: unknown[] = [];
  let afterId: string | null = null;
  for (;;) {
    const { data, error } = await fetchPage(afterId, FETCH_PAGE_SIZE);
    if (error) return { data: rows, error };
    const batch = Array.isArray(data) ? data : [];
    rows.push(...batch);
    if (batch.length < FETCH_PAGE_SIZE) return { data: rows, error: null };
    afterId = lastId(batch);
    if (afterId === null) return { data: rows, error: null };
  }
}

function lastId(batch: unknown[]): string | null {
  const last = batch[batch.length - 1];
  if (typeof last === "object" && last !== null && "id" in last && typeof last.id === "string") return last.id;
  return null;
}
