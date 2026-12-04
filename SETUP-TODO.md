# Setup TODO

Only items that require the owner, an account holder, or qualified review. Code, deployment, DNS, and a live email test are otherwise complete.

## Completed

- [x] GitHub repository created at `opxponline-tech/opxp-assessment` (public, `main`).
- [x] Cloudflare Pages project `opxp-assessment` created and deployed.
- [x] `assessment.opxp.online` CNAME attached and serving over HTTPS.
- [x] `RESEND_API_KEY`, `ASSESSMENT_TO_EMAIL`, and `ASSESSMENT_FROM_EMAIL` configured as Cloudflare secrets.
- [x] `opxp.online` verified in Resend with the Return-Path and tracking DNS records.
- [x] Live submission accepted by the endpoint (HTTP 200) and received by email with an attachment.
- [x] Legal business name confirmed as `OPXP Online`, a sole proprietorship. `privacy.html` now states this.
- [x] Resale license already held. No new business registration is needed.
- [x] Cross-linking added between `opxp.online`, the arbitrage desk, and the assessment site.

## Contact and business identity

- [ ] Confirm the assessment inbox. The site currently uses `assessment@opxp.online`.
- [ ] Confirm the assessment phone. The site currently uses `(443) 888-5054` from the public OPXP site.
- [x] Legal business name confirmed: `OPXP Online`, a sole proprietorship. No placeholder remains in `privacy.html`.
- [x] Resale license confirmed as already held. It should be shared with counsel for the resale-certificate review.
- [ ] Confirm the service territory wording. The site says Baltimore County, Maryland and nearby areas.
- [ ] Confirm that a one-business-day response target is realistic for current capacity.

## Brand asset

- [ ] Approve the text wordmark and CSS card-stack treatment, or supply the official OPXP logo file and update `index.html`, `privacy.html`, and `404.html`. No official logo asset was available, so the site uses a text wordmark rather than inventing a permanent mark.

## Privacy and legal

- [ ] Approve the privacy notice, including the proposed 90-day post-assessment retention period and the longer retention of purchase and transaction records.
- [ ] Obtain qualified legal review using `LEGAL-REVIEW.md`.
- [ ] Confirm seller-authority and bill-of-sale documents for purchases.
- [ ] Confirm whether the contact-permission language is sufficient for email, phone, and text outreach in the states served.
- [ ] Decide whether the privacy page needs an effective date other than the current draft date.

## Resend and launch checks

- [ ] Confirm the Resend plan's attachment limits cover a realistic 20 MB submission plus encoding overhead.
- [ ] Send a live submission with several real photos and confirm every attachment opens correctly.
- [ ] Test the form on a real phone, including the photo picker and HEIC files.
- [ ] Temporarily use an invalid `RESEND_API_KEY` in a preview environment and confirm the browser shows the failure message while preserving the form and selected photos. Restore the valid key.
- [x] Linked the assessment service from `opxp.online` and from the arbitrage desk. The assessment footer links back to the main site.
- [ ] Decide whether to add analytics or a Meta Pixel. None is included by default. If added, update the privacy notice, CSP, and consent approach first.
- [ ] Consider a Cloudflare WAF rate-limit rule or Turnstile for the submission endpoint after launch. Not required for the MVP.

## Social preview

- [ ] Confirm `assets/og-cover.png` is 1200x630 and acceptable, or replace it with approved brand artwork. A PNG has been rendered from the SVG; social platforms generally do not accept SVG previews.
