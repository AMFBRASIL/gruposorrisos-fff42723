import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AppError } from "../../shared/errors.js";
import type { AuthUser } from "../auth/auth.types.js";
import type { AuthService } from "../auth/auth.service.js";
import type { SettingsService } from "./settings.service.js";

declare module "fastify" {
  interface FastifyRequest {
    settingsUser: AuthUser;
  }
}

const draftBody = z.object({
  module: z.string().trim().min(1),
  selections: z.record(z.string(), z.string()).optional().default({}),
  values: z.record(z.string(), z.string()).optional().default({}),
  toggles: z.record(z.string(), z.boolean()).optional().default({}),
});

export function registerSettingsRoutes(settings: SettingsService, auth: AuthService) {
  return async function settingsRoutes(app: FastifyInstance) {
    app.addHook("preHandler", async (request) => {
      request.settingsUser = (await auth.me(request.headers.authorization)).user;
    });

    app.get("/", async (request) => settings.snapshot(request.settingsUser));

    app.post("/", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request) => {
      const parsed = draftBody.safeParse(request.body ?? {});
      if (!parsed.success) throw new AppError(400, "VALIDATION", "Dados de configuração inválidos.");
      const draft = parsed.data;
      if (Object.keys(draft.values).length > 80 || Object.keys(draft.selections).length > 30 || Object.keys(draft.toggles).length > 40) {
        throw new AppError(400, "VALIDATION", "Dados de configuração inválidos.");
      }
      return settings.save(request.settingsUser, draft.module, draft, request.ip?.slice(0, 45) ?? null);
    });

    app.post("/email/test", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request) => {
      const schema = z.object({
        to: z.string().trim().email("Informe um e-mail de destino válido."),
        selections: z.record(z.string(), z.string()).optional().default({}),
        values: z.record(z.string(), z.string()).optional().default({}),
        toggles: z.record(z.string(), z.boolean()).optional().default({}),
      });
      const parsed = schema.safeParse(request.body ?? {});
      if (!parsed.success) throw new AppError(400, "VALIDATION", parsed.error.issues[0]?.message ?? "Dados inválidos.");
      return settings.testEmail(request.settingsUser, parsed.data.to, {
        selections: parsed.data.selections,
        values: parsed.data.values,
        toggles: parsed.data.toggles,
      });
    });

    app.post("/storage/test", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request) => {
      const schema = z.object({
        selections: z.record(z.string(), z.string()).optional().default({}),
        values: z.record(z.string(), z.string()).optional().default({}),
        toggles: z.record(z.string(), z.boolean()).optional().default({}),
      });
      const parsed = schema.safeParse(request.body ?? {});
      if (!parsed.success) throw new AppError(400, "VALIDATION", parsed.error.issues[0]?.message ?? "Dados inválidos.");
      return settings.testStorage(request.settingsUser, {
        selections: parsed.data.selections,
        values: parsed.data.values,
        toggles: parsed.data.toggles,
      });
    });
  };
}
