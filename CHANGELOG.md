# Changelog

## Unreleased: Hiring planner and fundraising timeline

- **When do we need to start raising?** A new card under Plans, also on the demo. It works back
  from the run-out date at today's burn to the date to start raising, so a round (6 months to start
  with) closes with runway still left (3 months), and says roughly how much to raise for 24 months
  of runway. Past the start date it says to start now, and when the cash runs out sooner than a
  round takes, to cut burn and look at a bridge. Copilot answers "When do we need to start
  fundraising?" without AI, and has a get_fundraise_timeline tool.

- **What does this hire cost?** A new card under Plans, also on the demo: enter a role, a monthly
  salary, taxes and benefits (20% to start with) and a start month. It shows the runway the hire
  costs in months and days at today's burn, the new date the cash runs out, and whether you're
  still default alive on your revenue trend. The maths is the same as "runway it costs" and the
  Plan ahead projection, in integer cents, with no AI in it.
- **Copilot** answers "What would a $10,000/month hire cost us?" without AI, and with AI on it can
  price any salary and start date (a new get_hire_cost tool).

## 2026-11-07: Steadier at scale, kinder to keyboards

### Fixed

- **Uploads.** A second click while files were still being read uploaded them twice (and the first
  upload then said "Saved 0 new"). A file of more than about 120,000 rows crashed the upload form.
  Missing cash or files now mark that field, tie the message to it and move the cursor there.
- **Big exports read about twice as fast.** Vendor matching is cached by cleaned descriptor, and the
  price-change detector no longer slows down on years of weekly charges. Saving a category fix no
  longer re-runs the whole analysis. The grader refuses files that add up to over 40 MB instead of
  freezing the tab.
- **Your time zone.** Rows dated your today count as happened in your own time zone, not UTC's
  (a cookie holding the zone name, set only once you're signed in; see the privacy page).
- **Numbers.** With cash already below zero, the forecast range said "-2.0 months"; it now says
  zero (or never runs out, if the company makes money), like the headline. No "-$0", "−$0" or
  "-0.0%" anywhere; Why burn moved leaves out vendors whose change rounds to $0. An empty bank feed
  no longer crashes the analysis.
- **Sign-in.** "Use a different email" after the link is sent; someone signed in with an address
  that can't get in can sign out from the notice. Addresses the browser accepts (a=b@acme.com) are
  accepted.
- **Investor links.** Revoking asks first and removes the copy box; an expired or revoked link tells
  the investor so.
- **Keyboard and screen readers.** Focus stays put after saving, dismissing, removing a teammate or
  disconnecting Slack; finding and team buttons say what they act on; Escape closes the category and
  budget editors; Home/End move between agent tabs; errors on settings are tied to their fields;
  removing a teammate and disconnecting Slack ask first.
- **Grader.** A slow file read can't bring older files back over a newer pick, and a file that can't
  be read says so.

## 2026-11-06: Self-serve companies

Runway now serves many companies from one deployment. A founder signs in with an email link, gets a
private company, uploads exports from their bank and cards, and sees their own dashboard. The public
demo, the free grader and the public site work exactly as before.

### For founders

- **Sign in with an email link.** No password. Invite-only during early access. Sign-in brings you
  back to the page you asked for, and a signed-in founder opening `/login` goes straight to their company.
- **Upload bank and card exports.** Files are read in your browser and previewed before anything is
  sent. Most layouts work: Posting/Transaction Date, Payee/Merchant, Amount or separate
  Debit/Credit columns, a summary block above the header, files with no header row, cards that list
  charges as positive (detected, or flip a file by hand), trailing minus signs, day-first dates.
  OFX, Quicken (QFX) and QuickBooks (QBO) downloads work too, in the grader as well, and a
  bank download's balance is offered as today's cash (each account once, with its date). Amounts in other currencies are refused rather than guessed. Re-uploading an overlapping export
  adds nothing twice. No data yet? "Fill in a sample export" shows how it works.
- **Update today's cash without a file.** Cash moves daily and exports don't; anyone on the team can
  type the new balance on the upload page and the runway uses it at once. The page shows when cash was
  last entered, and the dashboard asks for a fresh figure once it's a week old.
- **Transactions page.** Search every transaction by vendor, the bank's description or cardholder;
  filter by category, month and money in or out, with totals for the whole match, and download
  exactly what matched as a CSV. "Most spent with" ranks the vendors behind the totals, and a
  vendor's own view lets you fix its category right there. Works on the demo too.
- **Monthly budgets.** Set a budget per spending category. The dashboard shows this month so far,
  where it's heading (recurring bills still due plus one-off spend at its pace) and last month, and
  the Monday digest names any budget that's over or heading over. The card also says what runway
  the budgets would buy if spending came down to them. Copilot answers "Are we on
  budget this month?" from the same numbers. The demo has a sample set. With the company's Slack
  connected, the daily job posts there the day a budget goes over (once per budget per month;
  changing the amount re-arms it). Adding a budget offers a starting amount: the last 3 full
  months' average for that category, rounded up to $100.
- **Already scheduled: 30 days ahead.** Every recurring charge expected over the 30 days from the date your data runs to
  (payroll, rent, subscriptions) from its billing day and usual amount, the total, and the cash
  left after them.
- **Runway each subscription costs.** The recurring charges table (and its CSV) shows how many
  days of runway each charge costs: what you'd gain if it stopped, by the same arithmetic as
  ticking a finding. Past five years it reads "over 5 years", and a charge whose stopping alone
  would make you cash-flow positive reads "breaks even". In the CSV the days stay a number and
  those words go in a "Runway note" column beside them.
- **Needs a category.** Spending Runway couldn't categorise (it still counts in burn, but not in
  where the money goes, budgets or the 1099 list) is shown per month with its share, biggest
  vendors first, each a click from setting its category. Hidden under 1% of spending.
