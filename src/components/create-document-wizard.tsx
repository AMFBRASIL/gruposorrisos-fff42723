import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Cloud,
  FileText,
  Loader2,
  PenTool,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
  AlertTriangle,
  HardDrive,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { selectCls } from "@/components/erp-wizard";
import { documentsStore, useClients, useProjects, useUserProfiles } from "@/lib/store";
import {
  documentTypeMeta,
  type Document,
  type DocumentType,
  type DocumentSignatory,
} from "@/lib/mock-data";
import { ApiError } from "@/lib/api";
import { getStorageStatus, uploadStorageFile, type StorageStatus } from "@/lib/storage";

const HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/></svg>`,
)}")`;

const STEPS = [
  { id: 0, title: "Identidade", desc: "Título, tipo e tags", icon: FileText },
  { id: 1, title: "Arquivo", desc: "Upload via StorageService", icon: Cloud },
  { id: 2, title: "Vínculos", desc: "Cliente, projeto e valor", icon: Building2 },
  { id: 3, title: "Signatários", desc: "Quem precisa assinar", icon: Users },
  { id: 4, title: "Revisão", desc: "Confirmar e gravar", icon: CheckCircle2 },
] as const;

const TYPES: DocumentType[] = ["contrato", "proposta", "termo", "relatorio", "nf", "outro"];

