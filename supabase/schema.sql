-- ============================================================================
-- CALENDARIO IBB — Esquema de base de datos para Supabase
-- Ejecuta este archivo completo en: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Extensiones necesarias
create extension if not exists "pgcrypto";

-- 2. Tabla de usuarios del equipo (acceso por usuario único sin contraseña)
create table if not exists public.team_users (
  id uuid primary key default gen_random_uuid(),
  real_name text not null,
  username text not null unique,
  role text not null check (role in ('admin', 'producer', 'editor')),
  avatar_color text not null default '#C069E6',
  created_at timestamptz not null default now()
);

-- Asegurar compatibilidad si la tabla ya existía solo con admin/editor
alter table public.team_users drop constraint if exists team_users_role_check;
alter table public.team_users
  add constraint team_users_role_check check (role in ('admin', 'producer', 'editor'));

-- 3. Tabla de redes sociales gestionables por Administradores
create table if not exists public.social_platforms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  accent_color text not null default '#C069E6',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Tabla de tarjetas editoriales del calendario
create table if not exists public.content_cards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  scheduled_date date not null,
  status text not null default 'grabando'
    check (status in ('grabando', 'editando', 'publicado', 'cancelado')),
  platform text not null default 'instagram',
  format text not null default 'Reel',
  drive_url text not null default '',
  reference_url text not null default '',
  created_by_id uuid references public.team_users(id) on delete set null,
  created_by_username text not null,
  updated_by_username text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.content_cards
  add column if not exists reference_url text not null default '';

-- 5. Historial de cambios por tarjeta (quién hizo qué y cuándo)
create table if not exists public.card_activity (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.content_cards(id) on delete cascade,
  actor_username text not null,
  actor_role text not null,
  action_type text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

-- Índices para consultas rápidas por mes y tarjeta
create index if not exists idx_content_cards_scheduled_date
  on public.content_cards (scheduled_date);
create index if not exists idx_content_cards_status
  on public.content_cards (status);
create index if not exists idx_card_activity_card_id
  on public.card_activity (card_id, created_at desc);

-- Trigger para actualizar updated_at automáticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_content_cards_updated_at on public.content_cards;
create trigger trg_content_cards_updated_at
  before update on public.content_cards
  for each row execute function public.set_updated_at();

-- 6. Permisos de tabla + Row Level Security (acceso directo del equipo sin contraseñas)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.team_users to anon, authenticated;
grant select, insert, update, delete on table public.social_platforms to anon, authenticated;
grant select, insert, update, delete on table public.content_cards to anon, authenticated;
grant select, insert, update, delete on table public.card_activity to anon, authenticated;

alter table public.team_users enable row level security;
alter table public.social_platforms enable row level security;
alter table public.content_cards enable row level security;
alter table public.card_activity enable row level security;

drop policy if exists "team_users_public_access" on public.team_users;
create policy "team_users_public_access"
  on public.team_users for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "social_platforms_public_access" on public.social_platforms;
create policy "social_platforms_public_access"
  on public.social_platforms for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "content_cards_public_access" on public.content_cards;
create policy "content_cards_public_access"
  on public.content_cards for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "card_activity_public_access" on public.card_activity;
create policy "card_activity_public_access"
  on public.card_activity for all
  to anon, authenticated
  using (true)
  with check (true);

-- 7. Habilitar Realtime para sincronización en vivo entre todo el equipo
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'team_users'
  ) then
    alter publication supabase_realtime add table public.team_users;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'social_platforms'
  ) then
    alter publication supabase_realtime add table public.social_platforms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'content_cards'
  ) then
    alter publication supabase_realtime add table public.content_cards;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'card_activity'
  ) then
    alter publication supabase_realtime add table public.card_activity;
  end if;
end $$;

-- 8. Datos iniciales del equipo (5 perfiles)
insert into public.team_users (real_name, username, role, avatar_color)
values
  ('Mateo', 'Marsian Productions', 'admin', '#C069E6'),
  ('David', 'Jefesito', 'producer', '#751D49'),
  ('Michelle', 'Mishh', 'editor', '#5AE3C6'),
  ('Alexandra', 'Alexa', 'editor', '#A6B594'),
  ('Sol', 'Solecito', 'editor', '#6899B2')
on conflict (username) do nothing;

update public.team_users set role = 'producer' where username = 'Jefesito';

-- 9. Redes sociales iniciales (Instagram activa, YouTube lista para activar)
insert into public.social_platforms (slug, name, accent_color, is_active)
values
  ('instagram', 'Instagram', '#C069E6', true),
  ('youtube', 'YouTube', '#751D49', false)
on conflict (slug) do nothing;

-- 10. Endurecimiento de ciberseguridad v1.1 (límites, URLs seguras, protección Admin e historial inmutable)
alter table public.team_users drop constraint if exists team_users_lengths_check;
alter table public.team_users
  add constraint team_users_lengths_check
  check (
    char_length(trim(real_name)) between 1 and 80
    and char_length(trim(username)) between 1 and 50
    and lower(trim(username)) <> 'bichito invasor'
    and avatar_color ~* '^#[0-9a-f]{6}$'
  ) not valid;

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

alter table public.social_platforms drop constraint if exists social_platforms_security_check;
alter table public.social_platforms
  add constraint social_platforms_security_check
  check (
    char_length(trim(name)) between 1 and 40
    and slug ~ '^[a-z0-9-]+$'
    and accent_color ~* '^#[0-9a-f]{6}$'
  ) not valid;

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

-- 11. Recargar caché del esquema de API de Supabase
notify pgrst, 'reload schema';