- **Who pays you.** Money in per payer per month over the same months as burn, with each one's
  share. When one customer is a big share, the card says what runway would be if they stopped
  paying. A payment processor's payouts (Stripe) are many customers, so they're never called the
  biggest one; refunds from vendors you pay don't count as customers. Copilot answers "Who pays
  us the most?".
- **1099 prep.** A dashboard card lists the contractors, lawyers and landlords paid by ACH, wire
  or check this year (last year until the end of March) who may need a 1099 from you: $600 or more
  for 2025 payments, $2,000 from 2026. Refunds are netted, card payments (which the card network
  reports) left out, known corporations and payroll platforms skipped (law firms kept), payees
  Runway can't place left off until someone sets them to Contractors, and those
  getting close are listed under the line. It downloads as a CSV for the accountant, and Copilot
  answers "Who needs a 1099 from us?". A list to check with W-9s, not tax advice.
- **Monthly cash P&L.** "Where the money goes" downloads a year of whole months as a CSV: net
  cash per category per month (money in positive, refunds netted, transfers and pending left out)
  and a net row that matches burn's monthly figures to the cent. For the accountant or the board.
  The free grader offers the same download, built in the browser (the files still never leave it).
- **Upload reminder in Slack.** When a company's data is two weeks old (when the alerts go
  quiet), the daily job reminds its Slack once for that export to upload a fresh one.
- **Add to your home screen.** A web app manifest lets a phone install Runway; it opens on the
  app. It stays reachable on password-protected deployments.
- **Spend by person.** Card spend per cardholder per month, over the same months as burn and
  after refunds, with their share of gross burn and biggest vendors; each name opens their
  transactions.
- **Why burn moved.** A dashboard card compares last month's net burn with the month before,
  vendor by vendor (new, stopped, up, down), plus the change in money coming in. It adds up to
  the cent, and each vendor links to its transactions that month. The free grader shows it too
  (in the browser, like the rest of it). The Monday digest and Copilot
  ("Why did burn change last month?") say the same.
