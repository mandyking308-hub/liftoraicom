import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import WebsiteEnquiryConversation from "./WebsiteEnquiryConversation";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Globe, RefreshCw } from "lucide-react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { conversationStatus, byStatusPriority, type ConversationStatus } from "@/lib/conversationStatus";
import { StatusBadge, ConversationActions } from "@/components/founder/pipeline/ConversationControls";

type Enquiry = {
  id: string; business_id: string; contact_id: string | null; contact_name: string | null; contact_email: string;
  organisation_name: string | null; role_title: string | null; country: string | null; enquiry_type: string | null; occurred_at: string; message: string | null;
};

/** Website enquiries for every business, answered from one shared mailbox. */
export default function WebsiteEnquiriesPanel({ businessNames }: { businessNames: Record<string, string> }) {
  const qc = useQueryClient();
  const [openEnquiry, setOpenEnquiry] = useState<Enquiry | null>(null);
  const q = useQuery({
    queryKey: ["website-enquiries"],
    queryFn: async () => {
      const [{ data: rows, error }, { data: settings, error: settingsError }, { data: snapshot, error: snapshotError }] = await Promise.all([
        (supabase as any).from("kindnesss_commercial_enquiries")
          .select("id,business_id,contact_id,contact_name,contact_email,organisation_name,role_title,country,enquiry_type,occurred_at,message")
          .order("occurred_at", { ascending: false }).limit(200),
        (supabase as any).from("website_enquiry_settings").select("reply_mailbox_email,sending_enabled").eq("id", 1).maybeSingle(),
        supabase.from("kindnesss_summary_snapshots").select("summary,status,error_code,outbox_status,fetched_at")
          .eq("business_id", "640de582-a112-4d16-a221-03c27f00c6ec").order("fetched_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (error) throw error;
      if (settingsError) throw settingsError;
      if (snapshotError) throw snapshotError;
      const ids = (rows ?? []).map((r: Enquiry) => r.id);
      const [msgs, states, deals] = ids.length ? await Promise.all([
        (supabase as any).from("website_enquiry_messages").select("enquiry_row_id,status,direction,sent_at").in("enquiry_row_id", ids),
        (supabase as any).from("conversation_states").select("source_key,closed_at").eq("source_type", "website_enquiry").in("source_key", ids),
        (supabase as any).from("sales_pipeline_deals").select("contact_id,business_id,stage").in("stage", ["interested", "proposal_sent"]),
      ]) : [{ data: [] }, { data: [] }, { data: [] }];
      if (msgs.error || states.error || deals.error) throw msgs.error ?? states.error ?? deals.error;
      const closed = new Set((states.data ?? []).filter((x: any) => x.closed_at).map((x: any) => x.source_key));
      const openDeals = new Set((deals.data ?? []).map((x: any) => `${x.business_id}:${x.contact_id}`));
      const withStatus = (rows ?? []).map((r: Enquiry) => ({
        ...r,
        status: conversationStatus({
          closed: closed.has(r.id), lastInboundAt: r.occurred_at,
          outbound: (msgs.data ?? []).filter((m: any) => m.enquiry_row_id === r.id && m.direction !== "inbound").map((m: any) => ({ status: m.status, at: m.sent_at })),
        }) as ConversationStatus,
        inPipeline: !!r.contact_id && openDeals.has(`${r.business_id}:${r.contact_id}`),
      })).sort((a: any, b: any) => byStatusPriority(a.status, b.status));
      return { rows: withStatus as (Enquiry & { status: ConversationStatus; inPipeline: boolean })[], settings, snapshot };
    },
  });

  const sync = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("kindnesss-scheduled-pull", { body: {} });
      if (error) {
        if (error instanceof FunctionsHttpError) {
          const response = await error.context.json().catch(() => null);
          if (response?.error === "kindnesss_handoff_not_configured") {
            throw new Error("Kindnesss has not enabled or completed its enquiry transfer settings. Enquiries remain on Kindnesss.");
          }
          if (response?.error === "outbox_delivery_incomplete") throw new Error("Some enquiries could not be transferred. They need review on Kindnesss.");
        }
        throw new Error("Enquiry transfer failed. No recovery has been confirmed.");
      }
      if (!data?.ok) throw new Error("Enquiry transfer has not been confirmed.");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["website-enquiries"] }),
  });

  const unlinked = q.data?.rows.some((r) => !r.contact_id);
  useEffect(() => {
    if (!unlinked) return;
    (supabase as any).rpc("crm_link_website_enquiries").then(({ error }: any) => {
      if (!error) qc.invalidateQueries({ queryKey: ["website-enquiries"] });
    });
  }, [unlinked, qc]);

  const counts = (q.data?.rows ?? []).reduce<Record<string, number>>((a, r) => { a[r.business_id] = (a[r.business_id] ?? 0) + 1; return a; }, {});
  const snapshot = q.data?.snapshot;
  const summary = snapshot?.summary as { open_enquiries?: unknown } | null | undefined;
  const openCount = typeof summary?.open_enquiries === "number" && Number.isSafeInteger(summary.open_enquiries) && summary.open_enquiries >= 0
    ? summary.open_enquiries : null;
  const transferFailed = !!snapshot && (snapshot.status === "failed" || snapshot.outbox_status === null || snapshot.outbox_status < 200 || snapshot.outbox_status >= 300);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-lg"><Globe className="h-5 w-5 text-primary" />Website enquiries</CardTitle>
          <Button variant="outline" size="sm" disabled={sync.isPending} onClick={() => sync.mutate()}>
            <RefreshCw className={`mr-2 h-4 w-4 ${sync.isPending ? "motion-safe:animate-spin" : ""}`} />
            {sync.isPending ? "Checking…" : "Check enquiries"}
          </Button>
        </div>
        {q.data?.settings && (
          <p className="text-sm text-muted-foreground">
            Reserved reply mailbox: <span className="font-medium text-foreground break-all">{q.data.settings.reply_mailbox_email}</span>
            {" · "}{q.data.settings.sending_enabled ? <span className="text-primary">Sending on</span> : <span>Sending off</span>}
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {snapshot && <div className="space-y-1 text-sm">
          {openCount !== null && <p><span className="font-semibold">Kindnesss: {openCount} open enquiries</span>{" · "}{counts["640de582-a112-4d16-a221-03c27f00c6ec"] ?? 0} received in Liftor</p>}
          <p className="text-xs text-muted-foreground">Last checked: {new Date(snapshot.fetched_at).toLocaleString("en-GB")}</p>
          {transferFailed && <p role="alert" className="text-destructive">Enquiry transfer is failing. The website count does not mean the enquiries have arrived here.</p>}
        </div>}
        {sync.isError && <p role="alert" className="text-sm text-destructive">{sync.error.message}</p>}
        {sync.isSuccess && <p role="status" className="text-sm text-muted-foreground">Transfer check completed; received enquiries are listed below.</p>}
        {q.isLoading ? "Loading…" : q.isError ? <p className="text-sm text-destructive">Couldn't load website enquiries.</p> : (
          <>
            {Object.keys(counts).length > 0 && (
              <div className="flex flex-wrap gap-2">{Object.entries(counts).map(([b, n]) => (
                <Badge key={b} variant="secondary">{businessNames[b] ?? "Business"}: {n}</Badge>))}</div>
            )}
            {(q.data?.rows ?? []).some((r) => r.status === "needs_reply") && (
              <p className="tone-rose text-sm font-semibold text-[hsl(var(--tone))]">{(q.data?.rows ?? []).filter((r) => r.status === "needs_reply").length} need reply</p>
            )}
            {(q.data?.rows ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No website enquiries received in Liftor.</p> : (
              <ul className="divide-y divide-border text-sm">{(q.data?.rows ?? []).map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <div className="min-w-0 flex-1 basis-60 break-words">
                    {r.contact_id ? (
                      <Button asChild variant="link" className="h-auto whitespace-normal p-0 text-left font-semibold">
                        <Link to={`/founder/crm/contacts/${r.contact_id}`} state={{ from: "email-outreach" }}>{r.contact_name || r.contact_email}</Link>
                      </Button>
                    ) : <span className="font-semibold">{r.contact_name || r.contact_email}</span>}
                    <div className="text-xs text-muted-foreground">{r.contact_email}</div>
                    {r.message && <p className="mt-1 line-clamp-2 text-xs">{r.message}</p>}
                    <div className="text-xs text-muted-foreground">
                      {[businessNames[r.business_id], r.organisation_name, r.role_title, r.country, r.enquiry_type].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={r.status} />
                    <span className="text-muted-foreground">{new Date(r.occurred_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                    <Button size="sm" variant="outline" onClick={() => setOpenEnquiry(r)}>Open conversation</Button>
                    <ConversationActions status={r.status} inPipeline={r.inPipeline} onChanged={() => qc.invalidateQueries({ queryKey: ["website-enquiries"] })}
                      src={{ businessId: r.business_id, contactId: r.contact_id, sourceType: "website_enquiry", sourceKey: r.id, sourceLabel: "Website enquiry", cameInAt: r.occurred_at }} />
                  </div>
                </li>))}</ul>
            )}
          </>
        )}
      </CardContent>
      <WebsiteEnquiryConversation enquiry={openEnquiry} mailbox={q.data?.settings?.reply_mailbox_email} sendingEnabled={!!q.data?.settings?.sending_enabled} onClose={() => { setOpenEnquiry(null); qc.invalidateQueries({ queryKey: ["website-enquiries"] }); }} />
    </Card>
  );
}
