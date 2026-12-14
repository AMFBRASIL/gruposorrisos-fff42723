import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  Database,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  HardDrive,
  KeyRound,
  Loader2,
  Server,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { testStorageSettings } from "@/lib/settings";
import { ApiError } from "@/lib/api";

const HERO_BG_SVG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23102033'/%3E%3Cstop offset='100%25' stop-color='%230d2b2a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='700' cy='30' r='160' fill='%2314b8a6' fill-opacity='0.12'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%2338bdf8' fill-opacity='0.08'/%3E%3C/svg%3E")`;

const STEPS = [
  { title: "Provedor", desc: "Endpoint e tipo de storage", icon: Cloud },
  { title: "Credenciais", desc: "Chaves, tokens e acesso", icon: KeyRound },
  { title: "Documentos", desc: "Bucket, pasta e usos", icon: FolderOpen },
  { title: "Teste e salvar", desc: "Validar conexão e gravar", icon: ShieldCheck },
] as const;

type ProviderKind = "s3" | "oauth" | "azure" | "gcs" | "local";

type StorageProvider = {
  id: string;
  label: string;
  desc: string;
  kind: ProviderKind;
  endpoint?: string;
  region?: string;
};

const PROVIDERS: StorageProvider[] = [
  { id: "s3", label: "Amazon S3", desc: "Object storage AWS", kind: "s3", endpoint: "https://s3.amazonaws.com", region: "us-east-1" },
  { id: "r2", label: "Cloudflare R2", desc: "S3-compatível sem egress", kind: "s3", endpoint: "https://<accountid>.r2.cloudflarestorage.com", region: "auto" },
  { id: "spaces", label: "DigitalOcean Spaces", desc: "S3-compatível regional", kind: "s3", endpoint: "https://nyc3.digitaloceanspaces.com", region: "nyc3" },
  { id: "wasabi", label: "Wasabi", desc: "S3-compatível de baixo custo", kind: "s3", endpoint: "https://s3.wasabisys.com", region: "us-east-1" },
  { id: "b2", label: "Backblaze B2", desc: "S3-compatível / B2 nativo", kind: "s3", endpoint: "https://s3.us-west-004.backblazeb2.com", region: "us-west-004" },
  { id: "minio", label: "MinIO", desc: "S3 self-hosted / on-prem", kind: "s3", endpoint: "https://minio.gruposorrisos.local", region: "us-east-1" },
  { id: "gcs", label: "Google Cloud Storage", desc: "Buckets GCP", kind: "gcs", endpoint: "https://storage.googleapis.com", region: "southamerica-east1" },
  { id: "azure", label: "Azure Blob Storage", desc: "Containers Microsoft", kind: "azure", endpoint: "https://<conta>.blob.core.windows.net", region: "brazilsouth" },
  { id: "dropbox", label: "Dropbox", desc: "API / Business", kind: "oauth", endpoint: "https://api.dropboxapi.com" },
  { id: "gdrive", label: "Google Drive", desc: "OAuth Workspace", kind: "oauth", endpoint: "https://www.googleapis.com/drive/v3" },
  { id: "onedrive", label: "OneDrive / SharePoint", desc: "Microsoft Graph", kind: "oauth", endpoint: "https://graph.microsoft.com/v1.0" },
  { id: "box", label: "Box", desc: "Enterprise content", kind: "oauth", endpoint: "https://api.box.com/2.0" },
  { id: "local", label: "Disco local / NAS", desc: "Caminho no servidor", kind: "local", endpoint: "/var/lib/gruposorrisos/docs" },
];

const DOC_USES = [
  { id: "anexosPedidos", label: "Anexos de pedidos e cotações" },
  { id: "nfe", label: "XML / PDF de NF-e" },
  { id: "inventario", label: "Arquivos de inventário e CSV" },
  { id: "documentos", label: "Documentos contratuais" },
  { id: "avatares", label: "Avatares e imagens de perfil" },
  { id: "backup", label: "Cópias de backup exportado" },
] as const;

