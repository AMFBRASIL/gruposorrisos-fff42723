export const STORAGE_USES = [
  "anexosPedidos",
  "nfe",
  "inventario",
  "documentos",
  "avatares",
  "backup",
] as const;

export type StorageUse = (typeof STORAGE_USES)[number];

export type ActiveStorage = {
  provedor: string;
  ativo: boolean;
  endpoint: string;
  region: string;
  bucket: string;
  prefix: string;
  publicUrl: string;
  projectId: string;
  container: string;
  accountName: string;
  rootPath: string;
  clientId: string;
  accessKey: string;
  secretKey: string;
  token: string;
  refreshToken: string;
  clientSecret: string;
  accountKey: string;
  connectionString: string;
  publico: boolean;
  criptografia: boolean;
  versionamento: boolean;
  uses: Record<StorageUse, boolean>;
};

export type StorageObjectMeta = {
  key: string;
  fileName: string;
  contentType: string;
  size: number;
  use: StorageUse;
  provider: string;
  url?: string;
};

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageError";
  }
}
