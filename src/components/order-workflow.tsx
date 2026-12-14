import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  GitBranch,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { CurrencyInput } from "./ui/currency-input";
import { Badge } from "./ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./ui/sheet";
import { categories, brl, useStock } from "@/lib/stock-live";
import { useProcurementErp as useErp, userName, saveWorkflowTemplate, useWorkflowTemplates } from "@/lib/procurement-live";
import { stepColor, stepColors, validateTemplate, type Workflow, type WorkflowKind, type WorkflowTemplate } from "@/lib/order-workflow";

const HERO_BG_SVG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23141f36'/%3E%3Cstop offset='100%25' stop-color='%231a2744'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='710' cy='30' r='160' fill='%2338bdf8' fill-opacity='0.12'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%237c3aed' fill-opacity='0.10'/%3E%3C/svg%3E")`;

const SELECT_CLS =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const STEPS = [
  { title: "Fluxo e etapas", desc: "Tipo, nomes, cores e ordem", icon: GitBranch },
  { title: "Responsáveis", desc: "Usuários, perfis, prazos e regras", icon: Users },
  { title: "Revisão", desc: "Prévia e publicação do fluxo", icon: FileCheck2 },
] as const;

function StepColor({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  return (
    <label className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border" title="Cor da etapa">
      <span className="absolute inset-0" style={{ background: value }} />
      <input
        aria-label={label}
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}

export function ApprovalTimeline({ workflow, active = true }: { workflow?: Workflow; active?: boolean }) {
  const erp = useErp();
  if (!workflow) return <p className="text-sm text-muted-foreground">Fluxo operacional padrão</p>;
  const current = workflow.steps[workflow.index];
  const deadline = current ? new Date(new Date(workflow.startedAt).getTime() + current.hours * 3600000) : null;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-semibold flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-primary" />
          {workflow.name}
        </h3>
        <Badge variant="outline">
          {workflow.index} / {workflow.steps.length} aprovações
        </Badge>
      </div>
      <ol className="flex overflow-x-auto gap-3 pb-2">
        {workflow.steps.map((s, index) => {
          const done = index < workflow.index;
          const selected = active && index === workflow.index;
          const color = stepColor(s, index);
          return (
            <li
              key={s.id}
              className={`min-w-44 flex-1 border border-l-4 rounded-lg p-3 ${
                done
                  ? "bg-success/5 border-success/30"
                  : selected
                    ? "bg-primary/5 border-primary"
                    : "border-border bg-muted/20"
              }`}
              style={{ borderLeftColor: color }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">{index + 1}</span>
                {done ? (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                ) : (
                  <Clock className={`h-4 w-4 ${selected ? "text-primary" : "text-muted-foreground"}`} />
                )}
              </div>
              <div className="text-sm font-semibold flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: color }} />
                {s.name}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {s.assigneeType === "user" ? userName(s.assigneeId) : erp.roles.find((r) => r.id === s.assigneeId)?.name}
              </div>
              <div className="text-xs mt-2">
                {done ? "Aprovada" : selected ? "Aguardando responsável" : "Pendente"} · {s.hours}h
              </div>
              {(s.minValue !== undefined || s.maxValue !== undefined || s.branchId || s.category) && (
                <div className="text-xs text-muted-foreground mt-1">
                  {brl(s.minValue ?? 0)} – {s.maxValue === undefined ? "sem teto" : brl(s.maxValue)}
                  {s.branchId && ` · ${erp.branches.find((b) => b.id === s.branchId)?.name}`}
                  {s.category && ` · ${s.category}`}
                </div>
              )}
              {s.requireNote && <div className="text-xs text-muted-foreground mt-1">Observação obrigatória</div>}
            </li>
          );
        })}
      </ol>
      {active && deadline && (
        <div className="text-xs text-muted-foreground">
          Prazo da etapa: {deadline.toLocaleString("pt-BR")}
          {deadline.getTime() < Date.now() && <span className="text-warning ml-2">Prazo excedido</span>}
        </div>
      )}
    </section>
  );
}

export function OrderWorkflowDialog({ onClose }: { onClose: () => void }) {
  const templates = useWorkflowTemplates();
  const erp = useErp();
  useStock();
  const categoryNames = categories;

  const [kind, setKind] = useState<WorkflowKind>("cd");
  const [draft, setDraft] = useState<WorkflowTemplate>(() => structuredClone(templates.cd));
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const change = (index: number, values: Partial<WorkflowTemplate["steps"][number]>) =>
    setDraft({ ...draft, steps: draft.steps.map((s, i) => (i === index ? { ...s, ...values } : s)) });

  const move = (index: number, offset: number) => {
    const next = [...draft.steps];
    const target = index + offset;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setDraft({ ...draft, steps: next });
  };

  const error = validateTemplate(draft, erp.users, erp.roles);
  const progress = Math.round(((step + 1) / STEPS.length) * 100);
  const canAdvance = !error;

  const finish = () => {
    if (error || saving) return;
    setSaving(true);
    const colored = {
      ...draft,
      steps: draft.steps.map((item, index) => ({ ...item, color: stepColor(item, index) })),
    };
    void Promise.resolve(saveWorkflowTemplate(kind, colored)).then((e) => {
      setSaving(false);
      if (e) return toast.error(e);
      toast.success("Fluxo salvo para novos pedidos.");
      onClose();
    });
  };

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[960px] p-0 gap-0 flex flex-col overflow-hidden bg-background"
      >
        <div
          className="relative shrink-0 px-6 pt-6 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-sky-500/20 text-sky-200 border border-sky-400/30 hover:bg-sky-500/20">
                <Sparkles className="h-3 w-3 mr-1" />
                Etapas do pedido
              </Badge>
              <Badge className="bg-white/10 text-slate-200 border border-white/15 hover:bg-white/10">
                {kind === "cd" ? "Centro de Distribuição" : "Fornecedor / Compras"} · {draft.steps.length} etapas
              </Badge>
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </span>
          </div>

          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Configure o fluxo de aprovação
            </SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">
              Defina nomes, cores, responsáveis e regras condicionais aplicadas aos novos pedidos.
            </SheetDescription>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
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

            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5 text-xs">
              <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">Prévia do fluxo</div>
              <div className="space-y-1.5">
                {draft.steps.map((s, index) => (
                  <div key={s.id} className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: stepColor(s, index) }} />
                    <span className="font-medium text-foreground truncate">
                      {index + 1}. {s.name || "Sem nome"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Tipo e identificação do fluxo</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Escolha o tipo de pedido e organize as etapas de aprovação na ordem desejada.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      { id: "cd" as const, label: "Centro de Distribuição", desc: "Pedidos internos das filiais ao CD" },
                      { id: "supplier" as const, label: "Fornecedor / Compras", desc: "Requisições e compras externas" },
                    ] as const
                  ).map((option) => {
                    const selected = kind === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setKind(option.id);
                          setDraft(structuredClone(templates[option.id]));
                        }}
                        className={`text-left rounded-xl border p-4 transition-all ${
                          selected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                            : "border-border bg-card hover:border-primary/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-semibold">{option.label}</div>
                          {selected && (
                            <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                              <Check className="h-3 w-3" />
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{option.desc}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="workflow-name">Nome do fluxo</Label>
                  <Input
                    id="workflow-name"
                    value={draft.name}
                    maxLength={100}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Ex.: Aprovação de materiais"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-foreground">Etapas ({draft.steps.length})</h4>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          steps: [
                            ...draft.steps,
                            {
                              id: crypto.randomUUID(),
                              name: "Nova aprovação",
                              assigneeType: "user",
                              assigneeId: erp.users[0]?.id ?? "",
                              hours: 24,
                              requireNote: false,
                              color: stepColors[draft.steps.length % stepColors.length],
                            },
                          ],
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Adicionar etapa
                    </Button>
                  </div>

                  {draft.steps.map((s, index) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-border bg-card px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center gap-2.5"
                    >
                      <span className="text-xs font-bold text-muted-foreground w-5 shrink-0">{index + 1}</span>
                      <StepColor
                        label={`Cor da etapa ${index + 1}`}
                        value={stepColor(s, index)}
                        onChange={(color) => change(index, { color })}
                      />
                      <Input
                        aria-label={`Nome da etapa ${index + 1}`}
                        value={s.name}
                        maxLength={100}
                        onChange={(e) => change(index, { name: e.target.value })}
                        className="flex-1 min-w-[160px]"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          title="Mover para cima"
                          aria-label={`Subir etapa ${index + 1}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          title="Mover para baixo"
                          aria-label={`Descer etapa ${index + 1}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={index === draft.steps.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          title="Remover etapa"
                          aria-label={`Remover etapa ${index + 1}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          disabled={draft.steps.length === 1}
                          onClick={() => setDraft({ ...draft, steps: draft.steps.filter((x) => x.id !== s.id) })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Responsáveis e regras por etapa</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Defina quem aprova, prazos, faixas de valor, filial, categoria e se a observação é obrigatória.
                  </p>
                </div>

                {draft.steps.map((s, index) => (
                  <section key={s.id} className="rounded-xl border border-border bg-card p-4 space-y-4">
                    <h3 className="font-semibold flex items-center gap-2 text-sm">
                      <span className="h-3 w-3 rounded-full" style={{ background: stepColor(s, index) }} />
                      {index + 1}. {s.name || "Sem nome"}
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Responsável por</Label>
                        <select
                          aria-label={`Tipo de responsável ${index + 1}`}
                          className={SELECT_CLS}
                          value={s.assigneeType}
                          onChange={(e) => {
                            const type = e.target.value as "user" | "role";
                            change(index, {
                              assigneeType: type,
                              assigneeId: type === "user" ? erp.users[0]?.id ?? "" : erp.roles[0]?.id ?? "",
                            });
                          }}
                        >
                          <option value="user">Usuário específico</option>
                          <option value="role">Perfil da filial</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Usuário ou perfil</Label>
                        <select
                          aria-label={`Responsável da etapa ${index + 1}`}
                          className={SELECT_CLS}
                          value={s.assigneeId}
                          onChange={(e) => change(index, { assigneeId: e.target.value })}
                        >
                          {(s.assigneeType === "user" ? erp.users : erp.roles).map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`hours-${s.id}`}>Prazo em horas</Label>
                        <Input
                          id={`hours-${s.id}`}
                          type="number"
                          min={1}
                          value={s.hours}
                          onChange={(e) => change(index, { hours: Number(e.target.value) })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Valor mínimo do pedido</Label>
                        <CurrencyInput
                          aria-label={`Valor mínimo etapa ${index + 1}`}
                          value={s.minValue ?? ""}
                          onValueChange={(v) => change(index, { minValue: v === "" ? undefined : v })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Valor máximo do pedido</Label>
                        <CurrencyInput
                          aria-label={`Valor máximo etapa ${index + 1}`}
                          value={s.maxValue ?? ""}
                          onValueChange={(v) => change(index, { maxValue: v === "" ? undefined : v })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Filial da etapa</Label>
                        <select
                          aria-label={`Filial etapa ${index + 1}`}
                          className={SELECT_CLS}
                          value={s.branchId ?? ""}
                          onChange={(e) => change(index, { branchId: e.target.value || undefined })}
                        >
                          <option value="">Todas as filiais</option>
                          {erp.branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Categoria da etapa</Label>
                        <select
                          aria-label={`Categoria etapa ${index + 1}`}
                          className={SELECT_CLS}
                          value={s.category ?? ""}
                          onChange={(e) => change(index, { category: e.target.value || undefined })}
                        >
                          <option value="">Todas as categorias</option>
                          {categoryNames.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-3 sm:col-span-2 pt-1">
                        <Switch
                          id={`note-${s.id}`}
                          checked={s.requireNote}
                          onCheckedChange={(v) => change(index, { requireNote: v })}
                        />
                        <Label htmlFor={`note-${s.id}`}>Exigir observação ao aprovar</Label>
                      </div>
                    </div>
                  </section>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Revisão do fluxo</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Confira a sequência de aprovações antes de publicar para novos pedidos.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Tipo</div>
                    <div className="text-sm font-semibold mt-1">
                      {kind === "cd" ? "Centro de Distribuição" : "Fornecedor / Compras"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Nome do fluxo</div>
                    <div className="text-sm font-semibold mt-1 truncate">{draft.name || "—"}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Etapas</div>
                    <div className="text-sm font-semibold mt-1">{draft.steps.length}</div>
                  </div>
                </div>

                <ApprovalTimeline
                  workflow={{ ...draft, index: 0, startedAt: new Date().toISOString(), decisions: [] }}
                  active={false}
                />

                <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground space-y-1.5">
                  <p>Válido para novos pedidos. Pedidos existentes mantêm suas etapas.</p>
                  <p>Separação, expedição e recebimento preservam as regras de estoque.</p>
                  <p>A última aprovação de fornecedor deve ser feita por alguém com permissão de Compras.</p>
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="mt-4 text-sm text-destructive rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
                {error}
              </p>
            )}
          </div>
        </div>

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
              <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canAdvance}>
                Avançar
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button type="button" onClick={finish} disabled={!canAdvance || saving}>
                <GitBranch className="h-4 w-4 mr-1.5" />
                {saving ? "Salvando..." : "Salvar fluxo"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
