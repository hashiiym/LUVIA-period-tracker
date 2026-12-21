import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  getAuthErrorMessage,
  isInvitePath,
  sanitizeInternalNextPath,
} from "@/lib/security/redirects";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";

describe("OAuth redirects & safe error mapping", () => {
  it("allows only allowlisted internal paths and preserves invite query strings", () => {
    expect(sanitizeInternalNextPath("/today")).toBe("/today");
    expect(sanitizeInternalNextPath("/partner/today")).toBe("/partner/today");
    expect(sanitizeInternalNextPath("/together?invite=abc123")).toBe(
      "/together?invite=abc123",
    );
    expect(sanitizeInternalNextPath("/partner/settings?invite=xyz")).toBe(
      "/partner/settings?invite=xyz",
    );
    expect(isInvitePath("/together?invite=abc123")).toBe(true);
    expect(isInvitePath("/today")).toBe(false);
  });

  it("rejects open redirects and untrusted schemes", () => {
    expect(sanitizeInternalNextPath("https://evil.com")).toBeNull();
    expect(sanitizeInternalNextPath("//evil.com/today")).toBeNull();
    expect(sanitizeInternalNextPath("/\\evil.com")).toBeNull();
    expect(sanitizeInternalNextPath("javascript:alert(1)")).toBeNull();
    expect(sanitizeInternalNextPath("/admin/secrets")).toBeNull();
    expect(sanitizeInternalNextPath("/today\r\nSet-Cookie:x=1")).toBeNull();
  });

  it("maps cancelled and failed OAuth errors cleanly without exposing internals", () => {
    expect(getAuthErrorMessage("oauth_cancelled")).toMatch(/cancelled/i);
    expect(getAuthErrorMessage("provider_not_enabled")).toMatch(/not enabled/i);
    expect(getAuthErrorMessage("unknown_weird_code")).toMatch(/couldn't complete sign-in/i);
    expect(getAuthErrorMessage(null)).toBeNull();
  });

  it("renders Continue with Google primary button", () => {
    render(<GoogleSignInButton />);
    expect(
      screen.getByRole("button", { name: /continue with google/i }),
    ).toBeInTheDocument();
  });
});