export type StorageSettingsPayload = {
  selections: Record<string, string>;
  values: Record<string, string>;
  toggles: Record<string, boolean>;
};

function emptyValues(seed?: Partial<StorageSettingsPayload>): Record<string, string> {
  const provider = PROVIDERS.find((p) => p.id === (seed?.selections?.provedor || "s3")) ?? PROVIDERS[0]!;
  return {
    endpoint: seed?.values?.endpoint || provider.endpoint || "",
    region: seed?.values?.region || provider.region || "us-east-1",
    bucket: seed?.values?.bucket || "",
    prefix: seed?.values?.prefix || "gruposorrisos/",
    publicUrl: seed?.values?.publicUrl || "",
    projectId: seed?.values?.projectId || "",
    container: seed?.values?.container || "",
    accountName: seed?.values?.accountName || "",
    rootPath: seed?.values?.rootPath || "/var/lib/gruposorrisos/docs",
    accessKey: "",
    secretKey: "",
    token: "",
    refreshToken: "",
    clientId: seed?.values?.clientId || "",
    clientSecret: "",
    accountKey: "",
    connectionString: "",
    chaveCadastrada: seed?.values?.chaveCadastrada || "",
    segredoCadastrado: seed?.values?.segredoCadastrado || "",
    tokenCadastrado: seed?.values?.tokenCadastrado || "",
  };
}

function emptyToggles(seed?: Partial<StorageSettingsPayload>): Record<string, boolean> {
  return {
    ativo: seed?.toggles?.ativo ?? false,
    publico: seed?.toggles?.publico ?? false,
    criptografia: seed?.toggles?.criptografia ?? true,
    versionamento: seed?.toggles?.versionamento ?? false,
    anexosPedidos: seed?.toggles?.anexosPedidos ?? true,
    nfe: seed?.toggles?.nfe ?? true,
    inventario: seed?.toggles?.inventario ?? true,
    documentos: seed?.toggles?.documentos ?? true,
    avatares: seed?.toggles?.avatares ?? false,
    backup: seed?.toggles?.backup ?? false,
  };
}

