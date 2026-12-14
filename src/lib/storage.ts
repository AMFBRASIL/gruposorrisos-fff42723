import { ApiError, apiRequest } from "@/lib/api";
import { getAccessToken } from "@/lib/auth";

export const STORAGE_USES = [
  "anexosPedidos",
  "nfe",
  "inventario",
  "documentos",
  "avatares",
  "backup",
] as const;

export type StorageUse = (typeof STORAGE_USES)[number];

export type StorageStatus = {
  configured: boolean;
  ativo: boolean;
  provedor: string | null;
  endpoint: string | null;
  bucket: string | null;
  prefix: string;
  uses: Record<StorageUse, boolean>;
  notice: string;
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

const MAX_BYTES = 12 * 1024 * 1024;

function authed<T>(path: string, init?: RequestInit) {
  return apiRequest<T>(path, init, getAccessToken());
}

export async function getStorageStatus() {
  return authed<StorageStatus>("/api/storage/status");
}

export async function fileToBase64(file: Blob) {
  if (file.size <= 0) throw new Error("Arquivo vazio.");
  if (file.size > MAX_BYTES) throw new Error("Arquivo maior que 12 MB.");
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Upload via Configurações → Storage. Falha se o serviço estiver inativo ou o uso desligado. */
export async function uploadStorageFile(use: StorageUse, file: File | Blob, fileName?: string) {
  const name = fileName || (file instanceof File ? file.name : "arquivo");
  const contentBase64 = await fileToBase64(file);
  const result = await authed<{ object: StorageObjectMeta }>("/api/storage/objects", {
    method: "POST",
    body: JSON.stringify({
      use,
      fileName: name,
      contentBase64,
      contentType: file.type || "application/octet-stream",
    }),
  });
  return result.object;
}

/** Tenta arquivar; se storage estiver inativo/desligado, retorna null sem lançar. */
export async function tryUploadStorageFile(use: StorageUse, file: File | Blob, fileName?: string) {
  try {
    return await uploadStorageFile(use, file, fileName);
  } catch (error) {
    if (error instanceof ApiError && (error.code === "STORAGE_INACTIVE" || error.code === "STORAGE_USE_DISABLED")) {
      return null;
    }
    throw error;
  }
}

export function storageObjectUrl(key: string) {
  const base = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
  return `${base}/api/storage/objects?key=${encodeURIComponent(key)}`;
}
