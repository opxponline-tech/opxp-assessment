import { describe, expect, it } from "vitest";
import {
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
  MAX_TOTAL_UPLOAD_BYTES,
  validateAssessment,
  type AssessmentInput,
} from "../functions/_lib/validation";

const NOW = Date.UTC(2026, 11, 3, 15, 0, 0);

function baseInput(overrides: Partial<AssessmentInput> = {}): AssessmentInput {
  return {
    submitterType: "individual",
    name: "Jane Doe",
    businessName: "",
    email: "jane@example.com",
    phone: "(443) 555-0100",
    zip: "21201",
    deadline: "2026-12-20",
    cardCategories: ["pokemon"],
    quantity: "101_500",
    containerCount: "3",
    containerFill: "full",
    organization: "partly_sorted",
    desiredOutcome: "both",
    description: "Two binders and a shoebox of cards found in a closet.",
    authorization: true,
    contactPermission: true,
    ownerAvailability: "",
    businessContact: "",
    constraints: "",
    relationship: "",
    authorizationStatus: "",
    circumstances: "",
    website: "",
    formStartedAt: String(NOW - 5000),
    photos: [{ name: "front.jpg", size: 1024, type: "image/jpeg" }],
    utm: {},
    ...overrides,
  };
}

function validate(overrides: Partial<AssessmentInput> = {}) {
  return validateAssessment(baseInput(overrides), NOW);
}

describe("validateAssessment", () => {
  it("accepts a complete valid submission", () => {
    const result = validate();
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.values.email).toBe("jane@example.com");
  });

  it("reports every missing required field", () => {
    const result = validate({
      submitterType: "",
      name: "",
      email: "",
      phone: "",
      zip: "",
      deadline: "",
      cardCategories: [],
      quantity: "",
      organization: "",
      desiredOutcome: "",
      description: "",
      authorization: false,
      contactPermission: false,
      photos: [],
    });
    expect(result.ok).toBe(false);
    for (const field of [
      "submitterType",
      "name",
      "email",
      "phone",
      "zip",
      "deadline",
      "cardCategories",
      "quantity",
      "organization",
      "desiredOutcome",
      "description",
      "authorization",
      "contactPermission",
      "photos",
    ]) {
      expect(result.errors[field], field).toBeTruthy();
    }
  });

  it("rejects an invalid email address", () => {
    expect(validate({ email: "not-an-email" }).errors.email).toBeTruthy();
    expect(validate({ email: "a@b" }).errors.email).toBeTruthy();
  });

  it("rejects invalid ZIP codes and accepts ZIP+4", () => {
    expect(validate({ zip: "2120" }).errors.zip).toBeTruthy();
    expect(validate({ zip: "ABCDE" }).errors.zip).toBeTruthy();
    expect(validate({ zip: "21201-1234" }).ok).toBe(true);
  });

  it("rejects an invalid deadline", () => {
    expect(validate({ deadline: "2026-02-31" }).errors.deadline).toBeTruthy();
    expect(validate({ deadline: "tomorrow" }).errors.deadline).toBeTruthy();
  });

  it("rejects a submission with the honeypot filled", () => {
    const result = validate({ website: "https://spam.example" });
    expect(result.ok).toBe(false);
    expect(result.errors.form).toBeTruthy();
  });

  it("rejects implausibly fast submissions", () => {
    const result = validate({ formStartedAt: String(NOW - 500) });
    expect(result.ok).toBe(false);
    expect(result.errors.form).toBeTruthy();

    const twoSeconds = validate({ formStartedAt: String(NOW - 2000) });
    expect(twoSeconds.ok).toBe(true);
  });

  it("rejects a missing form start time", () => {
    expect(validate({ formStartedAt: "" }).ok).toBe(false);
  });

  it("rejects a form start time far in the future", () => {
    const result = validate({
      formStartedAt: String(NOW + 10 * 60 * 1000),
    });
    expect(result.ok).toBe(false);
    expect(result.errors.form).toBeTruthy();
  });

  it("rejects too many photos", () => {
    const photos = Array.from({ length: MAX_PHOTOS + 1 }, (_, index) => ({
      name: `photo-${index}.jpg`,
      size: 1024,
      type: "image/jpeg",
    }));
    expect(validate({ photos }).errors.photos).toContain("12");
  });

  it("accepts the maximum number of photos", () => {
    const photos = Array.from({ length: MAX_PHOTOS }, (_, index) => ({
      name: `photo-${index}.jpg`,
      size: 1024,
      type: "image/jpeg",
    }));
    expect(validate({ photos }).ok).toBe(true);
  });

  it("rejects a photo larger than 8 MB", () => {
    const result = validate({
      photos: [
        { name: "huge.jpg", size: MAX_PHOTO_BYTES + 1, type: "image/jpeg" },
      ],
    });
    expect(result.errors.photos).toContain("8 MB");
  });

  it("rejects uploads totaling more than 20 MB", () => {
    const result = validate({
      photos: [
        { name: "one.jpg", size: 7 * 1024 * 1024, type: "image/jpeg" },
        { name: "two.jpg", size: 7 * 1024 * 1024, type: "image/jpeg" },
        { name: "three.jpg", size: 7 * 1024 * 1024, type: "image/jpeg" },
      ],
    });
    expect(result.ok).toBe(false);
    expect(result.errors.photos).toContain("20 MB");
    expect(MAX_TOTAL_UPLOAD_BYTES).toBe(20 * 1024 * 1024);
  });

  it("rejects unsupported MIME types", () => {
    expect(
      validate({
        photos: [{ name: "notes.pdf", size: 100, type: "application/pdf" }],
      }).errors.photos,
    ).toBeTruthy();
  });

  it("requires professional coordination fields for professional submitters", () => {
    const result = validate({
      submitterType: "cleanout",
      ownerAvailability: "",
      businessContact: "",
    });
    expect(result.errors.ownerAvailability).toBeTruthy();
    expect(result.errors.businessContact).toBeTruthy();
  });

  it("requires inherited-collection fields for heirs", () => {
    const result = validate({
      submitterType: "heir",
      relationship: "",
      authorizationStatus: "",
    });
    expect(result.errors.relationship).toBeTruthy();
    expect(result.errors.authorizationStatus).toBeTruthy();
  });

  it("strips HTML and script content from text fields", () => {
    const result = validate({
      name: "<b>Jane</b>",
      description:
        "<script>alert('x')</script>Binders &amp; boxes <img src=x onerror=alert(1)>",
    });
    expect(result.ok).toBe(true);
    expect(result.values.name).toBe("Jane");
    expect(result.values.description).not.toContain("<");
    expect(result.values.description).not.toContain("script");
    expect(result.values.description).toContain("Binders");
  });

  it("preserves phone formatting as text", () => {
    const result = validate({ phone: "(443) 888-5054" });
    expect(result.values.phone).toBe("(443) 888-5054");
  });

  it("keeps only known UTM fields and sanitizes their values", () => {
    const result = validate({
      utm: {
        utm_source: "newsletter",
        utm_campaign: "<b>fall</b>",
        evil: "drop me",
      },
    });
    expect(result.values.utm).toEqual({
      utm_source: "newsletter",
      utm_campaign: "fall",
    });
  });
});
