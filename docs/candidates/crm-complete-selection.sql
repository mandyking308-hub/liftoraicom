-- Preserve all existing filters and access checks; only change completeness and stable ordering.
DO $change$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.crm_people_search(text,text,text,text,boolean,integer,boolean,integer,integer,boolean)'::regprocedure) INTO definition;
  IF position('FROM _crm_hits LIMIT 5000' IN definition) = 0 OR position('ORDER BY c.created_at DESC LIMIT' IN definition) = 0 THEN
    RAISE EXCEPTION 'CRM selection definition changed; review before applying';
  END IF;
  definition := replace(definition, 'FROM _crm_hits LIMIT 5000', 'FROM _crm_hits');
  definition := replace(definition, 'ORDER BY c.created_at DESC LIMIT', 'ORDER BY c.created_at DESC, c.id DESC LIMIT');
  EXECUTE definition;
END $change$;