/**
 * Swedish field names for the employee import's row errors: a schema
 * message is prefixed with the field it is about, as the "Ny anställd"
 * dialog labels it.
 */
export const EMPLOYEE_FIELD_LABELS: Readonly<Record<string, string>> = {
  first_name: 'Förnamn',
  last_name: 'Efternamn',
  personnummer: 'Personnummer',
  employee_number: 'Anställningsnummer',
  personnel_category: 'Personalkategori',
  employment_start: 'Anställningsdatum',
  employment_end: 'Slutdatum',
  employment_degree: 'Sysselsättningsgrad',
  hours_per_week: 'Timmar per vecka',
  salary_type: 'Löneform',
  monthly_salary: 'Månadslön',
  hourly_rate: 'Timlön',
  tax_table_number: 'Skattetabell',
  tax_column: 'Skattekolumn',
  tax_municipality: 'Kommun',
  clearing_number: 'Clearingnummer',
  bank_account_number: 'Kontonummer',
  vacation_days_per_year: 'Semesterdagar',
  email: 'E-post',
  phone: 'Telefon',
  address_line1: 'Adress',
  postal_code: 'Postnummer',
  city: 'Ort',
  cutover_date: 'Brytdatum',
  ytd_gross: 'Ingående bruttolön',
  ytd_tax: 'Ingående skatt',
  ytd_net: 'Ingående nettolön',
  vacation_paid_days_remaining: 'Kvarvarande semesterdagar',
}

/**
 * A schema issue as one sentence, led by the field it is about. The opening
 * balances' messages are the API's and name its fields ("cutover_date måste
 * vara ..."): a person reads the column's word for each, and a message that
 * already starts with its field is not led by it twice ("Kontonummer:
 * Kontonummer måste vara ...").
 */
export function employeeIssueText(issue: { path: readonly PropertyKey[]; message: string }): string {
  const label = EMPLOYEE_FIELD_LABELS[String(issue.path[0] ?? '')]
  const message = issue.message.replace(/\b[a-z]+(?:_[a-z]+)+\b/g, (name) => EMPLOYEE_FIELD_LABELS[name]?.toLowerCase() ?? name)
  if (!label) return message
  return message.toLowerCase().startsWith(`${label.toLowerCase()} `) ? label + message.slice(label.length) : `${label}: ${message}`
}
