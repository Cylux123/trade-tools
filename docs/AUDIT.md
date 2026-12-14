# Trade Tools: code and screen audit

Written at the start of Milestone 1 (14 December 2026), as the product blueprint asks. Kept short on purpose.

## Technology
- **Website:** three self-contained HTML files (`index.html`, `stud-wall-planner.html`, `site-tools.html`), served by GitHub Pages. No build step.
- **App:** `app/`. A Capacitor 9 iPhone shell around the same pages. `app/scripts/copy-web.mjs` builds `app/www` from the website pages plus the app's own screens in `app/src`. Native code is `app/ios/App/App/TradeNative.swift` (ARKit tape measure, PDF).
- **Data:** on the phone only (`app/src/store.js`): localStorage, mirrored into the iPhone's preferences store in the app. One JSON document with customers, jobs, quotes and business details. Backup and restore from Profile.
- **No accounts, no server, no cost.**

## Screens (after Milestone 1)
| Screen | What it does |
|---|---|
| Home | Quotes out, jobs in progress, New job, tool tiles, recent jobs |
| Tools | Hub for the calculators and measuring tools |
| Stud wall planner | Frame drawing, cut list, merchant order, quote. Saves into a job |
| Cutting list | Pieces to cut, stock lengths, kerf, offcuts, cost. Saves into a job |
| Site tools | Photo measure, spirit level, AR tape. Each can save to a job |
| Jobs / Job | List with search and status; job record with customer, site, status, notes, measurements, wall, cutting list, quotes |
| Business / Customers | Quote list and totals; customer list |
| Quote | Printable quote with business details, editable lines, VAT, expiry, terms, status; PDF in the app, print on the web |
| Profile | Business details, quote terms, backup, restore, erase |

## Missing against the blueprint (not built yet)
Invoices and stage payments, payment reminders, expenses, profit per job, photos on jobs, scheduling and tasks, teams and permissions, customer sign-off link, other trades, sheet-material (2D) optimiser, supplier prices, accounts and cloud sync, AI.

## Technical risks
1. **Data lives on one phone.** Mitigated by backup files and the preferences mirror, but a lost phone with no backup loses the data. Cloud sync is a later decision.
2. **Apple review (guideline 4.2).** The app must feel like more than a website: AR, PDF, share sheet, haptics, offline storage and saved jobs are the native parts. Needs more before submission.
3. **iPhone code is untested.** The Swift has never been compiled or run (no Mac available here; GitHub's Mac runners were queued for over an hour). Expect to fix errors on the first real build.
4. **Camera and AR measurements are estimates.** They are labelled as such everywhere.
5. **Photos in localStorage would exceed its limit.** Photo storage must use the phone's file system when added.
6. **Quote and planner totals can differ by 1p** because the quote rounds each line to pence.
7. **Calculations are checked only on one example** (4200 × 2400 wall, one door: 13 × 2.4 m, 7 sheets, £492.17). They need an independent check against a carpenter's own working.

## Next milestone
Invoices (deposit, stage, final), outstanding balances, overdue reminders, and profit per job.
