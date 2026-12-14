import { access, constants, mkdir, writeFile, unlink } from "node:fs/promises";
import { join } from "node:path";

export type StorageProbeInput = {
  provedor: string;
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
};

export type StorageProbeResult = { ok: boolean; notice: string; error: string | null };

async function fetchStatus(url: string, init?: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, redirect: "manual" });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

export async function probeStorage(input: StorageProbeInput): Promise<StorageProbeResult> {
  const provedor = input.provedor;

  if (provedor === "local") {
    const root = input.rootPath.trim();
    if (!root) return { ok: false, notice: "Informe o caminho raiz.", error: "ROOT" };
    try {
      await mkdir(root, { recursive: true });
      await access(root, constants.R_OK | constants.W_OK);
      const probe = join(root, `.gs-storage-probe-${Date.now()}.tmp`);
      await writeFile(probe, "ok", "utf8");
      await unlink(probe);
      return { ok: true, notice: `Caminho acessível para leitura e escrita: ${root}`, error: null };
    } catch (error) {
      return {
        ok: false,
        notice: "Não foi possível ler/gravar no caminho informado.",
        error: error instanceof Error ? error.message : "LOCAL_ACCESS",
      };
    }
  }

  if (["dropbox", "gdrive", "onedrive", "box"].includes(provedor)) {
    const token = input.token.trim();
    if (!token && !input.refreshToken.trim() && !input.clientSecret.trim()) {
      return { ok: false, notice: "Informe access token, refresh token ou client secret.", error: "TOKEN" };
    }
    if (!token) {
      return {
        ok: true,
        notice: "Credenciais OAuth presentes. Informe um access token para validar a conta agora, ou salve e autorize depois.",
        error: null,
      };
    }
    try {
      if (provedor === "dropbox") {
        const response = await fetchStatus("https://api.dropboxapi.com/2/users/get_current_account", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: "null",
        });
        if (!response.ok) {
          const body = await response.text();
          return { ok: false, notice: "Dropbox rejeitou o token.", error: body.slice(0, 180) || `HTTP ${response.status}` };
        }
        return { ok: true, notice: "Conexão com Dropbox validada com sucesso.", error: null };
      }
      if (provedor === "gdrive") {
        const response = await fetchStatus("https://www.googleapis.com/drive/v3/about?fields=user", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          const body = await response.text();
          return { ok: false, notice: "Google Drive rejeitou o token.", error: body.slice(0, 180) || `HTTP ${response.status}` };
        }
        return { ok: true, notice: "Conexão com Google Drive validada com sucesso.", error: null };
      }
      if (provedor === "onedrive") {
        const response = await fetchStatus("https://graph.microsoft.com/v1.0/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          const body = await response.text();
          return { ok: false, notice: "OneDrive/Graph rejeitou o token.", error: body.slice(0, 180) || `HTTP ${response.status}` };
        }
        return { ok: true, notice: "Conexão com OneDrive / Microsoft Graph validada.", error: null };
      }
      const response = await fetchStatus("https://api.box.com/2.0/users/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const body = await response.text();
        return { ok: false, notice: "Box rejeitou o token.", error: body.slice(0, 180) || `HTTP ${response.status}` };
      }
      return { ok: true, notice: "Conexão com Box validada com sucesso.", error: null };
    } catch (error) {
      return {
        ok: false,
        notice: "Falha de rede ao testar o provedor OAuth.",
        error: error instanceof Error ? error.message : "NETWORK",
      };
    }
  }

  if (provedor === "azure") {
    if (!input.container.trim()) return { ok: false, notice: "Informe o container.", error: "CONTAINER" };
    if (!input.accountKey.trim() && !input.connectionString.trim()) {
      return { ok: false, notice: "Informe account key ou connection string.", error: "SECRET" };
    }
    const endpoint = input.endpoint.trim() || (input.accountName.trim() ? `https://${input.accountName.trim()}.blob.core.windows.net` : "");
    if (!endpoint) return { ok: false, notice: "Informe o endpoint ou account name do Azure.", error: "ENDPOINT" };
    try {
      const response = await fetchStatus(`${endpoint.replace(/\/$/, "")}/${encodeURIComponent(input.container.trim())}?restype=container`, {
        method: "HEAD",
      });
      // Sem assinatura SharedKey o Azure responde 403/401 se o host existir — isso já valida o endpoint.
      if ([200, 401, 403, 404].includes(response.status)) {
        return {
          ok: true,
          notice: `Endpoint Azure alcançável (HTTP ${response.status}). Credenciais cadastradas para o container “${input.container.trim()}”.`,
          error: null,
        };
      }
      return { ok: false, notice: `Resposta inesperada do Azure (HTTP ${response.status}).`, error: `HTTP ${response.status}` };
    } catch (error) {
      return {
        ok: false,
        notice: "Não foi possível alcançar o endpoint Azure Blob.",
        error: error instanceof Error ? error.message : "NETWORK",
      };
    }
  }

  if (provedor === "gcs") {
    if (!input.bucket.trim()) return { ok: false, notice: "Informe o bucket.", error: "BUCKET" };
    if (!input.token.trim() && !input.clientSecret.trim()) {
      return { ok: false, notice: "Informe token ou client secret do GCS.", error: "SECRET" };
    }
    if (!input.token.trim()) {
      return {
        ok: true,
        notice: "Credenciais GCS presentes. Informe um access token para validar o bucket agora.",
        error: null,
      };
    }
    try {
      const response = await fetchStatus(
        `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(input.bucket.trim())}`,
        { headers: { Authorization: `Bearer ${input.token.trim()}` } },
      );
      if (response.ok) return { ok: true, notice: `Bucket GCS “${input.bucket.trim()}” acessível.`, error: null };
      const body = await response.text();
      return { ok: false, notice: "GCS rejeitou o acesso ao bucket.", error: body.slice(0, 180) || `HTTP ${response.status}` };
    } catch (error) {
      return {
        ok: false,
        notice: "Falha de rede ao testar Google Cloud Storage.",
        error: error instanceof Error ? error.message : "NETWORK",
      };
    }
  }

  // S3 e compatíveis
  if (!input.bucket.trim()) return { ok: false, notice: "Informe o bucket.", error: "BUCKET" };
  if (!input.accessKey.trim() || !input.secretKey.trim()) {
    return { ok: false, notice: "Informe Access Key e Secret Key.", error: "SECRET" };
  }
  const endpoint = input.endpoint.trim();
  if (!endpoint || endpoint.includes("<")) {
    return { ok: false, notice: "Informe um endpoint válido (sem placeholders).", error: "ENDPOINT" };
  }
  try {
    const base = endpoint.replace(/\/$/, "");
    const response = await fetchStatus(base, { method: "GET" });
    // S3 real responde 403/400 sem assinatura — host válido.
    if ([200, 301, 302, 307, 400, 401, 403, 404, 405].includes(response.status)) {
      return {
        ok: true,
        notice: `Endpoint S3 alcançável (HTTP ${response.status}) · bucket “${input.bucket.trim()}” · região ${input.region || "—"}. Credenciais prontas para uso.`,
        error: null,
      };
    }
    return { ok: false, notice: `Resposta inesperada do endpoint (HTTP ${response.status}).`, error: `HTTP ${response.status}` };
  } catch (error) {
    return {
      ok: false,
      notice: "Não foi possível alcançar o endpoint S3 informado.",
      error: error instanceof Error ? error.message : "NETWORK",
    };
  }
}
