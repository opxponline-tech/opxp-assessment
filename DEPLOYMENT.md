# Deployment

Exact steps for publishing the assessment site as an isolated Cloudflare Pages project. Do not add it to the existing `opxp.online` repository.

## 1. Create the GitHub repository

From the project folder:

```bash
cd opxp-assessment
git init -b main
git add .
git commit -m "Build OPXP collection assessment site"
```

With an authenticated GitHub CLI:

```bash
gh repo create opxponline-tech/opxp-assessment --public --source=. --remote=origin --push
```

Without the CLI, create `opxponline-tech/opxp-assessment` in the GitHub UI as a public repository with no README, then:

```bash
git remote add origin git@github.com:opxponline-tech/opxp-assessment.git
git push -u origin main
```

## 2. Connect the repository to Cloudflare Pages

In the Cloudflare dashboard:

1. Go to Workers & Pages.
2. Choose Create, then Pages, then Connect to Git.
3. Authorize GitHub if needed and select `opxponline-tech/opxp-assessment`.
4. Project name: `opxp-assessment`.
5. Production branch: `main`.

## 3. Build settings

- Framework preset: None
- Build command: leave empty
- Build output directory: `/` (repository root)
- Root directory: leave empty
- Node compatibility: not required for the static site; the Function is compiled by Pages automatically

The `functions/` directory is detected automatically. Do not move the site into a nested output directory.

## 4. Add the Resend API key

In the Pages project, open Settings, then Environment variables (or Secrets), and add for Production and Preview:

```bash
npx wrangler pages secret put RESEND_API_KEY --project-name opxp-assessment
```

Paste the key when prompted. The key must be allowed to send from the verified domain. Never commit it.

## 5. Set the recipient address

Add `ASSESSMENT_TO_EMAIL` with the inbox that should receive assessments:

```bash
npx wrangler pages secret put ASSESSMENT_TO_EMAIL --project-name opxp-assessment
```

Use an address the team actually monitors. Confirm it before launch.

## 6. Set the sender address

Add `ASSESSMENT_FROM_EMAIL`, for example `assessment@opxp.online`:

```bash
npx wrangler pages secret put ASSESSMENT_FROM_EMAIL --project-name opxp-assessment
```

This address must be on a domain verified in Resend. It is intentionally not hardcoded in the Function.

Optionally add `PUBLIC_SITE_URL=https://assessment.opxp.online`. If omitted, the Function falls back to that value.

## 7. Verify the sending domain in Resend

1. In Resend, add the `opxp.online` domain.
2. Add the SPF and DKIM DNS records Resend provides to the Cloudflare DNS zone.
3. Wait for verification to complete.
4. Confirm the chosen sender address is permitted.
5. Send a test email from the Resend dashboard.

Do not deploy the contact form to public traffic until this step succeeds.

## 8. Deploy

A push to `main` triggers a production deployment. A push to another branch creates a preview deployment.

For a direct upload instead of Git integration:

```bash
npx wrangler pages project create opxp-assessment --production-branch main
npx wrangler pages deploy . --project-name opxp-assessment
```

Record the returned deployment URL. Do not describe the site as live until this returns a confirmed result.

## 9. Attach the custom domain

In the Pages project:

1. Open Custom domains.
2. Choose Set up a custom domain.
3. Enter `assessment.opxp.online`.
4. If `opxp.online` is in the same Cloudflare account, Cloudflare creates the DNS record. Otherwise, create the CNAME target shown by Pages.

## 10. Confirm DNS and HTTPS

```bash
dig +short assessment.opxp.online
curl -I https://assessment.opxp.online/
```

Confirm the certificate is active and the response includes the headers from `_headers`. The HSTS header is already present but only takes effect over HTTPS. If the domain is not yet serving HTTPS, remove or delay HSTS until it is.

## 11. Send a real test submission

On the deployed site:

1. Enter a real name and a monitored email and phone.
2. Select a submitter type, categories, quantity, organization, outcome, and a future deadline.
3. Attach one overall photo and two close-ups within the limits.
4. Accept both confirmations and submit.
5. Confirm the browser shows the success message.

## 12. Check that photos arrive

Open the receiving inbox and confirm:

- Every field is present and readable.
- Conditional professional or inherited answers appear when applicable.
- The photo count matches and all attachments open.
- The subject includes category, quantity, ZIP, and received date.
- The message states that the assessment is informal and non-binding.

If attachments are missing or rejected by Resend, check the provider's attachment limits and the Function response, not the browser console alone.

## 13. Test the failure path

Use a preview environment, not production traffic:

1. Temporarily set `RESEND_API_KEY` to an invalid value.
2. Submit the form with a small photo.
3. Confirm the site shows the failure message and keeps the entered information and selected photos.
4. Confirm the API returns a generic error and does not claim success.
5. Restore the valid key and redeploy or update the secret.

Do not leave the invalid key in production.

## 14. Update canonical and sitemap URLs

If the final domain differs from `assessment.opxp.online`:

- Update the canonical link and Open Graph URLs in `index.html`.
- Update the canonical link in `privacy.html`.
- Update `robots.txt` and `sitemap.xml`.
- Update `PUBLIC_SITE_URL`.

If the domain is unchanged, no edit is needed.

## 15. Link from the main site if desired

This project is intentionally separate. If OPXP wants a link from `opxp.online`, add it in the main site repository with the owner's approval. Do not merge this repository into the main site.

## Post-launch checks

```bash
curl -i https://assessment.opxp.online/
curl -i -X POST https://assessment.opxp.online/api/assessment
```

The first should return the page with security headers. The second should return a 400-level validation response, not a 500 or a success. A GET to the endpoint should return 405.

Then verify:

- The privacy page loads and is linked in the footer.
- `robots.txt` and `sitemap.xml` are reachable.
- The social preview image resolves at `/assets/og-cover.png`.
- No console errors appear on mobile or desktop.
- The WAF or Turnstile enhancement is scheduled if desired.