export function StorageSettingsSheet({
  open,
  seed,
  onClose,
  onSave,
}: {
  open: boolean;
  seed?: Partial<StorageSettingsPayload>;
  onClose: () => void;
  onSave: (payload: StorageSettingsPayload) => Promise<void> | void;
}) {
  const [step, setStep] = useState(0);
  const [providerId, setProviderId] = useState(seed?.selections?.provedor || "s3");
  const [values, setValues] = useState<Record<string, string>>(() => emptyValues(seed));
  const [toggles, setToggles] = useState<Record<string, boolean>>(() => emptyToggles(seed));
  const [showSecrets, setShowSecrets] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ status: "idle" | "ok" | "error"; message: string }>({
    status: "idle",
    message: "",
  });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!seed || hydrated) return;
    if (seed.selections?.provedor) setProviderId(seed.selections.provedor);
    setValues(emptyValues(seed));
    setToggles(emptyToggles(seed));
    setHydrated(true);
  }, [seed, hydrated]);

  const provider = PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS[0]!;
  const progress = Math.round(((step + 1) / STEPS.length) * 100);

  const setField = (key: string, value: string) => setValues((prev) => ({ ...prev, [key]: value }));
  const setToggle = (key: string, value: boolean) => setToggles((prev) => ({ ...prev, [key]: value }));

  const pickProvider = (next: StorageProvider) => {
    setProviderId(next.id);
    setTestResult({ status: "idle", message: "" });
    setValues((prev) => ({
      ...prev,
      endpoint: next.endpoint || prev.endpoint,
      region: next.region || prev.region,
      rootPath: next.kind === "local" ? next.endpoint || prev.rootPath : prev.rootPath,
    }));
  };

  const secretOk = useMemo(() => {
    if (provider.kind === "local") return true;
    if (provider.kind === "s3") {
      return (
        Boolean(values.accessKey.trim() || values.chaveCadastrada) &&
        Boolean(values.secretKey.trim() || values.segredoCadastrado)
      );
    }
    if (provider.kind === "azure") {
      return Boolean(values.accountKey.trim() || values.connectionString.trim() || values.segredoCadastrado);
    }
    if (provider.kind === "gcs") {
      return Boolean(values.token.trim() || values.clientSecret.trim() || values.tokenCadastrado || values.segredoCadastrado);
    }
    return Boolean(values.token.trim() || values.refreshToken.trim() || values.clientSecret.trim() || values.tokenCadastrado || values.segredoCadastrado);
  }, [provider.kind, values]);

  const canNext =
    step === 0
      ? Boolean(providerId)
      : step === 1
        ? secretOk
        : step === 2
          ? provider.kind === "local"
            ? values.rootPath.trim().length > 1
            : provider.kind === "azure"
              ? values.container.trim().length > 0
              : provider.kind === "oauth"
                ? true
                : values.bucket.trim().length > 0
          : true;

  const draftPayload = (): StorageSettingsPayload => ({
    selections: { provedor: providerId },
    values: {
      endpoint: values.endpoint.trim(),
      region: values.region.trim(),
      bucket: values.bucket.trim(),
      prefix: values.prefix.trim(),
      publicUrl: values.publicUrl.trim(),
      projectId: values.projectId.trim(),
      container: values.container.trim(),
      accountName: values.accountName.trim(),
      rootPath: values.rootPath.trim(),
      accessKey: values.accessKey,
      secretKey: values.secretKey,
      token: values.token,
      refreshToken: values.refreshToken,
      clientId: values.clientId,
      clientSecret: values.clientSecret,
      accountKey: values.accountKey,
      connectionString: values.connectionString,
    },
    toggles,
  });

  const runTest = async () => {
    if (!canNext) return;
    setTesting(true);
    setTestResult({ status: "idle", message: "" });
    try {
      const result = await testStorageSettings(draftPayload());
      if (result.ok) {
        setTestResult({ status: "ok", message: result.notice || "Conexão validada." });
        toast.success(result.notice || "Teste de storage OK.");
      } else {
        const msg = result.error ? `${result.notice} (${result.error})` : result.notice || "Falha no teste.";
        setTestResult({ status: "error", message: msg });
        toast.error(result.notice || "Falha no teste de storage.");
      }
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Erro ao testar storage.";
      setTestResult({ status: "error", message: msg });
      toast.error(msg);
    } finally {
      setTesting(false);
    }
  };

  const finish = async () => {
    if (saving || !canNext) return;
    setSaving(true);
    try {
      await onSave(draftPayload());
      onClose();
    } catch {
      /* toast already shown by page */
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !next && !saving && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-[1020px] p-0 gap-0 flex flex-col overflow-hidden bg-background">
        <div
          className="relative shrink-0 px-6 pt-6 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-teal-500/20 text-teal-200 border border-teal-400/30 hover:bg-teal-500/20">
                <HardDrive className="h-3 w-3 mr-1" />
                Storage e Documentos
              </Badge>
              <Badge className="bg-sky-500/20 text-sky-200 border border-sky-400/30 hover:bg-sky-500/20">
                <Sparkles className="h-3 w-3 mr-1" />
                {provider.label}
              </Badge>
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </span>
          </div>
          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Onde o sistema guarda os arquivos
            </SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">
              Esta configuração alimenta o StorageService do sistema: NF-e, documentos, inventário e anexos usam o mesmo destino.
            </SheetDescription>
          </div>
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-sky-400 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="w-full md:w-[270px] shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <nav className="space-y-1.5">
              {STEPS.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === step;
                const done = idx < step;
                return (
                  <button
                    key={item.title}
                    type="button"
                    disabled={idx > step && !canNext}
                    onClick={() => setStep(idx)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition-all flex items-start gap-3 border disabled:opacity-45 ${
                      active
                        ? "bg-background border-primary/40 shadow-sm"
                        : done
                          ? "bg-background/60 border-transparent hover:border-border"
                          : "border-transparent text-muted-foreground hover:bg-background/40"
                    }`}
                  >
                    <div
                      className={`mt-0.5 h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : done
                            ? "bg-emerald-500/15 text-emerald-600"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-tight">{item.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2 text-xs">
              <div className="font-semibold uppercase tracking-wider text-[10px] text-muted-foreground">Resumo</div>
              <div className="flex justify-between gap-2 text-muted-foreground">
                <span>Provedor</span>
                <span className="font-medium text-foreground truncate max-w-[140px]">{provider.label}</span>
              </div>
              <div className="flex justify-between gap-2 text-muted-foreground">
                <span>Bucket / pasta</span>
                <span className="font-medium text-foreground truncate max-w-[140px]">
                  {provider.kind === "local" ? values.rootPath || "—" : provider.kind === "azure" ? values.container || "—" : values.bucket || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-muted-foreground">
                <span>Status</span>
                <span className="font-medium text-foreground">{toggles.ativo ? "Ativo" : "Rascunho"}</span>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
              {step === 0 && (
                <>
                  <div>
                    <h3 className="text-base font-semibold">Escolha o endpoint de arquivos</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      S3 e compatíveis, nuvens empresariais (Dropbox, Drive, OneDrive, Box) ou disco local.
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {PROVIDERS.map((item) => {
                      const selected = item.id === providerId;
                      const Icon = item.kind === "local" ? Server : item.kind === "oauth" ? Cloud : Database;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => pickProvider(item)}
                          className={`text-left rounded-xl border p-4 transition-all ${
                            selected
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                              : "border-border bg-card hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                                selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold">{item.label}</div>
                              <div className="text-xs text-muted-foreground mt-0.5">{item.desc}</div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">Credenciais de {provider.label}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Chaves e tokens ficam criptografados no servidor. Deixe em branco para manter o valor já salvo.
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => setShowSecrets((v) => !v)}>
                      {showSecrets ? <EyeOff className="h-4 w-4 mr-1.5" /> : <Eye className="h-4 w-4 mr-1.5" />}
                      {showSecrets ? "Ocultar" : "Mostrar"}
                    </Button>
                  </div>

                  {(values.chaveCadastrada || values.segredoCadastrado || values.tokenCadastrado) && (
                    <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
                      Credencial já cadastrada
                      {values.chaveCadastrada ? ` · access ${values.chaveCadastrada}` : ""}
                      {values.tokenCadastrado ? ` · token ${values.tokenCadastrado}` : ""}
                      {values.segredoCadastrado ? " · segredo ***** " : ""}.
                    </div>
                  )}

                  {provider.kind === "s3" && (
                    <div className="grid md:grid-cols-2 gap-4">
                      <Field label="Endpoint" id="st-endpoint" value={values.endpoint} onChange={(v) => setField("endpoint", v)} placeholder="https://s3.amazonaws.com" />
                      <Field label="Região" id="st-region" value={values.region} onChange={(v) => setField("region", v)} placeholder="us-east-1" />
                      <Field label="Access Key / Key ID" id="st-access" value={values.accessKey} onChange={(v) => setField("accessKey", v)} placeholder="AKIA…" secret={!showSecrets} />
                      <Field label="Secret Access Key" id="st-secret" value={values.secretKey} onChange={(v) => setField("secretKey", v)} placeholder="••••••••" secret={!showSecrets} />
                      <Field label="Session token (opcional)" id="st-session" value={values.token} onChange={(v) => setField("token", v)} placeholder="Temporário STS" secret={!showSecrets} className="md:col-span-2" />
                    </div>
                  )}

                  {provider.kind === "azure" && (
                    <div className="grid md:grid-cols-2 gap-4">
                      <Field label="Account name" id="st-account" value={values.accountName} onChange={(v) => setField("accountName", v)} />
                      <Field label="Endpoint" id="st-endpoint" value={values.endpoint} onChange={(v) => setField("endpoint", v)} />
                      <Field label="Account key" id="st-account-key" value={values.accountKey} onChange={(v) => setField("accountKey", v)} secret={!showSecrets} />
                      <Field label="Connection string" id="st-conn" value={values.connectionString} onChange={(v) => setField("connectionString", v)} secret={!showSecrets} className="md:col-span-2" />
                    </div>
                  )}

                  {provider.kind === "gcs" && (
                    <div className="grid md:grid-cols-2 gap-4">
                      <Field label="Project ID" id="st-project" value={values.projectId} onChange={(v) => setField("projectId", v)} />
                      <Field label="Endpoint" id="st-endpoint" value={values.endpoint} onChange={(v) => setField("endpoint", v)} />
                      <Field label="Client ID" id="st-client" value={values.clientId} onChange={(v) => setField("clientId", v)} />
                      <Field label="Client secret" id="st-client-secret" value={values.clientSecret} onChange={(v) => setField("clientSecret", v)} secret={!showSecrets} />
                      <Field label="Service account JSON / token" id="st-token" value={values.token} onChange={(v) => setField("token", v)} secret={!showSecrets} className="md:col-span-2" />
                    </div>
                  )}

                  {provider.kind === "oauth" && (
                    <div className="grid md:grid-cols-2 gap-4">
                      <Field label="App / Client ID" id="st-client" value={values.clientId} onChange={(v) => setField("clientId", v)} />
                      <Field label="App / Client secret" id="st-client-secret" value={values.clientSecret} onChange={(v) => setField("clientSecret", v)} secret={!showSecrets} />
                      <Field label="Access token" id="st-token" value={values.token} onChange={(v) => setField("token", v)} secret={!showSecrets} />
                      <Field label="Refresh token" id="st-refresh" value={values.refreshToken} onChange={(v) => setField("refreshToken", v)} secret={!showSecrets} />
                      <Field label="API endpoint" id="st-endpoint" value={values.endpoint} onChange={(v) => setField("endpoint", v)} className="md:col-span-2" />
                    </div>
                  )}

                  {provider.kind === "local" && (
                    <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
                      Disco local não exige chave. Na próxima etapa informe o caminho absoluto no servidor ou NAS montado.
                    </div>
                  )}
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <h3 className="text-base font-semibold">Destino e usos de documentos</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Defina bucket/pasta e quais módulos do ERP podem gravar arquivos neste storage.
                    </p>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    {provider.kind === "local" ? (
                      <Field label="Caminho raiz" id="st-root" value={values.rootPath} onChange={(v) => setField("rootPath", v)} className="md:col-span-2" />
                    ) : provider.kind === "azure" ? (
                      <>
                        <Field label="Container" id="st-container" value={values.container} onChange={(v) => setField("container", v)} />
                        <Field label="Prefixo / pasta" id="st-prefix" value={values.prefix} onChange={(v) => setField("prefix", v)} />
                      </>
                    ) : provider.kind === "oauth" ? (
                      <>
                        <Field label="Pasta / path raiz" id="st-prefix" value={values.prefix} onChange={(v) => setField("prefix", v)} placeholder="/GrupoSorrisos" />
                        <Field label="URL pública (opcional)" id="st-public" value={values.publicUrl} onChange={(v) => setField("publicUrl", v)} />
                      </>
                    ) : (
                      <>
                        <Field label="Bucket" id="st-bucket" value={values.bucket} onChange={(v) => setField("bucket", v)} placeholder="gs-documentos" />
                        <Field label="Prefixo" id="st-prefix" value={values.prefix} onChange={(v) => setField("prefix", v)} placeholder="gruposorrisos/" />
                        <Field label="URL pública CDN (opcional)" id="st-public" value={values.publicUrl} onChange={(v) => setField("publicUrl", v)} className="md:col-span-2" />
                      </>
                    )}
                  </div>

                  <div className="space-y-3 rounded-xl border border-border p-4">
                    <ToggleRow label="Ativar este storage no sistema" checked={toggles.ativo} onChange={(v) => setToggle("ativo", v)} />
                    <ToggleRow label="Objetos públicos (quando suportado)" checked={toggles.publico} onChange={(v) => setToggle("publico", v)} />
                    <ToggleRow label="Criptografia em repouso / SSE" checked={toggles.criptografia} onChange={(v) => setToggle("criptografia", v)} />
                    <ToggleRow label="Versionamento de arquivos" checked={toggles.versionamento} onChange={(v) => setToggle("versionamento", v)} />
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-semibold">Módulos que usam este storage</div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {DOC_USES.map((item) => (
                        <label key={item.id} className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-sm">
                          <Switch checked={Boolean(toggles[item.id])} onCheckedChange={(v) => setToggle(item.id, v)} />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div>
                    <h3 className="text-base font-semibold">Revisão e teste de conexão</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Valide o endpoint/credenciais antes de gravar. As chaves secretas não são exibidas no resumo.
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {[
                      ["Provedor", provider.label],
                      ["Endpoint", values.endpoint || values.rootPath || "—"],
                      ["Região", values.region || "—"],
                      ["Bucket / container", values.bucket || values.container || values.rootPath || "—"],
                      ["Prefixo", values.prefix || "—"],
                      ["Status", toggles.ativo ? "Ativo" : "Somente configuração"],
                      ["Criptografia", toggles.criptografia ? "Sim" : "Não"],
                      ["Usos ligados", String(DOC_USES.filter((u) => toggles[u.id]).length)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
                        <div className="text-xs text-muted-foreground">{label}</div>
                        <div className="text-sm font-semibold mt-1 break-all">{value}</div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold">Diagnóstico</div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Testa alcançabilidade do endpoint e validade básica das credenciais informadas.
                        </p>
                      </div>
                      <Button type="button" variant="outline" disabled={testing || saving || !canNext} onClick={() => void runTest()}>
                        {testing ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-1.5" />}
                        {testing ? "Testando…" : "Testar conexão"}
                      </Button>
                    </div>
                    {testResult.status === "ok" && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-800 dark:text-emerald-200 flex gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                        {testResult.message}
                      </div>
                    )}
                    {testResult.status === "error" && (
                      <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive flex gap-2">
                        <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        {testResult.message}
                      </div>
                    )}
                    {testResult.status === "idle" && (
                      <div className="rounded-lg border border-border bg-muted/20 px-3 py-2.5 text-sm text-muted-foreground flex gap-2">
                        <FileText className="h-4 w-4 shrink-0 mt-0.5" />
                        Rode o teste antes de salvar para confirmar que o provedor responde corretamente.
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="shrink-0 border-t border-border bg-muted/10 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancelar</Button>
              <div className="flex items-center gap-2">
                {step > 0 && (
                  <Button type="button" variant="outline" disabled={saving} onClick={() => setStep(step - 1)}>
                    <ArrowLeft className="h-4 w-4 mr-1.5" />
                    Voltar
                  </Button>
                )}
                {step < STEPS.length - 1 ? (
                  <Button type="button" disabled={!canNext || saving} onClick={() => setStep(step + 1)}>
                    Continuar
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                ) : (
                  <Button type="button" disabled={!canNext || saving || testing} onClick={() => void finish()}>
                    {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
                    {saving ? "Salvando…" : "Salvar storage"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Field({
  label,
  id,
  value,
  onChange,
  placeholder,
  secret,
  className,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  secret?: boolean;
  className?: string;
}) {
  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={secret ? "password" : "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
    </div>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
