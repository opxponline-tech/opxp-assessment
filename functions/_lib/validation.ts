import { isAllowedPhotoType, sanitizeText } from "./sanitize";

export const MAX_PHOTOS = 12;
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const MAX_TOTAL_UPLOAD_BYTES = 20 * 1024 * 1024;
export const MAX_REQUEST_BYTES = MAX_TOTAL_UPLOAD_BYTES + 1024 * 1024;
export const MIN_FORM_MILLISECONDS = 2000;

export const SUBMITTER_TYPES = [
  "cleanout",
  "estate_sale",
  "downsizing",
  "organizer",
  "heir",
  "individual",
  "other",
] as const;
export type SubmitterType = (typeof SUBMITTER_TYPES)[number];

export const PROFESSIONAL_TYPES: readonly SubmitterType[] = [
  "cleanout",
  "estate_sale",
  "downsizing",
  "organizer",
];

export const CARD_CATEGORIES = [
  "pokemon",
  "sports",
  "magic",
  "yugioh",
  "onepiece",
  "lorcana",
  "other",
  "not_sure",
] as const;

export const QUANTITY_OPTIONS = [
  "100_or_fewer",
  "101_500",
  "501_2000",
  "2001_5000",
  "over_5000",
] as const;

export const CONTAINER_FILL_OPTIONS = [
  "partly",
  "full",
  "packed",
  "not_sure",
] as const;

export const ORGANIZATION_OPTIONS = [
  "sorted",
  "partly_sorted",
  "unsorted",
  "not_sure",
] as const;

export const DESIRED_OUTCOME_OPTIONS = [
  "advice",
  "offer",
  "both",
  "not_sure",
] as const;

export const OWNER_AVAILABILITY_OPTIONS = [
  "available",
  "not_available",
  "not_sure",
] as const;

export const BUSINESS_CONTACT_OPTIONS = [
  "business_only",
  "owner_with_permission",
  "not_decided",
] as const;

export const RELATIONSHIP_OPTIONS = [
  "heir",
  "executor",
  "family",
  "other",
] as const;

export const AUTHORIZATION_STATUS_OPTIONS = [
  "can_authorize",
  "consult",
  "not_sure",
] as const;

export const UTM_FIELDS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
] as const;

export interface PhotoMeta {
  name: string;
  size: number;
  type: string;
}

export interface AssessmentInput {
  submitterType: string;
  name: string;
  businessName: string;
  email: string;
  phone: string;
  zip: string;
  deadline: string;
  cardCategories: string[];
  quantity: string;
  containerCount: string;
  containerFill: string;
  organization: string;
  desiredOutcome: string;
  description: string;
  authorization: boolean;
  contactPermission: boolean;
  ownerAvailability: string;
  businessContact: string;
  constraints: string;
  relationship: string;
  authorizationStatus: string;
  circumstances: string;
  website: string;
  formStartedAt: string;
  photos: PhotoMeta[];
  utm: Record<string, string>;
}

export interface CleanAssessment {
  submitterType: SubmitterType;
  name: string;
  businessName: string;
  email: string;
  phone: string;
  zip: string;
  deadline: string;
  cardCategories: string[];
  quantity: string;
  containerCount: string;
  containerFill: string;
  organization: string;
  desiredOutcome: string;
  description: string;
  authorization: boolean;
  contactPermission: boolean;
  ownerAvailability: string;
  businessContact: string;
  constraints: string;
  relationship: string;
  authorizationStatus: string;
  circumstances: string;
  photos: PhotoMeta[];
  utm: Record<string, string>;
}

