import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { SettingsRepository } from "../settings/settings.repository.js";
import { AppError } from "../../shared/errors.js";
import { buildObjectKey, decodeBase64Content, isStorageUse, sanitizeFileName } from "./storage.rules.js";
import { s3GetObject, s3PutObject } from "./storage.s3.js";
import {
  STORAGE_USES,
  StorageError,
  type ActiveStorage,
  type StorageObjectMeta,
  type StorageUse,
} from "./storage.types.js";

function asText(value: unknown, fallback = "") {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function asFlag(value: unknown, fallback: boolean) {
  if (value == null) return fallback;
  return value === true || value === 1 || value === "1";
}

// Serviço geral de arquivos. Telas/módulos chamam put/get; a config vem de Configurações → Storage.
export class StorageService {
  constructor(private readonly settings: SettingsRepository) {}

  async status() {
    const config = await this.readConfig();
    const hasDriver = Boolean(
      config.provedor === "local"
        ? config.rootPath
        : this.isS3Compatible(config.provedor)
          ? config.bucket && config.accessKey && config.secretKey
          : config.provedor === "dropbox"
            ? config.token
            : config.bucket || config.container || config.token || config.connectionString,
    );
    return {
      configured: hasDriver,
      ativo: config.ativo,
      provedor: config.provedor,
      endpoint: config.endpoint || config.rootPath || null,
      bucket: config.bucket || config.container || config.rootPath || null,
      prefix: config.prefix,
      uses: config.uses,
      notice: !hasDriver
        ? "Storage não configurado. Ajuste em Configurações → Storage e Documentos."
        : config.ativo
          ? "Storage ativo para o sistema."
          : "Storage configurado, mas desativado.",
    };
  }

  async put(input: {
    use: string;
    fileName: string;
    contentBase64: string;
    contentType?: string;
    userId?: string;
  }): Promise<StorageObjectMeta> {
    const use = this.requireUse(input.use);
    const config = await this.requireActive(use);
    const body = this.decode(input.contentBase64);
    const fileName = sanitizeFileName(input.fileName);
    const contentType = input.contentType?.trim() || "application/octet-stream";
    const key = buildObjectKey(config.prefix, use, fileName);

    try {
      if (config.provedor === "local") {
        const fullPath = join(config.rootPath, key);
        await mkdir(dirname(fullPath), { recursive: true });
        await writeFile(fullPath, body);
      } else if (this.isS3Compatible(config.provedor)) {
        await s3PutObject({
          endpoint: config.endpoint,
          region: config.region || "us-east-1",
          bucket: config.bucket,
          key,
          accessKey: config.accessKey,
          secretKey: config.secretKey,
          sessionToken: config.token || undefined,
          body,
          contentType,
        });
      } else if (config.provedor === "dropbox") {
        await this.putDropbox(config, key, body);
      } else {
        throw new StorageError(`Provedor “${config.provedor}” ainda não possui driver de gravação neste serviço. Use local, S3/R2/MinIO/Wasabi/Spaces/B2 ou Dropbox.`);
      }
    } catch (error) {
      if (error instanceof StorageError) throw new AppError(400, "STORAGE", error.message);
      throw new AppError(502, "STORAGE", error instanceof Error ? error.message : "Falha ao gravar no storage.");
    }

    const url = config.publicUrl ? `${config.publicUrl.replace(/\/$/, "")}/${key}` : undefined;
    return { key, fileName, contentType, size: body.length, use, provider: config.provedor, url };
  }

  async get(key: string) {
    const config = await this.requireActive();
    const objectKey = key.replace(/^\/+/, "");
    try {
      if (config.provedor === "local") {
        const fullPath = join(config.rootPath, objectKey);
        const body = await readFile(fullPath);
        return { body, contentType: "application/octet-stream", fileName: objectKey.split("/").pop() || "arquivo" };
      }
      if (this.isS3Compatible(config.provedor)) {
        const file = await s3GetObject({
          endpoint: config.endpoint,
          region: config.region || "us-east-1",
          bucket: config.bucket,
          key: objectKey,
          accessKey: config.accessKey,
          secretKey: config.secretKey,
          sessionToken: config.token || undefined,
        });
        return { body: file.body, contentType: file.contentType, fileName: objectKey.split("/").pop() || "arquivo" };
      }
      if (config.provedor === "dropbox") {
        return this.getDropbox(config, objectKey);
      }
      throw new StorageError(`Leitura não suportada para o provedor “${config.provedor}”.`);
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (error instanceof StorageError) throw new AppError(400, "STORAGE", error.message);
      throw new AppError(404, "STORAGE", error instanceof Error ? error.message : "Arquivo não encontrado no storage.");
    }
  }

  async remove(key: string) {
    const config = await this.requireActive();
    const objectKey = key.replace(/^\/+/, "");
    if (config.provedor === "local") {
      try {
        await unlink(join(config.rootPath, objectKey));
      } catch {
        /* ignore missing */
      }
      return { ok: true };
    }
    throw new AppError(400, "STORAGE", "Exclusão neste provedor ainda não está disponível pelo serviço.");
  }

  private decode(contentBase64: string) {
    try {
      return decodeBase64Content(contentBase64);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code === "TOO_LARGE") throw new AppError(400, "VALIDATION", "Arquivo maior que 12 MB.");
      throw new AppError(400, "VALIDATION", "Conteúdo do arquivo inválido.");
    }
  }

  private requireUse(use: string): StorageUse {
    if (!isStorageUse(use)) throw new AppError(400, "VALIDATION", "Uso de storage inválido.");
    return use;
  }

  private async requireActive(use?: StorageUse) {
    const config = await this.readConfig();
    if (!config.ativo) {
      throw new AppError(409, "STORAGE_INACTIVE", "Storage inativo. Ative em Configurações → Storage e Documentos.");
    }
    if (use && !config.uses[use]) {
      throw new AppError(409, "STORAGE_USE_DISABLED", `O uso “${use}” está desligado na configuração de storage.`);
    }
    return config;
  }

  private isS3Compatible(provedor: string) {
    return ["s3", "r2", "spaces", "wasabi", "b2", "minio"].includes(provedor);
  }

  async readConfig(): Promise<ActiveStorage> {
    const bundle = await this.settings.readStorageBundle();
    const provedor = bundle.provedor || "s3";
    const pub = bundle.public ?? {};
    const slot = bundle.secrets[provedor] ?? {};
    const uses = Object.fromEntries(
      STORAGE_USES.map((use) => [use, asFlag(pub[use], use === "avatares" || use === "backup" ? false : true)]),
    ) as Record<StorageUse, boolean>;
    return {
      provedor,
      ativo: Boolean(bundle.ativo),
      endpoint: asText(pub.endpoint),
      region: asText(pub.region, "us-east-1"),
      bucket: asText(pub.bucket),
      prefix: asText(pub.prefix, "gruposorrisos/"),
      publicUrl: asText(pub.publicUrl),
      projectId: asText(pub.projectId),
      container: asText(pub.container),
      accountName: asText(pub.accountName),
      rootPath: asText(pub.rootPath, "/var/lib/gruposorrisos/docs"),
      clientId: asText(pub.clientId) || asText(slot.clientId),
      accessKey: asText(slot.accessKey),
      secretKey: asText(slot.secretKey),
      token: asText(slot.token),
      refreshToken: asText(slot.refreshToken),
      clientSecret: asText(slot.clientSecret),
      accountKey: asText(slot.accountKey),
      connectionString: asText(slot.connectionString),
      publico: asFlag(pub.publico, false),
      criptografia: asFlag(pub.criptografia, true),
      versionamento: asFlag(pub.versionamento, false),
      uses,
    };
  }

  private async putDropbox(config: ActiveStorage, key: string, body: Buffer) {
    if (!config.token) throw new StorageError("Token do Dropbox ausente.");
    const path = `/${key}`.replace(/\/+/g, "/");
    const response = await fetch("https://content.dropboxapi.com/2/files/upload", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/octet-stream",
        "Dropbox-API-Arg": JSON.stringify({ path, mode: "add", autorename: true, mute: true }),
      },
      body,
    });
    if (!response.ok) {
      const text = await response.text();
      throw new StorageError(text.slice(0, 240) || `Dropbox HTTP ${response.status}`);
    }
  }

  private async getDropbox(config: ActiveStorage, key: string) {
    if (!config.token) throw new StorageError("Token do Dropbox ausente.");
    const path = `/${key}`.replace(/\/+/g, "/");
    const response = await fetch("https://content.dropboxapi.com/2/files/download", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Dropbox-API-Arg": JSON.stringify({ path }),
      },
    });
    if (!response.ok) {
      const text = await response.text();
      throw new StorageError(text.slice(0, 240) || `Dropbox HTTP ${response.status}`);
    }
    return {
      body: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get("content-type") || "application/octet-stream",
      fileName: key.split("/").pop() || "arquivo",
    };
  }
}
