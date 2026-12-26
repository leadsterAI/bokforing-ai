-- bokföring.ai: when a VAT filing made outside the app was first recorded here.
-- The changes after a filing (lib/vat/filed-period-changes.ts) count from it for a
-- period whose books were entered only after it was filed: set once, never moved by
-- a later mark of the same period (a reference added, a date fixed) or an unmark.
alter table public.deadlines add column if not exists filing_recorded_at timestamptz;

comment on column public.deadlines.filing_recorded_at is
  'When a moms filing made outside Bokföring.ai was first recorded on this row (lib/vat/filing-record-store.ts). Set once; null for rows recorded before 2026-12-26 that the backfill could not date.';

-- Rows recorded before this column: the status change is the best date there is.
update public.deadlines
   set filing_recorded_at = status_changed_at
 where filing_recorded_at is null
   and is_completed = true
   and status = 'submitted'
   and tax_deadline_type in ('moms_monthly', 'moms_quarterly', 'moms_yearly')
   and status_changed_at is not null;
