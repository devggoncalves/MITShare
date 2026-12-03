import {
  activateLicense,
  fetchLicenseStatus,
  verifyLicense,
  type LicenseStatus,
} from "./api";

const LICENSE_STORE_KEY = "mitshare.license.v1";

export type StoredLicense = {
  token: string;
  expiresAt: string;
  keyId: string;
  verifiedAt: string;
  ttlDays: number;
};

export function loadStoredLicense(): StoredLicense | null {
  try {
    const raw = localStorage.getItem(LICENSE_STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLicense;
    if (!parsed?.token || !parsed?.expiresAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredLicense(data: StoredLicense) {
  localStorage.setItem(LICENSE_STORE_KEY, JSON.stringify(data));
}

export function clearStoredLicense() {
  localStorage.removeItem(LICENSE_STORE_KEY);
}

/** Offline OK while token not expired, or within grace after last verify. */
function offlineAllowed(stored: StoredLicense, graceHours: number): boolean {
  const exp = Date.parse(stored.expiresAt);
  if (Number.isFinite(exp) && exp > Date.now()) return true;
  const verified = Date.parse(stored.verifiedAt);
  if (!Number.isFinite(verified)) return false;
  return Date.now() - verified <= graceHours * 60 * 60 * 1000;
}

export type LicenseGateState =
  | { status: "checking" }
  | { status: "ready"; mode: "open" | "key"; expiresAt?: string; keyId?: string }
  | { status: "need-key"; message?: string; info: LicenseStatus }
  | { status: "error"; message: string; info?: LicenseStatus };

export async function resolveLicenseGate(): Promise<LicenseGateState> {
  let info: LicenseStatus;
  try {
    info = await fetchLicenseStatus();
  } catch (err) {
    const stored = loadStoredLicense();
    if (stored && offlineAllowed(stored, 72)) {
      return {
        status: "ready",
        mode: "key",
        expiresAt: stored.expiresAt,
        keyId: stored.keyId,
      };
    }
    return {
      status: "error",
      message:
        err instanceof Error
          ? err.message
          : "Não foi possível verificar a licença. Tente de novo.",
    };
  }

  if (!info.requiresActivation) {
    // open mode — keep a soft token locally for when mode flips
    try {
      const issued = await verifyLicense(loadStoredLicense()?.token || "");
      if (issued.ok && issued.token && issued.expiresAt) {
        saveStoredLicense({
          token: issued.token,
          expiresAt: issued.expiresAt,
          keyId: issued.keyId || "open",
          verifiedAt: new Date().toISOString(),
          ttlDays: issued.ttlDays || info.ttlDays,
        });
      }
    } catch {
      // ignore
    }
    return { status: "ready", mode: "open" };
  }

  const stored = loadStoredLicense();
  if (!stored?.token) {
    return {
      status: "need-key",
      message: "Ative o MIT Share com a chave da comunidade.",
      info,
    };
  }

  try {
    const checked = await verifyLicense(stored.token);
    if (checked.ok && checked.token && checked.expiresAt) {
      saveStoredLicense({
        token: checked.token,
        expiresAt: checked.expiresAt,
        keyId: checked.keyId || info.keyId || stored.keyId,
        verifiedAt: new Date().toISOString(),
        ttlDays: checked.ttlDays || info.ttlDays,
      });
      return {
        status: "ready",
        mode: "key",
        expiresAt: checked.expiresAt,
        keyId: checked.keyId,
      };
    }

    clearStoredLicense();
    const reason =
      checked.reason === "key-rotated"
        ? "A chave anterior foi desativada. Informe a nova chave."
        : checked.reason === "token-expired"
          ? "Sua ativação expirou. Informe a chave novamente."
          : "Ativação inválida. Informe a chave.";
    return { status: "need-key", message: reason, info };
  } catch {
    if (offlineAllowed(stored, info.graceHours)) {
      return {
        status: "ready",
        mode: "key",
        expiresAt: stored.expiresAt,
        keyId: stored.keyId,
      };
    }
    return {
      status: "need-key",
      message: "Não foi possível validar online. Informe a chave de ativação.",
      info,
    };
  }
}

export async function submitActivationKey(key: string): Promise<LicenseGateState> {
  const result = await activateLicense(key.trim());
  if (!result.ok || !result.token || !result.expiresAt) {
    let info: LicenseStatus | undefined;
    try {
      info = await fetchLicenseStatus();
    } catch {
      /* ignore */
    }
    return {
      status: "need-key",
      message: result.error || "Chave inválida ou desativada.",
      info: info || {
        mode: "key",
        requiresActivation: true,
        keyId: null,
        ttlDays: 30,
        graceHours: 72,
      },
    };
  }

  saveStoredLicense({
    token: result.token,
    expiresAt: result.expiresAt,
    keyId: result.keyId || "key",
    verifiedAt: new Date().toISOString(),
    ttlDays: result.ttlDays || 30,
  });

  return {
    status: "ready",
    mode: result.mode || "key",
    expiresAt: result.expiresAt,
    keyId: result.keyId,
  };
}
