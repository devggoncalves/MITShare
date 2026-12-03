import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cors } from "../_lib/core";
import {
  activateWithKey,
  getLicenseStatus,
  issueLicenseToken,
  licenseMode,
  verifyLicenseToken,
} from "../_lib/license";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  if (req.method === "GET") {
    return res.status(200).json(getLicenseStatus());
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = (typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body) || {};
  const action = String(body.action || "activate");

  if (action === "verify") {
    const token = String(body.token || "");
    const status = getLicenseStatus();

    if (licenseMode() === "open") {
      const issued = issueLicenseToken("open");
      return res.status(200).json({
        ok: true,
        mode: status.mode,
        requiresActivation: false,
        token: issued.token,
        expiresAt: issued.expiresAt,
        keyId: issued.keyId,
        ttlDays: issued.ttlDays,
      });
    }

    const checked = verifyLicenseToken(token);
    if (!checked.ok) {
      return res.status(200).json({
        ok: false,
        mode: status.mode,
        requiresActivation: true,
        reason: checked.reason || "invalid",
        keyId: status.keyId,
        ttlDays: status.ttlDays,
      });
    }

    // Refresh token while current key still matches (sliding window on verify)
    const issued = issueLicenseToken(checked.claims!.keyId);
    return res.status(200).json({
      ok: true,
      mode: status.mode,
      requiresActivation: false,
      token: issued.token,
      expiresAt: issued.expiresAt,
      keyId: issued.keyId,
      ttlDays: issued.ttlDays,
    });
  }

  // activate
  const result = activateWithKey(String(body.key || ""));
  if (!result.ok || !result.issued) {
    return res.status(401).json({
      ok: false,
      error: result.error || "Ativação recusada.",
      mode: licenseMode(),
      requiresActivation: licenseMode() === "key",
    });
  }

  return res.status(200).json({
    ok: true,
    mode: licenseMode(),
    requiresActivation: false,
    token: result.issued.token,
    expiresAt: result.issued.expiresAt,
    keyId: result.issued.keyId,
    ttlDays: result.issued.ttlDays,
  });
}