- **Renewals in your calendar.** The "Coming up" card downloads the next year of annual,
  quarterly and $5k+ renewals as a calendar file, each with a reminder two weeks before.
- **Transactions by account.** The transactions page filters to one account (a card, savings,
  checking), with the same totals and download.
- **Runway alerts in Slack.** With the company's Slack connected, the daily job posts the day
  runway first drops under 12, 6 or 3 months, with the burn and the zero-cash date. It re-arms
  once runway is a full month back above the line, so a runway hovering at 6 doesn't flap.
  Transactions or cash two weeks old say nothing. The first run after connecting a channel says
  so if runway is already under a line; a new channel starts afresh. Every alert sent shows in
  the company's activity log, credited to Runway, for teammates who aren't in that channel.
- **Plans you can send.** The "default alive" planner keeps its settings in the address, so a
  plan (hires, a raise, growth, cuts) can be bookmarked or sent to a cofounder with "Copy link to
  this plan".
- **Your data, your call.** See what's stored per account, delete one account's rows or everything,
  and download it all as a CSV that uploads back cleanly. Settings downloads a copy of everything
  the company holds (team, transactions, cash, budgets, fixes, decisions, drafts, links, activity)
  as one JSON file, secrets left out.
- **Teams.** Invite up to nine teammates by email; they see and work on the same data. The owner can
  hand the company to a teammate; members can leave. Every accepted or dismissed finding shows who
  decided it and when.
- **Company settings.** Rename or delete the company (deletion removes everything in it).
- **Activity log.** Settings shows who uploaded, deleted, invited, changed settings, updated the cash
  or handed the company on, and when.
- **Monday digest in your own Slack.** Connect an incoming webhook in settings (a test message is sent
  first; the address is never shown in full). The digest says up front when your data is two weeks
  old or more.
- **Daily Autopilot for every company.** Each company's Inbox gets fresh drafts every morning.
- **Getting started** checklist on a new company's dashboard, and a nudge when the uploaded data
  gets old, or when one account's export stops two weeks or more before the others (its spending
  since would be missing from burn).
- **Faster.** A company with ~18,000 transactions loads its dashboard in about 0.3 s (was 1.3 s), with
  identical numbers.

### Numbers you can trust

- **Every surface says the same number.** The forecast range is identical on the dashboard, in
  Copilot and on a share page; the Slack runway alert rounds like the dashboard; cash below zero
  is 0 months, not a negative runway; Copilot names the months its forecast learned from.
- **Whole months only.** "Spending jumped", the investor update and "Where the money goes" never
  compare against a month the data only partly covers, and an export ending on a month's last
  day counts that month everywhere.
- **Bank files read more safely.** A customer's "ONLINE PAYMENT FROM ACME" is money in, not a card
  payoff that would hide the card's spend; a card's own payment rows stay payoffs; other
  currencies are refused whatever the column is called; "12 50" and amounts too big to be exact
  are refused rather than guessed; a later file's second identical charge is kept.
- **Billing dates.** A late or early posting doesn't skip or shift a cycle, quarterly bills stay
  in their months, and month-end bills stay on the month's end.
- A test runs 32 generated companies and checks the cards against each other to the cent.
- **The default-alive planner matches the headline.** For a short export it starts from the same
  months as burn; with cash below zero it runs out today (or never, when making money); month
  labels follow complete months; and a copied plan link keeps a typed growth rate (7.46%) instead
  of the measured one it rounds to.
- **Calendar and grader.** Renewals for two people whose names aren't in the Latin alphabet stay
  separate events. The grader's cash box reads dollars only (not 0x10 or 1e3). A shared grader
  link previews as the Runway Grader.
- **Accessibility.** The browser tests run axe on the landing page, grader, privacy page and demo
  and fail on any serious issue; the site logo link's name now matches its text.
