ALTER TABLE public.courses ADD COLUMN is_featured boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.courses.is_featured IS 'Admin-selected homepage featuring; public visibility still follows existing course RLS.';
UPDATE public.courses SET is_featured = true WHERE id IN ('11d019f1-cca8-49c2-97d1-baac20efd108'::uuid,'b2a907b0-353a-445e-b172-253a3dba04b4'::uuid);