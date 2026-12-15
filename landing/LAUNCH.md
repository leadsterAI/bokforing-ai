# Putting bokföring.ai live on its own domain

Today the site is a hidden preview at https://aisetups.ai/bokf%C3%B6ring.ai/ (files from
/bf-bsxekktc/), built with the preview base and `noindex` on every page. These are the steps to
move it to https://bokföring.ai. Steps 1, 3 and 5 need someone with access to DNS or root on the
box. Checked 12 Dec 2026 with a root build served the way the block below serves it: every public
page, the 404 page and the app stand-in answer as they should.

What only Rasmus or root can give, in one list (details in the steps below):

- The company's name, org.nr and address: `COMPANY` in `src/brand-core.ts` (step 5).
- DNS: the A records and the MX record for hej@bokföring.ai (step 1).
- A form endpoint (`VITE_LEAD_URL`) and a 15-minute booking event (`VITE_BOOKING_URL`) (step 2).
- Root on the box: the Caddy block (step 3) and a free port for the hosted app (step 5).
- The app's own accounts: Supabase, Stripe, mail, AI, BankID, banks, Skatteverket and Peppol
  (step 5).
- Our own public repository for the AGPL source (step 5).

## 1. DNS (Cloudflare, where the domain's name servers are)

The domain is `xn--bokfring-q4a.ai` in DNS. Today it has no A and no MX records.

- `A` for `xn--bokfring-q4a.ai` and `www` to the box: 116.203.5.206.
- `A` for `app` to the same box, for the app once it is hosted.
- `MX` (and SPF) for the mail provider that will receive hej@bokföring.ai. The site's contact forms
  and every page that names that address need it.

## 2. Build for the domain

```bash
cd landing
LANDING_BASE=/ npm run build
```

This writes per-page HTML with each page's own title, description and structured data,
`robots.txt`, `sitemap.xml` (179 pages), `404.html`, `llms.txt` and `app/index.html` (the app
stand-in, `noindex`). Without `LANDING_BASE` the build is the preview again.

When the real app answers at app.bokföring.ai, add `VITE_APP_URL=https://app.bokföring.ai
VITE_APP_LIVE=1`, so Logga in and Kom igång go to the app instead of the stand-in: Logga in to
its sign-in page. Never add `VITE_APP_DEMO_LOGIN=1` there: it is for the app's preview copy only
(next dev with the seeded demo company), where it sends Logga in to the one-click demo sign-in,
an address that answers 404 on every real deployment.

Bookings: /boka's time picker is a stand-in today. A visitor who books sees a thank-you, but
nobody is told, unless the build has `VITE_LEAD_URL` (below): then the request (name, e-mail, the
chosen time and every answer) is posted there first, so someone can send the invite by hand. Make a 15-minute event in Cal.com or Calendly and build with
`VITE_BOOKING_URL=<the event's address>`, for example `https://cal.com/<namn>/15min`. The last step
then asks for name and e-mail and opens that calendar in a new tab, with the name, the e-mail and
the visitor's answers filled in (Cal.com reads them as `notes`, Calendly as `a1`; in Calendly, add
one question to the event for them).

Contact forms: today every form to us (the dark contact bands, the question form on /faq, the two
on /hitta-byra) opens the visitor's mail program with the message filled in, addressed to
hej@bokföring.ai. That needs the MX record in step 1, and a visitor without a mail program set up
sends nothing. Theirs posts the form and says Skickar… and then Mottaget in place. Build with
`VITE_LEAD_URL=<a form endpoint>` and ours does the same: each form posts JSON with `email`,
`message`, `source` (which form), `page` and `_subject`, and shows the thank-you line in place, or
"Det gick inte att skicka" so the visitor can try again. A Formspree form (`https://formspree.io/f/<id>`)
takes that as it is and mails it on, with `email` as the reply address; so does an endpoint of our own
in the app later. The privacy page (/integritetspolicy) follows the same settings: it names the
form service and the booking service by their addresses and says what each form sends, so it stays
true without an edit.

Sign-ups: while the app is not live, Kom igång opens the app stand-in, where the visitor's company
lives only in their browser. With `VITE_LEAD_URL` each sign-up is also posted there (`source`
kom-igang: name, e-mail, company and its form, subject "Ny registrering: <company>"), so nobody who
signs up before the launch of the app is lost. Without the setting nothing is sent.

