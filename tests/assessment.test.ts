import { describe, expect, it, vi } from "vitest";
import { handleAssessmentPost, readLimitedBody } from "../functions/api/assessment";
import type { SendEmailParams } from "../functions/_lib/resend";

const NOW = Date.UTC(2026, 11, 3, 15, 0, 0);

function buildForm(): FormData {
  const form = new FormData();
  form.set("submitter_type", "cleanout");
  form.set("name", "Sam Rivera");
  form.set("business_name", "Rivera Cleanouts");
  form.set("email", "sam@example.com");
  form.set("phone", "(443) 555-0111");
  form.set("zip", "21201");
  form.set("deadline", "2026-12-20");
  form.append("card_categories", "pokemon");
  form.append("card_categories", "magic");
  form.set("quantity", "501_2000");
  form.set("container_count", "4");
  form.set("container_fill", "packed");
  form.set("organization", "unsorted");
  form.set("desired_outcome", "offer");
  form.set(
    "description",
    "Found in a garage during a cleanout. Three binders and a tote.",
  );
  form.set("authorization", "on");
  form.set("contact_permission", "on");
  form.set("owner_availability", "available");
  form.set("business_contact", "business_only");
  form.set("constraints", "Estate sale scheduled Friday.");
  form.set("website", "");
  form.set("form_started_at", String(NOW - 5000));
  form.set("utm_source", "newsletter");
  form.append(
    "photos",
    new File([new Uint8Array([0xff, 0xd8, 0xff, 0x00])], "front.jpg", {
      type: "image/jpeg",
    }),
  );
  return form;
}

function postRequest(form: FormData): Request {
  return new Request("https://assessment.opxp.online/api/assessment", {
    method: "POST",
    body: form,
  });
}

const env = {
  RESEND_API_KEY: "re_secret_test_key",
  ASSESSMENT_TO_EMAIL: "assessments@opxp.online",
  ASSESSMENT_FROM_EMAIL: "assessment@opxp.online",
  PUBLIC_SITE_URL: "https://assessment.opxp.online",
};

describe("readLimitedBody", () => {
  function streamRequest(chunks: Uint8Array[]): Request {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      },
    });
    return new Request("https://assessment.opxp.online/api/assessment", {
      method: "POST",
      body,
      duplex: "half",
    } as unknown as RequestInit);
  }

  it("reads a body under the limit", async () => {
    const result = await readLimitedBody(
      streamRequest([new Uint8Array([1, 2]), new Uint8Array([3])]),
      10,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(Array.from(result.bytes)).toEqual([1, 2, 3]);
  });

  it("rejects a body over the limit", async () => {
    const result = await readLimitedBody(
      streamRequest([new Uint8Array(6), new Uint8Array(6)]),
      10,
    );
    expect(result).toEqual({ ok: false, reason: "oversized" });
  });
});

describe("POST /api/assessment", () => {
  it("rejects unsupported methods", async () => {
    const response = await handleAssessmentPost(
      new Request("https://assessment.opxp.online/api/assessment"),
      env,
    );
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("POST");
  });

  it("rejects non-multipart bodies", async () => {
    const response = await handleAssessmentPost(
      new Request("https://assessment.opxp.online/api/assessment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
      env,
      { now: () => NOW },
    );
    expect(response.status).toBe(415);
  });

  it("returns field errors for invalid submissions", async () => {
    const form = buildForm();
    form.delete("name");
    form.set("email", "bad-email");

    const response = await handleAssessmentPost(postRequest(form), env, {
      now: () => NOW,
      sendEmail: vi.fn(),
    });
    const body = (await response.json()) as {
      ok: boolean;
      errors: Record<string, string>;
    };

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(body.errors.name).toBeTruthy();
    expect(body.errors.email).toBeTruthy();
  });

  it("does not send on a honeypot hit", async () => {
    const form = buildForm();
    form.set("website", "spam");
    const sendEmail = vi.fn();

    const response = await handleAssessmentPost(postRequest(form), env, {
      now: () => NOW,
      sendEmail,
    });

    expect(response.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("rejects files whose content does not match the image type", async () => {
    const form = buildForm();
    form.delete("photos");
    form.append(
      "photos",
      new File([new TextEncoder().encode("not an image")], "fake.jpg", {
        type: "image/jpeg",
      }),
    );
    const sendEmail = vi.fn();

    const response = await handleAssessmentPost(postRequest(form), env, {
      now: () => NOW,
      sendEmail,
    });
    const body = (await response.json()) as {
      ok: boolean;
      errors: Record<string, string>;
    };

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(body.errors.photos).toBeTruthy();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("returns success only after the provider accepts the email", async () => {
    const sent: SendEmailParams[] = [];
    const sendEmail = async (params: SendEmailParams) => {
      sent.push(params);
      return { ok: true, id: "msg_123", status: 200 };
    };

    const response = await handleAssessmentPost(postRequest(buildForm()), env, {
      now: () => NOW,
      sendEmail,
    });
    const body = (await response.json()) as { ok: boolean; message: string };

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.attachments).toHaveLength(1);
    expect(sent[0]?.attachments[0]?.filename).toBe("front.jpg");
    expect(sent[0]?.subject).toContain("New OPXP collection assessment");
    expect(sent[0]?.subject).toContain("21201");
    expect(sent[0]?.replyTo).toBe("sam@example.com");
  });

  it("returns a generic failure response when delivery is rejected", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleAssessmentPost(postRequest(buildForm()), env, {
      now: () => NOW,
      sendEmail: async () => ({ ok: false, status: 422 }),
    });
    const body = (await response.json()) as { ok: boolean; message: string };

    expect(response.status).toBe(502);
    expect(body.ok).toBe(false);
    expect(body.message).not.toContain("422");
    expect(body.message).not.toContain("Resend");

    for (const call of errorSpy.mock.calls) {
      const serialized = JSON.stringify(call);
      expect(serialized).not.toContain("re_secret_test_key");
      expect(serialized).not.toContain("front.jpg");
      expect(serialized).not.toContain("garage");
    }
    errorSpy.mockRestore();
  });

  it("fails safely when provider configuration is missing", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleAssessmentPost(postRequest(buildForm()), {
      ASSESSMENT_TO_EMAIL: "assessments@opxp.online",
      ASSESSMENT_FROM_EMAIL: "assessment@opxp.online",
    }, { now: () => NOW });

    expect(response.status).toBe(502);
    const body = (await response.json()) as { ok: boolean };
    expect(body.ok).toBe(false);
    errorSpy.mockRestore();
  });

  it("does not log on success", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    await handleAssessmentPost(postRequest(buildForm()), env, {
      now: () => NOW,
      sendEmail: async () => ({ ok: true, id: "msg_1", status: 200 }),
    });

    expect(logSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();

    logSpy.mockRestore();
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });
});
