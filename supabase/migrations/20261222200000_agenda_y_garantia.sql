-- =============================================================================
-- Bolty · Agenda y garantía
-- -----------------------------------------------------------------------------
-- - visit_at: día y hora de la visita, para la agenda.
-- - delivered_at: cuándo se entregó, para saber si sigue en garantía. Se pone
--   solo al pasar a «Entregada» y se quita si se vuelve atrás.
--
-- Cómo aplicarlo: Supabase → SQL Editor → pegar este archivo → Run.
-- Se puede ejecutar más de una vez sin problema.
-- =============================================================================

alter table public.repairs add column if not exists visit_at timestamptz;
alter table public.repairs add column if not exists delivered_at timestamptz;

create index if not exists repairs_visit_idx on public.repairs(company_id, visit_at) where visit_at is not null;

create or replace function public.set_delivered_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'entregada' and old.status is distinct from 'entregada' then
    new.delivered_at := now();
  elsif new.status <> 'entregada' then
    new.delivered_at := null;
  end if;
  return new;
end $$;

drop trigger if exists repairs_delivered_at on public.repairs;
create trigger repairs_delivered_at before update of status on public.repairs
  for each row execute function public.set_delivered_at();
