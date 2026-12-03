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

interface MitShareBridge {
  listSources: () => Promise<MitShareSource[]>;
  openExternal: (url: string) => Promise<void>;
  checkForUpdates: () => Promise<{ ok: boolean; error?: string; version?: string }>;
  getVersion: () => Promise<string>;
  onUpdaterEvent: (handler: (payload: UpdaterEvent) => void) => () => void;
}

interface Window {
  mitshare: MitShareBridge;
}
