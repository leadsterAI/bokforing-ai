/**
 * Approving what an employee reported after the pay: days a paid or declared
 * run already read are late days. The register refuses them for that run with
 * SALARY_REGISTER_DATES_LOCKED_BY_RUN (reason late_day_needs_later_run) and
 * names the run they go to, the first later run that is neither paid nor
 * declared. Writing them again carried to that run is the registration the
 * calendar's own late-day write does, so an approval of an absence, worked
 * hours or a tillägg makes it instead of stopping at the refusal.
 */
import { SALARY_REGISTER_DATES_LOCKED_BY_RUN } from './register-locks'

/**
 * The run a refused write's late days go to: set when the days belong to a
 * paid or declared run (late_day_needs_later_run) and a later run that is
 * neither paid nor declared exists. Null otherwise: then the refusal stands,
 * and says to start the next run first.
 */
export function lateDayCarryRun(written: { ok: boolean; code?: string; details?: unknown }): string | null {
  if (written.ok || written.code !== SALARY_REGISTER_DATES_LOCKED_BY_RUN) return null
  const details = written.details as { reason?: string; later_salary_run?: { salary_run_id?: string } | null } | undefined
  if (details?.reason !== 'late_day_needs_later_run') return null
  return details.later_salary_run?.salary_run_id ?? null
}