export interface ValidationResult {
  ok: boolean;
  errors: Record<string, string>;
  values: CleanAssessment;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ZIP_PATTERN = /^\d{5}(-\d{4})?$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function oneOf<T extends readonly string[]>(
  value: string,
  options: T,
): value is T[number] {
  return (options as readonly string[]).includes(value);
}

function isValidDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates and sanitizes a raw assessment submission.
 * `now` is injectable so timing rules can be tested deterministically.
 */
export function validateAssessment(
  input: AssessmentInput,
  now: number = Date.now(),
): ValidationResult {
  const errors: Record<string, string> = {};

  const submitterType = typeof input.submitterType === "string"
    ? input.submitterType.trim()
    : "";
  if (!oneOf(submitterType, SUBMITTER_TYPES)) {
    errors.submitterType = "Select who is submitting this assessment.";
  }

  const name = sanitizeText(input.name, 120);
  if (!name) errors.name = "Enter your name.";

  const businessName = sanitizeText(input.businessName, 160);

  const email = sanitizeText(input.email, 254).toLowerCase();
  if (!email) {
    errors.email = "Enter an email address.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  const phone = sanitizeText(input.phone, 32);
  const phoneDigits = phone.replace(/\D/g, "");
  if (!phone) {
    errors.phone = "Enter a phone number.";
  } else if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    errors.phone = "Enter a valid phone number.";
  }

  const zip = sanitizeText(input.zip, 10);
  if (!zip) {
    errors.zip = "Enter a ZIP code.";
  } else if (!ZIP_PATTERN.test(zip)) {
    errors.zip = "Enter a valid US ZIP code, such as 21201 or 21201-1234.";
  }

  const deadline = sanitizeText(input.deadline, 10);
  if (!deadline) {
    errors.deadline = "Enter the date you need an answer by.";
  } else if (!isValidDate(deadline)) {
    errors.deadline = "Enter a valid date.";
  }

  const categories = Array.isArray(input.cardCategories)
    ? input.cardCategories
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter((value, index, list) => list.indexOf(value) === index)
    : [];

  if (categories.length === 0) {
    errors.cardCategories = "Select at least one card category.";
  } else if (!categories.every((value) => oneOf(value, CARD_CATEGORIES))) {
    errors.cardCategories = "Select a valid card category.";
  }

  if (!oneOf(input.quantity, QUANTITY_OPTIONS)) {
    errors.quantity = "Select an approximate number of cards.";
  }

  const containerCount = sanitizeText(input.containerCount, 4);
  if (containerCount && !/^\d{1,3}$/.test(containerCount)) {
    errors.containerCount = "Enter a whole number of containers.";
  }

  if (input.containerFill && !oneOf(input.containerFill, CONTAINER_FILL_OPTIONS)) {
    errors.containerFill = "Select how full the containers are.";
  }

  if (!oneOf(input.organization, ORGANIZATION_OPTIONS)) {
    errors.organization = "Select how organized the collection is.";
  }

  if (!oneOf(input.desiredOutcome, DESIRED_OUTCOME_OPTIONS)) {
    errors.desiredOutcome = "Select what you are hoping for.";
  }

  const description = sanitizeText(input.description, 5000);
  if (!description) {
    errors.description = "Tell us a little about the collection.";
  }

  if (input.authorization !== true) {
    errors.authorization = "Confirm that you are the owner, authorized seller, or assisting the owner.";
  }

  if (input.contactPermission !== true) {
    errors.contactPermission = "Confirm that OPXP may contact you about this assessment.";
  }

  const isProfessional = PROFESSIONAL_TYPES.includes(submitterType as SubmitterType);
  let ownerAvailability = "";
  let businessContact = "";
  let constraints = "";

  if (isProfessional) {
    ownerAvailability = input.ownerAvailability;
    if (!oneOf(ownerAvailability, OWNER_AVAILABILITY_OPTIONS)) {
      errors.ownerAvailability = "Select whether the owner is available.";
    }
    businessContact = input.businessContact;
    if (!oneOf(businessContact, BUSINESS_CONTACT_OPTIONS)) {
      errors.businessContact = "Select how communication should be handled.";
    }
    constraints = sanitizeText(input.constraints, 2000);
  }

  const isHeir = submitterType === "heir";
  let relationship = "";
  let authorizationStatus = "";
  let circumstances = "";

  if (isHeir) {
    relationship = input.relationship;
    if (!oneOf(relationship, RELATIONSHIP_OPTIONS)) {
      errors.relationship = "Select your relationship to the owner.";
    }
    authorizationStatus = input.authorizationStatus;
    if (!oneOf(authorizationStatus, AUTHORIZATION_STATUS_OPTIONS)) {
      errors.authorizationStatus = "Select your authorization status.";
    }
    circumstances = sanitizeText(input.circumstances, 2000);
  }

  if (sanitizeText(input.website, 200) !== "") {
    errors.form = "The submission could not be accepted.";
  }

  const startedAt = Number(input.formStartedAt);
  if (!Number.isFinite(startedAt) || startedAt <= 0) {
    errors.form = "The submission could not be accepted. Reload the page and try again.";
  } else {
    const elapsed = now - startedAt;
    if (elapsed < -5 * 60 * 1000) {
      errors.form = "The submission could not be accepted. Reload the page and try again.";
    } else if (elapsed >= 0 && elapsed < MIN_FORM_MILLISECONDS) {
      errors.form = "The submission could not be accepted. Reload the page and try again.";
    }
  }

  const photos = Array.isArray(input.photos) ? input.photos : [];
  if (photos.length === 0) {
    errors.photos = "Add at least one photo of the collection.";
  } else if (photos.length > MAX_PHOTOS) {
    errors.photos = `Add no more than ${MAX_PHOTOS} photos.`;
  } else {
    let totalBytes = 0;
    let unsupported = false;
    let oversized = false;

    for (const photo of photos) {
      const size = typeof photo.size === "number" && photo.size > 0 ? photo.size : 0;
      totalBytes += size;
      if (!isAllowedPhotoType(photo.type)) unsupported = true;
      if (size > MAX_PHOTO_BYTES) oversized = true;
    }

    if (unsupported) {
      errors.photos = "Use JPEG, PNG, WebP, HEIC, or HEIF image files.";
    } else if (oversized) {
      errors.photos = "Each photo must be 8 MB or smaller.";
    } else if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
      errors.photos = "The photos total more than 20 MB. Remove a few and try again.";
    }
  }

