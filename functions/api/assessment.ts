import {
  MAX_REQUEST_BYTES,
  UTM_FIELDS,
  validateAssessment,
  type AssessmentInput,
  type PhotoMeta,
} from "../_lib/validation";
import { isAllowedPhotoContent, sanitizeFilename } from "../_lib/sanitize";
import {
  buildAssessmentEmail,
  sendAssessmentEmail,
  type EmailAttachment,
  type ResendEnv,
  type SendEmailParams,
  type SendEmailResult,
} from "../_lib/resend";

interface HandlerDeps {
  sendEmail?: (params: SendEmailParams) => Promise<SendEmailResult>;
  now?: () => number;
}

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function isChecked(form: FormData, name: string): boolean {
  const value = form.get(name);
  return value === "on" || value === "true" || value === "1";
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(index, index + chunkSize),
    );
  }
  return btoa(binary);
}

type LimitedBody =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; reason: "missing" | "oversized" };

export async function readLimitedBody(
  request: Request,
  limit: number,
): Promise<LimitedBody> {
  const stream = request.body;
  if (!stream) return { ok: false, reason: "missing" };

  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => {});
        return { ok: false, reason: "oversized" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: "missing" };
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { ok: true, bytes };
}

function apiBaseUrl(request: Request, env: ResendEnv): string {
  const configured = env.PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  try {
    return new URL(request.url).origin;
  } catch {
    return "https://assessment.opxp.online";
  }
}

export async function handleAssessmentPost(
  request: Request,
  env: ResendEnv,
  deps: HandlerDeps = {},
): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(
      JSON.stringify({ ok: false, message: "Method not allowed." }),
      {
        status: 405,
        headers: { ...JSON_HEADERS, Allow: "POST" },
      },
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime !== "multipart/form-data" || !/;\s*boundary=/i.test(contentType)) {
    return jsonResponse(
      {
        ok: false,
        message: "Submit the assessment as a form with photos.",
      },
      415,
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return jsonResponse(
      {
        ok: false,
        message:
          "The submission is too large. Reduce the number or size of photos and try again.",
      },
      413,
    );
  }

  const limited = await readLimitedBody(request, MAX_REQUEST_BYTES);
  if (!limited.ok) {
    if (limited.reason === "oversized") {
      return jsonResponse(
        {
          ok: false,
          message:
            "The submission is too large. Reduce the number or size of photos and try again.",
        },
        413,
      );
    }
    return jsonResponse(
      { ok: false, message: "The submission could not be read. Try again." },
      400,
    );
  }

  let form: FormData;
  try {
    form = await new Request("https://assessment.invalid/", {
      method: "POST",
      headers: { "content-type": contentType },
      body: limited.bytes.buffer as ArrayBuffer,
    }).formData();
  } catch {
    return jsonResponse(
      { ok: false, message: "The submission could not be read. Try again." },
      400,
    );
  }

  const uploaded = form
    .getAll("photos")
    .filter((entry): entry is File => typeof entry !== "string");

  const photos: PhotoMeta[] = uploaded.map((file) => ({
    name: file.name,
    size: file.size,
    type: file.type,
  }));

  const utm: Record<string, string> = {};
  for (const key of UTM_FIELDS) {
    const value = field(form, key);
    if (value) utm[key] = value;
  }

  const input: AssessmentInput = {
    submitterType: field(form, "submitter_type"),
    name: field(form, "name"),
    businessName: field(form, "business_name"),
    email: field(form, "email"),
    phone: field(form, "phone"),
    zip: field(form, "zip"),
    deadline: field(form, "deadline"),
    cardCategories: form
      .getAll("card_categories")
      .filter((entry): entry is string => typeof entry === "string"),
    quantity: field(form, "quantity"),
    containerCount: field(form, "container_count"),
    containerFill: field(form, "container_fill"),
    organization: field(form, "organization"),
    desiredOutcome: field(form, "desired_outcome"),
    description: field(form, "description"),
    authorization: isChecked(form, "authorization"),
    contactPermission: isChecked(form, "contact_permission"),
    ownerAvailability: field(form, "owner_availability"),
    businessContact: field(form, "business_contact"),
    constraints: field(form, "constraints"),
    relationship: field(form, "relationship"),
    authorizationStatus: field(form, "authorization_status"),
    circumstances: field(form, "circumstances"),
    website: field(form, "website"),
    formStartedAt: field(form, "form_started_at"),
    photos,
    utm,
  };

  const now = deps.now ? deps.now() : Date.now();
  const validation = validateAssessment(input, now);

  if (!validation.ok) {
    return jsonResponse(
      {
        ok: false,
        errors: validation.errors,
        message: "Please correct the highlighted fields and try again.",
      },
      400,
    );
  }

  const attachments: EmailAttachment[] = [];
  try {
    for (const file of uploaded) {
      const buffer = await file.arrayBuffer();
      if (!isAllowedPhotoContent(buffer, file.type)) {
        return jsonResponse(
          {
            ok: false,
            errors: {
              photos:
                "One or more files are not valid JPEG, PNG, WebP, HEIC, or HEIF photos.",
            },
            message:
              "Please add original photos and try again. Renaming another file type to an image extension will not work.",
          },
          400,
        );
      }
      attachments.push({
        filename: sanitizeFilename(file.name),
        content: toBase64(buffer),
      });
    }
  } catch {
    return jsonResponse(
      {
        ok: false,
        message: "One or more photos could not be read. Try again.",
      },
      400,
    );
  }

  const values = validation.values;
  const { subject, html } = buildAssessmentEmail(values, {
    receivedAt: new Date(now),
    siteUrl: apiBaseUrl(request, env),
  });

  const send = deps.sendEmail ?? sendAssessmentEmail;
  const result = await send({
    env,
    subject,
    html,
    replyTo: values.email,
    attachments,
  });

  if (!result.ok) {
    console.error("assessment_email_failed", { status: result.status });
    return jsonResponse(
      {
        ok: false,
        message:
          "We could not submit the assessment right now. Please try again shortly, or contact us using the email or phone listed below.",
      },
      502,
    );
  }

  return jsonResponse(
    {
      ok: true,
      message:
        "Thank you. OPXP received your assessment request and photos.",
    },
    200,
  );
}

export const onRequest = async (context: {
  request: Request;
  env: ResendEnv;
}): Promise<Response> => {
  return handleAssessmentPost(context.request, context.env);
};
