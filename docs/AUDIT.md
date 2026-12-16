# Trade Tools: code and screen audit

Written at the start of Milestone 1 (14 December 2026), as the product blueprint asks. Kept short on purpose.

## Technology
- **Website:** three self-contained HTML files (`index.html`, `stud-wall-planner.html`, `site-tools.html`), served by GitHub Pages. No build step.
- **App:** `app/`. A Capacitor 9 iPhone shell around the same pages. `app/scripts/copy-web.mjs` builds `app/www` from the website pages plus the app's own screens in `app/src`. Native code is `app/ios/App/App/TradeNative.swift` (ARKit tape measure, PDF).
- **Data:** on the phone only (`app/src/store.js`): localStorage, mirrored into the iPhone's preferences store in the app. One JSON document with customers, jobs, quotes and business details. Backup and restore from Profile.
- **Accounts are login only (see ACCOUNTS.md); business data stays on the phone. No cost.**

## Screens (after Milestone 1)
| Screen | What it does |
|---|---|
| Home | Quotes out, jobs in progress, New job, tool tiles, recent jobs |
| Tools | Hub for the calculators and measuring tools |
| Stud wall planner | Frame drawing, cut list, merchant order, quote. Saves into a job |
| Cutting list | Pieces to cut, stock lengths, kerf, offcuts, cost. Saves into a job |
| Site tools | Photo measure, spirit level, AR tape. Each can save to a job |
| Jobs / Job | List with search and status; job record with customer, site, status, notes, measurements, photos (Before, During, After, Issue), wall, cutting list, quotes, invoices |
| Business / Customers | Owed and overdue totals, invoice list, quote list; customer list |
| Quote | Printable quote with business details, editable lines, VAT, expiry, terms, status; PDF in the app, print on the web |
| Invoice | Printable invoice (deposit, stage, final, extra), payments, overdue status, reminder messages to text or email, PDF in the app |
| Look picker | First launch asks for one of four looks (Hi-vis, Blueprint, Clean, Night shift); changeable in Profile. Stored in the profile, so backups keep it |
| Profile | Looks, business details, how to pay, due days, quote terms, backup, restore, erase |

## Missing against the blueprint (not built yet)
Expenses, profit per job, photos on jobs, scheduling and tasks, teams and permissions, customer sign-off link, other trades, sheet-material (2D) optimiser, supplier prices, accounts and cloud sync, AI.

