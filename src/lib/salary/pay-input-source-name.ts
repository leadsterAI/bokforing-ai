/**
 * The name a person reads for a pay input's sender (salary_pay_inputs.source).
 *
 * A file or the API names its own sender ("Flex HRM", "Quinyx"), shown as
 * sent. An approved report from an employee's own login is written with the
 * register's key 'anstalld' (EMPLOYEE_PAY_INPUT_SOURCE in
 * ./pay-input-reports.ts), which is a key, not a name: Löneunderlag and the
 * run page call it the employees' reports instead. The key itself stays what
 * the API and the remove request send.
 *
 * Kept apart from ./pay-input-reports.ts so the pages that name a source do
 * not load the report commands.
 */
export const EMPLOYEE_REPORTS_SOURCE_KEY = 'anstalld'

export interface PayInputSourceNames {
  /** The employees' reports as a label (a tab, a table cell): "Anställdas rapporter". */
  employees: string
  /** The same inside a sentence: "Ta bort raderna från de anställdas rapporter". */
  employeesInline: string
}

/** The sender's name for a label, or inside a sentence when `inline`. */
export function payInputSourceName(source: string, names: PayInputSourceNames, inline = false): string {
  if (source !== EMPLOYEE_REPORTS_SOURCE_KEY) return source
  return inline ? names.employeesInline : names.employees
}
