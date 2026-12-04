import { KINDNESS_HABITS_FEED_URL, parseKindnessHabitsSummary, type KindnessHabitsSummary } from "./kindnessHabitsFeed.ts";

const OUTBOX_URL = "https://joinkindnesss.com/api/public/liftor-outbox";
export type OutboxResult = { status: number | null; error: string | null };

/** Only safe status codes are retained; provider bodies may contain private data. */
export async function pullKindnesssOutbox(token: string, request: typeof fetch = fetch): Promise<OutboxResult> {
  if (!token) return { status: null, error: "worker_token_not_configured" };
  try {
    const response = await request(OUTBOX_URL, {
      method: "POST", headers: { Authorization: `Bearer ${token}` }, redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    let body: unknown = null;
    try { body = await response.json(); } catch { /* Invalid responses cannot confirm delivery. */ }
    const data = body && typeof body === "object" ? body as Record<string, unknown> : null;
    if (!response.ok) return { status: response.status, error: response.status === 503 && data?.enabled === false
      ? "kindnesss_handoff_not_configured" : `outbox_http_${response.status}` };
    if (data?.enabled !== true) return { status: response.status, error: "outbox_not_enabled" };
    const counters = ["claimed", "delivered", "retried", "deadLettered"] as const;
    if (counters.some((key) => !Number.isSafeInteger(data[key]) || Number(data[key]) < 0)
      || (data.recordFailed !== undefined && (!Number.isSafeInteger(data.recordFailed) || Number(data.recordFailed) < 0))) {
      return { status: response.status, error: "invalid_outbox_response" };
    }
    if (Number(data.retried) > 0 || Number(data.deadLettered) > 0 || Number(data.recordFailed ?? 0) > 0
      || Number(data.delivered) !== Number(data.claimed)) {
      return { status: response.status, error: "outbox_delivery_incomplete" };
    }
    return { status: response.status, error: null };
  } catch { return { status: 0, error: "outbox_unavailable" }; }
}

export async function readKindnesssFeed(key: string, request: typeof fetch = fetch): Promise<{
  summary: KindnessHabitsSummary | null; error: string | null;
}> {
  if (!key) return { summary: null, error: "feed_key_not_configured" };
  try {
    const response = await request(KINDNESS_HABITS_FEED_URL, {
      headers: { "x-liftor-feed-key": key, Accept: "application/json" },
      redirect: "error", signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return { summary: null, error: response.status === 401 || response.status === 403 ? "feed_key_rejected" : "feed_unavailable" };
    const text = await response.text();
    if (text.length > 65536) return { summary: null, error: "invalid_feed_response" };
    const parsed = parseKindnessHabitsSummary(JSON.parse(text));
    return parsed.ok ? { summary: parsed.summary, error: null } : { summary: null, error: "invalid_feed_response" };
  } catch { return { summary: null, error: "feed_unavailable" }; }
}