## Technical risks
1. **Data lives on one phone.** Mitigated by backup files and the preferences mirror, but a lost phone with no backup loses the data. Cloud sync is a later decision.
2. **Apple review (guideline 4.2).** The app must feel like more than a website: AR, PDF, share sheet, haptics, offline storage and saved jobs are the native parts. Needs more before submission.
3. **iPhone code is untested.** The Swift has never been compiled or run (no Mac available here; GitHub's Mac runners were queued for over an hour). Expect to fix errors on the first real build.
4. **Camera and AR measurements are estimates.** They are labelled as such everywhere.
5. **Photos in localStorage would exceed its limit.** Photo storage must use the phone's file system when added.
6. **Quote and planner totals can differ by 1p** because the quote rounds each line to pence.
7. **Calculations are checked only on one example** (4200 × 2400 wall, one door: 13 × 2.4 m, 7 sheets, £492.17). They need an independent check against a carpenter's own working.

## Photos: known gaps
- Stored in the phone's IndexedDB (shrunk to 1600 px). Not in backup files yet, so a lost phone loses them. Next step is saving to the phone's file storage and into backups.
- Camera capture and the photo library were only tested in a desktop browser with test pictures, not on an iPhone.
- Photos are not yet attached to quotes, invoices or a shareable proof-of-work report.

## Invoices: known gaps
- Layout not checked against HMRC rules for VAT invoices. Treat as a working draft until an accountant has looked at it.
- Final invoice VAT is 20% of the remainder, so across a job the VAT can differ from the quote's by 1p.
- Reminders are written by the app but sent by the owner (text, email or share). Nothing is sent automatically, because that needs a server.
- Overdue is worked out when a screen opens, so there are no push notifications yet.
- Tested in a desktop browser only: not on a phone, and the native PDF and share code has never been compiled.

## Next milestone
Profit per job (estimated against actual costs), then client sign-off of quotes and extras (needs a cloud decision).

## Extra work sign-off and receipts
- Extra work (`extra.html`): a priced change to the job, signed off by the customer's finger signature on the phone, or recorded as agreed by text or email, or declined. Approved extras can be billed as their own invoice. Editing is locked until the sign-off is reopened.
- Receipts (`receipt.html`): shows the payments recorded on an invoice, as a part-payment receipt or a paid-in-full receipt. Send as PDF or text.
- Known gaps: the sign-off is on this phone only (no link the customer can open themselves); a drawn signature is a record, not a legally verified e-signature; extras do not yet change the original quote total; receipts and extras are not yet in the proof-of-work report.
- Quotes now have the same sign-off as extras (finger signature, agreed by text or email, declined). A signed quote is locked until reopened. The signature is a record on this phone, not a verified e-signature, and the customer cannot sign from their own device yet.

## Quote lines, prices and VAT
- Every line on a quote, invoice and extra-work document is quantity × unit × price each (price kept to 4 decimals, so 3.5p screws work), with a name that can be changed. Older lines with only an amount open as 1 × that amount.
- VAT is chosen per document (none, 20%, 5% or 0%) and can be overridden per line. VAT is worked out per rate and shown per rate on the document. Rates are the builder's choice; the app does not decide which applies (gov.uk lists standard 20%, reduced 5%, zero 0%).
- Deposit and stage invoices are split by VAT rate when the quote has more than one; the final invoice deducts each part.
- The planner works each cost line to the penny, so the planner total and the quote total agree.
- My prices (Profile > My prices): the builder's own materials and rates (name, unit, price, usual VAT). "From my prices" adds one to a quote, invoice or extra work; "Save lines to my prices" saves a quote's priced lines (updates a price with the same name and unit). On the phone only, in the backup file. No prices are pre-filled: the app does not know merchant prices.
- First launch: after the welcome screen a "Set your prices" screen (setup.html) comes pre-filled with a standard 19-item carpentry and building list (T.STARTER in app.js) at rough example prices before VAT, not researched merchant prices; the builder edits them and only rows left with a price are saved, and a message says they can be changed in Profile > My prices. It is skipped if prices already exist or it was done once (profile.setupDone).
- The stud wall planner and cutting list have a "£ My prices" button in the top corner (back returns to the calculator and its job).
- My prices also has an "Add the standard list" button (adds any missing items, no duplicates). The example prices are my rough placeholders; check them against real merchant prices before treating them as typical.
- Known gaps: the planner's own price boxes do not read from My prices; no VAT domestic reverse charge or CIS handling; per-line VAT is not validated against anything; invoice VAT layout has not been checked against HMRC rules.

## Price book and job prices (replaces the plain My prices list)
- Your rates: day rate, markup on materials and VAT registered, set with + / − buttons. The day rate drives "Your day rate" and "Your hourly rate" in the list, all labour in job prices, and the planner's labour.
- Items have a category (with an icon) and a kind: material (what you pay; markup added for the customer, rounded to the penny) or fixed price. Category chips, search, and a one-tap ±5% / ±10% move of every material price with undo.
- Starting list (27 items): CLS 38 × 63 (£1.88/m), CLS 38 × 89 (£2.72/m) and 12.5 mm plasterboard 2400 × 1200 (£12.08) are Travis Perkins retail prices before VAT, read on 15 Dec 2026; the rest are rough examples. "Checked price" is cleared when a price is changed.
- Job prices (kits): six starters (stud wall per m², hang a door, skirting per m, architrave per door side, loft boarding per m², box in pipes per m). Each is materials per unit plus labour hours per unit, priced from the book; editable, and new ones can be made. Quantities are rules of thumb, not checked against manufacturers' guidance.
- Quotes, invoices and extras: "Add a job" (pick a job, say how much, optional length × height, itemised or one line; countable materials rounded up, labour in hours or days) and "From my prices" (category chips, customer price).
- First launch: four choices with no typing (day rate, markup, VAT, merchant prices cheaper / same / dearer). Skip still adds the standard list.
- Stud wall planner in the app: timber, board and screw prices, day rate, markup and VAT come from My prices (summary card; "Use different prices for this wall" per job). Labour days are worked out from wall area × the stud wall job's hours per m² (½ for frame only, ¾ for one side) unless typed in. Height buttons 2.4 / 2.7 / 3.0 m. The public website planner is unchanged apart from penny rounding.
- Cutting list in the app: timber price chips from My prices.
- Known gaps: no supplier price import (CSV) yet; kits do not adjust for openings; labour-day estimate ignores openings; the one-line job price is per unit, so it can differ by pennies from the itemised total.

## Add a job screen simplified (15 Dec 2026)
The builder said the job screen ("Fit skirting board") was still confusing. It now asks one plain question per job (for example "How many metres of skirting?"), with a one-line hint, then shows one big price ("before VAT") and a single line saying what is included. The itemised list sits behind "See what is included". "Itemised / One line" became a switch, "Show the customer one price". Walls and loft floors ask length and width, with "I already know the area" as the shortcut. Questions and hints for the six standard jobs live in `ASK` in `app/src/app.js`; custom jobs fall back to "How many <unit>?". Not yet tried by a real builder.

## More materials and subcategories (15 Dec 2026)
The standard price list grew from 27 to 124 items (116 materials) and every item now has a subcategory (`sub`), for example Timber → Battens, Boards → Plywood and OSB. New category: Flooring. Subcategories are listed in `T.SUBS` in `app/src/app.js`; the standard list is `T.STARTER`. They show as a second row of chips under the category chips on My prices and in the "From my prices" picker, and as "Type" in the edit sheet. Items saved before this change get a subcategory from the standard list by key (`fixItem`); custom items with none sit under "Other" in their category. The cutting list timber chips now scroll sideways. Still only three prices are real (Travis Perkins retail ex. VAT, 15 Dec 2026); every other starting price is a rough example. "Add the standard list" adds any items an existing user is missing.

## Small starting list, browse the rest (15 Dec 2026)
The builder said the 124-item list was too much. New users, and "Add the standard list", now get only the 27 everyday items (`T.CORE` in `app/src/app.js`). The other 97 stay in `T.STARTER` and are added from "Add more materials" on My prices: pick a category, tap an item to add it, or "Add all" for a subcategory (`T.priceAddKeys`). Added items show as added. Existing users keep whatever they already have. Prices in the browse list are examples. Real merchant prices could not be read: Travis Perkins product pages show no price until a branch or postcode is chosen, and search snippets disagree.

## More calculators (builders and carpenters)
- One screen, `app/src/calc.html?c=<id>&job=<id>`, driven by `app/src/calcs.js` (pure functions, tested without a screen). Seven calculators: stairs, skirting and architrave, plasterboard, decking, concrete and screed, bricks and blocks, roof and rafters.
- Costs use the prices you pay from My prices (`T.cost`). Items with no price-book entry (concrete, bricks, rafters) are listed without a price.
- With a job open, the inputs and result are saved into `job.calcs` (on the phone only) and listed on the job screen.
- Stairs checks are the private stair limits for England in Approved Document K: rise 220 mm max, going 220 mm min, pitch 42° max, 2R+G 550 to 700 mm. Scotland differs (going 225 mm). Wales not checked. Source: designingbuildings.co.uk stair pages and gov.scot handbook; the official Approved Document K itself was not read.
- Assumptions to confirm: about 15 screws per m² of board, 2 deck screws per board per joist, 2,400 kg per m³ for bagged concrete, brick 215 × 65 and block 440 × 215 with 10 mm joints. Joist, rafter and stair timber sizes are deliberately not worked out (structural).
- Not covered: openings in boarding are one number, no mortar quantity, no hips or valleys on roofs. Other trades come later, one at a time. Tests: `e2e_calc.py` (42 checks, hand-worked numbers). Not tested on a real iPhone.

### Calculators: Add to a quote
- "Add to a quote" puts the materials on the job's draft quote (one is started if there is none) at the My prices selling price (cost plus mark-up). Items with no price-book entry go in at £0 to fill in. "Save to a job" keeps a result (the only action for stairs). Both ask which job when none is open. `T.addToQuote` in `app.js`. e2e_calc.py now 49 checks.

## Spirit level redesign
- Flat mode: wooden bezel, glass dome, centre ring and cross hairs. Edge mode: a wood and brass level body with a vial window and marks. Bubble has a glossy highlight and rolls with a small spring (steady movement if the phone asks for reduced motion). Green glow and a short vibration (where the browser allows it) when within 0.15°. New "Hold reading" button freezes the number and bubble.
- Drawn with CSS only, no images, so the page stays one file. Tested with simulated sensor readings (e2e_level.py, 13 checks); not tested on a real phone sensor.

## More trades (quantity calculators)
- Six new calculators in `calcs.js`, grouped by `trade` on the Tools screen: tiling (wall and floor tiles, adhesive, grout), decorating (paint, wallpaper), plastering (skim and corner beads), landscaping (paving, fencing). 13 calculators in all. Each has a drawing in `art.js`.
- Added price-book items for tiles, adhesive, grout, spacers, paving slab, fence panel and gravel board (placeholder prices, not checked). A calculator line missing from My prices now has an "Add these to My prices" button.
- Coverage figures that depend on the product (paint per litre, plaster per bag, adhesive per m²) are inputs with typical defaults and a "check the tin or bag" hint. Grout uses the standard joint-volume formula with 1.6 kg per litre. Typical defaults are my assumptions, not manufacturer data.
- Not built: electrical and plumbing (regulated, safety sizing), roof coverings, hips and valleys. Hand-checked numbers in `e2e_calc.py` (64 checks). Not tested on a real iPhone.

### Tools screen: trade groups
- Quantity calculators sit in one collapsible group per trade, with a count. Building and carpentry starts open; the open groups are remembered for the session. The calculator screen shows its trade above the title and only lists calculators from the same trade in its pill row.

### Tools screen: pictures and sub-groups
- Each trade header has a drawing. Building and carpentry has sub-headings: Framing and cutting (stud wall planner, cutting list, moved in from their own section), Stairs and roofs, Finishing and boarding, Outdoor and masonry. Trades with one sub-group show no sub-heading.

### Home shortcuts and tidier Tools
- Home "Tap to start": New job, Calculators (opens Tools), Spirit level, AR tape, My prices. Stud wall planner and cutting list moved into Tools under Building and carpentry.
- On Tools, each sub-heading in Building and carpentry is its own closed category (Framing and cutting, Stairs and roofs, Finishing and boarding, Outdoor and masonry), with a count. Open state is remembered for the session.

## Plans: Free and Pro (15 Dec 2026)
- Owner decisions: Pro £12.99 a month or £119 a year (saves £36.88), 14-day trial, free tier not restricted. Pro adds new features only.
- Pro features: profit per job (costs on jobs, business totals before VAT), chase list (late and due-soon invoices, tone by days late, last-chased log), price-list CSV import, logo and colour on quotes/invoices/extra work/receipts, backup with photos. Single reminders stay free.
- `app/src/pro.html`, `T.plan/isPro/startTrial`, `UI.proSheet/lockCard/docBrand` in app.js. Plan is stored on the phone and is not restored from backups.
- Tests: `e2e_pro.py` (49 checks, desktop Chromium only).
- **Before App Store submission:** the 14-day trial here is a LOCAL PREVIEW and can be reset by clearing data. Real subscriptions need StoreKit (e.g. RevenueCat Capacitor plugin) providing `window.TTStore {buy, restore}`; the preview trial switches itself off when that exists. Owner must enrol in the Apple Developer Program and create the subscription products. Also needed: privacy policy page, terms link on the Pro screen.
- Risk: backup with photos is one large text file; sharing it from the iPhone app via the text Share sheet is untested and may fail with many photos (needs a Filesystem plugin).
- Risk: profit only counts costs the user enters; totals use only jobs with costs entered.

## Pro batch 2 (15 Dec 2026)
Added, all phone-only and Pro-gated (free tier unchanged): quote follow-ups (`q.sentAt`, `T.followUps`), phone reminders (`T.reminderPlan`, `T.syncReminders`, `@capacitor/local-notifications`, switch in Profile), signed-record fingerprints (`T.seal*`, SHA-256 of the signed content, stored on the phone), job record and photo report (`proof.html`), quote templates, repeat customers, cash flow, expenses and mileage (`expenses.html`, HMRC simplified rates: 55p first 10,000 miles from 6 Apr 2026, 45p before, 25p after; source gov.uk/simpler-income-tax-simplified-expenses/vehicles), tax-year summary + CSV, stage planner. Linked expenses feed job profit.
- Tests: `e2e_pro2.py` (53 checks, desktop Chromium).
- NOT tested on a real iPhone: local notifications (permission, scheduling, the 64-pending cap is handled by capping at 60), PDF of the job record with photos, CSV/Share sheet. The plugin needs `npx cap sync ios` (done by the Mac workflow).
- Fingerprint wording: it shows a signed form was not edited on this phone after signing. It is not a legal e-signature service and can't stop someone who edits the stored data directly.
- Mileage rates change; the next change announced is 25p to 35p over 10,000 miles from 6 Apr 2027 (MoneySavingExpert). Update `T.MILE` then.
- Tapping a notification does not yet open the invoice (it just opens the app).
- Tax summary is a list of what the user entered, not tax advice; payments are shown including VAT.

## Pro batch 3 (16 Dec 2026)
- Late payment claim (invoice screen, overdue invoices, business customers only): interest = debt x (base rate + 8%) x days / 365, simple; fixed fee GBP 40 under 1,000, 70 from 1,000 to 9,999.99, 100 from 10,000. Source: gov.uk "charging interest on late commercial payments" and Late Payment of Commercial Debts (Interest) Act 1998 s.5A. The Bank of England base rate (the one in force on 30 June or 31 December before the debt became overdue) is typed in by the owner of the phone and remembered, not hardcoded. A different contract rate may override. Not legal advice.
- Completion sign-off: job screen, signature pad, stored in `job.completion` with a fingerprint; shown in the job record.
- Insights: win rate, average accepted quote, invoiced in last 12 months, owed and late, average days to be paid, top five customers. Pro only.
- Tests: scripts e2e_pro3 (25 checks) outside the repo.
- Not verified: a real iPhone.

## CIS and reverse charge (16 Dec 2026, Pro)
- Invoice: optional `cis` (0, 20, 30) and `rc` (reverse charge). Lines can be flagged `mat` (materials). `T.cisCalc` takes the rate off labour only (subtotal minus materials), not VAT. `T.payable` = total, less the VAT when reverse charge is on, less the CIS deduction; balance, status, receipts and chase use it.
- Profile: "I work as a CIS subcontractor", usual rate and optional UTR. New invoices start with that rate. Deposit and stage invoices keep the quote's labour/materials share so deductions add up across invoices.
- Sources: gov.uk CIS contractor guidance (20%/30%/0%, labour only); HMRC VAT reverse charge manual VATREVCON37100 (invoice must say reverse charge; VAT Act 1994 s.55A wording accepted).
- Not covered: monthly CIS statements, filing with HMRC, checking whether work falls within CIS or the reverse charge. The app says to check with an accountant.
- A HMRC letter (Nov 2026) gives GBP 640 paid on a GBP 1,000 invoice with GBP 200 materials at 20%; that looks inconsistent with the rule that materials are paid in full (we pay 840). Worth confirming with an accountant before relying on the wording.
- Tests: e2e_cis (26 checks) outside the repo.

## Quarterly summary (16 Dec 2026, Pro)
- `quarterly.html`: for each tax-year quarter (6 Apr-5 Jul, 6 Jul-5 Oct, 6 Oct-5 Jan, 6 Jan-5 Apr): income received before VAT, CIS taken off, costs by kind (expenses, mileage, job costs) and profit; CSV and text summary per quarter. `T.quarters`, `T.periodSummary`.
- Cash basis: payments counted when recorded, income = payment x subtotal / amount payable, so VAT is excluded and CIS is shown separately.
- Does not send anything to HMRC (needs recognised software and a server). Wording says so.
- Verified source: first quarter 6 Apr-5 Jul 2026 due 7 Aug 2026 (ICAEW). Later deadlines follow the 7th of the following month pattern; not separately verified. Thresholds: GBP 50,000 from Apr 2026, 30,000 Apr 2027, 20,000 Apr 2028 (gov.uk).
- Not covered: calendar-quarter election, accruals basis, VAT-inclusive cost entry.
- Tests: e2e_qtr (12 checks) outside the repo.

## Security and legal pass (16 Dec 2026)
See `docs/SECURITY.md` and `docs/LEGAL.md`. Added: content security policy, self-hosted website fonts, PIN lock, hostile-input test (e2e_sec, 27 checks), lock tests (e2e_lock, 17), terms page, rewritten privacy policy, Apple privacy manifest, read-only workflow permissions.

## More trades (16 Dec 2026)
- Four new trades, nine calculators in `app/src/calcs.js`: Roofing (tiles/slates and battens, guttering), Flooring (laminate, carpet and vinyl by roll width, levelling compound), Groundworks (trench, concrete and spoil, drain run), Insulation (loft rolls, rigid boards).
- Price-book rows added to `T.STARTER` only (not `T.CORE`), in new sub-categories: Carpet and vinyl, Levelling, Roofing and guttering, Groundworks and drainage.
- Risks: gauges, cover widths, coverage per bag and fixing rates are typical values, shown as inputs the user can change from the maker's data sheet. Drain falls, foundation depths and insulation thickness depend on regulations and design (Approved Document H, building control): each note says so. Glazing, electrical and plumbing left out on safety grounds.
- Tests: `e2e_trades` (14), `e2e_calc` counts updated (9 trade groups, 24 cards). `e2e_account` and `e2e_pro` need a `TT_NO_CSP=1` build because they call the mock sign-in server.
