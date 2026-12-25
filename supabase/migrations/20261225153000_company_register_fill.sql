-- bokföring.ai: a company made while the register could not answer is filled
-- in from it once it answers (src/lib/register/fill-later.ts, run by
-- /api/register/fill/cron). These say when the register was last asked, how
-- often it did not know the number, and when the company was filled.
alter table public.company_settings
  add column if not exists register_fill_tried_at timestamptz,
  add column if not exists register_fill_attempts integer not null default 0,
  add column if not exists register_filled_at timestamptz;
