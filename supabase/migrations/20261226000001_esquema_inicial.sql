-- ContaAI — esquema inicial (reconstruido desde el código y CONTEXTO_PROYECTO.md)
--
-- La base original se creó a mano en el panel de Supabase y su esquema no
-- estaba versionado. Este archivo lo reconstruye para poder crear una base
-- nueva desde cero.
--
-- Si ya tienes la base original (proyecto "contadorIA"), NO apliques este
-- archivo a ciegas: compara primero con `supabase db diff` y aplica solo la
-- migración 20261226000002.

create extension if not exists pgcrypto;

-- ─── profiles ─────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  nombre          text,
  telegram_id     bigint unique,
  telegram_token  text unique,
  created_at      timestamptz not null default now()
);

-- ─── empresas ─────────────────────────────────────────────────────────────
create table if not exists public.empresas (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  nombre         text not null,
  ruc            varchar(11) check (ruc is null or ruc ~ '^\d{11}$'),
  rubro          text not null,
  regimen        text not null default 'RMT' check (regimen in ('RMT', 'RER', 'RG', 'NRUS')),
  tipo_contrato  text not null default 'emese' check (tipo_contrato in ('emese', 'fijo')),
  created_at     timestamptz not null default now()
);
create index if not exists empresas_user_id_idx on public.empresas (user_id);

-- ─── documentos ───────────────────────────────────────────────────────────
create table if not exists public.documentos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id) on delete cascade,
  tipo            text not null default 'factura' check (tipo in ('factura', 'boleta')),
  storage_path    text,
  ruc_emisor      varchar(11),
  razon_social    text,
  fecha_emision   date,
  monto_base      numeric(12, 2),
  igv             numeric(12, 2),
  total           numeric(12, 2),
  cuenta_pcge     varchar(10),
  nombre_cuenta   text,
  descripcion_ia  text,
  es_deducible    boolean,
  confianza_ia    double precision check (confianza_ia is null or (confianza_ia >= 0 and confianza_ia <= 1)),
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'revisado', 'confirmado')),
  periodo         varchar(7) check (periodo is null or periodo ~ '^\d{4}-\d{2}$'),
  created_at      timestamptz not null default now()
);
create index if not exists documentos_empresa_periodo_idx on public.documentos (empresa_id, periodo);

-- ─── upload_tokens ────────────────────────────────────────────────────────
create table if not exists public.upload_tokens (
  token       uuid primary key,
  empresa_id  uuid not null references public.empresas (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  expires_at  timestamptz not null,
  usado       boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ─── Row Level Security ───────────────────────────────────────────────────
-- Las rutas de API que usan la service role (bot de Telegram, subida con
-- enlace) se saltan RLS; validan pertenencia en el código.

alter table public.profiles      enable row level security;
alter table public.empresas      enable row level security;
alter table public.documentos    enable row level security;
alter table public.upload_tokens enable row level security;

drop policy if exists "perfil_propio_select" on public.profiles;
create policy "perfil_propio_select" on public.profiles
  for select using (id = auth.uid());

drop policy if exists "perfil_propio_update" on public.profiles;
create policy "perfil_propio_update" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "user_own_empresas" on public.empresas;
create policy "user_own_empresas" on public.empresas
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "user_own_documentos" on public.documentos;
create policy "user_own_documentos" on public.documentos
  for all
  using (empresa_id in (select id from public.empresas where user_id = auth.uid()))
  with check (empresa_id in (select id from public.empresas where user_id = auth.uid()));

-- Los tokens solo se leen y crean desde el servidor (service role).
drop policy if exists "tokens_propios_select" on public.upload_tokens;
create policy "tokens_propios_select" on public.upload_tokens
  for select using (user_id = auth.uid());

-- ─── Vinculación de Telegram solo desde el servidor ───────────────────────
-- El navegador puede DESVINCULAR (poner telegram_id/telegram_token en null)
-- pero no puede escribir un telegram_id o un código propio: eso solo lo hace
-- el servidor con la service role. Evita que alguien se adueñe del chat de
-- Telegram de otra persona editando su perfil desde el navegador.
create or replace function public.proteger_vinculo_telegram()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Solo se restringe a los usuarios que llegan por la API (anon/authenticated).
  -- La service role y las conexiones directas (SQL del panel) no se tocan.
  if auth.role() in ('anon', 'authenticated') then
    if new.telegram_id is not null and new.telegram_id is distinct from old.telegram_id then
      raise exception 'telegram_id solo se puede vincular desde el servidor';
    end if;
    if new.telegram_token is not null and new.telegram_token is distinct from old.telegram_token then
      raise exception 'telegram_token solo se puede generar desde el servidor';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_vinculo_telegram on public.profiles;
create trigger proteger_vinculo_telegram
  before update on public.profiles
  for each row execute function public.proteger_vinculo_telegram();

-- ─── Storage: bucket privado "documentos" ─────────────────────────────────
-- Rutas: documentos/<empresa_id>/<timestamp>.<ext>
insert into storage.buckets (id, name, public)
values ('documentos', 'documentos', false)
on conflict (id) do nothing;

drop policy if exists "leer_comprobantes_propios" on storage.objects;
create policy "leer_comprobantes_propios" on storage.objects
  for select using (
    bucket_id = 'documentos'
    and (storage.foldername(name))[2] in (
      select id::text from public.empresas where user_id = auth.uid()
    )
  );
