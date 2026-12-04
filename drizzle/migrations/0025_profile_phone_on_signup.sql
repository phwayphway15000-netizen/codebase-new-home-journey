ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_phone_format CHECK (phone IS NULL OR phone ~ '^\+?[0-9]{7,15}$');
COMMENT ON COLUMN public.profiles.phone IS 'Viber / phone given at sign-up. Written only by handle_new_user; not client-updatable.';

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  legacy public.legacy_users%rowtype;
  em text := lower(coalesce(new.email, ''));
  ph text := regexp_replace(coalesce(new.raw_user_meta_data->>'phone', ''), '[\s().-]', '', 'g');
begin
  if ph !~ '^\+?[0-9]{7,15}$' then ph := null; end if;
  if new.email_confirmed_at is not null then
    select * into legacy from public.legacy_users where lower(email) = em and claimed_by is null;
  end if;
  insert into public.profiles (id, email, display_name, legacy_user_id, phone)
  values (new.id, coalesce(new.email, ''),
    coalesce(nullif(legacy.display_name, ''), new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email,''), '@', 1)),
    legacy.legacy_id, ph)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'student') on conflict do nothing;
  if legacy.legacy_id is not null then
    update public.legacy_users set claimed_by = new.id where legacy_id = legacy.legacy_id;
    if legacy.role = 'admin' AND NOT public.lms_team_enabled() then
      insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
    end if;
  end if;
  if NOT public.lms_team_enabled() and new.email_confirmed_at is not null and exists (select 1 from public.admin_emails where lower(email) = em) then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $function$;