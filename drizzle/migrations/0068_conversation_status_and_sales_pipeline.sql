CREATE TABLE public.conversation_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('campaign_reply','website_enquiry')),
  source_key text NOT NULL,
  contact_id uuid,
  closed_at timestamptz,
  closed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_type, source_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversation_states TO authenticated;
GRANT ALL ON public.conversation_states TO service_role;
ALTER TABLE public.conversation_states ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Founders manage conversation states" ON public.conversation_states FOR ALL TO authenticated
  USING ((select public._is_founder_or_admin())) WITH CHECK ((select public._is_founder_or_admin()));

CREATE TABLE public.sales_pipeline_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  contact_id uuid NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('campaign_reply','website_enquiry')),
  source_key text NOT NULL,
  source_label text NOT NULL DEFAULT '',
  provider_campaign_id text,
  came_in_at timestamptz NOT NULL,
  stage text NOT NULL DEFAULT 'interested' CHECK (stage IN ('interested','proposal_sent','won','lost')),
  follow_up_on date,
  notes text NOT NULL DEFAULT '',
  stop_reason text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX sales_pipeline_deals_one_open ON public.sales_pipeline_deals (business_id, contact_id) WHERE stage IN ('interested','proposal_sent');
CREATE INDEX sales_pipeline_deals_contact ON public.sales_pipeline_deals (contact_id);
CREATE INDEX sales_pipeline_deals_follow_up ON public.sales_pipeline_deals (follow_up_on) WHERE stage IN ('interested','proposal_sent');
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_pipeline_deals TO authenticated;
GRANT ALL ON public.sales_pipeline_deals TO service_role;
ALTER TABLE public.sales_pipeline_deals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Founders manage pipeline deals" ON public.sales_pipeline_deals FOR ALL TO authenticated
  USING ((select public._is_founder_or_admin())) WITH CHECK ((select public._is_founder_or_admin()));