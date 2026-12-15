# Bokföring.ai

Open source bookkeeping for Swedish companies, enskild firma and aktiebolag, built so that you or your AI agent can do the books. Everything an agent books arrives as a proposal, waits for a person's approval, and can be traced afterwards.

- Website: https://bokföring.ai (preview at https://aisetups.ai/bokföring.ai/)
- Double-entry bookkeeping under Bokföringslagen and the BAS chart of accounts, invoicing, bank reconciliation, VAT, payroll, year-end closing and annual reports
- A REST API and MCP tools, so Claude, ChatGPT or your own agent can work in the books with scoped keys

## Source and license

This repository holds the complete source of Bokföring.ai as it runs, published under the GNU Affero General Public License v3.0 or later. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

Bokföring.ai is based on Accounted (https://github.com/erp-mafia/accounted). Not affiliated with or endorsed by Arcim Technology AB.

## Layout

- `src/`, `supabase/`: the app (Next.js and Supabase)
- `landing/`: the website
- `docs/`: self-hosting and API documentation

## Running it yourself

See [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md).
