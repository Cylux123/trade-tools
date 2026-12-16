# Trade tools

Tools and website for UK builders and carpenters, built and run by Claude for the owner (GitHub: Cylux123).

## The business
- Audience: UK builders and carpenters first. The owner asked for more trades on 15 Dec 2026, so quantity calculators now also cover tiling, decorating, plastering and landscaping, and (16 Dec) roofing, flooring, groundworks and insulation. Electrical, plumbing and glazing are deliberately left out for now (regulated or safety-critical: sizing needs a proper design).
- Positioning: "Get paid in full for every job": accurate pricing, client sign-off of quotes and extras, photo proof of work, stage invoices and automatic payment reminders.
- Plans: Free is not restricted. Pro (£12.99/month, £119/year, 14-day trial) adds profit per job, chase list, price import, branded documents, backup with photos. See `docs/AUDIT.md`.
- Free tools bring visitors in (stud wall planner, site tools); a paid app comes later.
- Budget is tiny: free hosting and free plans only until revenue comes in.

## Site
- Static site served by GitHub Pages from the `main` branch root (`.nojekyll` present).
- `index.html`: home page. `stud-wall-planner.html`: frame drawing, cut list, merchant order, quote. `site-tools.html`: spirit level, photo measure, AR tape measure (WebXR, Android Chrome only).
- Each page is one self-contained HTML file. Keep the plywood palette and Archivo font.
- UK units and spelling: mm, £, VAT at 20%, CLS timber sizes, 2400 × 1200 plasterboard.

## App (`app/`)
- Capacitor iPhone app around the same pages. Build the web layer with `node scripts/copy-web.mjs` (Node 24). Own screens are in `app/src`; the website pages are copied and given the shared shell by that script.
- Business data is on the phone only (`app/src/store.js`). Accounts (email login only: name, business, email) were approved by the owner and use Supabase Auth, see `docs/ACCOUNTS.md`. Do not move jobs, customers, quotes, invoices or photos to a server, and do not add other servers, without the owner agreeing.
- Mac builds run only by hand from the Actions tab (GitHub's Mac runners are slow).
- See `docs/AUDIT.md` for screens, gaps and risks.

## Rules
- Quantities and measurements are estimates: every tool says to check on site.
- No invented testimonials, results or statistics. Cite sources for public figures.
- Marketing skills (MIT, from coreyhaines31/marketingskills) live in `.agents/skills/`. Read `product-marketing` first for any marketing task.
- Never commit secrets, customer data or API keys: this repository is public.
- Security and legal: see `docs/SECURITY.md` and `docs/LEGAL.md`. No third-party requests from pages (fonts are self-hosted). Escape every user string. Rebuild (`node scripts/copy-web.mjs`) after changing `config.js` so the content security policy names the sign-in server.