- **One figure everywhere.** The gain from fixing waste is the difference of the two runways shown
  (12.2 → 12.7 is +0.5) on the dashboard, in Copilot and in the Autopilot memo; runway rounds the
  same way in all of them and in the Runway-over-time chart and sentence; and when acting would end
  the burn, the memo says runway becomes unlimited rather than "+0.0 months".
- **Category fixes stay where they belong.** A demo visitor's fixes change only their own view:
  exporting findings or loading the dashboard no longer writes their version into the shared demo
  store, and Copilot answers with the same fixed numbers the dashboard shows. A fix changes a
  vendor's category, not who it is: a known company left in its own category stays off the 1099
  list (moved to a 1099 category such as Contractors, it's listed: that's the person's call), Stripe's
  payouts stay "many customers", and a known company marked Revenue counts as a customer. A payee
  a person files as Other no longer shows among those Runway couldn't categorise. The AI vendor
  labeller can't call anything a transfer (which would take its money out of burn) or revenue
  (which would hide it from spending), and picking Transfer by hand says so before saving.
- **Bank files read as written.** A quote inside a field (DELL 27" MONITOR) no longer swallows
  every row after it; a quote that never closes is refused with its line. ".50", "12." and a
  Unicode minus read as amounts, rows over $100 billion are refused, and skipped rows are named by
  their line in the file, blank lines counted.
- **Scheduled payments wait for their date.** Uploaded rows dated after today aren't counted
  until then (the dashboard says how many), so a payment due on the 1st can't turn the month
  early or quiet the alerts. "Today" is the UTC date for uploads; the grader, which runs in your
  browser, uses your own date. Once a scheduled row's date arrives it counts, but it doesn't
  make an old upload look fresh: the stale-data banner, weekly digest and Slack nudge count from
  the last upload that added rows.
- **Safer approvals.** A dismissed finding's drafts leave the Inbox and can't be approved
  (reopening the finding brings them back); Copilot won't draft for one either. On the public
  demo, Inbox decisions show for the visitor but aren't saved for everyone.
- **Uploads that always go through.** A stray NUL character in a bank export (or half an
  emoji) no longer makes the whole upload fail; long non-Latin descriptions are sent in smaller
  pieces; and an account can't be named like Runway's own entered-cash account.
- **One digest a week.** A repeated or retried cron call doesn't post the Monday digest twice.
  Budget alerts are claimed only for the amount the run read, and a new Slack channel hears
  them afresh.

### For whoever runs it

- New settings: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (accounts), `SIGNUPS`
  (`invite` or `open`), `OPERATOR_EMAILS` (who gets `/admin` to invite founders from the
  waitlist with a button instead of SQL; operators need no invite themselves). `DATABASE_URL` is required with accounts. See DEPLOY.md, "Accounts".
- New migrations (run `npm run db:migrate`): accounts, teams, decision actor, rate limits, company
  Slack, digest order, company activity, activity cash, company budgets, budget alerts, runway alerts, activity alerts, stale nudge.
- `npm run verify:live` now checks the Supabase Auth settings (email sign-in on, sign-ups allowed,
  Confirm email on) and that every migration is applied.
- `npm run test:e2e` runs browser suites for sign-in, isolation, settings, teams and uploads against
  a local stand-in for Supabase Auth and a throwaway Postgres. CI runs them on every push.
- With accounts on, the operator's own Slack and Jira are never used for a company's data, and the
  env Rho feed is off (companies connect by uploading exports).

### Security

- Every company read and write is scoped by the company from the verified session; the proxy strips
  any client-sent identity header. Only an email Supabase has confirmed is trusted.
- Owner-only: rename, delete, delete uploaded data, manage the team, investor links, choose the Slack
  channel. Ownership changes are
  race-safe (tested with concurrent requests on Postgres).
- Sign-in and signup rate limits are shared across server instances, keyed by HMAC (no email or IP
  stored).
- Uploaded file contents never appear in logs (checked by the browser suites).
- Nine independent security reviews ran during this release; every critical, high and medium
  finding was fixed with a regression test.
