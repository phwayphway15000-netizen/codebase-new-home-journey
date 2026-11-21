-- Additive only: no existing tables/functions/records changed, and no announcements seeded.
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 160),
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 5000),
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info','important','maintenance')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  expires_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY announcements_read ON public.announcements FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(),'admin') OR (status='published' AND published_at IS NOT NULL AND (expires_at IS NULL OR expires_at>now()))
);
CREATE POLICY announcements_insert ON public.announcements FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY announcements_update ON public.announcements FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX announcements_latest ON public.announcements (published_at DESC, id DESC) WHERE status='published';

CREATE TABLE public.announcement_receipts (
  user_id uuid NOT NULL,
  announcement_id uuid NOT NULL REFERENCES public.announcements(id),
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,announcement_id)
);
GRANT SELECT, INSERT, UPDATE ON public.announcement_receipts TO authenticated;
GRANT ALL ON public.announcement_receipts TO service_role;
ALTER TABLE public.announcement_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY announcement_receipts_read ON public.announcement_receipts FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE POLICY announcement_receipts_insert ON public.announcement_receipts FOR INSERT TO authenticated WITH CHECK (
  user_id=auth.uid() AND EXISTS (SELECT 1 FROM public.announcements a WHERE a.id=announcement_id AND a.status='published' AND a.published_at IS NOT NULL AND (a.expires_at IS NULL OR a.expires_at>now()))
);
CREATE POLICY announcement_receipts_update ON public.announcement_receipts FOR UPDATE TO authenticated USING (user_id=auth.uid()) WITH CHECK (
  user_id=auth.uid() AND EXISTS (SELECT 1 FROM public.announcements a WHERE a.id=announcement_id AND a.status='published' AND a.published_at IS NOT NULL AND (a.expires_at IS NULL OR a.expires_at>now()))
);

CREATE FUNCTION public.announcement_timestamps() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF TG_TABLE_NAME='announcement_receipts' THEN NEW.read_at:=now(); RETURN NEW; END IF;
  NEW.updated_at:=now();
  IF TG_OP='INSERT' THEN NEW.created_at:=now(); NEW.published_at:=NULL; END IF;
  IF NEW.status='published' THEN
    IF NEW.expires_at IS NOT NULL AND NEW.expires_at<=now() THEN RAISE EXCEPTION 'Expiry must be in the future'; END IF;
    IF TG_OP='INSERT' THEN NEW.published_at:=now();
    ELSIF OLD.status<>'published' OR NEW.title IS DISTINCT FROM OLD.title OR NEW.content IS DISTINCT FROM OLD.content OR NEW.severity IS DISTINCT FROM OLD.severity THEN NEW.published_at:=now();
    ELSE NEW.published_at:=OLD.published_at; END IF;
  ELSIF TG_OP='UPDATE' THEN NEW.published_at:=OLD.published_at; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.announcement_timestamps() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER announcement_timestamps BEFORE INSERT OR UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.announcement_timestamps();
CREATE TRIGGER announcement_receipt_timestamps BEFORE INSERT OR UPDATE ON public.announcement_receipts FOR EACH ROW EXECUTE FUNCTION public.announcement_timestamps();

-- Invoker/RLS: bounded page and unread count; no enrollment or account-age requirement.
CREATE FUNCTION public.lms_announcement_feed(p_page integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF p_page<0 OR p_page>10000 THEN RAISE EXCEPTION 'Invalid page'; END IF;
  SELECT jsonb_build_object(
    'total',(SELECT count(*) FROM public.announcements WHERE status='published' AND published_at IS NOT NULL AND (expires_at IS NULL OR expires_at>now())),
    'unread',(SELECT count(*) FROM public.announcements a LEFT JOIN public.announcement_receipts r ON r.announcement_id=a.id AND r.user_id=auth.uid() WHERE a.status='published' AND a.published_at IS NOT NULL AND (a.expires_at IS NULL OR a.expires_at>now()) AND (r.read_at IS NULL OR r.read_at<a.published_at)),
    'rows',coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT a.*,r.read_at FROM public.announcements a LEFT JOIN public.announcement_receipts r ON r.announcement_id=a.id AND r.user_id=auth.uid() WHERE a.status='published' AND a.published_at IS NOT NULL AND (a.expires_at IS NULL OR a.expires_at>now()) ORDER BY a.published_at DESC,a.id DESC LIMIT 20 OFFSET p_page*20) t),'[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.lms_announcement_feed(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.lms_announcement_feed(integer) TO authenticated,service_role;

-- Realtime honors the announcement SELECT policy; no receipts or existing tables published.
ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;
