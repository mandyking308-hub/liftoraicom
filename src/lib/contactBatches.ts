/** Batch size limits individual requests, never the total list. No implicit retries. */
export async function processContactBatches<T>(
  rows: T[], size: number, save: (batch: T[]) => Promise<Record<string, number>>,
  progress: (processed: number, totals: Record<string, number>) => void,
) {
  if (!Number.isInteger(size) || size < 1) throw new Error("Invalid batch size");
  const totals: Record<string, number> = {};
  for (let offset = 0; offset < rows.length; offset += size) {
    const batch = rows.slice(offset, offset + size);
    const result = await save(batch);
    if (Number(result.remaining ?? 0) > 0) throw new Error("This batch was not fully processed. Refresh campaign records before continuing.");
    for (const [key, value] of Object.entries(result)) totals[key] = (totals[key] ?? 0) + (Number(value) || 0);
    progress(offset + batch.length, { ...totals });
  }
  return totals;
}

/** Uses the same filtered, ordered rows as the CRM list, rather than a capped IDs-only query. */
export async function collectContactIds(
  readPage: (offset: number, limit: number) => Promise<{ total: number; rows: { id: string }[] }>,
) {
  const ids = new Set<string>();
  let expected: number | undefined;
  for (let offset = 0; ; ) {
    const page = await readPage(offset, 500);
    if (expected !== undefined && page.total !== expected) throw new Error("The contact list changed. Please collect it again.");
    expected = page.total;
    if (!page.rows.length && offset < expected) throw new Error("Could not collect the complete contact list.");
    page.rows.forEach(row => ids.add(row.id));
    offset += page.rows.length;
    if (offset >= expected) break;
  }
  if (ids.size !== expected) throw new Error("Could not collect the complete contact list.");
  return [...ids];
}