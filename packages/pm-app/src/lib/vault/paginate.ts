// Local copy of the Vault module's pagination helper (apps/desktop/src/modules/
// vault/data/paginate.ts). Duplicated rather than imported because pm-app is a
// shared package and must not depend on the desktop app. PostgREST caps
// responses at ~1000 rows, so any query that can exceed that must page via
// .range(). The PDM vault holds thousands of files.

const PAGE = 1000;
const MAX_ITERATIONS = 10_000;
const MAX_ROWS = 5_000_000;

export async function fetchAllRows<T>(
  buildQuery: () => any,
): Promise<{ rows: T[]; error: Error | null }> {
  const out: T[] = [];
  let pageSize = PAGE;
  let from = 0;
  for (let iter = 0; ; iter++) {
    if (iter >= MAX_ITERATIONS || out.length > MAX_ROWS) {
      throw new Error(
        `fetchAllRows: pagination runaway guard tripped (iterations=${iter}, rows=${out.length}).`,
      );
    }
    const to = from + pageSize - 1;
    const { data, error } = await buildQuery().range(from, to);
    if (error) {
      return { rows: out, error: new Error(error.message ?? String(error)) };
    }
    const page = (data ?? []) as T[];
    out.push(...page);
    if (iter === 0 && page.length === 0) break;
    if (page.length > pageSize || iter === 0) pageSize = page.length;
    if (page.length < pageSize) break;
    from += page.length;
  }
  return { rows: out, error: null };
}
