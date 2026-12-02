import { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  createRoom,
  getPublicRoom,
  joinRoom,
  setRoomStatus,
  setViewerCount,
} from "./rooms.js";

const createSchema = z.object({
  title: z.string().max(80).optional(),
  hostDisplayName: z.string().max(40).optional(),
  visibility: z.enum(["public", "password"]).optional(),
  password: z.string().min(4).max(64).optional(),
  maxViewers: z.number().int().min(1).max(200).optional(),
  quality: z.enum(["480p30", "720p30", "720p60", "1080p30", "1080p60"]).optional(),
  includeAudio: z.boolean().optional(),
});

const joinSchema = z.object({
  password: z.string().max(64).optional(),
  displayName: z.string().max(40).optional(),
});

function httpError(err: unknown) {
  const e = err as Error & { statusCode?: number };
  return {
    statusCode: e.statusCode ?? 500,
    message: e.message || "Erro interno",
  };
}

export async function registerRoutes(app: FastifyInstance) {
  app.get("/health", async () => ({ ok: true, service: "mitshare-api" }));

  app.post("/api/rooms", async (req, reply) => {
    try {
      const body = createSchema.parse(req.body ?? {});
      const result = await createRoom(body);
      return reply.code(201).send(result);
    } catch (err) {
      const { statusCode, message } = httpError(err);
      return reply.code(statusCode).send({ error: message });
    }
  });

  app.get<{ Params: { code: string } }>("/api/rooms/:code", async (req, reply) => {
    try {
      const room = getPublicRoom(req.params.code);
      return { room };
    } catch (err) {
      const { statusCode, message } = httpError(err);
      return reply.code(statusCode).send({ error: message });
    }
  });

  app.post<{ Params: { code: string } }>("/api/rooms/:code/join", async (req, reply) => {
    try {
      const body = joinSchema.parse(req.body ?? {});
      const result = await joinRoom(req.params.code, body.password, body.displayName);
      return result;
    } catch (err) {
      const { statusCode, message } = httpError(err);
      return reply.code(statusCode).send({ error: message });
    }
  });

  app.post<{ Params: { code: string } }>("/api/rooms/:code/status", async (req, reply) => {
    try {
      const body = z
        .object({
          hostSecret: z.string().min(8),
          status: z.enum(["idle", "live", "paused", "ended"]),
        })
        .parse(req.body ?? {});
      const room = setRoomStatus(req.params.code, body.hostSecret, body.status);
      return { room };
    } catch (err) {
      const { statusCode, message } = httpError(err);
      return reply.code(statusCode).send({ error: message });
    }
  });

  app.post<{ Params: { code: string } }>("/api/rooms/:code/viewers", async (req, reply) => {
    try {
      const body = z
        .object({
          hostSecret: z.string().min(8),
          count: z.number().int().min(0).max(1000),
        })
        .parse(req.body ?? {});
      // Validates hostSecret by a no-op status write of current status.
      const current = getPublicRoom(req.params.code);
      setRoomStatus(req.params.code, body.hostSecret, current.status);
      setViewerCount(req.params.code, body.count);
      return { ok: true, room: getPublicRoom(req.params.code) };
    } catch (err) {
      const { statusCode, message } = httpError(err);
      return reply.code(statusCode).send({ error: message });
    }
  });
}
