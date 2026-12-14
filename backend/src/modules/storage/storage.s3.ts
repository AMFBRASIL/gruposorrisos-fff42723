import { createHash, createHmac } from "node:crypto";

function hmac(key: Buffer | string, data: string) {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: Buffer | string) {
  return createHash("sha256").update(data).digest("hex");
}

function amzDate(date = new Date()) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amz: iso, day: iso.slice(0, 8) };
}

function signingKey(secret: string, day: string, region: string, service: string) {
  const kDate = hmac(`AWS4${secret}`, day);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, "aws4_request");
}

export async function s3PutObject(input: {
  endpoint: string;
  region: string;
  bucket: string;
  key: string;
  accessKey: string;
  secretKey: string;
  sessionToken?: string;
  body: Buffer;
  contentType: string;
}) {
  const endpoint = new URL(input.endpoint.includes("://") ? input.endpoint : `https://${input.endpoint}`);
  const host = endpoint.host;
  const path = `/${encodeURIComponent(input.bucket).replace(/%2F/g, "/")}/${input.key.split("/").map(encodeURIComponent).join("/")}`;
  const { amz, day } = amzDate();
  const payloadHash = sha256Hex(input.body);
  const headers: Record<string, string> = {
    host,
    "content-type": input.contentType || "application/octet-stream",
    "content-length": String(input.body.length),
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amz,
  };
  if (input.sessionToken) headers["x-amz-security-token"] = input.sessionToken;

  const signedHeaderNames = Object.keys(headers).map((h) => h.toLowerCase()).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${headers[name]!.trim()}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = ["PUT", path, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${day}/${input.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amz, credentialScope, sha256Hex(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(input.secretKey, day, input.region, "s3")).update(stringToSign, "utf8").digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${input.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const response = await fetch(`${endpoint.origin}${path}`, { method: "PUT", headers, body: input.body });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text.slice(0, 240) || `S3 HTTP ${response.status}`);
  }
}

export async function s3GetObject(input: {
  endpoint: string;
  region: string;
  bucket: string;
  key: string;
  accessKey: string;
  secretKey: string;
  sessionToken?: string;
}) {
  const endpoint = new URL(input.endpoint.includes("://") ? input.endpoint : `https://${input.endpoint}`);
  const host = endpoint.host;
  const path = `/${encodeURIComponent(input.bucket).replace(/%2F/g, "/")}/${input.key.split("/").map(encodeURIComponent).join("/")}`;
  const { amz, day } = amzDate();
  const payloadHash = sha256Hex("");
  const headers: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amz,
  };
  if (input.sessionToken) headers["x-amz-security-token"] = input.sessionToken;
  const signedHeaderNames = Object.keys(headers).map((h) => h.toLowerCase()).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${headers[name]!.trim()}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = ["GET", path, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${day}/${input.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amz, credentialScope, sha256Hex(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(input.secretKey, day, input.region, "s3")).update(stringToSign, "utf8").digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${input.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const response = await fetch(`${endpoint.origin}${path}`, { method: "GET", headers });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text.slice(0, 240) || `S3 HTTP ${response.status}`);
  }
  const contentType = response.headers.get("content-type") || "application/octet-stream";
  const body = Buffer.from(await response.arrayBuffer());
  return { body, contentType };
}
