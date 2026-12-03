import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Globe } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Enquiry = {
  id: string; business_id: string; contact_id: string | null; contact_name: string | null; contact_email: string;
  organisation_name: string | null; role_title: string | null; country: string | null; enquiry_type: string | null; occurred_at: string;
};

/** Website enquiries for every business, answered from one shared mailbox. */
export default function WebsiteEnquiriesPanel({ businessNames }: { businessNames: Record<string, string> }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["website-enquiries"],
    queryFn: async () => {
      const [{ data: rows, error }, { data: settings }] = await Promise.all([
        (supabase as any).from("kindnesss_commercial_enquiries")
          .select("id,business_id,contact_id,contact_name,contact_email,organisation_name,role_title,country,enquiry_type,occurred_at")
          .order("occurred_at", { ascending: false }).limit(200),
        (supabase as any).from("website_enquiry_settings").select("reply_mailbox_email,sending_enabled").eq("id", 1).maybeSingle(),
      ]);
      if (error) throw error;
      return { rows: (rows ?? []) as Enquiry[], settings };
    },
  });

  const unlinked = q.data?.rows.some((r) => !r.contact_id);
  useEffect(() => {
    if (!unlinked) return;
    (supabase as any).rpc("crm_link_website_enquiries").then(({ error }: any) => {
      if (!error) qc.invalidateQueries({ queryKey: ["website-enquiries"] });
    });
  }, [unlinked, qc]);

  const counts = (q.data?.rows ?? []).reduce<Record<string, number>>((a, r) => { a[r.business_id] = (a[r.business_id] ?? 0) + 1; return a; }, {});

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg"><Globe className="h-5 w-5 text-primary" />Website enquiries</CardTitle>
        {q.data?.settings && (
          <p className="text-sm text-muted-foreground">
            Answered from <span className="font-medium text-foreground">{q.data.settings.reply_mailbox_email}</span>
            {" · "}{q.data.settings.sending_enabled ? <span className="text-emerald-700">Sending on</span> : <span className="text-amber-700">Sending off</span>}
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {q.isLoading ? "Loading…" : q.isError ? <p className="text-sm text-destructive">Couldn't load website enquiries.</p> : (
          <>
            {Object.keys(counts).length > 0 && (
              <div className="flex flex-wrap gap-2">{Object.entries(counts).map(([b, n]) => (
                <Badge key={b} variant="secondary">{businessNames[b] ?? "Business"}: {n}</Badge>))}</div>
            )}
            {q.data!.rows.length === 0 ? <p className="text-sm text-muted-foreground">No website enquiries yet.</p> : (
              <ul className="divide-y divide-border text-sm">{q.data!.rows.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <div className="min-w-0 flex-1 basis-60 break-words">
                    {r.contact_id ? (
                      <Button asChild variant="link" className="h-auto whitespace-normal p-0 text-left font-semibold">
                        <Link to={`/founder/crm/contacts/${r.contact_id}`} state={{ from: "email-outreach" }}>{r.contact_name || r.contact_email}</Link>
                      </Button>
                    ) : <span className="font-semibold">{r.contact_name || r.contact_email}</span>}
                    <div className="text-xs text-muted-foreground">{r.contact_email}</div>
                    <div className="text-xs text-muted-foreground">
                      {[businessNames[r.business_id], r.organisation_name, r.role_title, r.country, r.enquiry_type].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <span className="text-muted-foreground">{new Date(r.occurred_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                </li>))}</ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
