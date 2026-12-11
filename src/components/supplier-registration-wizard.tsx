import { useState } from "react";
import { toast } from "sonner";
import {
  Building2,
  Contact,
  Truck,
  FileCheck2,
  KeyRound,
  CheckCircle2,
  Loader2,
  Store,
} from "lucide-react";
import { addSupplier, updateSupplier } from "@/lib/procurement-live";
import type { Supplier } from "@/lib/purchasing";
import { ReviewGrid } from "./erp-wizard";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./ui/sheet";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Switch } from "./ui/switch";
import { validateDemoPassword } from "@/lib/supplier-summary";

const SUP_HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/><circle cx='780' cy='50' r='96' fill='none' stroke='rgba(255,255,255,0.07)' stroke-width='1'/><circle cx='780' cy='50' r='148' fill='none' stroke='rgba(255,255,255,0.04)' stroke-width='1'/></svg>`,
)}")`;

export function SupplierRegistrationWizard({
  supplier,
  onClose,
}: {
  supplier?: Supplier;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const passwordError = validateDemoPassword(password, confirmation);
  const [form, setForm] = useState<Omit<Supplier, "id">>(
    supplier ?? {
      name: "",
      cnpj: "",
      contact: "",
      email: "",
      phone: "",
      address: "",
      city: "",
      state: "",
      notes: "",
      leadDays: 5,
      rating: 0,
      categories: [],
    },
  );

  const steps = [
    { title: "Identificação", desc: "Empresa e documento", icon: Building2 },
    { title: "Contato e endereço", desc: "Responsável e localização", icon: Contact },
    { title: "Condições comerciais", desc: "Categorias e prazo de entrega", icon: Truck },
    { title: "Acesso ao portal", desc: "Situação, usuário e senha", icon: KeyRound },
    { title: "Revisão", desc: "Conferência do cadastro", icon: FileCheck2 },
  ];

  const progressPct = Math.round(((step + 1) / steps.length) * 100);
  const canNext = !!form.name.trim() && !passwordError;

  const field = (
    key: "name" | "cnpj" | "contact" | "email" | "phone" | "address" | "city" | "state",
    label: string,
    placeholder?: string,
  ) => (
    <div className="space-y-1.5" key={key}>
      <Label htmlFor={`register-${key}`}>{label}</Label>
      <Input
        id={`register-${key}`}
        type={key === "email" ? "email" : "text"}
        placeholder={placeholder}
        value={form[key] ?? ""}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </div>
  );

  const save = async () => {
    if (passwordError) return toast.error(passwordError);
    if (saving) return;
    setSaving(true);
    try {
      const payload = { ...form, portalPassword: password || undefined };
      const error = await Promise.resolve(
        supplier ? updateSupplier({ ...payload, id: supplier.id }) : addSupplier(payload),
      );
      if (error) return toast.error(error);
      toast.success(
        password
          ? "Fornecedor salvo e acesso ao portal atualizado"
          : supplier
            ? "Fornecedor atualizado"
            : "Fornecedor cadastrado",
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[1020px] p-0 flex flex-col gap-0 overflow-hidden">
        {/* Dark Hero Header */}
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: SUP_HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                  <Store className="h-3.5 w-3.5" /> Cadastro de fornecedores
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    form.portalEnabled
                      ? "bg-emerald-500/15 border-emerald-400/25 text-emerald-200"
                      : "bg-white/10 border-white/15 text-slate-300"
                  }`}
                >
                  {form.portalEnabled ? "Portal ativo" : "Portal bloqueado"}
                </span>
              </div>
              <SheetTitle className="text-xl font-bold tracking-tight text-white truncate">
                {supplier ? form.name || "Editar fornecedor" : "Novo fornecedor"}
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-300">
                Gerencie dados cadastrais, condições comerciais e credenciais de acesso ao Portal do Fornecedor.
              </SheetDescription>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-medium text-slate-300">
                Etapa {step + 1} de {steps.length} · {progressPct}%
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

        {/* Body: Left Rail + Main Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="w-full md:w-64 shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <div className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Etapas do cadastro
              </div>
              {steps.map((st, idx) => {
                const Icon = st.icon;
                const active = idx === step;
                const done = idx < step;
                return (
                  <button
                    key={st.title}
                    type="button"
                    disabled={idx > step && !canNext}
                    onClick={() => setStep(idx)}
                    className={`w-full flex items-start gap-3 rounded-xl border p-3 text-left transition-all disabled:opacity-50 ${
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
                        {idx + 1}. {st.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{st.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumo em tempo real
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Empresa</span>
                <span className="font-medium truncate max-w-[130px]">{form.name || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">CNPJ</span>
                <span className="font-medium truncate max-w-[130px]">{form.cnpj || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Prazo</span>
                <span className="font-medium">{form.leadDays} dias</span>
              </div>
              <div className="flex justify-between gap-2 border-t border-border pt-2">
                <span className="text-muted-foreground">Portal</span>
                <span className={`font-semibold ${form.portalEnabled ? "text-emerald-600" : "text-muted-foreground"}`}>
                  {form.portalEnabled ? "Liberado" : "Bloqueado"}
                </span>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-semibold">Identificação da empresa</h3>
                  <p className="text-xs text-muted-foreground">Informe a razão social e o CNPJ do fornecedor.</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  {field("name", "Nome / razão social *", "Ex: Dental Cremer S.A.")}
                  {field("cnpj", "CNPJ", "00.000.000/0000-00")}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-semibold">Contato e endereço</h3>
                  <p className="text-xs text-muted-foreground">Canais de atendimento e localização do fornecedor.</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  {field("contact", "Contato responsável", "Nome do vendedor ou gerente")}
                  {field("email", "E-mail comercial", "contato@fornecedor.com.br")}
                  {field("phone", "Telefone / WhatsApp", "(00) 00000-0000")}
                  {field("address", "Endereço", "Rua, número, complemento")}
                  {field("city", "Cidade", "Ex: São Paulo")}
                  {field("state", "Estado (UF)", "Ex: SP")}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-semibold">Condições comerciais</h3>
                  <p className="text-xs text-muted-foreground">Prazo médio de entrega, categorias atendidas e observações.</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="supplier-lead">Prazo de entrega (dias)</Label>
                    <Input
                      id="supplier-lead"
                      type="number"
                      min={0}
                      value={form.leadDays}
                      onChange={(e) => setForm({ ...form, leadDays: Math.max(0, Number(e.target.value)) })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="supplier-categories">Categorias</Label>
                    <Input
                      id="supplier-categories"
                      value={form.categories.join(", ")}
                      onChange={(e) => setForm({ ...form, categories: e.target.value.split(",").map((x) => x.trimStart()) })}
                      placeholder="EPIs, descartáveis, odontológicos"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="supplier-notes">Observações comerciais</Label>
                  <Textarea
                    id="supplier-notes"
                    rows={4}
                    value={form.notes ?? ""}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Condições de pagamento, pedido mínimo, políticas de frete..."
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold">Acesso ao Portal do Fornecedor</h3>
                  <p className="text-xs text-muted-foreground">Configure as credenciais reais para login em /login e /portal-fornecedor.</p>
                </div>
                <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4">
                  <div>
                    <Label htmlFor="portal-enabled" className="text-sm font-medium">Permitir acesso ao portal</Label>
                    <p className="text-xs text-muted-foreground mt-1">
                      {form.portalEnabled ? "Permitido · acesso real via /login e /portal-fornecedor" : "Bloqueado"}
                    </p>
                  </div>
                  <Switch
                    id="portal-enabled"
                    checked={form.portalEnabled === true}
                    onCheckedChange={(value) => setForm({ ...form, portalEnabled: value })}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="portal-contact">Nome do usuário do portal</Label>
                    <Input
                      id="portal-contact"
                      value={form.portalContact ?? form.contact}
                      onChange={(e) => setForm({ ...form, portalContact: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="portal-email">E-mail de acesso ao portal</Label>
                    <Input
                      id="portal-email"
                      type="email"
                      value={form.portalEmail ?? form.email}
                      onChange={(e) => setForm({ ...form, portalEmail: e.target.value })}
                    />
                  </div>
                </div>
                <ReviewGrid
                  items={[
                    ["Perfil", "Fornecedor"],
                    ["Tela de acesso", "Portal do Fornecedor (/portal-cliente)"],
                    ["Senha", password ? "Será gravada ao salvar" : "Mantém a senha atual"],
                  ]}
                />
                <section className="border-t border-border pt-5 space-y-4">
                  <div>
                    <h4 className="text-sm font-semibold">Senha de acesso ao portal</h4>
                    <p className="text-xs text-muted-foreground">Informe para criar ou alterar a senha de login do fornecedor.</p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="portal-new-password">Nova senha do portal</Label>
                      <Input
                        id="portal-new-password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="portal-confirm-password">Confirmar nova senha</Label>
                      <Input
                        id="portal-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        aria-invalid={!!passwordError}
                      />
                    </div>
                  </div>
                  {passwordError && <p role="alert" className="text-sm text-destructive">{passwordError}</p>}
                </section>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-semibold">Revisão do cadastro</h3>
                  <p className="text-xs text-muted-foreground">Confira os dados abaixo antes de salvar o fornecedor.</p>
                </div>
                <ReviewGrid
                  items={[
                    ["Fornecedor", form.name],
                    ["CNPJ", form.cnpj || "—"],
                    ["Contato", form.contact || "—"],
                    ["E-mail", form.email || "—"],
                    ["Telefone", form.phone || "—"],
                    ["Prazo", `${form.leadDays} dias`],
                    ["Categorias", form.categories.filter(Boolean).join(", ") || "—"],
                    ["Localização", [form.address, form.city, form.state].filter(Boolean).join(" · ") || "—"],
                    ["Portal", form.portalEnabled ? "Permitido" : "Não permitido"],
                    ["Usuário do portal", form.portalContact || form.contact || "—"],
                    ["Login do portal", form.portalEmail || form.email || "—"],
                    ["Perfil", "Fornecedor"],
                    ["Senha", password ? "Será atualizada ao salvar" : "Sem alteração"],
                  ]}
                />
                {form.notes && (
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground rounded-xl border border-border bg-muted/20 p-4">
                    {form.notes}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" disabled={saving} onClick={step === 0 ? onClose : () => setStep(step - 1)}>
            {step === 0 ? "Cancelar" : "Voltar"}
          </Button>
          {step < steps.length - 1 ? (
            <Button disabled={!canNext} onClick={() => setStep(step + 1)}>
              Próxima etapa
            </Button>
          ) : (
            <Button disabled={saving || !canNext} onClick={() => void save()}>
              {saving ? (
                <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Salvando...</>
              ) : (
                "Salvar fornecedor"
              )}
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
