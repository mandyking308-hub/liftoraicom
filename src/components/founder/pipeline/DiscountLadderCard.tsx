import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type Step = { step: number; percent: number; dodo_code: string | null };
const db = supabase as any;

/** The shared discount codes (same for every business) the AI may offer, in order. */
export default function DiscountLadderCard() {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<number, string>>({});
  const q = useQuery({
    queryKey: ["sales-discount-ladder"],
    queryFn: async () => {
      const { data, error } = await db.from("sales_discount_ladder").select("step,percent,dodo_code").order("step");
      if (error) throw error;
      return data as Step[];
    },
  });
  const save = useMutation({
    mutationFn: async (s: Step) => {
      const code = (edits[s.step] ?? s.dodo_code ?? "").trim().toUpperCase();
      const { data: u } = await supabase.auth.getUser();
      const { error } = await db.from("sales_discount_ladder").update({ dodo_code: code || null, updated_by: u.user?.id ?? null, updated_at: new Date().toISOString() }).eq("step", s.step);
      if (error) throw error;
    },
    onSuccess: () => toast.success("Discount code saved"),
    onError: () => toast.error("Couldn't save the code."),
    onSettled: () => qc.invalidateQueries({ queryKey: ["sales-discount-ladder"] }),
  });
  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle className="text-lg">Discount codes (all businesses)</CardTitle>
        <p className="text-sm text-muted-foreground">Create each code in Dodo, then paste it here. The same code works for every business. A step with no code is never offered.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {q.isLoading ? "Loading…" : q.isError ? <p className="text-sm text-destructive">Couldn't load discount codes.</p> : (q.data ?? []).map((s) => (
          <div key={s.step} className="flex flex-wrap items-center gap-3 text-sm">
            <span className="w-32 font-semibold">Step {s.step}: {s.percent}% off</span>
            <Input aria-label={`Dodo code for ${s.percent}%`} className="w-56" placeholder="Dodo code" value={edits[s.step] ?? s.dodo_code ?? ""} onChange={(e) => setEdits({ ...edits, [s.step]: e.target.value })} />
            <Button size="sm" variant="outline" disabled={save.isPending} onClick={() => save.mutate(s)}>Save</Button>
            <span className={s.dodo_code ? "text-[hsl(var(--tone-green))]" : "text-muted-foreground"}>{s.dodo_code ? "Ready" : "No code yet"}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
