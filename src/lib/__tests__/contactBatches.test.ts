import { describe, expect, it, vi } from "vitest";
import { collectContactIds, processContactBatches } from "../contactBatches";
import { prepareRows } from "../spreadsheetImport";

describe("complete contact lists", () => {
  it("processes every contact beyond the former 2,000 and 5,000 limits", async () => {
    const rows = Array.from({ length: 6107 }, (_, i) => i);
    const seen: number[] = [];
    const progress = vi.fn();
    const result = await processContactBatches(rows, 200, async batch => {
      expect(batch.length).toBeLessThanOrEqual(200);
      seen.push(...batch);
      return { pushed: batch.length };
    }, progress);
    expect(seen).toEqual(rows);
    expect(result.pushed).toBe(6107);
    expect(progress).toHaveBeenLastCalledWith(6107, { pushed: 6107 });
  });
  it("collects all 8,636 CRM contacts even when the server caps each page at 200", async () => {
    const rows = Array.from({ length: 8636 }, (_, i) => ({ id: String(i) }));
    const ids = await collectContactIds(async offset => ({ total: rows.length, rows: rows.slice(offset, offset + 200) }));
    expect(ids).toHaveLength(8636);
    expect(ids[8635]).toBe("8635");
  });
  it("retains 50,001 upload rows rather than rejecting the entire file", () => {
    const grid = [["Email"], ...Array.from({ length: 50001 }, (_, i) => [`person${i}@example.invalid`])];
    const result = prepareRows(grid, { email: 0 }, { requireEmail: true });
    expect(result.rows).toHaveLength(50001);
    expect(result.rows[50000].email).toBe("person50000@example.invalid");
  });
  it("stops on a failed batch, preserves confirmed progress and never retries", async () => {
    const save = vi.fn().mockResolvedValueOnce({ pushed: 200 }).mockRejectedValueOnce(new Error("provider failure"));
    const progress = vi.fn();
    await expect(processContactBatches(Array.from({ length: 601 }, (_, i) => i), 200, save, progress)).rejects.toThrow("provider failure");
    expect(save).toHaveBeenCalledTimes(2);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(progress).toHaveBeenLastCalledWith(200, { pushed: 200 });
  });
  it("does not report success when a request leaves contacts unprocessed", async () => {
    const progress = vi.fn();
    await expect(processContactBatches([1, 2], 200, async () => ({ pushed: 1, remaining: 1 }), progress)).rejects.toThrow("not fully processed");
    expect(progress).not.toHaveBeenCalled();
  });
  it("rejects incomplete or changing CRM selection instead of silently truncating it", async () => {
    await expect(collectContactIds(async () => ({ total: 2, rows: [] }))).rejects.toThrow("complete contact list");
    const page = vi.fn().mockResolvedValueOnce({ total: 2, rows: [{ id: "a" }] }).mockResolvedValueOnce({ total: 3, rows: [{ id: "b" }] });
    await expect(collectContactIds(page)).rejects.toThrow("list changed");
  });
});