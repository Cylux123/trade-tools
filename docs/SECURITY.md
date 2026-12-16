# Security

What is in place (16 Dec 2026) and what is not.

## In place
- **Data stays on the phone.** Jobs, customers, quotes, invoices, photos and prices are never sent to a server (see CLAUDE.md). Only account details (name, business, email, phone) go to Supabase when the owner chooses to sign up.
- **Content Security Policy** on every page (app and website), added by `app/scripts/copy-web.mjs`: only the app's own files, the sign-in server named in `app/src/config.js`, no plugins, no outside frames' forms. Rebuild after changing `config.js` so the policy lists the right server. Pages still need inline scripts, so the policy does not stop injected inline script on its own; the escaping below does.
- **No third-party requests.** The website used Google Fonts; the Archivo font files are now served from `fonts/`. No analytics, no cookies, referrer sent to nobody.
- **Escaping.** Every user-entered string is escaped before it is put in a page. Test `e2e_sec` fills every text field, signature and logo with hostile markup and opens 23 screens: nothing runs or appears.
- **Signatures** are only drawn if they are a PNG data URL (`UI.safeSig`).
- **Backups:** a backup file cannot set the plan or the PIN lock, and cannot pollute object prototypes (tested).
- **PIN lock** (Profile): 4 to 6 digits, stored as a salted PBKDF2-SHA-256 hash (150,000 rounds), asked on launch and after 30 seconds in the background; 5 wrong tries cause a growing wait; "Forgot PIN" erases the phone's data. Not in backups.
- **Accounts:** email login through Supabase Auth; only the public URL and anon key may be in the repo; the delete-account flow exists (Apple 5.1.1(v)).
- **GitHub Actions** have read-only permissions.
- **Apple privacy manifest** `app/ios/App/App/PrivacyInfo.xcprivacy` (no tracking; email, name, phone collected for app functionality; UserDefaults reason CA92.1).

## Not in place (be honest about these)
- The PIN is a screen lock, not encryption. Data in the web view storage is protected by the phone's own passcode and encryption, not by us.
- No Face ID or Touch ID (needs native code).
- The Swift code and the privacy manifest have never been built on a Mac. Run the iOS build from the Actions tab and fix any red result.
- The fingerprints on signed records are tamper evidence on the phone only.
- No penetration test. Supabase row-level security must be checked once the project exists (`docs/ACCOUNTS.md`).
- Dependencies are not scanned automatically. Turn on Dependabot alerts in GitHub (Settings, Code security).

## Owner tasks
1. GitHub: Settings, Code security: turn on Dependabot alerts, secret scanning and push protection (free for public repos).
2. After creating Supabase: put only the Project URL and anon key in `config.js`, never the service_role key; enable row-level security on any table you add.
