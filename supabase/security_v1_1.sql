-- ============================================================================
-- CALENDARIO IBB — Parche de Ciberseguridad v1.1 para Supabase
-- Ejecuta este script en: Supabase Dashboard -> SQL Editor -> Run
-- Es 100% seguro e idempotente: NO borra ni modifica tus tarjetas ni usuarios.
-- ============================================================================

-- 1. Límites de tamaño y bloqueo de identidad reservada en team_users
alter table public.team_users drop constraint if exists team_users_lengths_check;
alter table public.team_users
  add constraint team_users_lengths_check
  check (
    char_length(trim(real_name)) between 1 and 80
    and char_length(trim(username)) between 1 and 50
    and lower(trim(username)) <> 'bichito invasor'
    and avatar_color ~* '^#[0-9a-f]{6}$'
  ) not valid;

-- 2. Protección del Admin principal ("Marsian Productions") a nivel motor PostgreSQL
create or replace function public.protect_primary_admin()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    if lower(trim(old.username)) = 'marsian productions' then
      raise exception 'Seguridad IBB: El perfil Admin principal no puede eliminarse.';
    end if;
    if old.role = 'admin' and (
      select count(*) from public.team_users where role = 'admin' and id <> old.id
    ) = 0 then
      raise exception 'Seguridad IBB: Debe existir al menos un Admin activo.';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if lower(trim(old.username)) = 'marsian productions' and (
      new.role <> 'admin' or lower(trim(new.username)) <> 'marsian productions'
    ) then
      raise exception 'Seguridad IBB: El rol o usuario del Admin principal está protegido.';
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_primary_admin on public.team_users;
create trigger trg_protect_primary_admin
  before update or delete on public.team_users
  for each row execute function public.protect_primary_admin();

-- 3. Límites de longitud y validación anti-XSS de esquemas URL en content_cards
alter table public.content_cards drop constraint if exists content_cards_security_check;
alter table public.content_cards
  add constraint content_cards_security_check
  check (
    char_length(trim(title)) between 1 and 180
    and char_length(description) <= 5000
    and char_length(drive_url) <= 1024
    and char_length(reference_url) <= 1024
    and (drive_url = '' or drive_url ~* '^https?://[^\s]+$')
    and (reference_url = '' or reference_url ~* '^https?://[^\s]+$')
  ) not valid;

-- 4. Límites de seguridad en social_platforms
alter table public.social_platforms drop constraint if exists social_platforms_security_check;
alter table public.social_platforms
  add constraint social_platforms_security_check
  check (
    char_length(trim(name)) between 1 and 40
    and slug ~ '^[a-z0-9-]+$'
    and accent_color ~* '^#[0-9a-f]{6}$'
  ) not valid;

-- 5. Historial de auditoría inmutable (bloquea edición de registros pasados en card_activity)
alter table public.card_activity drop constraint if exists card_activity_lengths_check;
alter table public.card_activity
  add constraint card_activity_lengths_check
  check (
    char_length(trim(actor_username)) between 1 and 50
    and char_length(summary) <= 400
  ) not valid;

create or replace function public.prevent_card_activity_update()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Seguridad IBB: El historial de cambios es inmutable y no puede alterarse.';
end;
$$;

drop trigger if exists trg_card_activity_immutable on public.card_activity;
create trigger trg_card_activity_immutable
  before update on public.card_activity
  for each row execute function public.prevent_card_activity_update();

revoke update on table public.card_activity from anon, authenticated;

-- 6. Recargar caché de PostgREST
notify pgrst, 'reload schema';