Then `sudo /usr/local/bin/bokforing-deploy` copies `dist/` to `/var/www/bokforing` as today.
A root build no longer works under the preview path, so do steps 2 and 3 together.

Files of the version before (root, in `/usr/local/bin/bokforing-deploy`): today the copy is one
`rsync -a --delete`, which removes the old version's files at once, and a page's HTML can arrive
before the files it names (`ai-assistenter/` sorts before `assets/`). A tab opened before the deploy
then reloads its page when it needs a file that is gone (the site does that by itself since 13 Dec),
but it is smoother to copy the new files first and keep the old ones for a week:

```bash
rsync -a dist/assets/ /var/www/bokforing/assets/          # the new files first; the old ones stay
rsync -a --delete --exclude /assets/ dist/ /var/www/bokforing/
find /var/www/bokforing/assets -type f -mtime +7 -delete   # versions older than a week
```

## 3. Caddy block (root)

```caddy
xn--bokfring-q4a.ai {
	root * /var/www/bokforing
	encode zstd gzip

	# The same protection the preview gets from the aisetups.ai block.
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options nosniff
		X-Frame-Options DENY
		Referrer-Policy strict-origin-when-cross-origin
	}

	@files path /assets/* /fonts/* /konst/*
	header @files Cache-Control "public, max-age=31536000, immutable"

	# The app stand-in: every address under /app is its one page.
	@app path /app /app/*
	handle @app {
		try_files {path} /app/index.html
		file_server
	}

	# A page is {path}/index.html. Anything else is the site's own 404 page, with status 404.
	handle {
		try_files {path} {path}/index.html
		file_server {
			disable_canonical_uris
		}
	}
	handle_errors 404 {
		root * /var/www/bokforing
		# Never kept by a browser: a file that is missing for a moment during a deploy must not stay
		# missing for a year under the /assets/* cache rule above.
		header Cache-Control "no-store"
		rewrite * /404.html
		file_server
	}
}

www.xn--bokfring-q4a.ai {
	redir https://xn--bokfring-q4a.ai{uri} permanent
}
```

The preview paths in the `aisetups.ai` block (`/bokföring.ai/` and `/bf-bsxekktc/`) can then be
removed, or redirected to https://bokföring.ai/.

## 4. Check after the switch

- https://bokföring.ai/, /priser and /blogg/sie4-forklarad open; /finns-inte shows the 404 page
  with status 404; /app opens the stand-in.
- `curl -sI -H 'Accept-Encoding: gzip' https://xn--bokfring-q4a.ai/priser` answers 200 with
  `content-encoding: gzip` and the four headers above.
- The page source of /priser has its own `<title>`, and no `noindex`.

## 5. Not in the code, still needed before launch

- **A booking calendar.** Without `VITE_BOOKING_URL` (step 2) a booked call reaches no one.
- **A form endpoint, or at least mail.** Without `VITE_LEAD_URL` (step 2) the contact forms rely on
  the visitor's mail program and on mail for hej@bokföring.ai (step 1); today neither reaches us.
- **Visitor numbers (a choice to make).** The site counts nothing today: no analytics and no
  cookies, so it needs no cookie banner. The only record is Caddy's access log on the box. A
  cookieless counter (Plausible or Umami, hosted or on the box) keeps it that way; Google Analytics,
  as the original uses, needs a consent banner first. Once chosen, it goes in behind a build
  setting, as `VITE_LEAD_URL` does, and the privacy page names it.

