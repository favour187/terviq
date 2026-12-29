import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword, signToken, verifyToken, sha256Hex, randomToken } from "../../worker/src/crypto";

describe("password hashing", () => {
  it("verifies the right password and rejects the wrong one", async () => {
    const h = await hashPassword("TerviqDemo2026!");
    expect(h.startsWith("pbkdf2_sha256$100000$")).toBe(true);
    expect(await verifyPassword("TerviqDemo2026!", h)).toBe(true);
    expect(await verifyPassword("TerviqDemo2026?", h)).toBe(false);
  });

  it("uses a fresh salt each time", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });

  it("rejects malformed stored hashes", async () => {
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
});

describe("session tokens", () => {
  const secret = "test-secret-with-enough-length-0123456789";
  it("round-trips a valid token", async () => {
    const t = await signToken({ sub: "u1", role: "patient", exp: Math.floor(Date.now() / 1000) + 60 }, secret);
    expect((await verifyToken(t, secret))?.sub).toBe("u1");
  });

  it("rejects a tampered payload", async () => {
    const t = await signToken({ sub: "u1", role: "patient", exp: Math.floor(Date.now() / 1000) + 60 }, secret);
    const [, sig] = t.split(".");
    const forged = btoa(JSON.stringify({ sub: "admin", role: "platform_admin", exp: 9999999999 })).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    expect(await verifyToken(`${forged}.${sig}`, secret)).toBeNull();
  });

  it("rejects a token signed with another secret", async () => {
    const t = await signToken({ sub: "u1", role: "patient", exp: Math.floor(Date.now() / 1000) + 60 }, "other-secret-value-that-is-long-enough");
    expect(await verifyToken(t, secret)).toBeNull();
  });

  it("rejects expired tokens", async () => {
    const t = await signToken({ sub: "u1", role: "patient", exp: Math.floor(Date.now() / 1000) - 5 }, secret);
    expect(await verifyToken(t, secret)).toBeNull();
  });
});

describe("hashing helpers", () => {
  it("hashes deterministically and does not reveal input", async () => {
    const a = await sha256Hex("token-123");
    expect(a).toBe(await sha256Hex("token-123"));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
  it("generates unguessable tokens of the requested length", () => {
    expect(randomToken(24).length).toBeGreaterThanOrEqual(32);
    expect(randomToken(24)).not.toBe(randomToken(24));
  });
});
