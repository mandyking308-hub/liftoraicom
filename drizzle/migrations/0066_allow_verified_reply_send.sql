CREATE OR REPLACE FUNCTION public.crm_validate_response_transition()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE latest uuid;
BEGIN
IF TG_OP='INSERT' AND NEW.source_reply_row_id IS NOT NULL THEN
SELECT id INTO latest FROM public.smartlead_thread_messages WHERE business_id=NEW.business_id AND provider_campaign_id=NEW.provider_campaign_id AND provider_lead_id=NEW.provider_lead_id AND direction='REPLY' ORDER BY sent_at DESC NULLS LAST,created_at DESC,id DESC LIMIT 1;
IF latest IS DISTINCT FROM NEW.source_reply_row_id THEN RAISE EXCEPTION 'A newer reply arrived while preparing this response'; END IF;
END IF;
IF TG_OP='UPDATE' AND NEW.status='sending' AND OLD.status<>'sending' THEN
IF OLD.status<>'approved' OR OLD.approved_by IS NULL OR OLD.approved_at IS NULL THEN RAISE EXCEPTION 'Founder approval is required before sending'; END IF;
END IF;
-- send_unknown -> sent is allowed only when the provider's history confirms the send (verify_reply).
IF TG_OP='UPDATE' AND NEW.status='sent' AND OLD.status NOT IN ('sending','sent','send_unknown') THEN RAISE EXCEPTION 'A provider-confirmed send attempt is required'; END IF;
IF TG_OP='UPDATE' AND NEW.status='sent' AND OLD.status='send_unknown' AND coalesce(NEW.provider_response,'') NOT LIKE 'verified_in_history:%' THEN RAISE EXCEPTION 'A provider-confirmed send attempt is required'; END IF;
RETURN NEW;
END; $function$;