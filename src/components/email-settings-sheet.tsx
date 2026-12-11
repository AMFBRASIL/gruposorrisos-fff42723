import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  Database,
  Eye,
  EyeOff,
  FileText,
  Globe,
  KeyRound,
  Mail,
  MessageSquare,
  Plug,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { testEmailSettings } from "@/lib/settings";

const HERO_BG_SVG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23102033'/%3E%3Cstop offset='100%25' stop-color='%23162a3d'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='710' cy='30' r='160' fill='%2338bdf8' fill-opacity='0.12'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%2314b8a6' fill-opacity='0.09'/%3E%3C/svg%3E")`;

const STEPS = [
  { title: "Método e provedor", desc: "SMTP ou API transacional", icon: Mail },
  { title: "Credenciais", desc: "Servidor, chave e remetente", icon: KeyRound },
  { title: "Envios e assinatura", desc: "Rotinas automáticas e HTML", icon: FileText },
  { title: "Diagnóstico e teste", desc: "Validação e envio de teste", icon: ShieldCheck },
] as const;

const SMTP_PRESETS = [
  { id: "gmail", label: "Google Workspace / Gmail", host: "smtp.gmail.com", porta: "587", seguranca: "TLS" },
  { id: "outlook", label: "Microsoft 365 / Outlook", host: "smtp.office365.com", porta: "587", seguranca: "TLS" },
  { id: "zoho", label: "Zoho Mail", host: "smtp.zoho.com", porta: "465", seguranca: "SSL" },
  { id: "ses-smtp", label: "Amazon SES (SMTP)", host: "email-smtp.us-east-1.amazonaws.com", porta: "587", seguranca: "TLS" },
  { id: "custom", label: "Servidor próprio", host: "smtp.gruposorrisos.com", porta: "587", seguranca: "TLS" },
] as const;

const API_PROVIDERS = [
  { id: "resend", label: "Resend", desc: "API moderna e alta entregabilidade", icon: Zap, placeholder: "re_xxxxxxxxxxxx" },
  { id: "sendgrid", label: "SendGrid", desc: "Alto volume pela Twilio", icon: Cloud, placeholder: "SG.xxxxxxxxxxxx" },
  { id: "mailgun", label: "Mailgun", desc: "Validação e rotas flexíveis", icon: Globe, placeholder: "key-xxxxxxxxxxxx" },
  { id: "ses", label: "Amazon SES", desc: "Baixo custo em escala AWS", icon: Database, placeholder: "AKIAXXXXXXXXXXXXXXXX" },
  { id: "postmark", label: "Postmark", desc: "Transacionais ultrarrápidos", icon: FileText, placeholder: "xxxxxxxx-xxxx-xxxx" },
  { id: "brevo", label: "Brevo", desc: "E-mail, SMS e automação", icon: MessageSquare, placeholder: "xkeysib-xxxxxxxx" },
  { id: "mailjet", label: "Mailjet", desc: "Envio colaborativo e templates", icon: Plug, placeholder: "xxxxxxxxxxxxxxxx" },
  { id: "sparkpost", label: "SparkPost", desc: "Análises avançadas", icon: Activity, placeholder: "xxxxxxxxxxxxxxxx" },
] as const;

export type EmailSettingsPayload = {
  selections: Record<string, string>;
  values: Record<string, string>;
  toggles: Record<string, boolean>;
};

