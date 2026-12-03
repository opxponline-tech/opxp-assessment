import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  formatBytes,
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

describe("formatBytes", () => {
  it("formats readable sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});
