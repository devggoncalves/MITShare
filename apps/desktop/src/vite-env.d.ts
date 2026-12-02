/// <reference types="vite/client" />

interface MitShareSource {
  id: string;
  name: string;
  displayId: string;
  thumbnailDataUrl: string;
  appIconDataUrl: string | null;
}

interface MitShareBridge {
  listSources: () => Promise<MitShareSource[]>;
  openExternal: (url: string) => Promise<void>;
}

interface Window {
  mitshare: MitShareBridge;
}
