export const CONNECT_CLAUDE_MD = `# Connect with Claude

> Talk to your bookkeeping. Connect Bokföring.ai to Claude (claude.ai, Claude Desktop, or Claude Code) and ask questions, categorise transactions, and prepare a momsdeklaration in plain language: every write still stages for your approval first.

_Den här sidan på svenska: [Anslut Claude](/docs/api/anslut-claude)._

Bokföring.ai ships an [MCP](https://modelcontextprotocol.io) server that exposes the full bookkeeping engine (150+ tools) to any MCP client. The endpoint is:

\`\`\`
https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing
\`\`\`

There are three ways to connect, depending on your client. All three reach the same tools and the same approval model: read tools answer immediately, write tools (categorise, mark paid, create voucher, year-end) **stage a pending operation** that you approve under **To do › To approve** (**/pending**) in the app, or in chat if you ticked **Godkänn** when you connected, before anything is booked.

## Path A: claude.ai or Claude Desktop (one click)

**[→ Connect Bokföring.ai to Claude](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Bokföring.ai&connectorUrl=https%3A%2F%2Fapp.bokf%C3%B6ring.ai%2Fapi%2Fextensions%2Fext%2Fmcp-server%2Fmcp%3Ftool_namespace%3Dbokforing%26client%3Dclaude-connector%26auth%3Drequired)**

The link opens claude.ai with the connector name and URL already filled in. You review the values and confirm; the link only prefills the dialog, it grants nothing on its own. No API key to manage.

**You do not need a Bokföring.ai account yet.** Adding the connector opens the Bokföring.ai sign-in straight away, and a new user creates the account right there (BankID or e-mail + 2FA).

**Claude Team or Enterprise?** There, only the organization's owners add connectors, and the link above does not work for other members. If an owner has already added Bokföring.ai: open Customize → Connectors in Claude, pick Bokföring.ai and click **Connect**. Every person signs in with their own Bokföring.ai account, so several people in the same company can be connected at once.

**Everything except Approve pre-selected, every bookkeeping write still staged.** The consent page pre-selects every permission except **Godkänn** (approve), so one click gives Claude read and write access while the final approval stays with you. Expand **Behörigheter** and choose **Endast läs** to connect read-only (list invoices, read reports, compute VAT): a reviewer can do that while you keep a write-enabled connection for daily work. Tick **Godkänn** only if Claude should approve its own proposals in chat. Whatever the scopes, write tools (create invoice, categorise, book vouchers, run year-end) only stage a pending operation that you approve before anything is booked, and the grant can be revoked under Agents › Connect an agent (\`/settings/api\`).

#### What happens after you click

The rest of the setup happens on Claude's side, in this order:

1. **The connector dialog.** claude.ai opens **Add custom connector** with the name and URL filled in. Check the URL and continue: the dialog detects that the server requires a sign-in (**Always required**) and that Claude can register itself automatically. Keep those and click **Add**. Claude Desktop shows the same dialog under Settings → Connectors.
2. **The sign-in opens.** claude.ai asks you to connect and opens the Bokföring.ai sign-in (BankID or e-mail + 2FA), followed by the consent page. It shows your company with every permission except **Godkänn** pre-selected. With several companies it lists all of them, the one active in the app first, and you choose **Läsa och skriva**, **Bara läsa** or **Ingen åtkomst** for each; expand **Behörigheter** and choose **Endast läs** for a read-only connection. Approve, and the connector shows as connected with the Bokföring.ai tools listed.
3. **Ask your first question.** For example *"Which company am I connected to?"*. From here every question runs against that company; writes stage at **/pending** until you confirm.

Signed in, but Claude still says it cannot reach the server? Ask again in the same chat first. If that does not help, open Settings → Connectors, remove the connector, and add it again from the link above, with authentication left on **Always required**.

#### Adding it by hand instead

In **claude.ai** (Settings → Connectors) or **Claude Desktop** (Settings → Connectors → Add custom connector), choose **Add custom connector** and paste:

\`\`\`
https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-connector&auth=required
\`\`\`

Keep all three parameters. \`tool_namespace=bokforing\` selects the tool names this guide uses. \`auth=required\` makes the dialog detect the sign-in (**Always required**): without it the server accepts an anonymous handshake, the dialog suggests **None**, and a connector added with that default never opens the sign-in. If you do add the bare URL, choose **Required when the server asks** by hand. \`client=claude-connector\` is telemetry-only.

## Path B: Claude Code

Best in the terminal. \`claude mcp add\` wires the connection into Claude Code:

\`\`\`bash
claude mcp add --transport http bokforing-ai \\
  "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-code"
\`\`\`

Then run \`/mcp\` and sign in with Bokföring.ai (the same OAuth consent screen as Path A). The workflows come with the server as skills: ask Claude to load \`onboarding\` on the first run, then \`bookkeep\`, \`month-end-close\`, \`quarterly-vat-review\` or \`payroll-monthly\` when that work is due.

**Cursor** does not read \`claude mcp add\`. Add the server to \`~/.cursor/mcp.json\` (global) or \`.cursor/mcp.json\` (per project) instead:

\`\`\`json
{
  "mcpServers": {
    "bokforing-ai": {
      "url": "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=cursor"
    }
  }
}
\`\`\`

## Path C: \`npx accounted-mcp\` with an API key (stdio bridge)

Best for Claude Desktop on a machine where you'd rather use a long-lived API key than the OAuth flow, or for scripting.

1. Mint an API key in Bokföring.ai under **Agents › Connect an agent** (\`/settings/api\`, the Developers group). A \`bokforing_sk_test_*\` key reads your real company but never writes: a write that supports a dry run is forced into one, and a write that cannot be simulated (for example \`bokforing_categorize_transaction\`) is refused, so it is safe while you evaluate; switch to a live key (\`bokforing_sk_*\`, no \`test_\` infix) when you want writes to commit.
2. Add the stdio bridge to your \`claude_desktop_config.json\`:
   \`\`\`json
   {
     "mcpServers": {
       "bokforing-ai": {
         "command": "npx",
         "args": ["-y", "accounted-mcp"],
         "env": {
           "ACCOUNTED_API_KEY": "bokforing_sk_test_...",
           "ACCOUNTED_URL": "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-desktop",
           "ACCOUNTED_CLIENT": "claude-desktop"
         }
       }
     }
   }
   \`\`\`
   \`ACCOUNTED_URL\` points the bridge at Bokföring.ai. Leave it out and the bridge connects to another service, so keep it in. Running Bokföring.ai yourself? Put your own host there.
3. Restart Claude Desktop. The bridge proxies stdio JSON-RPC to the hosted MCP endpoint over HTTPS; the key carries the scopes you granted it at mint time.

The key's scopes gate exactly which tools are callable: a key without write scopes can read reports and ledgers but cannot stage a booking.

## Several companies, one connection

The connection is issued to you, not to a company: one sign-in or one API key reaches every company you are a member of. \`bokforing_list_companies\` lists them, with \`is_default\` marking the one used when a call names no \`company_id\`. Every tool result starts with \`company: { company_id, name, is_default }\`, so you always see whose books an answer came from.

Ask about all of them at once: \`bokforing_client_overview\` returns one row per company (unbooked items, inbox, next deadline, last booked entry) and \`bokforing_run_across_companies\` runs one read tool per company and summarises the results. Byrå teams pass \`scope: { companies: "team" }\` to cover every client the team works on. A write for several companies stages one pending operation per company under a shared \`batch_id\`; low- and medium-risk operations can be approved together, high-risk ones one by one.

In Claude Code, pin a folder to one company with \`/accounted:use <name or organisationsnummer>\`: it writes \`.accounted.json\` there, and every flow started from that folder targets that company. One folder per client is the byrå pattern; \`/accounted:clients\` shows the whole portfolio from anywhere.

A key can also be limited to some of your companies when you create it or connect, and a limited key never reaches the others, however the call is phrased. For each company you also choose Read and write or Read only: in a read-only company the agent can read everything but change nothing, whatever permissions the key has. To lock one connection to a single company, add \`?company=<company id>\` to the endpoint URL (or set \`ACCOUNTED_COMPANY\` for the bridge): the company switch disappears entirely, every call runs for that company, and a call naming another \`company_id\` is refused.

To send someone from your own app into one company, link to \`/oppna/<company id>?next=<path>\` on the address they sign in at (a byrå's own domain when the company is the byrå's client). Bokföring.ai opens that company and then \`next\`, a path in the app such as \`/invoices\`; without \`next\` they land on their start page. Someone who is signed out signs in first and comes back to the link, and an account without access to the company is told so and can sign in with another. The company opens at once when the browser reports that a person clicked the link; when a script sends the browser there instead, the page asks for one click first. The link carries no token: it opens nothing the signed-in account could not open itself.

## Tools that change where money goes

Some inputs decide where money goes: a supplier's or an employee's bank details, the company's own payment details and the account its invoices print, the account a payment file pays from, a pay link on an invoice. Every tool with such an input names it in its definition:

\`\`\`json
"_meta": { "accounted/money_destination": ["bankgiro", "plusgiro", "bank_account", "iban", "bic", "bank_name"] }
\`\`\`

Each entry is an input property, or a dotted path to a nested one; a marked object covers everything inside it. The mark is on the tool in \`tools/list\`, and in \`bokforing_search_tools\` with \`detail: "full"\`, which also reaches the tools \`tools/list\` leaves out (\`bokforing_update_supplier\`, \`bokforing_prepare_payments\` and others, staged through \`bokforing_stage_tool\`). \`requires_approval\` beside it says whether the write waits for an approval. Read the marks when a session starts rather than keeping your own list: a tool that gains such an input names it in the mark from the release that adds it, so a changed definition is the signal.

## Get a routine's summary by email

A scheduled routine shows its result in Claude. To get it by email too, say so in the routine: *"Email me the summary through Bokföring.ai when you are done."* The mail goes to the address you sign in to Bokföring.ai with, whichever email provider you use, and never to anyone else. At most ten per company and 24 hours are sent.

## Try these prompts

All three are read-only and safe to run against your real company (with a \`bokforing_sk_test_*\` key nothing can be booked at all). They exercise the read path end-to-end without booking anything.

1. **"Show my uncategorized bank transactions and suggest categories."**
   Claude calls \`bokforing_list_uncategorized_transactions\` then \`bokforing_suggest_categories\` and walks you through the proposals. Approving one stages an \`bokforing_categorize_transaction\` pending operation: nothing is booked until you confirm.
2. **"Which invoices are overdue?"**
   Claude reads \`bokforing_get_ar_ledger\` (kundreskontra) through \`bokforing_call_tool\`, since the ledger is outside the default tool list, and lists outstanding customer invoices with aging.
3. **"Compute my VAT report for this quarter and tell me if I can close it."**
   Claude calls \`bokforing_get_vat_report\` for the momsdeklaration rutor, then \`bokforing_vat_close_check\` to scan for blockers (uncategorised rows, unapproved supplier invoices, missing receipts on expenses ≥ 4 000 kr: the tool's high-value heuristic; BFL requires underlag for every affärshändelse regardless of amount) and reports \`ready_to_close\`.

## 10-minute reviewer test

A quick end-to-end pass to confirm the connection works before you trust it with real data. Run the steps in order; each lists what you do and what you should see.

1. **Connect.** Use Path A or Path B with the default permissions. (A read-only connection or a \`bokforing_sk_test_*\` key covers steps 2 to 5 but cannot stage the write in step 6.) → Claude lists the Bokföring.ai tools (titles like *List Uncategorized Transactions*, *VAT Declaration (Momsdeklaration)*).
2. **Confirm the company.** Ask *"Which company am I connected to?"* → Claude names the company the key or consent was issued for.
3. **Run prompt 1** (*uncategorized + suggest categories*). → A list of uncategorised rows plus category suggestions; no booking happens.
4. **Run prompt 2** (*overdue invoices*). → At least one overdue customer invoice with aging.
5. **Run prompt 3** (*VAT report + can I close*). → Momsdeklaration rutor returned; \`bokforing_vat_close_check\` reports a **non-empty blocker list** (uncategorised transactions, an unapproved leverantörsfaktura, and a high-value business expense without a receipt).
6. **Stage a write.** Ask Claude to categorise one transaction. → Claude stages a pending operation and tells you where it waits: the booking does **not** post until you approve at **/pending** (or in chat, on a connection with **Godkänn** ticked).

If every step matches, the connector is wired correctly and the approval model is enforced.

## Support

Stuck connecting, or seeing an unexpected blocker? Use the in-app support form at **/help**: it routes straight to the product team with your company context attached. Include the client (claude.ai / Desktop / Code), the path you used (A, B, or C), and the tool name from any error message.
`