const todayISO = () => new Date().toISOString().slice(0, 10);
const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 8)}`;

function formatBytes(size: number) {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

export function CreateDocumentWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const clients = useClients();
  const users = useUserProfiles();
  const projects = useProjects();

  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<DocumentType>("contrato");
  const [clientId, setClientId] = useState<string | undefined>();
  const [projectId, setProjectId] = useState<string | undefined>();
  const [ownerId, setOwnerId] = useState(users[0]?.id || "");
  const [value, setValue] = useState<number | "">("");
  const [expiresAt, setExpiresAt] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [signatories, setSignatories] = useState<DocumentSignatory[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [storage, setStorage] = useState<StorageStatus | null>(null);
  const [storageLoading, setStorageLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setTitle("");
    setType("contrato");
    setClientId(undefined);
    setProjectId(undefined);
    setOwnerId(users[0]?.id || "");
    setValue("");
    setExpiresAt("");
    setTagsInput("");
    setSignatories([]);
    setFile(null);
    setSaving(false);
    setStorage(null);
    setStorageLoading(true);
    void getStorageStatus()
      .then(setStorage)
      .catch(() => {
        setStorage({
          configured: false,
          ativo: false,
          provedor: null,
          endpoint: null,
          bucket: null,
          prefix: "",
          uses: {
            anexosPedidos: false,
            nfe: false,
            inventario: false,
            documentos: false,
            avatares: false,
            backup: false,
          },
          notice: "Não foi possível consultar o StorageService.",
        });
      })
      .finally(() => setStorageLoading(false));
  }, [open]);

  useEffect(() => {
    if (open && !ownerId && users[0]) setOwnerId(users[0].id);
  }, [open, ownerId, users]);

  const tags = useMemo(
    () => tagsInput.split(",").map((t) => t.trim()).filter(Boolean),
    [tagsInput],
  );

  const storageReady = Boolean(storage?.configured && storage.ativo && storage.uses.documentos);
  const storageBlockedReason = !storage
    ? "Consultando storage…"
    : !storage.configured
      ? "Storage ainda não configurado em Configurações → Storage e Documentos."
      : !storage.ativo
        ? "Storage configurado, mas desativado."
        : !storage.uses.documentos
          ? "O uso “documentos” está desligado na configuração de storage."
          : null;

  const addSig = () =>
    setSignatories((s) => [...s, { id: uid("s"), name: "", email: "", role: "", status: "pendente" }]);
  const updateSig = (i: number, patch: Partial<DocumentSignatory>) =>
    setSignatories((s) => s.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  const removeSig = (i: number) => setSignatories((s) => s.filter((_, idx) => idx !== i));

  const canNext =
    step === 0 ? title.trim().length > 0
    : step === 1 ? storageReady && !!file
    : step === 2 ? !!ownerId
    : step === 3 ? signatories.every((s) => s.name.trim() && s.email.trim())
    : storageReady && !!file && title.trim().length > 0;

  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);
  const typeMeta = documentTypeMeta[type];
  const clientName = clients.find((c) => c.id === clientId)?.name;
  const projectName = projects.find((p) => p.id === projectId)?.name;
  const ownerName = users.find((u) => u.id === ownerId)?.name;

  const submit = async () => {
    if (!title.trim() || !file || !storageReady || saving) return;
    setSaving(true);
    try {
      const uploaded = await uploadStorageFile("documentos", file);
      const doc: Document = {
        id: uid("doc"),
        title: title.trim(),
        type,
        status: signatories.length ? "aguardando_assinatura" : "rascunho",
        clientId,
        projectId,
        ownerId,
        createdAt: todayISO(),
        updatedAt: todayISO(),
        expiresAt: expiresAt || undefined,
        tags,
        versions: [{
          id: uid("v"),
          version: 1,
          createdAt: todayISO(),
          createdBy: ownerId,
          note: `Arquivo enviado ao storage (${uploaded.provider})`,
          size: formatBytes(uploaded.size),
          storageKey: uploaded.key,
          fileName: uploaded.fileName,
        }],
        signatories,
        value: typeof value === "number" ? value : undefined,
      };
      documentsStore.addDocument(doc);
      toast.success(`Documento criado e arquivado em ${uploaded.provider}.`);
      onClose();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Falha ao criar documento.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[1040px] p-0 overflow-hidden gap-0 flex flex-col bg-background">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                  <Sparkles className="h-3 w-3" /> Novo documento
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                  <HardDrive className="h-3 w-3" />
                  {storageLoading
                    ? "Consultando storage…"
                    : storageReady
                      ? `${storage?.provedor || "storage"} · ativo`
                      : "Storage indisponível"}
                </span>
                {title.trim() && (
                  <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                    {typeMeta.label}
                  </span>
                )}
              </div>
              <SheetTitle className="text-xl font-bold tracking-tight text-white truncate">
                {title.trim() || "Contratos, propostas e termos com arquivo no storage"}
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-300">
                Fluxo guiado com upload obrigatório pelo StorageService configurado em Configurações → Storage e Documentos.
              </SheetDescription>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-medium text-slate-300">
                Etapa {step + 1} de {STEPS.length} · {progressPct}%
              </div>
            </div>
          </div>
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-teal-300 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="w-full md:w-64 shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <div className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Etapas do processo
              </div>
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const active = i === step;
                const done = i < step;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { if (i <= step) setStep(i); }}
                    className={`w-full flex items-start gap-3 rounded-xl border p-2.5 text-left transition-all ${
                      active
                        ? "border-primary bg-primary/5 shadow-sm"
                        : done
                          ? "border-border/60 bg-background hover:bg-muted/40"
                          : "border-transparent hover:bg-muted/40"
                    }`}
                  >
                    <div
                      className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : done
                            ? "bg-emerald-500/15 text-emerald-600"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-sm font-medium leading-tight ${active ? "text-primary" : ""}`}>
                        {i + 1}. {s.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{s.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumo em tempo real
              </div>
              <SummaryRow label="Tipo" value={typeMeta.label} />
              <SummaryRow label="Cliente" value={clientName || "—"} />
              <SummaryRow label="Responsável" value={ownerName || "—"} />
              <SummaryRow label="Arquivo" value={file?.name || "Pendente"} />
              <SummaryRow
                label="Storage"
                value={storageReady ? (storage?.provedor || "ativo") : "Bloqueado"}
              />
              <SummaryRow label="Signatários" value={String(signatories.length)} />
            </div>
          </aside>

          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              {step === 0 && (
                <div className="space-y-5">
                  <Header
                    title="Identidade do documento"
                    desc="Defina título, tipo e classificação antes de enviar o arquivo ao storage."
                  />
                  <div>
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Título</Label>
                    <Input
                      autoFocus
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex.: Contrato de Prestação — Cliente X"
                      className="mt-2 h-12 text-base"
                    />
                  </div>
                  <div>
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Tipo</Label>
                    <div className="mt-2 grid grid-cols-2 lg:grid-cols-3 gap-2">
                      {TYPES.map((t) => {
                        const m = documentTypeMeta[t];
                        const sel = type === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setType(t)}
                            className={`rounded-xl border p-3 text-left transition-all flex items-center gap-3 ${
                              sel
                                ? "border-primary bg-primary/5 ring-1 ring-primary"
                                : "border-border hover:border-primary/40"
                            }`}
                          >
                            <span
                              className="h-10 w-10 rounded-lg flex items-center justify-center text-xl shrink-0"
                              style={{ backgroundColor: m.color + "22", color: m.color }}
                            >
                              {m.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-medium">{m.label}</div>
                              <div className="text-[10px] text-muted-foreground">
                                Documento do tipo {m.label.toLowerCase()}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" /> Tags
                    </Label>
                    <Input
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      placeholder="Separe por vírgula — ex.: renovação, anual"
                      className="mt-2 h-11"
                    />
                    {tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {tags.map((t) => (
                          <Badge key={t} variant="outline" className="text-[10px]">{t}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-5">
                  <Header
                    title="Arquivo no StorageService"
                    desc="O arquivo é gravado no destino configurado em Configurações → Storage e Documentos (uso “documentos”)."
                  />

                  {storageLoading ? (
                    <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                      <Loader2 className="h-6 w-6 mx-auto mb-2 animate-spin" />
                      Consultando status do storage…
                    </div>
                  ) : !storageReady ? (
                    <div className="rounded-xl border border-warning/40 bg-warning/10 p-5 space-y-2">
                      <div className="flex items-start gap-2 text-warning">
                        <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-sm text-foreground">Storage indisponível para documentos</div>
                          <p className="text-xs text-muted-foreground mt-1">{storageBlockedReason}</p>
                          <p className="text-xs text-muted-foreground mt-2">
                            Ative o provedor e o uso “Documentos contratuais” para continuar este fluxo.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border bg-card p-4 grid sm:grid-cols-3 gap-3 text-sm">
                      <InfoChip label="Provedor" value={storage?.provedor || "—"} />
                      <InfoChip label="Bucket / destino" value={storage?.bucket || storage?.endpoint || "—"} />
                      <InfoChip label="Prefixo" value={storage?.prefix || "—"} />
                    </div>
                  )}

                  <label
                    className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center transition-colors ${
                      storageReady
                        ? "cursor-pointer border-primary/50 bg-primary/5 hover:bg-primary/10"
                        : "cursor-not-allowed border-border bg-muted/30 opacity-60"
                    }`}
                  >
                    <Upload className="h-8 w-8 text-primary" />
                    <div className="space-y-1">
                      <div className="text-sm font-semibold">
                        {file ? file.name : "Selecionar PDF, DOCX ou imagem"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {file
                          ? `${formatBytes(file.size)} · será enviado via /api/storage`
                          : "Até 12 MB · gravação exclusiva pelo StorageService"}
                      </div>
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      disabled={!storageReady}
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                    {file && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.preventDefault();
                          setFile(null);
                        }}
                      >
                        Trocar arquivo
                      </Button>
                    )}
                  </label>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <Header
                    title="Vínculos e valores"
                    desc="Associe cliente, projeto, responsável e condições comerciais."
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Cliente</Label>
                      <select
                        value={clientId || ""}
                        onChange={(e) => setClientId(e.target.value || undefined)}
                        className={`mt-2 ${selectCls}`}
                      >
                        <option value="">— Nenhum —</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Projeto</Label>
                      <select
                        value={projectId || ""}
                        onChange={(e) => setProjectId(e.target.value || undefined)}
                        className={`mt-2 ${selectCls}`}
                      >
                        <option value="">— Nenhum —</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Responsável</Label>
                      <select
                        value={ownerId}
                        onChange={(e) => setOwnerId(e.target.value)}
                        className={`mt-2 ${selectCls}`}
                      >
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Valor (R$)</Label>
                      <CurrencyInput
                        aria-label="Valor (R$)"
                        value={value}
                        onValueChange={setValue}
                        className="mt-2 h-11"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Data de expiração</Label>
                      <Input
                        type="date"
                        value={expiresAt}
                        onChange={(e) => setExpiresAt(e.target.value)}
                        className="mt-2 h-11 max-w-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Header
                        title="Signatários"
                        desc="Com signatários, o documento inicia como “aguardando assinatura”."
                      />
                    </div>
                    <Button size="sm" onClick={addSig} className="shrink-0">
                      <Plus className="h-4 w-4 mr-1" /> Signatário
                    </Button>
                  </div>
                  {signatories.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                      <PenTool className="h-6 w-6 mx-auto mb-2 opacity-50" />
                      Nenhum signatário. Você pode criar o documento e incluir depois.
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {signatories.map((s, i) => (
                        <li key={s.id} className="rounded-xl border border-border bg-card/40 p-3">
                          <div className="flex items-start gap-2">
                            <span className="mt-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold shrink-0">
                              {i + 1}
                            </span>
                            <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-2">
                              <Input
                                value={s.name}
                                onChange={(e) => updateSig(i, { name: e.target.value })}
                                placeholder="Nome"
                                className="h-9"
                              />
                              <Input
                                value={s.email}
                                onChange={(e) => updateSig(i, { email: e.target.value })}
                                placeholder="E-mail"
                                className="h-9"
                              />
                              <Input
                                value={s.role}
                                onChange={(e) => updateSig(i, { role: e.target.value })}
                                placeholder="Cargo"
                                className="h-9"
                              />
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => removeSig(i)}
                              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {step === 4 && (
                <div className="space-y-5">
                  <Header
                    title="Revisão final"
                    desc="Confira metadados e o destino do arquivo antes de gravar no storage."
                  />
                  <div className="rounded-xl border bg-card/40 p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <span
                        className="h-12 w-12 rounded-lg flex items-center justify-center text-2xl shrink-0"
                        style={{ backgroundColor: typeMeta.color + "22", color: typeMeta.color }}
                      >
                        {typeMeta.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="text-base font-semibold">{title || "Sem título"}</div>
                        <div className="text-xs text-muted-foreground">
                          {typeMeta.label}
                          {clientName ? ` · ${clientName}` : ""}
                          {projectName ? ` · ${projectName}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                      <Field label="Responsável" value={ownerName || "—"} />
                      <Field
                        label="Valor"
                        value={typeof value === "number" ? `R$ ${value.toLocaleString("pt-BR")}` : "—"}
                      />
                      <Field label="Expira em" value={expiresAt || "—"} />
                      <Field label="Signatários" value={String(signatories.length)} />
                      <Field label="Tags" value={tags.length ? tags.join(", ") : "—"} />
                      <Field
                        label="Status inicial"
                        value={signatories.length ? "Aguardando assinatura" : "Rascunho"}
                      />
                      <Field label="Arquivo" value={file?.name || "—"} />
                      <Field label="Provedor" value={storage?.provedor || "—"} />
                      <Field label="Destino" value={storage?.bucket || storage?.endpoint || "—"} />
                    </div>
                  </div>
                  {!storageReady && (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                      {storageBlockedReason}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-border bg-muted/10 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
                Cancelar
              </Button>
              <div className="flex items-center gap-2">
                {step > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => setStep((s) => s - 1)}
                  >
                    <ArrowLeft className="h-4 w-4 mr-1.5" />
                    Voltar
                  </Button>
                )}
                {step < STEPS.length - 1 ? (
                  <Button
                    type="button"
                    disabled={!canNext || saving}
                    onClick={() => setStep((s) => s + 1)}
                  >
                    Continuar
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    disabled={!canNext || saving}
                    onClick={() => void submit()}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                        Enviando ao storage…
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 mr-1.5" />
                        Criar e arquivar
                      </>
                    )}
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

function Header({ title, desc }: { title: string; desc: string }) {
  return (
    <div>
      <h3 className="text-xl font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1">{desc}</p>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-sm font-medium mt-0.5 truncate">{value}</div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium truncate max-w-[140px] text-right">{value}</span>
    </div>
  );
}

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold mt-0.5 truncate">{value}</div>
    </div>
  );
}
