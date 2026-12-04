import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  formatBytes,
  isAllowedPhotoContent,
  isAllowedPhotoType,
  sanitizeFilename,
  sanitizeText,
} from "../functions/_lib/sanitize";

describe("sanitizeText", () => {
  it("removes tags and script blocks", () => {
    expect(sanitizeText("<b>Hello</b>")).toBe("Hello");
    expect(sanitizeText('<script>alert("x")</script>safe')).toBe("safe");
    expect(sanitizeText("<style>body{}</style>safe")).toBe("safe");
  });

  it("keeps line breaks but collapses excess whitespace", () => {
    expect(sanitizeText("one\n\n\n\ntwo")).toBe("one\n\ntwo");
    expect(sanitizeText("one    two")).toBe("one two");
  });

  it("removes control characters", () => {
    expect(sanitizeText("a\u0000b\u0007c")).toBe("abc");
  });

  it("truncates to the maximum length", () => {
    expect(sanitizeText("a".repeat(100), 10)).toHaveLength(10);
  });

  it("returns an empty string for non-string input", () => {
    expect(sanitizeText(undefined)).toBe("");
    expect(sanitizeText(42)).toBe("");
  });
});

describe("sanitizeFilename", () => {
  it("removes directory paths", () => {
    expect(sanitizeFilename("../../etc/passwd.jpg")).toBe("passwd.jpg");
    expect(sanitizeFilename("C:\\Users\\me\\front.jpg")).toBe("front.jpg");
  });

  it("replaces unsafe characters", () => {
    expect(sanitizeFilename("my photo (1).jpg")).toBe("my-photo-1.jpg");
  });

  it("falls back when the name is empty or only dots", () => {
    expect(sanitizeFilename("")).toBe("photo");
    expect(sanitizeFilename("...")).toBe("photo");
  });

  it("keeps long names under 80 characters and preserves the extension", () => {
    const result = sanitizeFilename(`${"a".repeat(200)}.jpeg`);
    expect(result.length).toBeLessThanOrEqual(80);
    expect(result.endsWith(".jpeg")).toBe(true);
  });
});

describe("escapeHtml", () => {
  it("escapes markup characters", () => {
    expect(escapeHtml('<a href="x">&\'</a>')).toBe(
      "&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;",
    );
  });
});

describe("isAllowedPhotoType", () => {
  it("accepts supported image types", () => {
    for (const type of [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/heic",
      "image/heif",
    ]) {
      expect(isAllowedPhotoType(type)).toBe(true);
    }
  });

  it("rejects other types", () => {
    expect(isAllowedPhotoType("application/pdf")).toBe(false);
    expect(isAllowedPhotoType("image/svg+xml")).toBe(false);
    expect(isAllowedPhotoType("")).toBe(false);
  });
});

describe("isAllowedPhotoContent", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const png = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
  ]);
  const webp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
  ]);
  const heic = new Uint8Array([
    0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63,
  ]);

  it("accepts files whose signature matches the declared type", () => {
    expect(isAllowedPhotoContent(jpeg, "image/jpeg")).toBe(true);
    expect(isAllowedPhotoContent(png, "image/png")).toBe(true);
    expect(isAllowedPhotoContent(webp, "image/webp")).toBe(true);
    expect(isAllowedPhotoContent(heic, "image/heic")).toBe(true);
    expect(isAllowedPhotoContent(heic, "image/heif")).toBe(true);
  });

  it("rejects files whose content does not match the declared type", () => {
    const text = new TextEncoder().encode("not an image at all");
    expect(isAllowedPhotoContent(text, "image/jpeg")).toBe(false);
    expect(isAllowedPhotoContent(png, "image/jpeg")).toBe(false);
    expect(isAllowedPhotoContent(jpeg, "image/png")).toBe(false);
  });

  it("rejects unsupported or truncated content", () => {
    expect(isAllowedPhotoContent(new Uint8Array([0xff, 0xd8]), "image/jpeg")).toBe(false);
    expect(isAllowedPhotoContent(heic, "image/avif")).toBe(false);
    expect(isAllowedPhotoContent(jpeg, "")).toBe(false);
  });
});

describe("formatBytes", () => {
  it("formats readable sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});
