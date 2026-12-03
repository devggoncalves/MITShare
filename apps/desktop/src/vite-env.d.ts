/// <reference types="vite/client" />

interface MitShareSource {
  id: string;
  name: string;
  displayId: string;
  thumbnailDataUrl: string;
  appIconDataUrl: string | null;
}

type UpdaterEvent =
  | { type: "checking"; reason?: string }
  | { type: "available"; version: string }
  | { type: "not-available"; version?: string }
  | { type: "progress"; percent: number }
  | { type: "downloaded"; version: string }
  | { type: "error"; message: string };

interface DiscordPresencePayload {
  title?: string;
  code?: string;
  shareUrl?: string;
}

interface DeepLinkHost {
  code: string;
  secret: string;
}

interface MitShareBridge {
  listSources: () => Promise<MitShareSource[]>;
  openExternal: (url: string) => Promise<void>;
  checkForUpdates: () => Promise<{ ok: boolean; error?: string; version?: string }>;
  getVersion: () => Promise<string>;
  setDiscordPresence: (payload: DiscordPresencePayload | null) => Promise<{ ok: boolean }>;
  consumeDeepLink: () => Promise<DeepLinkHost | null>;
  minimizeWindow: () => Promise<void>;
  closeWindow: () => Promise<void>;
  onDeepLink: (handler: (payload: DeepLinkHost) => void) => () => void;
  onUpdaterEvent: (handler: (payload: UpdaterEvent) => void) => () => void;
}

interface Window {
  mitshare: MitShareBridge;
}
