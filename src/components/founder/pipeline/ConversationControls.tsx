import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { STATUS_LABEL, STATUS_TONE, type ConversationStatus } from "@/lib/conversationStatus";

export function StatusBadge({ status }: { status: ConversationStatus }) {
  const tone = STATUS_TONE[status];
  const cls = tone === "grey" ? "bg-muted text-muted-foreground" : `bg-[hsl(var(--tone-${tone})/0.15)] text-[hsl(var(--tone-${tone}))]`;
  return <Badge variant="outline" className={`border-0 ${cls}`}>{STATUS_LABEL[status]}</Badge>;
}

export type ConversationSource = {
  businessId: string; contactId: string | null; sourceType: "campaign_reply" | "website_enquiry";
  sourceKey: string; sourceLabel: string; providerCampaignId?: string | null; cameInAt: string;
};

/** Close and Add to pipeline buttons, shared by both reply boxes. */
export function ConversationActions({ src, status, inPipeline, onChanged }: { src: ConversationSource; status: ConversationStatus; inPipeline: boolean; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const db = supabase as any;

  const close = async () => {
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await db.from("conversation_states").upsert({
      business_id: src.businessId, source_type: src.sourceType, source_key: src.sourceKey, contact_id: src.contactId,
      closed_at: new Date().toISOString(), closed_by: u.user?.id ?? null, updated_at: new Date().toISOString(),
    }, { onConflict: "source_type,source_key" });
    setBusy(false);
    if (error) toast.error("Couldn't close this conversation."); else { toast.success("Closed"); onChanged(); }
  };

  const addToPipeline = async () => {
    if (!src.contactId) return;
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const followUp = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const { error } = await db.from("sales_pipeline_deals").insert({
      business_id: src.businessId, contact_id: src.contactId, source_type: src.sourceType, source_key: src.sourceKey,
      source_label: src.sourceLabel, provider_campaign_id: src.providerCampaignId ?? null, came_in_at: src.cameInAt,
      stage: "interested", follow_up_on: followUp, created_by: u.user?.id ?? null,
    });
    setBusy(false);
    if (error?.code === "23505") { toast.info("Already in the pipeline."); onChanged(); }
    else if (error) toast.error("Couldn't add to the pipeline.");
    else { toast.success("Added to pipeline · follow up in 3 days"); onChanged(); }
  };

  return (
    <>
      {inPipeline ? <Badge variant="secondary">In pipeline</Badge> : (
        <Button size="sm" variant="outline" disabled={busy || !src.contactId} onClick={addToPipeline}>Add to pipeline</Button>
      )}
      {status !== "closed" && <Button size="sm" variant="ghost" disabled={busy} onClick={close}>Close</Button>}
    </>
  );
}
