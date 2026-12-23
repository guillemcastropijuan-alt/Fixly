-- =============================================================================
-- Bolty · Reparaciones cobradas
-- -----------------------------------------------------------------------------
-- paid_at: cuándo se cobró. Vacío = sin cobrar.
-- Las reparaciones que ya estaban entregadas se dan por cobradas, para que no
-- aparezcan de golpe como dinero pendiente.
--
-- Cómo aplicarlo: Supabase → SQL Editor → pegar este archivo → Run.
-- Se puede ejecutar más de una vez sin problema.
-- =============================================================================

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'repairs' and column_name = 'paid_at'
  ) then
    alter table public.repairs add column paid_at timestamptz;
    update public.repairs set paid_at = coalesce(delivered_at, created_at) where status = 'entregada';
  end if;
end $$;
