-- =============================================================================
-- Bolty · Ajustes de seguridad y velocidad
-- -----------------------------------------------------------------------------
-- - Las funciones internas dejan de poder llamarse desde fuera. No daban acceso a
--   datos de nadie, pero no hay motivo para que estén a la vista.
-- - Índices para que los presupuestos sigan yendo rápidos con muchos datos.
--
-- Se puede ejecutar más de una vez sin problema. No cambia ningún dato.
-- =============================================================================

-- Solo las usan los triggers, que no necesitan este permiso
revoke all on function public.assign_repair_reference() from public, anon, authenticated;
revoke all on function public.assign_quote_reference() from public, anon, authenticated;

-- Las usan las políticas RLS de quien ha iniciado sesión
revoke all on function public.is_company_member(uuid) from public, anon;
revoke all on function public.is_company_admin(uuid) from public, anon;
grant execute on function public.is_company_member(uuid) to authenticated;
grant execute on function public.is_company_admin(uuid) to authenticated;

create index if not exists quotes_client_idx on public.quotes (company_id, client_id);
create index if not exists quotes_repair_idx on public.quotes (company_id, repair_id);
