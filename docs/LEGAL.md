# Legal checklist (UK, 16 Dec 2026)

This is a to-do list, not legal advice. Have a solicitor or a legal-document service check the terms and privacy policy before launch.

## Done in the code
- Privacy policy (`privacy.html`) and terms of use (`terms.html`), linked from Profile, the Pro screen and the account sign-up screen.
- Pro screen shows price, length, auto-renew wording, restore, and links to terms and privacy (Apple guideline 3.1.2 asks for a functional link to the privacy policy and Terms of Use in the app and in App Store Connect).
- In-app account deletion (Apple 5.1.1(v)).
- Every tax or legal helper says "a guide, not advice": CIS, reverse charge, late-payment claim, mileage, quarterly summary.
- Estimates wording on calculators; no invented testimonials or statistics (CLAUDE.md).
- No cookies, analytics or third-party requests on the website or in the app.

## Owner must do
1. **Add your name or trading name, a contact email and a postal address** to `privacy.html` and `terms.html` (marked in yellow). Needed before the App Store.
2. **ICO data protection fee.** Anyone, including sole traders, processing personal data must pay unless exempt; tier 1 (turnover up to £632,000 or up to 10 staff) is £52 a year, £47 by direct debit (ICO fee guide). Once you hold account emails you are probably a controller. Use the ICO's free self-assessment tool at ico.org.uk to check whether you must pay.
3. **App Store Connect:** put the privacy policy URL in the Privacy Policy field, the terms URL in the App Description (or a custom EULA), and fill in the App Privacy answers to match `PrivacyInfo.xcprivacy` (email, name, phone, linked to the user, for app functionality, not used for tracking).
4. **Supabase:** choose a region, say where it is in the privacy policy, and accept Supabase's data-processing terms.
5. **Subscriptions:** set up the products in App Store Connect with the same prices as the app (£12.99 monthly, £119 yearly, 14-day trial) and replace the local preview trial with StoreKit or RevenueCat before submission. If you add RevenueCat, update the privacy policy.
6. **Accountant check** of the CIS, reverse-charge and quarterly wording once, so you are happy to stand behind it.
7. **Insurance:** consider professional indemnity cover once real customers use the quote and tax helpers.
