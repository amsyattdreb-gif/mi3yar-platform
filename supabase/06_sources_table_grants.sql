-- MI3YAR: allow the app roles to reach the sources table.
-- Row Level Security remains the authority for which rows can be read or changed.
GRANT SELECT ON TABLE public.sources TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.sources TO authenticated;
