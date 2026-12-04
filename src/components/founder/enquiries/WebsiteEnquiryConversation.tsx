import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export type EnquiryForConversation = {
  id: string; contact_name: string | null; contact_email: string; organisation_name: string | null;
  message: string | null; occurred_at: string;
};
type Msg = { id: string; direction: string; status: string; subject: string; body: string; from_email: string | null; to_email: string; ai_generated: boolean; sent_at: string | null; created_at: string; error: string | null };

const SEND_CONFIRM = "SEND THIS REPLY";
const statusLabel: Record<string, string> = { draft: "Draft", approved: "Approved – not sent", sending: "Sending…", sent: "Sent", send_unknown: "Needs checking", received: "Received" };

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("website-enquiry-reply", { body });
  if (error) {
    const detail = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new Error(detail?.error ?? "Something went wrong.");
  }
  return data;
}

export default function WebsiteEnquiryConversation({ enquiry, mailbox, sendingEnabled, onClose }: {
  enquiry: EnquiryForConversation | null; mailbox?: string; sendingEnabled?: boolean; onClose: () => void;
}) {
  const qc = useQueryClient();
  const key = ["website-enquiry-messages", enquiry?.id];
  const q = useQuery({
    queryKey: key, enabled: !!enquiry,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("website_enquiry_messages")
        .select("id,direction,status,subject,body,from_email,to_email,ai_generated,sent_at,created_at,error")
        .eq("enquiry_row_id", enquiry!.id).neq("status", "rejected").order("created_at");
      if (error) throw error;
      return (data ?? []) as Msg[];
    },
  });
  const open = q.data?.find((m) => ["draft", "approved", "sending", "send_unknown"].includes(m.status));
  const [subject, setSubject] = useState(""); const [body, setBody] = useState("");
  useEffect(() => { setSubject(open?.subject ?? ""); setBody(open?.body ?? ""); }, [open?.id, open?.subject, open?.body]);
  const dirty = !!open && (subject !== open.subject || body !== open.body);

  const act = useMutation({
    mutationFn: call,
    onSettled: () => { qc.invalidateQueries({ queryKey: key }); },
  });
  const run = (b: Record<string, unknown>) => act.mutate(b);

  return (
    <Dialog open={!!enquiry} onOpenChange={(o) => { if (!o) { act.reset(); onClose(); } }}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{enquiry?.contact_name || enquiry?.contact_email}</DialogTitle>
          <DialogDescription>{enquiry?.contact_email}{enquiry?.organisation_name ? ` · ${enquiry.organisation_name}` : ""} · replies go from {mailbox}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="rounded-md border border-border p-3">
            <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Their enquiry</span><span>{enquiry && new Date(enquiry.occurred_at).toLocaleString("en-GB")}</span></div>
            {enquiry?.message ? <p className="whitespace-pre-wrap">{enquiry.message}</p>
              : <p className="text-muted-foreground">This enquiry arrived before Liftor saved messages, so the text wasn't kept. The AI draft will thank them and ask how you can help.</p>}
          </div>
          {(q.data ?? []).filter((m) => m.status === "sent" || m.status === "received").map((m) => (
            <div key={m.id} className={`rounded-md border p-3 ${m.direction === "outbound" ? "border-primary/40 bg-primary/5" : "border-border"}`}>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>{m.direction === "outbound" ? `You · ${m.subject}` : "Their reply"}</span>
                <span>{m.sent_at ? new Date(m.sent_at).toLocaleString("en-GB") : ""}</span>
              </div>
              <p className="whitespace-pre-wrap">{m.body}</p>
            </div>
          ))}
          {open ? (
            <div className="space-y-2 rounded-md border border-border p-3">
              <div className="flex items-center gap-2"><Badge variant={open.status === "approved" ? "default" : "secondary"}>{statusLabel[open.status]}</Badge>{open.ai_generated && <span className="text-xs text-muted-foreground">AI draft</span>}</div>
              <Input aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!["draft", "approved"].includes(open.status)} />
              <Textarea aria-label="Reply" rows={10} value={body} onChange={(e) => setBody(e.target.value)} disabled={!["draft", "approved"].includes(open.status)} />
              <div className="flex flex-wrap gap-2">
                {["draft", "approved"].includes(open.status) && dirty && <Button variant="outline" disabled={act.isPending} onClick={() => run({ action: "save", message_id: open.id, subject, body })}>Save changes</Button>}
                {open.status === "draft" && !dirty && <Button disabled={act.isPending} onClick={() => run({ action: "approve", message_id: open.id })}>Approve</Button>}
                {open.status === "approved" && !dirty && <Button disabled={act.isPending || !sendingEnabled} onClick={() => {
                  if (window.confirm(`Send this reply to ${open.to_email} from ${mailbox}?`)) run({ action: "send", message_id: open.id, confirm: SEND_CONFIRM });
                }}>Send</Button>}
                {["draft", "approved"].includes(open.status) && <Button variant="ghost" disabled={act.isPending} onClick={() => run({ action: "reject", message_id: open.id })}>Discard</Button>}
                {open.status === "send_unknown" && <>
                  <Button variant="outline" disabled={act.isPending} onClick={() => run({ action: "mark_sent", message_id: open.id })}>It was sent</Button>
                  <Button variant="outline" disabled={act.isPending} onClick={() => run({ action: "mark_not_sent", message_id: open.id })}>It wasn't sent</Button>
                </>}
              </div>
              {open.status === "send_unknown" && <p className="text-xs text-muted-foreground">Check the mailbox's sent items, or ask the person, before choosing.</p>}
              {!sendingEnabled && open.status === "approved" && <p className="text-xs text-muted-foreground">Sending is switched off.</p>}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button disabled={act.isPending} onClick={() => run({ action: "draft", enquiry_id: enquiry!.id })}>{act.isPending ? "Working…" : "Create AI draft"}</Button>
              <Button variant="outline" disabled={act.isPending} onClick={() => run({ action: "write", enquiry_id: enquiry!.id })}>Write my own</Button>
            </div>
          )}
          {act.isError && <p role="alert" className="text-destructive">{act.error.message}</p>}
          {act.isSuccess && act.data?.sent && <p role="status" className="text-primary">Sent.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
