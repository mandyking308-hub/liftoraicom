CREATE OR REPLACE FUNCTION public.crm_review_reply(p_draft_id uuid, p_expected_body text, p_decision text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE d public.smartlead_reply_drafts; latest uuid; identity record;
BEGIN
IF NOT public._is_founder_or_admin() THEN RAISE EXCEPTION 'Founder access required' USING ERRCODE='42501'; END IF;
IF p_decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Invalid review decision'; END IF;
SELECT * INTO d FROM public.smartlead_reply_drafts WHERE id=p_draft_id FOR UPDATE;
IF d.id IS NULL OR d.body IS DISTINCT FROM p_expected_body THEN RAISE EXCEPTION 'Draft changed; refresh before reviewing'; END IF;
IF d.status=p_decision THEN RETURN jsonb_build_object('ok',true,'status',d.status,'sent',false); END IF;
IF d.status<>'draft' THEN RAISE EXCEPTION 'Draft has already been reviewed'; END IF;
SELECT * INTO identity FROM public.crm_smartlead_identity(d.business_id,d.provider_campaign_id,d.provider_lead_id);
IF identity.contact_id IS NULL OR identity.contact_id<>d.contact_id THEN RAISE EXCEPTION 'Conversation identity changed'; END IF;
SELECT id INTO latest FROM public.smartlead_thread_messages WHERE business_id=d.business_id AND provider_campaign_id=d.provider_campaign_id AND provider_lead_id=d.provider_lead_id AND direction='REPLY' ORDER BY sent_at DESC NULLS LAST,created_at DESC,id DESC LIMIT 1;
IF p_decision='approved' AND latest IS DISTINCT FROM d.source_reply_row_id THEN RAISE EXCEPTION 'A newer reply arrived; prepare a fresh draft'; END IF;
-- Unsubscribed people may receive one confirmation reply in their own thread; only hard bounces block.
IF p_decision='approved' AND EXISTS(SELECT 1 FROM public.contacts c WHERE c.id=d.contact_id AND c.hard_bounced) THEN RAISE EXCEPTION 'This address has bounced and cannot receive email'; END IF;
UPDATE public.smartlead_reply_drafts SET status=p_decision,approved_by=CASE WHEN p_decision='approved' THEN auth.uid() ELSE NULL END,approved_at=CASE WHEN p_decision='approved' THEN now() ELSE NULL END,reviewed_at=now(),updated_at=now() WHERE id=d.id;
RETURN jsonb_build_object('ok',true,'status',p_decision,'sent',false);
END; $function$;

UPDATE public.external_action_gates SET enabled=true, updated_at=now(),
 metadata = coalesce(metadata,'{}'::jsonb) || jsonb_build_object('note','Enabled by founder instruction 4 Dec 2026; each reply needs founder approval and a separate Send.','enabled_by_founder_at',now())
WHERE gate_key='smartlead_reply_send_gate';