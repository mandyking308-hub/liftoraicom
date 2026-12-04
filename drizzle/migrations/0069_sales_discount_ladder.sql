CREATE TABLE public.sales_discount_ladder (
  step smallint PRIMARY KEY CHECK (step BETWEEN 1 AND 3),
  percent smallint NOT NULL CHECK (percent BETWEEN 1 AND 100),
  dodo_code text,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_discount_ladder TO authenticated;
GRANT ALL ON public.sales_discount_ladder TO service_role;
ALTER TABLE public.sales_discount_ladder ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Founders manage discount ladder" ON public.sales_discount_ladder FOR ALL TO authenticated
  USING ((select public._is_founder_or_admin())) WITH CHECK ((select public._is_founder_or_admin()));
INSERT INTO public.sales_discount_ladder (step, percent) VALUES (1, 10), (2, 20), (3, 50);