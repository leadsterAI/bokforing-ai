// The demo's pages beside Hem, as one file to fetch: Logga in waits only for Hem and the frame
// (Portal.tsx), and this follows while the demo is idle, or at once when the address is one of these
// pages. Nothing in the demo's first file imports these views; only Portal.tsx reaches them, through
// here.
export { AccountsPage, TransactionsPage } from './money'
export { ArticlesPage, CreditRoute, CustomersPage, InvoiceEditor, InvoicePage, InvoicesPage, QuotesPage, loadCredit, loadQuotes } from './sales'
export { ExpensesPage, NewSupplierInvoice, PurchasesPage, SupplierInvoicePage, SupplierInvoicesPage, SuppliersPage } from './purchases'
export { PaymentsPage } from './payments'
export { ArkivPage, InkorgPage } from './documents'
export { AccrualsPage, AssetsPage, ChartPage, ExportPage, ImportPage, VoucherPage, VouchersPage, YearEndPage, loadRattelse } from './ledger'
export { DeadlinesPage, SkattekontoPage, VatPage } from './tax'
export { EmployeesPage, SalaryRunPage, SalaryRunsPage } from './payroll'
export { PayInputsPage } from './payinputs'
export { BoardPage, CompanyOverviewPage, PartiesPage, ShareRegisterPage } from './company'
export { ConnectAgentPage, ContextPage, RulePage, RulesPage } from './agents'
export { PaymentFilesPage } from './sinvbulk'
