import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { pullKindnesssOutbox } from "../../../supabase/functions/_shared/kindnesssPull";

const reply = (body: unknown, status = 200) => vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));
// jsdom lacks Deno's AbortSignal.timeout; the injected request never waits.
beforeAll(() => vi.stubGlobal("AbortSignal", { timeout: () => new AbortController().signal }));
afterAll(() => vi.unstubAllGlobals());
describe("website enquiry transfer truth", () => {
  it("reports disabled Kindnesss configuration instead of success", async () => {
    expect(await pullKindnesssOutbox("offline-fixture", reply({ enabled: false }, 503))).toEqual({ status: 503, error: "kindnesss_handoff_not_configured" });
  });
  it("does not call the source without a worker token", async () => {
    const request = reply({});
    expect(await pullKindnesssOutbox("", request)).toEqual({ status: null, error: "worker_token_not_configured" });
    expect(request).not.toHaveBeenCalled();
  });
  it("does not mistake a successful HTTP response with failed deliveries for recovery", async () => {
    expect((await pullKindnesssOutbox("offline-fixture", reply({ enabled: true, claimed: 6, delivered: 5, retried: 1, deadLettered: 0 }))).error).toBe("outbox_delivery_incomplete");
  });
  it("confirms all six deliveries only when every claimed event succeeded", async () => {
    expect(await pullKindnesssOutbox("offline-fixture", reply({ enabled: true, claimed: 6, delivered: 6, retried: 0, deadLettered: 0 }))).toEqual({ status: 200, error: null });
  });
  it("fails closed on missing delivery counters", async () => {
    expect((await pullKindnesssOutbox("offline-fixture", reply({ enabled: true }))).error).toBe("invalid_outbox_response");
  });
  it("keeps failed outcome recording visible", async () => {
    expect((await pullKindnesssOutbox("offline-fixture", reply({ enabled: true, claimed: 1, delivered: 1, retried: 0, deadLettered: 0, recordFailed: 1 }))).error).toBe("outbox_delivery_incomplete");
  });
  it("never follows redirects or exposes private provider responses", async () => {
    const request = reply({ error: "private provider details" }, 401);
    expect(await pullKindnesssOutbox("offline-fixture", request)).toEqual({ status: 401, error: "outbox_http_401" });
    expect(request.mock.calls[0]?.[1]).toMatchObject({ method: "POST", redirect: "error" });
  });
});