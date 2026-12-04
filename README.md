# OPXP Collection Assessment

A focused, static acquisition funnel for OPXP Online at `https://assessment.opxp.online`.

Visitors send photos and basic details about a trading-card collection. OPXP reviews the submission manually and responds with one of four practical outcomes: a direct purchase offer, advice to separate selected items, a recommendation to use another sales channel, or confirmation that normal handling is appropriate. The service is a free informal assessment. It is not an appraisal, valuation, consignment, grading, or authentication service.

The site is plain HTML, CSS, and JavaScript. One Cloudflare Pages Function accepts the form, validates and sanitizes it, and sends the submission and photos through Resend. There is no database, account system, dashboard, payment flow, or automated valuation.

## Requirements

- Node.js 18 or newer
- npm
- A Cloudflare account for deployment
- A Resend account with a verified sending domain for live email

## Local development

```bash
npm install
npm run dev
```

`npm run dev` starts the Cloudflare Pages development server with Wrangler, usually at `http://localhost:8788`. It serves the static pages and the `/api/assessment` Function together. A plain static server will show the page but will not execute the submission endpoint.

Environment variables for local Function testing can be placed in `.dev.vars` (not committed):

```bash
RESEND_API_KEY=re_your_test_key
ASSESSMENT_TO_EMAIL=you@example.com
ASSESSMENT_FROM_EMAIL=assessment@example.com
PUBLIC_SITE_URL=http://localhost:8788
```

Without real Resend credentials the form will correctly show its failure message. Tests mock the provider and do not need credentials.

## Checks and tests

```bash
npm run check
npm test
```

- `npm run check` runs `tsc --noEmit` over the Function and test TypeScript.
- `npm test` runs the Vitest suites in `tests/`.

The suites cover required fields, email and ZIP validation, the honeypot, the minimum completion time, photo count and size limits, MIME types, filename sanitization, HTML escaping in email content, and success only after the email provider accepts the message.

There is no compilation step for the front end. `npm run build` only confirms the static site needs no build.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes | Resend API key used by the Function. Store as a Cloudflare Pages secret. |
| `ASSESSMENT_TO_EMAIL` | Yes | Inbox that receives submissions. |
| `ASSESSMENT_FROM_EMAIL` | Yes | Verified Resend sender address. Not hardcoded in source. |
| `PUBLIC_SITE_URL` | No | Public base URL used in the email footer. Defaults to `https://assessment.opxp.online`. |

Never put `RESEND_API_KEY` in `assets/script.js` or any other browser file. The browser only posts to the same-origin endpoint.

## Email flow

1. The browser validates the form and posts `multipart/form-data` to `/api/assessment`.
2. The Function rejects non-POST methods, non-multipart bodies, oversized requests, and invalid fields.
3. Photos are checked for count, per-file size, total size, and allowed MIME type. Filenames are sanitized.
4. Text values are escaped before being placed in the HTML email body.
5. The Function calls the Resend REST API with the submission as the body and photos as attachments.
6. The endpoint returns success only after Resend returns a message ID. A provider error returns a generic failure response and is not reported as success.

The email includes every submitted field, conditional professional or inherited-collection answers, contact and ownership representations, UTM attribution when present, and the number and names of attached photos. It states that the assessment is informal and non-binding.

## Security behavior

- Same-origin form submission; no API keys in client code.
- Hidden honeypot field named `website`.
- Hidden `form_started_at` timestamp; submissions under two seconds are rejected, and timestamps more than five minutes in the future are rejected.
- The request body is read through a hard 21 MB byte cap before multipart parsing, so a missing or forged `Content-Length` header cannot bypass the limit.
- Maximum 12 photos, 8 MB each, 20 MB total.
- MIME allowlist and file-signature checks for JPEG, PNG, WebP, HEIC, and HEIF. Renaming another file type to an image extension is rejected.
- Server-side required-field validation independent of the browser.
- HTML escaping before email composition; filenames stripped of paths and unsafe characters.
- Generic public error messages that do not expose provider or server details.
- Security headers and a restrictive Content Security Policy in `_headers`.
- No submission bodies, photos, API keys, or full addresses written to logs.
- No analytics or advertising trackers are included.

See `SETUP-TODO.md` for the recommended later WAF rate-limit rule or Turnstile addition. Neither is required for the MVP.

## Limits

- 12 photos per submission.
- 8 MB per photo.
- 20 MB total upload.
- Photos are sent as email attachments. Very large collections should use the email or phone contact instead of forcing a larger upload.
- The assessment target is one business day, capacity permitting. The site does not promise same-day service.
- No offer is guaranteed, and OPXP does not buy every collection.

## File structure

```
.
├── index.html                 Landing page, form, FAQ, structured data
├── privacy.html               Draft privacy notice
├── 404.html                   Not-found page
├── assets/
│   ├── styles.css             Theme, layout, form and upload styles
│   ├── script.js              Navigation, audience paths, uploads, validation, submit
│   ├── favicon.svg            Site icon
│   ├── og-cover.svg           Source social preview graphic
│   └── og-cover.png           Rendered 1200x630 social preview
├── functions/
│   ├── api/assessment.ts      POST /api/assessment
│   └── _lib/
│       ├── validation.ts      Field rules, labels, photo limits
│       ├── sanitize.ts        Text escaping, filename cleanup, type checks
│       └── resend.ts          Resend request and email body construction
├── tests/                     Vitest suites with mocked email delivery
├── _headers                   Cloudflare Pages security and cache headers
├── robots.txt
├── sitemap.xml
├── package.json
├── package-lock.json
├── tsconfig.json
├── vitest.config.ts
├── .env.example
├── README.md
├── SETUP-TODO.md
├── DEPLOYMENT.md
└── LEGAL-REVIEW.md
```

## Editing form copy

- Visible labels, help text, FAQ, and section copy live in `index.html`.
- Field names and allowed values live in `functions/_lib/validation.ts`. If you add, remove, or rename a submitter type, card category, quantity band, or radio option, update both the HTML `value` attributes and the matching server allowlist or label map. The server rejects values it does not recognize.
- Conditional professional and inherited blocks are toggled in `assets/script.js` by submitter type. Keep the category lists there in sync with the server.
- Upload limits are defined in both `assets/script.js` (client feedback) and `functions/_lib/validation.ts` (authoritative enforcement). Change both together.
- Do not add a claim that the service is an appraisal, a guaranteed offer, or a valuation.

## Updating privacy language

Edit `privacy.html`, then record any unresolved wording in `LEGAL-REVIEW.md`. The current notice is explicitly a draft. Retention periods, the legal business name, and the privacy contact require owner approval and qualified legal review before launch. If data practices change, update the notice before enabling the change.

## Deployment and domain

See `DEPLOYMENT.md` for repository creation, Cloudflare Pages setup, Resend domain verification, secrets, deployment, custom domain attachment, and live submission checks.

## Contact placeholders

The site currently uses `assessment@opxp.online` and `(443) 888-5054`, taken from the public OPXP site or set as the assessment address. Confirm both before launch. See `SETUP-TODO.md`.
