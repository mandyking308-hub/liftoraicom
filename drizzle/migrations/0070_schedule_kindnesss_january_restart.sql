ALTER TABLE public.smartlead_holiday_guard
  ADD COLUMN scheduled_resume_on date;

UPDATE public.smartlead_holiday_guard
SET scheduled_resume_on = DATE '2027-01-12'
WHERE provider_campaign_id = '4664652';

GRANT SELECT (scheduled_resume_on) ON public.smartlead_holiday_guard TO authenticated;