- **The hosted app.** `bokforing-app.service` asks for port 5320, which `barry-account.service`
  has held since 10 Dec, so it restarts every 5 seconds and never answers (over 9,000 restarts by
  13 Dec, each one running the app's setup scripts on the shared box). Until the port is free,
  stopping the service saves that work. It needs a free port and the app host's Caddy upstream
  moved with it. `/opt/bokforing-app` is a clone of this repository at 0b2edc81 (10 Dec): before
  it starts again, `git pull` main there and apply the migrations added since
  (`supabase/migrations`, 79 new by 13 Dec) to its database.
- **The hosted app's outside accounts.** The app reads each outside service from its settings
  (every name is in the app's `.env.example`, the steps in `docs/SELF-HOSTING.md`). Without one,
  the app runs but that part is missing. All are ours to open, in the company's name:
  - Supabase: our own project (database, sign-in, files). Needed for anything.
  - Stripe: nobody can pay without `STRIPE_SECRET_KEY` and `STRIPE_PRICE_MONTHLY` (the app then
    offers no upgrade); also `STRIPE_PRICE_YEARLY` and `STRIPE_WEBHOOK_SECRET`. Byråer's price per
    company and the payments pack are prices of their own (`STRIPE_PRICE_BYRA_COMPANY`,
    `STRIPE_PRICE_PAYMENTS_PACK`).
  - Mail: Resend on our domain (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `RESEND_INBOUND_DOMAIN`
    for each company's inbox address) or an SMTP relay. Invoices, invitations and reminders.
  - AI: an Anthropic key (`ANTHROPIC_API_KEY`) or AWS Bedrock, for the built-in agent and for
    reading receipts.
  - BankID sign-in: TIC's Identity API (`TIC_IDENTITY_API_KEY`, `NEXT_PUBLIC_BANKID_ENABLED`,
    `BANKID_ENCRYPTION_KEY`). Looking a company up by name or org.nr: TIC's Lens API, through a
    small proxy of our own that adds the key (`TIC_API_PROXY_URL`; the proxy is not in the code).
  - Banks, Skatteverket and Peppol: the original reaches them through its own connector service
    (connect.accounted.se, with a key it hands out), so ours needs its own: Enable Banking
    (`ENABLE_BANKING_APP_ID`, `ENABLE_BANKING_PRIVATE_KEY`), Skatteverket's API agreement
    (`SKATTEVERKET_*`, with the production addresses) and Qvalia for Peppol (`QVALIA_*`,
    `PEPPOL_TRANSPORT_PROVIDER=qvalia`). Payments from the bank and collection run only through
    that connector today, so they stay off.
  - Kivra and Billo (digital mailboxes), Google (Gmail for receipts), WhatsApp, Fortnox, Björn
    Lundén and Zettle each need a partner agreement of our own before their button works.
- **Company details.** The site names no company yet. Swedish law asks a site that sells a service
  to show its name, organisation number, address and e-mail (lagen om elektronisk handel, 8 §), and
  the privacy policy must say who is responsible for the data. Fill in `COMPANY` in
  `src/brand-core.ts` (name, org.nr, momsreg.nr once registered, street, postal code, city and
  styrelsens säte): the footer's Kontakt then lists them as the original's does, the privacy
  policy, terms and data processing agreement name the company, and the structured data gains its
  legal name, number and address. Change "Senast ändrad" on those three pages to the same day.
  The app's own legal pages (/terms, /privacy, /dpa, /subprocessors) are the original's and name
  its company, so the app forwards each of them to this site's page (`src/lib/legal/on-site.ts`).
  Once our own documents are written with the company's details (`LEGAL_PROVIDER` in
  `src/lib/legal/documents.ts`), remove the forwarding there and in `landing/src/brand.ts`
  (`LEGAL_PAGES`). The app's iXBRL `programvara` and the `legalEntity` in its branding still name
  the old company (`src/lib/bokslut/ixbrl/build-input.ts`, `src/lib/branding/service.ts`); filing
  annual reports also needs our own agreement with Bolagsverket.
- **Our own public repository.** The code is AGPL-3.0, and the site says the code is open. A
  hosted, changed version must offer its users its own source, so the app's source link
  (`src/components/branding/SourceCodeFooter.tsx`) needs our repository instead of the
  original's. The CLI, the stdio bridge and the Claude Code plugin keep their old names until then.
  So does the app's way to share an instruction with everyone: it opens a new file in the
  original's skills repository and reads shared instructions back from there
  (`COMMUNITY_REPO` in `src/lib/agent-skills/community-repo-name.ts`), so it needs our own
  skills repository too.
- **Our production identity.** `src/lib/domains/production-white-label-backend.ts` names the
  original's hosted domain (accounted.se) and Supabase project, so the guard that keeps every
  production host on the production database protects their hosts, not ours. Set our domain
  (xn--bokfring-q4a.ai) and our Supabase project there before byråer get hosts of their own.
