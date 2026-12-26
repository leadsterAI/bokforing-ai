-- bokföring.ai: the backfill of deadlines.filing_recorded_at (20261226033000) took only rows a
-- manual mark had set to 'submitted'. A moms period ticked done on Hem or Frister keeps its old
-- status, and is a filing recorded here all the same: it gets the time of its tick, or of its
-- completion when the tick wrote no status change. A Skatteverket-confirmed row is never one.
update public.deadlines
   set filing_recorded_at = coalesce(status_changed_at, completed_at)
 where filing_recorded_at is null
   and is_completed = true
   and (status is null or status <> 'confirmed')
   and tax_deadline_type in ('moms_monthly', 'moms_quarterly', 'moms_yearly')
   and coalesce(status_changed_at, completed_at) is not null;