  const utm: Record<string, string> = {};
  for (const field of UTM_FIELDS) {
    const value = sanitizeText(input.utm?.[field] ?? "", 160);
    if (value) utm[field] = value;
  }

  const values: CleanAssessment = {
    submitterType: (submitterType || "other") as SubmitterType,
    name,
    businessName,
    email,
    phone,
    zip,
    deadline,
    cardCategories: categories,
    quantity: input.quantity,
    containerCount,
    containerFill: input.containerFill,
    organization: input.organization,
    desiredOutcome: input.desiredOutcome,
    description,
    authorization: input.authorization === true,
    contactPermission: input.contactPermission === true,
    ownerAvailability,
    businessContact,
    constraints,
    relationship,
    authorizationStatus,
    circumstances,
    photos,
    utm,
  };

  return { ok: Object.keys(errors).length === 0, errors, values };
}

export const SUBMITTER_LABELS: Record<string, string> = {
  cleanout: "Cleanout or junk-removal company",
  estate_sale: "Estate-sale or liquidation business",
  downsizing: "Downsizing or move professional",
  organizer: "Professional organizer",
  heir: "Heir or family member",
  individual: "Individual owner",
  other: "Other",
};

export const CATEGORY_LABELS: Record<string, string> = {
  pokemon: "Pokemon",
  sports: "Sports cards",
  magic: "Magic: The Gathering",
  yugioh: "Yu-Gi-Oh!",
  onepiece: "One Piece",
  lorcana: "Lorcana",
  other: "Other",
  not_sure: "Not sure",
};

export const QUANTITY_LABELS: Record<string, string> = {
  "100_or_fewer": "About 100 or fewer",
  "101_500": "About 101 to 500",
  "501_2000": "About 501 to 2,000",
  "2001_5000": "About 2,001 to 5,000",
  over_5000: "More than 5,000",
};

export const CONTAINER_FILL_LABELS: Record<string, string> = {
  partly: "Partly full",
  full: "Full",
  packed: "Packed tightly",
  not_sure: "Not sure",
};

export const ORGANIZATION_LABELS: Record<string, string> = {
  sorted: "Sorted",
  partly_sorted: "Partly sorted",
  unsorted: "Unsorted or loose",
  not_sure: "Not sure",
};

export const DESIRED_OUTCOME_LABELS: Record<string, string> = {
  advice: "Advice on what to do with it",
  offer: "A purchase offer",
  both: "Advice or purchase offer",
  not_sure: "Not sure yet",
};

export const OWNER_AVAILABILITY_LABELS: Record<string, string> = {
  available: "The owner is available",
  not_available: "The owner is not currently available",
  not_sure: "Not sure",
};

export const BUSINESS_CONTACT_LABELS: Record<string, string> = {
  business_only: "The business or professional should handle all communication",
  owner_with_permission: "OPXP may contact the owner directly with permission",
  not_decided: "Not decided yet",
};

export const RELATIONSHIP_LABELS: Record<string, string> = {
  heir: "Heir or beneficiary",
  executor: "Executor or personal representative",
  family: "Family member assisting",
  other: "Other",
};

export const AUTHORIZATION_STATUS_LABELS: Record<string, string> = {
  can_authorize: "I can authorize a sale",
  consult: "I need to consult another person",
  not_sure: "Not sure",
};

export function labelFor(
  map: Record<string, string>,
  value: string,
): string {
  return map[value] ?? (value || "Not provided");
}
