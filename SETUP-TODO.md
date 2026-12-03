# Setup TODO

Only items that require the owner, an account holder, or qualified review. Code and deployment preparation are otherwise complete in this repository.

## Contact and business identity

- [ ] Confirm the assessment inbox. The site currently uses `assessment@opxp.online`.
- [ ] Confirm the assessment phone. The site currently uses `(443) 888-5054` from the public OPXP site.
- [ ] Confirm the legal business name for the privacy page and purchase documents. `privacy.html` currently contains `[OPXP LEGAL BUSINESS NAME, TO BE CONFIRMED]`.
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

## Cloudflare Pages

- [ ] Create or connect the `opxp-assessment` Cloudflare Pages project to the new repository.
- [ ] Use framework preset None, empty build command, output directory repository root, production branch `main`.
- [ ] Add `RESEND_API_KEY` as a secret.
- [ ] Add `ASSESSMENT_TO_EMAIL` as a secret or encrypted variable.
- [ ] Add `ASSESSMENT_FROM_EMAIL` as a secret or encrypted variable.
- [ ] Optionally add `PUBLIC_SITE_URL`.
- [ ] Confirm the `functions/` directory is detected and `/api/assessment` responds.
- [ ] Deploy and record the `*.pages.dev` preview URL.

## Resend

- [ ] Create the Resend account or use the existing one.
- [ ] Verify the `opxp.online` sending domain (SPF and DKIM records as Resend instructs).
- [ ] Confirm the sender address, recommended `assessment@opxp.online`, is accepted by Resend.
- [ ] Confirm the Resend plan's attachment limits cover a 20 MB submission plus encoding overhead.
- [ ] Send a real submission with several photos and confirm delivery, attachments, and reply-to behavior.

## Domain and DNS

- [ ] Attach `assessment.opxp.online` to the Pages project.
- [ ] Create the required DNS record in the `opxp.online` zone.
- [ ] Confirm HTTPS is active before relying on the HSTS header in `_headers`.
- [ ] Update `sitemap.xml`, the canonical URL, and Open Graph URLs if the final domain differs.

## Launch checks

- [ ] Send a live submission through the deployed form and verify the email and every attached photo arrive.
- [ ] Temporarily use an invalid `RESEND_API_KEY` and confirm the browser shows the failure message while preserving the form and selected photos.
- [ ] Restore the valid key.
- [ ] Test the form on a real phone, including the photo picker and HEIC files.
- [ ] Decide whether to link the assessment service from `opxp.online`.
- [ ] Decide whether to add analytics or a Meta Pixel. None is included by default. If added, update the privacy notice, CSP, and consent approach first.
- [ ] Consider a Cloudflare WAF rate-limit rule or Turnstile for the submission endpoint after launch. Not required for the MVP.

## Social preview

- [ ] Confirm `assets/og-cover.png` is 1200x630 and acceptable, or replace it with approved brand artwork. A PNG has been rendered from the SVG; social platforms generally do not accept SVG previews.
