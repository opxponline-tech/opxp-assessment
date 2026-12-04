const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/**
 * Cleans untrusted text for storage and email. Removes markup, script/style
 * blocks and control characters, normalizes line endings and whitespace, then
 * trims to a maximum length.
 */
export function sanitizeText(input: unknown, maxLength = 2000): string {
  if (typeof input !== "string") return "";

  let value = input.replace(/\r\n?/g, "\n");
  value = value.replace(
    /<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    " ",
  );
  value = value.replace(/<[^>]*>/g, " ");
  value = value.replace(CONTROL_CHARACTERS, "");
  value = value.replace(/[ \t]+/g, " ");
  value = value.replace(/ *\n */g, "\n");
  value = value.replace(/\n{3,}/g, "\n\n");
  value = value.trim();

  if (value.length > maxLength) {
    value = value.slice(0, maxLength).trim();
  }

  return value;
}

/** Escapes text for safe inclusion in an HTML email body. */
export function escapeHtml(input: unknown): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strips path information and unsafe characters from an uploaded filename.
 * The extension is preserved when practical.
 */
export function sanitizeFilename(name: unknown, fallback = "photo"): string {
  if (typeof name !== "string") return fallback;

  const base = name.split(/[\\/]/).pop() ?? "";
  let cleaned = base
    .normalize("NFKC")
    .replace(CONTROL_CHARACTERS, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/-+\./g, ".")
    .replace(/^[.\-]+/, "")
    .replace(/[.\-]+$/, "");

  if (!cleaned) return fallback;

  if (cleaned.length > 80) {
    const dot = cleaned.lastIndexOf(".");
    const extension = dot > 0 ? cleaned.slice(dot) : "";
    if (extension && extension.length <= 10) {
      cleaned = cleaned.slice(0, 80 - extension.length) + extension;
    } else {
      cleaned = cleaned.slice(0, 80);
    }
  }

  return cleaned;
}

export const ALLOWED_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export function isAllowedPhotoType(type: unknown): boolean {
  if (typeof type !== "string") return false;
  return (ALLOWED_PHOTO_TYPES as readonly string[]).includes(
    type.toLowerCase().split(";")[0]?.trim() ?? "",
  );
}

const HEIF_BRANDS = new Set([
  "heic",
  "heif",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
]);

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/**
 * Confirms that the file signature matches the declared image type. This keeps
 * arbitrary files from being forwarded as photo attachments.
 */
export function isAllowedPhotoContent(
  buffer: ArrayBuffer | Uint8Array,
  type: unknown,
): boolean {
  if (typeof type !== "string") return false;
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const mime = type.toLowerCase().split(";")[0]?.trim() ?? "";

  if (mime === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }

  if (mime === "image/png") {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return signature.every((value, index) => bytes[index] === value);
  }

  if (mime === "image/webp") {
    return (
      bytes.length >= 12 &&
      ascii(bytes, 0, 4) === "RIFF" &&
      ascii(bytes, 8, 4) === "WEBP"
    );
  }

  if (mime === "image/heic" || mime === "image/heif") {
    return (
      bytes.length >= 12 &&
      ascii(bytes, 4, 4) === "ftyp" &&
      HEIF_BRANDS.has(ascii(bytes, 8, 4))
    );
  }

  return false;
}

/** Formats bytes for a human-readable email line. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
