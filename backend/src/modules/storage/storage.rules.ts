import { STORAGE_USES, type StorageUse } from "./storage.types.js";

const MAX_BYTES = 12 * 1024 * 1024;

export function isStorageUse(value: string): value is StorageUse {
  return (STORAGE_USES as readonly string[]).includes(value);
}

export function sanitizeFileName(name: string) {
  const base = name.trim().replace(/\\/g, "/").split("/").pop() || "arquivo";
  return base.replace(/[^\w.\-()\sÀ-ÿ]/gi, "_").slice(0, 180) || "arquivo";
}

export function buildObjectKey(prefix: string, use: StorageUse, fileName: string) {
  const safePrefix = prefix.replace(/^\/+|\/+$/g, "");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const rand = Math.random().toString(36).slice(2, 8);
  const safeName = sanitizeFileName(fileName);
  return [safePrefix, use, `${stamp}-${rand}-${safeName}`].filter(Boolean).join("/");
}

export function assertUploadSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) throw new Error("EMPTY");
  if (bytes > MAX_BYTES) throw new Error("TOO_LARGE");
}

export function decodeBase64Content(raw: string) {
  const trimmed = raw.trim();
  const payload = trimmed.includes(",") ? trimmed.slice(trimmed.indexOf(",") + 1) : trimmed;
  const buffer = Buffer.from(payload, "base64");
  if (!buffer.length) throw new Error("EMPTY");
  assertUploadSize(buffer.length);
  return buffer;
}

export const STORAGE_MAX_BYTES = MAX_BYTES;
