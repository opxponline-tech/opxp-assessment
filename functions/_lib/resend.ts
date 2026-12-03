import { escapeHtml, formatBytes, sanitizeFilename } from "./sanitize";
import {
  AUTHORIZATION_STATUS_LABELS,
  BUSINESS_CONTACT_LABELS,
  CATEGORY_LABELS,
  CONTAINER_FILL_LABELS,
  DESIRED_OUTCOME_LABELS,
  ORGANIZATION_LABELS,
  OWNER_AVAILABILITY_LABELS,
  QUANTITY_LABELS,
  RELATIONSHIP_LABELS,
  SUBMITTER_LABELS,
  labelFor,
  type CleanAssessment,
} from "./validation";

export interface ResendEnv {
  RESEND_API_KEY?: string;
  ASSESSMENT_TO_EMAIL?: string;
  ASSESSMENT_FROM_EMAIL?: string;
  PUBLIC_SITE_URL?: string;
}

export interface EmailAttachment {
  filename: string;
  content: string;
}

export interface SendEmailParams {
  env: ResendEnv;
  subject: string;
  html: string;
  replyTo?: string;
  attachments: EmailAttachment[];
  fetchImpl?: typeof fetch;
}

export interface SendEmailResult {
  ok: boolean;
  id?: string;
  status: number;
}

/**
 * Sends one assessment email through Resend. Success is reported only when the
 * provider accepts the message and returns a message id.
 */