export function EmailSettingsSheet({
  open,
  seed,
  onClose,
  onSave,
}: {
  open: boolean;
  seed?: Partial<EmailSettingsPayload>;
  onClose: () => void;
  onSave: (payload: EmailSettingsPayload) => Promise<void> | void;
}) {
  const [step, setStep] = useState(0);
  const [method, setMethod] = useState<"smtp" | "api">(
    seed?.selections?.metodo === "api" ? "api" : "smtp",
  );
  const [provider, setProvider] = useState(seed?.selections?.provedor || "resend");
  const [values, setValues] = useState<Record<string, string>>({
    host: seed?.values?.host || "smtp.gruposorrisos.com",
    porta: seed?.values?.porta || "587",
    usuario: seed?.values?.usuario || "noreply@gruposorrisos.com",
    senha: seed?.values?.senha || "",
    seguranca: seed?.values?.seguranca || "TLS",
    remetente: seed?.values?.remetente || "noreply@gruposorrisos.com",
    nome: seed?.values?.nome || "Grupo Sorrisos",
    replyTo: seed?.values?.replyTo || "",
    apikey: seed?.values?.apikey || "",
    dominio: seed?.values?.dominio || "",
    accesskey: seed?.values?.accesskey || "",
    secretkey: seed?.values?.secretkey || "",
    regiao: seed?.values?.regiao || "us-east-1",
  });
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    resumo: seed?.toggles?.resumo ?? true,
    executivo: seed?.toggles?.executivo ?? true,
    assinatura: seed?.toggles?.assinatura ?? true,
    alertaEstoque: seed?.toggles?.alertaEstoque ?? true,
    alertaPedidos: seed?.toggles?.alertaPedidos ?? true,
  });
  const [showSecret, setShowSecret] = useState(false);
  const [testEmail, setTestEmail] = useState(seed?.values?.remetente || "");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ status: "idle" | "ok" | "error"; message: string }>({
    status: "idle",
    message: "",
  });
  const [saving, setSaving] = useState(false);

  const savedKeyPreview = seed?.values?.chaveCadastrada || "";
  const hasSavedPassword = Boolean(seed?.values?.senhaCadastrada);

  const setField = (k: string, v: string) => setValues((prev) => ({ ...prev, [k]: v }));
  const setToggle = (k: string, v: boolean) => setToggles((prev) => ({ ...prev, [k]: v }));

  const applySmtpPreset = (preset: (typeof SMTP_PRESETS)[number]) => {
    setMethod("smtp");
    setValues((prev) => ({
      ...prev,
      host: preset.host,
      porta: preset.porta,
      seguranca: preset.seguranca,
    }));
    toast.success(`Preset ${preset.label} aplicado (${preset.host}:${preset.porta} · ${preset.seguranca}).`);
  };

  const checks = useMemo(() => {
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.remetente.trim());
    if (method === "smtp") {
      const portNum = Number(values.porta);
      return [
        { label: "Host SMTP informado", ok: values.host.trim().length > 3 },
        { label: "Porta padrão válida (25, 465, 587 ou 2525)", ok: [25, 465, 587, 2525].includes(portNum) },
        { label: "Criptografia TLS/SSL ativa", ok: ["TLS", "SSL", "STARTTLS"].includes(values.seguranca.toUpperCase()) },
        { label: "Usuário SMTP configurado", ok: values.usuario.trim().length > 0 },
        { label: "E-mail remetente válido", ok: emailValid },
      ];
    }
    return [
      { label: `Provedor selecionado (${API_PROVIDERS.find((p) => p.id === provider)?.label ?? provider})`, ok: Boolean(provider) },
      {
        label: "Credencial de API preenchida",
        ok: provider === "ses" ? Boolean(values.accesskey.trim()) : Boolean(values.apikey.trim() || savedKeyPreview),
      },
      { label: "E-mail remetente válido", ok: emailValid },
    ];
  }, [method, provider, values, savedKeyPreview]);

  const activeToggleCount = Object.values(toggles).filter(Boolean).length;
  const progress = Math.round(((step + 1) / STEPS.length) * 100);

  const runDiagnosticTest = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail.trim())) {
      toast.error("Informe um e-mail de destino válido para o teste.");
      return;
    }
    setTesting(true);
    setTestResult({ status: "idle", message: "" });
    try {
      const res = await testEmailSettings(testEmail.trim(), {
        selections: { metodo: method, ...(method === "api" ? { provedor: provider } : {}) },
        values,
        toggles,
      });
      if (res.ok) {
        setTestResult({ status: "ok", message: res.notice || `E-mail de teste enviado para ${testEmail.trim()}.` });
        toast.success(res.notice || `E-mail de teste enviado para ${testEmail.trim()}!`);
      } else {
        const msg = res.error || res.notice || "Não foi possível enviar o e-mail de teste.";
        setTestResult({ status: "error", message: msg });
        toast.error(msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao disparar o e-mail de teste.";
      setTestResult({ status: "error", message: msg });
      toast.error(msg);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        selections: { metodo: method, ...(method === "api" ? { provedor: provider } : {}) },
        values,
        toggles,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[960px] p-0 gap-0 flex flex-col overflow-hidden bg-background"
      >
        {/* Dark Hero Header */}
        <div
          className="relative shrink-0 px-6 pt-6 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-sky-500/20 text-sky-200 border border-sky-400/30 hover:bg-sky-500/20">
                <Mail className="h-3 w-3 mr-1" />
                E-mail & SMTP
              </Badge>
              <Badge className="bg-white/10 text-slate-200 border border-white/15 hover:bg-white/10 uppercase">
                {method === "smtp" ? `SMTP · ${values.seguranca}` : `API · ${provider}`}
              </Badge>
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </span>
          </div>

          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Central de Envio de E-mails
            </SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">
              Configure servidor SMTP ou API transacional, presets inteligentes, assinatura HTML e diagnóstico de envio.
            </SheetDescription>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-teal-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Two-Column Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Navigation Rail */}
          <aside className="w-full md:w-[270px] shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <nav className="space-y-1.5">
              {STEPS.map((s, idx) => {
                const Icon = s.icon;
                const isActive = idx === step;
                const isDone = idx < step;
                return (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => setStep(idx)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition-all flex items-start gap-3 border ${
                      isActive
                        ? "bg-background border-primary/40 shadow-sm text-foreground"
                        : isDone
                          ? "bg-background/60 border-transparent hover:border-border text-foreground"
                          : "border-transparent text-muted-foreground hover:bg-background/40"
                    }`}
                  >
                    <div
                      className={`mt-0.5 h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive
                          ? "bg-primary text-primary-foreground"
                          : isDone
                            ? "bg-emerald-500/15 text-emerald-600"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-tight truncate">{s.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-snug">{s.desc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Live Connection Summary */}
            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2 text-xs">
              <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                Resumo da conexão
              </div>
              <div className="space-y-1.5 text-muted-foreground">
                <div className="flex justify-between gap-2">
                  <span>Método</span>
                  <span className="font-medium text-foreground uppercase">{method}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>{method === "smtp" ? "Servidor" : "Provedor"}</span>
                  <span className="font-medium text-foreground truncate max-w-[140px]">
                    {method === "smtp" ? `${values.host}:${values.porta}` : provider}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Remetente</span>
                  <span className="font-medium text-foreground truncate max-w-[140px]">
                    {values.remetente || "—"}
                  </span>
                </div>
                <div className="pt-1.5 border-t border-border flex justify-between gap-2">
                  <span>Rotinas ativas</span>
                  <span className="font-semibold text-primary">{activeToggleCount} ativas</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {step === 0 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Como você deseja enviar os e-mails?</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Escolha entre conectar seu próprio servidor SMTP ou usar uma API transacional moderna.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMethod("smtp")}
                    className={`text-left rounded-xl border p-4 transition-all ${
                      method === "smtp"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                        : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                        <Server className="h-4 w-4" />
                      </div>
                      {method === "smtp" && <Badge>Selecionado</Badge>}
                    </div>
                    <div className="text-sm font-semibold mt-3">Servidor SMTP</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Conecte Google Workspace, Microsoft 365, Zoho ou servidor SMTP próprio com TLS/SSL.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod("api")}
                    className={`text-left rounded-xl border p-4 transition-all ${
                      method === "api"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                        : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                        <Zap className="h-4 w-4" />
                      </div>
                      {method === "api" && <Badge>Selecionado</Badge>}
                    </div>
                    <div className="text-sm font-semibold mt-3">API Transacional</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Alta entregabilidade e baixa latência com Resend, SendGrid, Mailgun, Amazon SES e mais.
                    </p>
                  </button>
                </div>

                {method === "smtp" ? (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-sky-500" />
                        Presets inteligentes de SMTP (1 clique)
                      </h4>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Preenche automaticamente host, porta e criptografia recomendados.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {SMTP_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applySmtpPreset(preset)}
                          className={`text-left rounded-xl border p-3 transition-all ${
                            values.host === preset.host
                              ? "border-primary bg-primary/5"
                              : "border-border bg-card hover:border-primary/40"
                          }`}
                        >
                          <div className="text-xs font-semibold text-foreground">{preset.label}</div>
                          <div className="text-[11px] text-muted-foreground font-mono mt-1 truncate">
                            {preset.host}:{preset.porta} ({preset.seguranca})
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <h4 className="text-sm font-semibold text-foreground">Escolha o provedor de API</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {API_PROVIDERS.map((p) => {
                        const Icon = p.icon;
                        const active = provider === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setProvider(p.id)}
                            className={`text-left rounded-xl border p-3 transition-all ${
                              active
                                ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                                : "border-border bg-card hover:border-primary/40"
                            }`}
                          >
                            <Icon className="h-4 w-4 text-primary" />
                            <div className="text-xs font-semibold mt-2">{p.label}</div>
                            <div className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{p.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {method === "smtp" ? "Credenciais do servidor SMTP" : `Credenciais de API (${provider})`}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Configure autenticação, criptografia e identidade do remetente.
                  </p>
                </div>

                {method === "smtp" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Host SMTP</Label>
                      <Input
                        value={values.host}
                        onChange={(e) => setField("host", e.target.value)}
                        placeholder="smtp.gruposorrisos.com"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Porta</Label>
                        <Input
                          value={values.porta}
                          onChange={(e) => setField("porta", e.target.value)}
                          placeholder="587"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Segurança</Label>
                        <select
                          value={values.seguranca}
                          onChange={(e) => setField("seguranca", e.target.value)}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="TLS">TLS (587)</option>
                          <option value="SSL">SSL (465)</option>
                          <option value="STARTTLS">STARTTLS</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Usuário SMTP</Label>
                      <Input
                        value={values.usuario}
                        onChange={(e) => setField("usuario", e.target.value)}
                        placeholder="noreply@gruposorrisos.com"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label>Senha / App Password</Label>
                        {hasSavedPassword && !values.senha && (
                          <Badge variant="secondary" className="text-[10px] text-emerald-700 bg-emerald-500/10 border-emerald-500/30">
                            Senha cadastrada
                          </Badge>
                        )}
                      </div>
                      <div className="relative">
                        <Input
                          type={showSecret ? "text" : "password"}
                          value={values.senha}
                          onChange={(e) => setField("senha", e.target.value)}
                          placeholder={hasSavedPassword ? "•••••••••••• (mantém a atual se vazio)" : "••••••••••••"}
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecret((s) => !s)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {provider === "ses" ? (
                      <>
                        <div className="space-y-1.5">
                          <Label>Access Key ID</Label>
                          <Input
                            value={values.accesskey}
                            onChange={(e) => setField("accesskey", e.target.value)}
                            placeholder="AKIAXXXXXXXXXXXXXXXX"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Secret Access Key</Label>
                          <Input
                            type={showSecret ? "text" : "password"}
                            value={values.secretkey}
                            onChange={(e) => setField("secretkey", e.target.value)}
                            placeholder="••••••••"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Região AWS</Label>
                          <Input
                            value={values.regiao}
                            onChange={(e) => setField("regiao", e.target.value)}
                            placeholder="us-east-1"
                          />
                        </div>
                      </>
                    ) : (
                      <div className="space-y-1.5 sm:col-span-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label>Chave de API</Label>
                          {savedKeyPreview && (
                            <Badge variant="secondary" className="text-[11px] font-mono text-emerald-700 bg-emerald-500/10 border-emerald-500/30">
                              Chave cadastrada: {savedKeyPreview}
                            </Badge>
                          )}
                        </div>
                        <div className="relative">
                          <Input
                            type={showSecret ? "text" : "password"}
                            value={values.apikey}
                            onChange={(e) => setField("apikey", e.target.value)}
                            placeholder={
                              savedKeyPreview
                                ? `${savedKeyPreview} (deixe vazio para manter a atual ou cole nova chave)`
                                : API_PROVIDERS.find((p) => p.id === provider)?.placeholder ?? "Cole a chave aqui"
                            }
                            className="pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecret((s) => !s)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    )}
                    {provider === "mailgun" && (
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>Domínio de envio</Label>
                        <Input
                          value={values.dominio}
                          onChange={(e) => setField("dominio", e.target.value)}
                          placeholder="mg.gruposorrisos.com"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label>Nome do remetente</Label>
                    <Input
                      value={values.nome}
                      onChange={(e) => setField("nome", e.target.value)}
                      placeholder="Grupo Sorrisos"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>E-mail remetente</Label>
                    <Input
                      value={values.remetente}
                      onChange={(e) => setField("remetente", e.target.value)}
                      placeholder="noreply@gruposorrisos.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Responder para (Reply-To)</Label>
                    <Input
                      value={values.replyTo}
                      onChange={(e) => setField("replyTo", e.target.value)}
                      placeholder="suporte@gruposorrisos.com"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Envios automáticos e assinatura</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Defina quais notificações e relatórios recorrentes serão disparados por e-mail.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    { id: "resumo", label: "Resumo semanal", desc: "Consolidado operacional toda segunda-feira às 08h" },
                    { id: "executivo", label: "Relatório executivo", desc: "Indicadores de compras e estoque enviados sexta-feira" },
                    { id: "alertaEstoque", label: "Alertas de estoque mínimo e validade", desc: "Notifica quando itens entram em ruptura ou vencem em 30 dias" },
                    { id: "alertaPedidos", label: "Aprovações de pedidos e compras", desc: "Avisa aprovadores quando houver pendências na fila" },
                    { id: "assinatura", label: "Assinatura HTML institucional", desc: "Inclui identidade visual e rodapé do Grupo Sorrisos" },
                  ].map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border bg-card px-4 py-3 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="text-sm font-medium text-foreground">{item.label}</div>
                        <div className="text-xs text-muted-foreground">{item.desc}</div>
                      </div>
                      <Switch
                        checked={Boolean(toggles[item.id])}
                        onCheckedChange={(checked) => setToggle(item.id, checked)}
                      />
                    </div>
                  ))}
                </div>

                {toggles.assinatura && (
                  <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Prévia da assinatura HTML
                    </div>
                    <div className="rounded-lg border border-border bg-background p-3.5 text-xs space-y-1">
                      <div className="font-bold text-foreground">{values.nome || "Grupo Sorrisos"}</div>
                      <div className="text-muted-foreground">Plataforma de Gestão Clínica, Estoque & Suprimentos</div>
                      <div className="text-primary">{values.remetente || "noreply@gruposorrisos.com"}</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Diagnóstico e teste de envio</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Verifique a integridade das credenciais antes de salvar a configuração.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Checklist de entregabilidade
                  </div>
                  <div className="space-y-2">
                    {checks.map((c) => (
                      <div key={c.label} className="flex items-center justify-between text-sm">
                        <span className="text-foreground">{c.label}</span>
                        <Badge variant={c.ok ? "secondary" : "destructive"} className="text-[11px]">
                          {c.ok ? "OK" : "Pendente"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div>
                    <div className="text-sm font-semibold text-foreground">Enviar e-mail de teste</div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Valide os parâmetros informados simulando um disparo de verificação.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="destinatario@gruposorrisos.com"
                      className="flex-1"
                    />
                    <Button type="button" variant="outline" onClick={runDiagnosticTest} disabled={testing}>
                      <Send className="h-4 w-4 mr-1.5" />
                      {testing ? "Validando..." : "Testar configuração"}
                    </Button>
                  </div>
                  {testResult.status === "ok" && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      {testResult.message}
                    </div>
                  )}
                  {testResult.status === "error" && (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {testResult.message}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex items-center justify-between gap-3">
          <div>
            {step > 0 ? (
              <Button type="button" variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={saving}>
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Voltar
              </Button>
            ) : (
              <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                Cancelar
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)}>
                Avançar
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button type="button" onClick={handleSave} disabled={saving}>
                <Check className="h-4 w-4 mr-1.5" />
                {saving ? "Salvando..." : "Salvar configuração"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
