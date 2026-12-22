-- =============================================================================
-- Bolty · Logo y color propios en los documentos
-- -----------------------------------------------------------------------------
-- El logo se guarda ya reducido (PNG de unos pocos kB) junto a la empresa, para
-- que los PDF también se puedan crear sin conexión.
--
-- Cómo aplicarlo: Supabase → SQL Editor → pegar este archivo → Run.
-- Se puede ejecutar más de una vez sin problema.
-- =============================================================================

alter table public.companies add column if not exists logo text;
alter table public.companies add column if not exists brand_color text;

alter table public.companies drop constraint if exists companies_logo_check;
alter table public.companies add constraint companies_logo_check
  check (logo is null or (logo like 'data:image/png;base64,%' and length(logo) <= 400000));

alter table public.companies drop constraint if exists companies_brand_color_check;
alter table public.companies add constraint companies_brand_color_check
  check (brand_color is null or brand_color ~ '^#[0-9a-fA-F]{6}$');
