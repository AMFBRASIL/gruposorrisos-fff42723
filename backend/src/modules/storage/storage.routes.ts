import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AppError } from "../../shared/errors.js";
import type { AuthUser } from "../auth/auth.types.js";
import type { AuthService } from "../auth/auth.service.js";
import { STORAGE_USES } from "./storage.types.js";
import type { StorageService } from "./storage.service.js";

declare module "fastify" {
  interface FastifyRequest {
    storageUser: AuthUser;
  }
}

const putBody = z.object({
  use: z.enum(STORAGE_USES),
  fileName: z.string().trim().min(1).max(200),
  contentBase64: z.string().min(1),
  contentType: z.string().trim().max(120).optional(),
});

export function registerStorageRoutes(storage: StorageService, auth: AuthService) {
  return async function storageRoutes(app: FastifyInstance) {
    app.addHook("preHandler", async (request) => {
      request.storageUser = (await auth.me(request.headers.authorization)).user;
    });

    app.get("/status", async () => storage.status());

    app.post("/objects", {
      bodyLimit: 16 * 1024 * 1024,
      config: { rateLimit: { max: 40, timeWindow: "1 minute" } },
    }, async (request) => {
      const parsed = putBody.safeParse(request.body ?? {});
      if (!parsed.success) throw new AppError(400, "VALIDATION", parsed.error.issues[0]?.message ?? "Dados de upload inválidos.");
      const meta = await storage.put({
        use: parsed.data.use,
        fileName: parsed.data.fileName,
        contentBase64: parsed.data.contentBase64,
        contentType: parsed.data.contentType,
        userId: request.storageUser.id,
      });
      return { object: meta };
    });

    app.get("/objects", async (request, reply) => {
      const key = typeof (request.query as { key?: unknown }).key === "string" ? (request.query as { key: string }).key.trim() : "";
      if (!key) throw new AppError(400, "VALIDATION", "Informe a chave do arquivo.");
      const file = await storage.get(key);
      return reply
        .header("Content-Type", file.contentType)
        .header("Content-Disposition", `inline; filename="${file.fileName.replace(/"/g, "")}"`)
        .send(file.body);
    });

    app.delete("/objects", async (request) => {
      const key = typeof (request.query as { key?: unknown }).key === "string" ? (request.query as { key: string }).key.trim() : "";
      if (!key) throw new AppError(400, "VALIDATION", "Informe a chave do arquivo.");
      return storage.remove(key);
    });
  };
}
