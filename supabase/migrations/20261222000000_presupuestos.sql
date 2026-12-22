-- =============================================================================
-- Bolty · Presupuestos (fase 4)
-- -----------------------------------------------------------------------------
-- - Número automático P-AAAA-0001 por empresa y año.
-- - Tipo de cada concepto (mano de obra, pieza u otro) para poder pasar los
--   importes a la reparación cuando el cliente acepta.
-- - Guardado de todos los conceptos de una vez (en una sola transacción).
--
-- Cómo aplicarlo: Supabase → SQL Editor → pegar este archivo → Run.
-- =============================================================================

-- Número de presupuesto ------------------------------------------------------
alter table public.quotes add column reference text not null default '';
alter table public.quotes add constraint quotes_company_reference_key unique (company_id, reference);

create table public.quote_counters (
  company_id  uuid not null references public.companies(id) on delete cascade,
  year        int  not null,
  last_value  int  not null default 0,
  primary key (company_id, year)
);
alter table public.quote_counters enable row level security;  -- sin políticas: solo la función de numeración

create or replace function public.assign_quote_reference()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  y int := extract(year from now())::int;
  n int;
begin
  if new.reference is null or new.reference = '' then
    insert into public.quote_counters as qc (company_id, year, last_value)
      values (new.company_id, y, 1)
      on conflict (company_id, year) do update set last_value = qc.last_value + 1
      returning last_value into n;
    new.reference := 'P-' || y || '-' || lpad(n::text, 4, '0');
  end if;
  return new;
end $$;

create trigger quotes_reference before insert on public.quotes
  for each row execute function public.assign_quote_reference();

-- Tipo de concepto -------------------------------------------------------------
alter table public.quote_items
  add column kind text not null default 'otro'
  check (kind in ('mano_obra', 'pieza', 'otro'));

-- Guardar todos los conceptos de un presupuesto de una vez ---------------------
-- SECURITY INVOKER: se aplican las políticas RLS del usuario que llama,
-- así que solo funciona con presupuestos de su propia empresa.
create or replace function public.save_quote_items(p_quote_id uuid, p_items jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  cid uuid;
begin
  select q.company_id into cid from public.quotes q where q.id = p_quote_id;
  if cid is null then
    raise exception 'Presupuesto no encontrado';
  end if;

  delete from public.quote_items where quote_id = p_quote_id;

  insert into public.quote_items (company_id, quote_id, position, kind, concept, quantity, unit_price)
  select cid, p_quote_id, i.ord - 1, coalesce(x.kind, 'otro'), coalesce(x.concept, ''), coalesce(x.quantity, 1), coalesce(x.unit_price, 0)
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as i(item, ord)
  cross join lateral jsonb_to_record(i.item) as x(kind text, concept text, quantity numeric, unit_price numeric);
end $$;

revoke all on function public.save_quote_items(uuid, jsonb) from public, anon;
grant execute on function public.save_quote_items(uuid, jsonb) to authenticated;
