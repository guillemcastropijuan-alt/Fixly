-- =============================================================================
-- Repara · Esquema inicial multiempresa
-- -----------------------------------------------------------------------------
-- Cada empresa (company) tiene sus propios clientes, electrodomésticos,
-- reparaciones y presupuestos. Los usuarios pertenecen a una empresa a través
-- de company_members. Todas las tablas con datos privados tienen RLS activado:
-- un usuario solo puede ver y tocar filas de las empresas a las que pertenece.
--
-- Cómo aplicarlo: Supabase → SQL Editor → pegar este archivo → Run.
-- (o con la CLI: supabase db push)
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.repair_status as enum (
  'pendiente', 'en_revision', 'esperando_piezas', 'en_reparacion', 'finalizada', 'entregada'
);

create type public.quote_status as enum ('borrador', 'enviado', 'aceptado', 'rechazado');

create type public.member_role as enum ('owner', 'admin', 'tecnico');

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Empresas y miembros
-- ---------------------------------------------------------------------------
create table public.companies (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(trim(name)) > 0),
  tax_id       text,
  phone        text,
  email        text,
  address      text,
  default_vat  numeric(5,2) not null default 21 check (default_vat >= 0 and default_vat <= 100),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.company_members (
  company_id  uuid not null references public.companies(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        public.member_role not null default 'tecnico',
  created_at  timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index company_members_user_idx on public.company_members(user_id);

-- ¿El usuario actual pertenece a esta empresa?
-- SECURITY DEFINER para que las políticas puedan consultarlo sin recursión de RLS.
create or replace function public.is_company_member(cid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.company_members m
    where m.company_id = cid and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_company_admin(cid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.company_members m
    where m.company_id = cid and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin')
  );
$$;

-- Alta de empresa: crea la empresa y hace al usuario actual su propietario.
-- Es la única forma de insertar en companies / company_members desde la app.
create or replace function public.create_company(company_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Hay que iniciar sesión';
  end if;
  insert into public.companies (name) values (company_name) returning id into new_id;
  insert into public.company_members (company_id, user_id, role) values (new_id, (select auth.uid()), 'owner');
  return new_id;
end $$;

revoke all on function public.create_company(text) from public, anon;
grant execute on function public.create_company(text) to authenticated;

create trigger companies_updated_at before update on public.companies
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------------
create table public.clients (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  name         text not null check (length(trim(name)) > 0),
  phone        text not null default '',
  email        text,
  address      text not null default '',
  postal_code  text not null default '',
  city         text not null default '',
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (company_id, id)  -- permite claves foráneas que obligan a la misma empresa
);
create index clients_company_idx on public.clients(company_id, name);

create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Electrodomésticos
-- ---------------------------------------------------------------------------
create table public.appliances (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid not null references public.companies(id) on delete cascade,
  client_id      uuid not null,
  type           text not null check (length(trim(type)) > 0),
  brand          text not null default '',
  model          text not null default '',
  serial_number  text,
  purchase_date  date,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (company_id, id),
  -- el cliente tiene que ser de la MISMA empresa
  foreign key (company_id, client_id) references public.clients(company_id, id) on delete cascade
);
create index appliances_client_idx on public.appliances(company_id, client_id);

create trigger appliances_updated_at before update on public.appliances
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Reparaciones
-- ---------------------------------------------------------------------------
create table public.repairs (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies(id) on delete cascade,
  reference       text not null,
  client_id       uuid not null,
  appliance_id    uuid not null,
  problem         text not null default '',
  diagnosis       text,
  work_done       text,
  parts           text,  -- texto libre en la v1
  labor_cost      numeric(10,2) not null default 0 check (labor_cost >= 0),
  parts_cost      numeric(10,2) not null default 0 check (parts_cost >= 0),
  total           numeric(10,2) generated always as (labor_cost + parts_cost) stored,
  status          public.repair_status not null default 'pendiente',
  internal_notes  text,
  created_by      uuid references auth.users(id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, reference),
  foreign key (company_id, client_id) references public.clients(company_id, id) on delete cascade,
  foreign key (company_id, appliance_id) references public.appliances(company_id, id) on delete cascade
);
create index repairs_company_status_idx on public.repairs(company_id, status, created_at desc);
create index repairs_appliance_idx on public.repairs(company_id, appliance_id);
create index repairs_client_idx on public.repairs(company_id, client_id);

create trigger repairs_updated_at before update on public.repairs
  for each row execute function public.set_updated_at();

-- Numeración automática R-AAAA-0001 por empresa y año.
create table public.repair_counters (
  company_id  uuid not null references public.companies(id) on delete cascade,
  year        int  not null,
  last_value  int  not null default 0,
  primary key (company_id, year)
);

create or replace function public.assign_repair_reference()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  y int := extract(year from now())::int;
  n int;
begin
  if new.reference is null or new.reference = '' then
    insert into public.repair_counters as rc (company_id, year, last_value)
      values (new.company_id, y, 1)
      on conflict (company_id, year) do update set last_value = rc.last_value + 1
      returning last_value into n;
    new.reference := 'R-' || y || '-' || lpad(n::text, 4, '0');
  end if;
  return new;
end $$;

alter table public.repairs alter column reference set default '';
create trigger repairs_reference before insert on public.repairs
  for each row execute function public.assign_repair_reference();

-- Adjuntos (fotos y documentos). El archivo vive en Storage, aquí solo la ruta.
create table public.repair_attachments (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies(id) on delete cascade,
  repair_id     uuid not null,
  storage_path  text not null,  -- <company_id>/<repair_id>/<archivo>
  file_name     text not null,
  mime_type     text,
  created_at    timestamptz not null default now(),
  foreign key (company_id, repair_id) references public.repairs(company_id, id) on delete cascade
);
create index repair_attachments_repair_idx on public.repair_attachments(company_id, repair_id);

-- ---------------------------------------------------------------------------
-- Presupuestos
-- ---------------------------------------------------------------------------
create table public.quotes (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  client_id    uuid not null,
  repair_id    uuid,
  description  text not null default '',
  vat_rate     numeric(5,2) not null default 21 check (vat_rate >= 0 and vat_rate <= 100),
  status       public.quote_status not null default 'borrador',
  issued_on    date not null default current_date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, client_id) references public.clients(company_id, id) on delete cascade,
  foreign key (company_id, repair_id) references public.repairs(company_id, id) on delete set null (repair_id)
);
create index quotes_company_idx on public.quotes(company_id, issued_on desc);

create trigger quotes_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();

create table public.quote_items (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  quote_id     uuid not null,
  position     int not null default 0,
  concept      text not null,
  quantity     numeric(10,2) not null default 1 check (quantity > 0),
  unit_price   numeric(10,2) not null default 0,
  amount       numeric(12,2) generated always as (round(quantity * unit_price, 2)) stored,
  foreign key (company_id, quote_id) references public.quotes(company_id, id) on delete cascade
);
create index quote_items_quote_idx on public.quote_items(company_id, quote_id, position);

-- Totales calculados (base imponible, IVA, total). security_invoker = respeta RLS.
create view public.quote_totals with (security_invoker = true) as
  select
    q.id as quote_id,
    q.company_id,
    coalesce(sum(i.amount), 0)::numeric(12,2)                                as base,
    round(coalesce(sum(i.amount), 0) * q.vat_rate / 100, 2)::numeric(12,2)  as vat,
    round(coalesce(sum(i.amount), 0) * (1 + q.vat_rate / 100), 2)::numeric(12,2) as total
  from public.quotes q
  left join public.quote_items i on i.quote_id = q.id and i.company_id = q.company_id
  group by q.id;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.companies          enable row level security;
alter table public.company_members    enable row level security;
alter table public.clients            enable row level security;
alter table public.appliances         enable row level security;
alter table public.repairs            enable row level security;
alter table public.repair_counters    enable row level security;  -- sin políticas: solo la función de numeración
alter table public.repair_attachments enable row level security;
alter table public.quotes             enable row level security;
alter table public.quote_items        enable row level security;

-- Empresas: los miembros la ven; solo owner/admin la editan. Alta vía create_company().
create policy "miembros ven su empresa" on public.companies
  for select to authenticated using (public.is_company_member(id));
create policy "admins editan su empresa" on public.companies
  for update to authenticated using (public.is_company_admin(id)) with check (public.is_company_admin(id));

-- Miembros: se ven los compañeros de la misma empresa. Altas/bajas en una fase futura.
create policy "miembros ven a su equipo" on public.company_members
  for select to authenticated using (public.is_company_member(company_id));

-- Datos de trabajo: cualquier miembro de la empresa puede leer y escribir.
do $$
declare t text;
begin
  foreach t in array array['clients', 'appliances', 'repairs', 'repair_attachments', 'quotes', 'quote_items'] loop
    execute format(
      'create policy "miembros gestionan %1$s" on public.%1$I for all to authenticated
         using (public.is_company_member(company_id))
         with check (public.is_company_member(company_id));', t);
  end loop;
end $$;

-- Nadie anónimo toca nada.
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- Storage: bucket privado para fotos y documentos
-- Ruta obligatoria: <company_id>/<repair_id>/<archivo>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('attachments', 'attachments', false)
on conflict (id) do nothing;

create policy "miembros leen adjuntos" on storage.objects
  for select to authenticated
  using (bucket_id = 'attachments' and public.is_company_member(((storage.foldername(name))[1])::uuid));

create policy "miembros suben adjuntos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'attachments' and public.is_company_member(((storage.foldername(name))[1])::uuid));

create policy "miembros borran adjuntos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'attachments' and public.is_company_member(((storage.foldername(name))[1])::uuid));
