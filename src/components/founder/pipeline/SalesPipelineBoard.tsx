import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PIPELINE_STAGES, isFollowUpDue, type PipelineStage } from "@/lib/conversationStatus";

type Deal = {
  id: string; business_id: string; contact_id: string; source_type: string; source_label: string; came_in_at: string;
  stage: PipelineStage; follow_up_on: string | null; notes: string;
};

const db = supabase as any;

/** Sales deals from campaign replies and website enquiries, across every business. */
export default function SalesPipelineBoard() {
  const qc = useQueryClient();
  const [business, setBusiness] = useState("all");
  const q = useQuery({
    queryKey: ["sales-pipeline"],
    queryFn: async () => {
      const { data: deals, error } = await db.from("sales_pipeline_deals").select("*").order("came_in_at", { ascending: false }).limit(1000);
      if (error) throw error;
      const contactIds = [...new Set((deals ?? []).map((d: Deal) => d.contact_id))];
      const businessIds = [...new Set((deals ?? []).map((d: Deal) => d.business_id))];
      const [c, b] = await Promise.all([
        contactIds.length ? supabase.from("contacts").select("id,name,first_name,last_name,email").in("id", contactIds as string[]) : { data: [], error: null },
        businessIds.length ? supabase.from("businesses").select("id,name").in("id", businessIds as string[]) : { data: [], error: null },
      ]);
      if (c.error || b.error) throw c.error ?? b.error;
      return {
        deals: (deals ?? []) as Deal[],
        contacts: new Map((c.data ?? []).map((x: any) => [x.id, x.name || [x.first_name, x.last_name].filter(Boolean).join(" ") || x.email])),
        businesses: new Map((b.data ?? []).map((x: any) => [x.id, x.name])),
      };
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Deal> }) => {
      const { error } = await db.from("sales_pipeline_deals").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onError: () => toast.error("Couldn't update the deal."),
    onSettled: () => qc.invalidateQueries({ queryKey: ["sales-pipeline"] }),
  });

  const deals = (q.data?.deals ?? []).filter((d) => business === "all" || d.business_id === business);
  const due = deals.filter((d) => isFollowUpDue(d));

  return (
    <Card className="mb-8">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="text-lg">Sales pipeline</CardTitle>
          <p className="text-sm text-muted-foreground">Conversations you added from Latest replies and Website enquiries.</p>
        </div>
        <Select value={business} onValueChange={setBusiness}>
          <SelectTrigger className="w-48" aria-label="Business"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All businesses</SelectItem>
            {[...(q.data?.businesses ?? new Map()).entries()].map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {q.isLoading ? "Loading…" : q.isError ? <p className="text-sm text-destructive">Couldn't load the pipeline.</p> : (
          <>
            {due.length > 0 && <p className="mb-3 text-sm font-semibold text-[hsl(var(--tone-red))]">Chase today: {due.length}</p>}
            <div className="flex gap-4 overflow-x-auto pb-2">
              {PIPELINE_STAGES.map((stage) => {
                const list = deals.filter((d) => d.stage === stage.value);
                return (
                  <div key={stage.value} className="min-w-[260px] flex-1">
                    <h3 className="mb-2 text-sm font-semibold">{stage.label} <span className="text-muted-foreground">({list.length})</span></h3>
                    <div className="space-y-2">
                      {list.map((d) => (
                        <div key={d.id} className={`space-y-2 rounded-lg border p-3 text-sm ${isFollowUpDue(d) ? "border-[hsl(var(--tone-red))]" : "border-border"}`}>
                          <Link to={`/founder/crm/contacts/${d.contact_id}`} className="font-semibold hover:underline">{q.data?.contacts.get(d.contact_id) ?? "Contact"}</Link>
                          <div className="text-xs text-muted-foreground">
                            {q.data?.businesses.get(d.business_id) ?? "Business"} · {d.source_label || (d.source_type === "website_enquiry" ? "Website enquiry" : "Campaign")}
                            {" · came in "}{new Date(d.came_in_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                          </div>
                          <Select value={d.stage} onValueChange={(v) => update.mutate({ id: d.id, patch: { stage: v as PipelineStage } })}>
                            <SelectTrigger className="h-8" aria-label="Stage"><SelectValue /></SelectTrigger>
                            <SelectContent>{PIPELINE_STAGES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                          </Select>
                          {d.stage !== "won" && d.stage !== "lost" && (
                            <label className="flex items-center gap-2 text-xs">Follow up on
                              <Input type="date" className="h-8" value={d.follow_up_on ?? ""} onChange={(e) => update.mutate({ id: d.id, patch: { follow_up_on: e.target.value || null } })} />
                            </label>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
