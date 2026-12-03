import { createHmac, timingSafeEqual } from "node:crypto";

export type LicenseMode = "open" | "key";

export type LicensePublicStatus = {
  mode: LicenseMode;
  requiresActivation: boolean;
  keyId: string | null;
  ttlDays: number;
  graceHours: number;
};

export type LicenseClaims = {
  v: 1;
  keyId: string;
  iat: number;
  exp: number;
};

function env(name: string, fallback = ""): string {
  return (process.env[name] || fallback).trim();
}

export function licenseMode(): LicenseMode {
  const raw = env("LICENSE_MODE", "open").toLowerCase();
  return raw === "key" ? "key" : "open";
}

export function licenseCurrentKey(): string {
  return env("LICENSE_CURRENT_KEY", "MITSHARE-COMUNIDADE");
}

export function licenseKeyId(): string {
  return env("LICENSE_KEY_ID", "community-2026");
}

export function licenseTtlDays(): number {
  const n = Number(env("LICENSE_TTL_DAYS", "30"));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 3650) : 30;
}

export function licenseGraceHours(): number {
  const n = Number(env("LICENSE_GRACE_HOURS", "72"));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 720) : 72;
}

function signingSecret(): string {
  return (
    env("LICENSE_SIGNING_SECRET") ||
    env("LIVEKIT_API_SECRET") ||
    "mitshare-license-dev-secret-change-me"
  );
}

function b64url(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromB64url(input: string): Buffer {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return Buffer.from(normalized, "base64");
}

function signPayload(payloadB64: string): string {
  return b64url(createHmac("sha256", signingSecret()).update(payloadB64).digest());
}

function safeEqualStr(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/** Compare keys via HMAC digests (equal length) to avoid timing leaks on length. */
export function keysMatch(a: string, b: string): boolean {
  const ha = createHmac("sha256", signingSecret()).update(`key:${a}`).digest();
  const hb = createHmac("sha256", signingSecret()).update(`key:${b}`).digest();
  return timingSafeEqual(ha, hb);
}

export function getLicenseStatus(): LicensePublicStatus {
  const mode = licenseMode();
  return {
    mode,
    requiresActivation: mode === "key",
    keyId: mode === "key" ? licenseKeyId() : null,
    ttlDays: licenseTtlDays(),
    graceHours: licenseGraceHours(),
  };
}

export function issueLicenseToken(keyId = licenseKeyId()): {
  token: string;
  expiresAt: string;
  keyId: string;
  ttlDays: number;
} {
  const ttlDays = licenseTtlDays();
  const now = Math.floor(Date.now() / 1000);
  const claims: LicenseClaims = {
    v: 1,
    keyId,
    iat: now,
    exp: now + ttlDays * 24 * 60 * 60,
  };
  const payloadB64 = b64url(JSON.stringify(claims));
  const sig = signPayload(payloadB64);
  return {
    token: `${payloadB64}.${sig}`,
    expiresAt: new Date(claims.exp * 1000).toISOString(),
    keyId,
    ttlDays,
  };
}

export function verifyLicenseToken(token: string): {
  ok: boolean;
  reason?: string;
  claims?: LicenseClaims;
  expiresAt?: string;
} {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { ok: false, reason: "token-invalid" };
  }
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return { ok: false, reason: "token-invalid" };

  const expected = signPayload(payloadB64);
  if (!safeEqualStr(sig, expected)) return { ok: false, reason: "token-bad-signature" };

  let claims: LicenseClaims;
  try {
    claims = JSON.parse(fromB64url(payloadB64).toString("utf8")) as LicenseClaims;
  } catch {
    return { ok: false, reason: "token-malformed" };
  }

  if (claims.v !== 1 || !claims.keyId || !claims.exp) {
    return { ok: false, reason: "token-malformed" };
  }

  const now = Math.floor(Date.now() / 1000);
  if (claims.exp < now) return { ok: false, reason: "token-expired", claims };

  if (licenseMode() === "key" && claims.keyId !== licenseKeyId()) {
    return { ok: false, reason: "key-rotated", claims };
  }

  return {
    ok: true,
    claims,
    expiresAt: new Date(claims.exp * 1000).toISOString(),
  };
}

export function activateWithKey(rawKey: string): {
  ok: boolean;
  error?: string;
  issued?: ReturnType<typeof issueLicenseToken>;
} {
  const mode = licenseMode();
  if (mode === "open") {
    return { ok: true, issued: issueLicenseToken("open") };
  }
  const key = (rawKey || "").trim();
  if (!key) return { ok: false, error: "Informe a chave de ativação." };
  if (!keysMatch(key, licenseCurrentKey())) {
    return { ok: false, error: "Chave inválida ou desativada." };
  }
  return { ok: true, issued: issueLicenseToken(licenseKeyId()) };
}