export async function sendAssessmentEmail({
  env,
  subject,
  html,
  replyTo,
  attachments,
  fetchImpl = fetch,
}: SendEmailParams): Promise<SendEmailResult> {
  const apiKey = env.RESEND_API_KEY?.trim();
  const to = env.ASSESSMENT_TO_EMAIL?.trim();
  const from = env.ASSESSMENT_FROM_EMAIL?.trim();

  if (!apiKey || !to || !from) {
    return { ok: false, status: 0 };
  }

  const payload: Record<string, unknown> = {
    from,
    to: to.split(",").map((value) => value.trim()).filter(Boolean),
    subject,
    html,
    attachments,
  };
  if (replyTo) payload.reply_to = replyTo;

  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      return { ok: false, status: response.status };
    }

    const id =
      data && typeof data === "object" && "id" in data
        ? (data as { id?: unknown }).id
        : undefined;

    if (typeof id !== "string" || id.length === 0) {
      return { ok: false, status: response.status };
    }

    return { ok: true, id, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

function row(label: string, value: string): string {
  return `<tr><td style="padding:4px 12px 4px 0;vertical-align:top;color:#6b6256;white-space:nowrap">${escapeHtml(
    label,
  )}</td><td style="padding:4px 0;vertical-align:top">${escapeHtml(
    value || "Not provided",
  )}</td></tr>`;
}

export interface AssessmentEmailContext {
  receivedAt: Date;
  siteUrl: string;
}

/** Builds the notification subject and HTML body for a validated submission. */
export function buildAssessmentEmail(
  values: CleanAssessment,
  context: AssessmentEmailContext,
): { subject: string; html: string } {
  const categories = values.cardCategories
    .map((value) => labelFor(CATEGORY_LABELS, value))
    .join(", ");
  const quantity = labelFor(QUANTITY_LABELS, values.quantity);
  const received = context.receivedAt.toISOString().replace("T", " ").slice(0, 16) + " UTC";

  const subject = [
    "New OPXP collection assessment",
    categories,
    quantity,
    values.zip,
    received.slice(0, 10),
  ]
    .filter(Boolean)
    .join(" | ");

  const professional =
    values.ownerAvailability || values.businessContact || values.constraints
      ? `<h3 style="margin:20px 0 6px">Professional coordination</h3><table style="border-collapse:collapse;font-size:14px">
          ${row("Owner availability", labelFor(OWNER_AVAILABILITY_LABELS, values.ownerAvailability))}
          ${row("Contact preference", labelFor(BUSINESS_CONTACT_LABELS, values.businessContact))}
          ${row("Ownership or probate constraints", values.constraints)}
        </table>`
      : "";

  const inherited =
    values.relationship || values.authorizationStatus || values.circumstances
      ? `<h3 style="margin:20px 0 6px">Inherited collection</h3><table style="border-collapse:collapse;font-size:14px">
          ${row("Relationship", labelFor(RELATIONSHIP_LABELS, values.relationship))}
          ${row("Authorization status", labelFor(AUTHORIZATION_STATUS_LABELS, values.authorizationStatus))}
          ${row("Collection circumstances", values.circumstances)}
        </table>`
      : "";

  const utmEntries = Object.entries(values.utm);
  const attribution = utmEntries.length
    ? `<h3 style="margin:20px 0 6px">Attribution</h3><table style="border-collapse:collapse;font-size:14px">
        ${utmEntries.map(([key, value]) => row(key, value)).join("")}
      </table>`
    : "";

  const totalBytes = values.photos.reduce((sum, photo) => sum + photo.size, 0);
  const photoNames = values.photos
    .map((photo) => sanitizeFilename(photo.name))
    .map((name) => `<li>${escapeHtml(name)}</li>`)
    .join("");

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f4f1ea;color:#171512;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
  <div style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #ddd6c9;border-radius:8px;padding:24px">
    <p style="margin:0 0 4px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#a8641a">OPXP Online</p>
    <h1 style="margin:0 0 4px;font-size:22px">New collection assessment request</h1>
    <p style="margin:0 0 20px;color:#6b6256;font-size:13px">Received ${escapeHtml(received)}</p>

    <h3 style="margin:20px 0 6px">Contact</h3>
    <table style="border-collapse:collapse;font-size:14px">
      ${row("Submitter type", labelFor(SUBMITTER_LABELS, values.submitterType))}
      ${row("Name", values.name)}
      ${row("Business name", values.businessName)}
      ${row("Email", values.email)}
      ${row("Phone", values.phone)}
      ${row("ZIP", values.zip)}
      ${row("Deadline", values.deadline)}
    </table>

    <h3 style="margin:20px 0 6px">Collection</h3>
    <table style="border-collapse:collapse;font-size:14px">
      ${row("Card categories", categories)}
      ${row("Approximate quantity", quantity)}
      ${row("Containers", values.containerCount)}
      ${row("How full", labelFor(CONTAINER_FILL_LABELS, values.containerFill) || "Not provided")}
      ${row("Organization", labelFor(ORGANIZATION_LABELS, values.organization))}
      ${row("Desired outcome", labelFor(DESIRED_OUTCOME_LABELS, values.desiredOutcome))}
    </table>

    <h3 style="margin:20px 0 6px">Description</h3>
    <p style="white-space:pre-wrap;font-size:14px;line-height:1.5;margin:0">${escapeHtml(values.description)}</p>

    ${professional}
    ${inherited}

    <h3 style="margin:20px 0 6px">Permissions</h3>
    <table style="border-collapse:collapse;font-size:14px">
      ${row("Owner or authorized seller", values.authorization ? "Confirmed" : "Not confirmed")}
      ${row("Contact permission", values.contactPermission ? "Confirmed" : "Not confirmed")}
    </table>

    <h3 style="margin:20px 0 6px">Photos (${values.photos.length}, ${formatBytes(totalBytes)})</h3>
    <ul style="margin:0;padding-left:20px;font-size:14px">${photoNames}</ul>

    ${attribution}

    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e4ded2;color:#6b6256;font-size:12px;line-height:1.5">
      This is an informal, non-binding assessment request. No purchase has been made and no offer has been extended.
      Reply to this email to contact the submitter.
    </p>
    <p style="margin:8px 0 0;color:#6b6256;font-size:12px">Submitted via ${escapeHtml(context.siteUrl)}</p>
  </div>
</body></html>`;

  return { subject, html };
}
