CREATE OR REPLACE FUNCTION public.crm_import_contacts(p_rows jsonb, p_type text, p_source text DEFAULT 'spreadsheet')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r jsonb; v_email text; v_tag text; v_status text; v_existing public.contacts%ROWTYPE;
  n_new int := 0; n_merged int := 0; n_invalid int := 0; n_blocked int := 0;
BEGIN
  IF NOT public._is_founder_or_admin() THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_type IS NULL OR length(trim(p_type)) = 0 OR length(p_type) > 60 THEN RAISE EXCEPTION 'type_required'; END IF;
  IF jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) > 1000 THEN RAISE EXCEPTION 'batch_too_large'; END IF;
  v_tag := 'type:' || trim(p_type);
  FOR r IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
    v_email := lower(trim(coalesce(r->>'email','')));
    IF v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN n_invalid := n_invalid + 1; CONTINUE; END IF;
    v_status := lower(coalesce(r->>'email_status',''));
    v_status := CASE WHEN v_status IN ('verified','valid','deliverable') THEN 'verified'
                     WHEN v_status LIKE '%catch%' OR v_status IN ('accept_all','risky') THEN 'catch_all_risky'
                     WHEN v_status IN ('invalid','undeliverable','bounced') THEN 'invalid'
                     ELSE 'unknown' END;
    SELECT * INTO v_existing FROM public.contacts WHERE lower(email) = v_email LIMIT 1;
    IF FOUND THEN
      IF v_existing.is_globally_suppressed OR v_existing.hard_bounced OR v_existing.unsubscribed_at IS NOT NULL OR v_existing.do_not_contact_at IS NOT NULL THEN
        n_blocked := n_blocked + 1;
      END IF;
      UPDATE public.contacts SET
        tags = CASE WHEN v_tag = ANY(coalesce(tags,'{}')) THEN tags ELSE array_append(coalesce(tags,'{}'), v_tag) END,
        first_name = coalesce(first_name, nullif(r->>'first_name','')),
        last_name = coalesce(last_name, nullif(r->>'last_name','')),
        name = coalesce(nullif(name,''), trim(coalesce(r->>'first_name','')||' '||coalesce(r->>'last_name','')), ''),
        company = coalesce(nullif(company,''), nullif(r->>'company',''), ''),
        role = coalesce(nullif(role,''), nullif(r->>'role',''), ''),
        country = coalesce(country, nullif(r->>'country','')),
        phone = coalesce(phone, nullif(r->>'phone','')),
        linkedin_url = coalesce(linkedin_url, nullif(r->>'linkedin_url','')),
        industry = coalesce(industry, nullif(r->>'industry','')),
        updated_at = now()
      WHERE id = v_existing.id;
      n_merged := n_merged + 1;
    ELSE
      INSERT INTO public.contacts (email, first_name, last_name, name, company, role, country, phone, linkedin_url, industry,
        tags, source, data_source, source_collected_at, email_verified_status, sendable_status, compliance_status, lawful_basis, lawful_basis_recorded_at)
      VALUES (v_email, nullif(r->>'first_name',''), nullif(r->>'last_name',''),
        trim(coalesce(r->>'first_name','')||' '||coalesce(r->>'last_name','')),
        coalesce(r->>'company',''), coalesce(r->>'role',''), nullif(r->>'country',''), nullif(r->>'phone',''),
        nullif(r->>'linkedin_url',''), nullif(r->>'industry',''), ARRAY[v_tag], 'crm_upload', left(coalesce(p_source,'spreadsheet'),120), now(),
        v_status, (CASE WHEN v_status = 'verified' THEN 'sendable' ELSE 'needs_review' END)::contact_sendable_status,
        'outreach_allowed', 'legitimate_interests', now());
      n_new := n_new + 1;
    END IF;
  END LOOP;
  RETURN jsonb_build_object('new', n_new, 'merged', n_merged, 'invalid', n_invalid, 'do_not_contact', n_blocked);
END $$;
REVOKE ALL ON FUNCTION public.crm_import_contacts(jsonb, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_import_contacts(jsonb, text, text) TO authenticated;

