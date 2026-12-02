import { AccessToken } from "livekit-server-sdk";
import { config } from "./config.js";

export async function mintParticipantToken(opts: {
  roomCode: string;
  identity: string;
  name: string;
  canPublish: boolean;
  canSubscribe: boolean;
  ttlSeconds?: number;
}): Promise<string> {
  const at = new AccessToken(config.livekitApiKey, config.livekitApiSecret, {
    identity: opts.identity,
    name: opts.name,
    ttl: opts.ttlSeconds ?? 60 * 60 * 6,
  });

  at.addGrant({
    roomJoin: true,
    room: opts.roomCode,
    canPublish: opts.canPublish,
    canSubscribe: opts.canSubscribe,
    canPublishData: true,
  });

  return at.toJwt();
}
