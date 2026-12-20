import { describe, expect, it } from 'vitest'
import { EMPLOYEE_PAY_INPUT_SOURCE } from '../pay-input-reports'
import { EMPLOYEE_REPORTS_SOURCE_KEY, payInputSourceName } from '../pay-input-source-name'

const names = { employees: 'Anställdas rapporter', employeesInline: 'de anställdas rapporter' }

describe('payInputSourceName', () => {
  it('keeps the key the report commands write', () => {
    expect(EMPLOYEE_REPORTS_SOURCE_KEY).toBe(EMPLOYEE_PAY_INPUT_SOURCE)
  })

  it('names the employees\' reports instead of the register key', () => {
    expect(payInputSourceName('anstalld', names)).toBe('Anställdas rapporter')
    expect(payInputSourceName('anstalld', names, true)).toBe('de anställdas rapporter')
  })

  it('shows a sender\'s own name as it was sent', () => {
    expect(payInputSourceName('Flex HRM', names)).toBe('Flex HRM')
    expect(payInputSourceName('Flex HRM', names, true)).toBe('Flex HRM')
  })

  it('reads a file\'s stored key as the program\'s or the format\'s name', () => {
    expect(payInputSourceName('planday', names, true)).toBe('Planday')
    expect(payInputSourceName('timezynk', names)).toBe('Timezynk')
    expect(payInputSourceName('paxml', names)).toBe('PAXml')
    expect(payInputSourceName('csv', names, true)).toBe('CSV')
  })
})
