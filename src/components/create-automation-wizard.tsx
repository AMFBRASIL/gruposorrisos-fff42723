import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  Layers,
  Package,
  ShoppingCart,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { automationsStore } from "@/lib/store";
import { AUTOMATION_MODULES, actionsFor, eventById, moduleById } from "@/lib/automation-catalog";
import { priorityMeta, type ActionType, type AutomationRule, type Priority } from "@/lib/mock-data";
import { useKanbanColumns } from "@/lib/settings";

const HERO_BG_SVG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23161b33'/%3E%3Cstop offset='100%25' stop-color='%231e1b4b'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='700' cy='30' r='160' fill='%23f59e0b' fill-opacity='0.10'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%236366f1' fill-opacity='0.10'/%3E%3C/svg%3E")`;

const SELECT_CLS =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const STEPS = [
  { title: "Módulo e modelos", desc: "Escolha o módulo ou um modelo pronto", icon: Layers },
  { title: "Gatilho (Quando)", desc: "Evento que dispara a automação", icon: Zap },
  { title: "Ações (Então)", desc: "O que o sistema executa em seguida", icon: Wand2 },
  { title: "Revisão e ativação", desc: "Nome, descrição e conferência", icon: FileCheck2 },
] as const;

type AutomationTemplate = {
  id: string;
  tag: string;
  name: string;
  description: string;
  moduleId: string;
  trigger: string;
  triggerConfig?: Record<string, string>;
  actions: ActionType[];
  actionConfig?: { status?: string; priority?: Priority; title?: string };
  icon: typeof Boxes;
};

const TEMPLATES: AutomationTemplate[] = [
  {
    id: "tpl-restock-task",
    tag: "Estoque",
    name: "Reposição de estoque → Criar tarefa de compras",
    description: "Quando uma sugestão de ressuprimento for gerada, abre tarefa prioritária para a equipe de compras.",
    moduleId: "estoque",
    trigger: "restock_requested",
    actions: ["notify", "create_task", "set_priority"],
    actionConfig: { priority: "alta", title: "Tratar ressuprimento de estoque crítico" },
    icon: Boxes,
  },
  {
    id: "tpl-lot-fefo",
    tag: "Estoque",
    name: "Novo lote registrado → Conferência de validade",
    description: "Notifica a equipe e cria tarefa de validação FEFO sempre que um novo lote entrar no estoque.",
    moduleId: "estoque",
    trigger: "lot_created",
    actions: ["notify", "create_task"],
    actionConfig: { title: "Conferir validade e armazenagem de novo lote" },
    icon: Package,
  },
  {
    id: "tpl-task-overdue",
    tag: "Tarefas",
    name: "Tarefa atrasada → Elevar para urgente e alertar",
    description: "Ao vencer o prazo de uma tarefa, altera automaticamente a prioridade para urgente e notifica.",
    moduleId: "tarefas",
    trigger: "overdue",
    triggerConfig: { days: "1" },
    actions: ["set_priority", "notify"],
    actionConfig: { priority: "urgente" },
    icon: CheckCircle2,
  },
  {
    id: "tpl-order-approved",
    tag: "Pedidos",
    name: "Pedido aprovado → Tarefa de separação no CD",
    description: "Assim que um pedido de filial é aprovado, cria tarefa imediata para separação no Centro de Distribuição.",
    moduleId: "pedidos",
    trigger: "order_approved",
    actions: ["notify", "create_task", "set_priority"],
    actionConfig: { priority: "alta", title: "Separar e expedir pedido aprovado no CD" },
    icon: ClipboardList,
  },
  {
    id: "tpl-purchase-received",
    tag: "Compras",
    name: "Compra recebida → Conferência fiscal e entrada",
    description: "Ao receber uma compra, notifica o time, registra e-mail e abre tarefa de conferência de NF-e.",
    moduleId: "compras",
    trigger: "purchase_received",
    actions: ["notify", "create_task", "send_email"],
    actionConfig: { title: "Conferir NF-e e validar entrada no estoque" },
    icon: ShoppingCart,
  },
  {
    id: "tpl-supplier-quote",
    tag: "Fornecedores",
    name: "Fornecedor respondeu → Analisar cotação",
    description: "Quando um fornecedor envia preços, avisa o comprador e cria tarefa para comparativo de propostas.",
    moduleId: "fornecedores",
    trigger: "request_answered",
    actions: ["notify", "create_task"],
    actionConfig: { title: "Analisar cotação recebida do fornecedor" },
    icon: Sparkles,
  },
];

function payloadFor(
  type: ActionType,
  config: { status: string; priority: string; title: string },
): Record<string, string> {
  if (type === "move_status") return { to: config.status };
  if (type === "set_priority") return { value: config.priority };
  if (type === "create_task" && config.title.trim()) return { title: config.title.trim() };
  return {};
}

function Form({ open, rule, onClose }: { open: boolean; rule: AutomationRule | null; onClose: () => void }) {
  const columns = useKanbanColumns();
  const [step, setStep] = useState(0);
  const [moduleId, setModuleId] = useState(rule?.module || "tarefas");
  const [trigger, setTrigger] = useState(rule?.trigger || moduleById(rule?.module).events[0].id);
  const [config, setConfig] = useState<Record<string, string>>(rule?.triggerConfig ?? { days: "0" });
  const initialActions =
    rule?.actions
      .map((item) => item.type)
      .filter((item) => actionsFor(rule?.module || "tarefas").some((action) => action.id === item)) ?? ["notify"];
  const [selected, setSelected] = useState<ActionType[]>(initialActions.length ? initialActions : ["notify"]);
  const [actionConfig, setActionConfig] = useState({
    status: rule?.actions.find((item) => item.type === "move_status")?.payload.to || "analise",
    priority: rule?.actions.find((item) => item.type === "set_priority")?.payload.value || "alta",
    title: rule?.actions.find((item) => item.type === "create_task")?.payload.title || "",
  });
  const [name, setName] = useState(rule?.name ?? "");
  const [description, setDescription] = useState(rule?.description ?? "");

  const currentModule = moduleById(moduleId);
  const currentEvent = currentModule.events.find((item) => item.id === trigger) ?? currentModule.events[0];
  const availableActions = actionsFor(moduleId);

  const chooseModule = (id: string) => {
    setModuleId(id);
    const events = moduleById(id).events;
    const nextTrigger = events.some((item) => item.id === trigger) ? trigger : events[0].id;
    setTrigger(nextTrigger);
    const allowed = new Set(actionsFor(id).map((item) => item.id));
    setSelected((current) => {
      const filtered = current.filter((item) => allowed.has(item));
      return filtered.length ? filtered : ["notify"];
    });
  };

  const applyTemplate = (tpl: AutomationTemplate) => {
    setModuleId(tpl.moduleId);
    setTrigger(tpl.trigger);
    setConfig(tpl.triggerConfig ?? { days: "0" });
    setSelected(tpl.actions);
    setActionConfig({
      status: tpl.actionConfig?.status ?? "analise",
      priority: tpl.actionConfig?.priority ?? "alta",
      title: tpl.actionConfig?.title ?? "",
    });
    setName(tpl.name);
    setDescription(tpl.description);
    setStep(3);
    toast.success(`Modelo "${tpl.tag}" carregado. Revise e clique em Criar e ativar.`);
  };

  const toggleAction = (id: ActionType) =>
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const save = () => {
    const finalName = name.trim() || `${currentModule.label}: ${currentEvent.label}`;
    if (!selected.length) return;
    const kept = (rule?.actions ?? []).filter(
      (item) =>
        !availableActions.some((action) => action.id === item.type) &&
        !actionsFor("tarefas").some((action) => action.id === item.type),
    );
    const next = {
      module: moduleId,
      name: finalName,
      description: description.trim(),
      trigger: currentEvent.id,
      triggerConfig: config,
      actions: [
        ...selected.map((type) => ({
          type,
          payload: {
            ...(rule?.actions.find((item) => item.type === type)?.payload ?? {}),
            ...payloadFor(type, actionConfig),
          },
        })),
        ...kept,
      ],
    };
    if (rule) {
      automationsStore.updateRule(rule.id, next);
      toast.success("Automação atualizada com sucesso.");
    } else {
      automationsStore.addRule({
        ...next,
        id: `auto_${Date.now().toString(36)}`,
        enabled: true,
        conditions: [],
        runs: 0,
        createdAt: new Date().toISOString().slice(0, 10),
        color: currentModule.id === "estoque" ? "oklch(0.62 0.16 155)" : "oklch(0.65 0.14 230)",
      });
      toast.success("Automação criada e ativada.");
    }
    onClose();
  };

  const canNext = step === 2 ? selected.length > 0 : step === 3 ? selected.length > 0 : true;
  const progress = Math.round(((step + 1) / STEPS.length) * 100);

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
              <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/30 hover:bg-amber-500/20">
                <Zap className="h-3 w-3 mr-1" />
                {rule ? "Editar Automação" : "Motor de Automações"}
              </Badge>
              <Badge className="bg-white/10 text-slate-200 border border-white/15 hover:bg-white/10">
                {currentModule.label}
              </Badge>
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </span>
          </div>

          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {rule ? `Editar fluxo: ${rule.name}` : "Criar novo fluxo de automação"}
            </SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">
              Quando um evento acontecer em estoque, tarefas, pedidos ou compras, o sistema executa o próximo passo.
            </SheetDescription>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-indigo-400 transition-all duration-300"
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

            {/* Live Rule Preview Card */}
            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5 text-xs">
              <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                Prévia do fluxo
              </div>
              <div className="space-y-2">
                <div className="rounded-lg bg-muted/40 px-2.5 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Quando</div>
                  <div className="font-semibold text-foreground mt-0.5 truncate">
                    {currentModule.label} · {currentEvent.label}
                  </div>
                </div>
                <div className="flex justify-center text-muted-foreground">
                  <ArrowRight className="h-3.5 w-3.5 rotate-90" />
                </div>
                <div className="rounded-lg bg-primary/5 border border-primary/20 px-2.5 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-primary">Então</div>
                  <div className="font-semibold text-foreground mt-0.5">
                    {selected.length
                      ? selected
                          .map((id) => availableActions.find((a) => a.id === id)?.label ?? id)
                          .join(" + ")
                      : "Selecione ao menos 1 ação"}
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {step === 0 && (
              <div className="space-y-6">
                {!rule && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4 text-amber-500" />
                          Modelos prontos do sistema (1 clique)
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Exemplos reais integrados com estoque, tarefas, pedidos, compras e fornecedores.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {TEMPLATES.map((tpl) => {
                        const Icon = tpl.icon;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => applyTemplate(tpl)}
                            className="text-left rounded-xl border border-border bg-card p-3.5 hover:border-primary/50 hover:bg-primary/5 transition-all group"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                  <Icon className="h-4 w-4" />
                                </div>
                                <Badge variant="secondary" className="text-[10px]">
                                  {tpl.tag}
                                </Badge>
                              </div>
                              <span className="text-[11px] font-medium text-primary opacity-80 group-hover:opacity-100">
                                Usar modelo →
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-foreground mt-2.5 leading-snug">
                              {tpl.name}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{tpl.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-3 pt-2 border-t border-border">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Ou escolha o módulo manualmente</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Selecione de qual área do ERP a regra vai escutar eventos.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {AUTOMATION_MODULES.map((item) => {
                      const Icon = item.icon;
                      const isSelected = moduleId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => chooseModule(item.id)}
                          className={`text-left rounded-xl border p-3.5 transition-all ${
                            isSelected
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                              : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                                isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            {isSelected && (
                              <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                                <Check className="h-3 w-3" />
                              </div>
                            )}
                          </div>
                          <div className="text-sm font-semibold text-foreground mt-2.5">{item.label}</div>
                          <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Quando a automação deve disparar? ({currentModule.label})
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Escolha o evento que inicia este fluxo automaticamente.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentModule.events.map((item) => {
                    const Icon = item.icon;
                    const isSelected = currentEvent.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTrigger(item.id)}
                        className={`text-left rounded-xl border p-4 transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="text-sm font-semibold text-foreground">{item.label}</div>
                          </div>
                          {isSelected && (
                            <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                              <Check className="h-3 w-3" />
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>

                {(currentEvent.id === "due_soon" || currentEvent.id === "overdue") && (
                  <div className="rounded-xl border border-border bg-card p-4 max-w-sm space-y-2">
                    <Label>Dias {currentEvent.id === "due_soon" ? "antes do prazo" : "após o vencimento"}</Label>
                    <Input
                      type="number"
                      min={0}
                      value={config.days || "0"}
                      onChange={(event) => setConfig({ ...config, days: event.target.value })}
                    />
                  </div>
                )}

                {currentEvent.id === "status_change" && (
                  <div className="rounded-xl border border-border bg-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>De (coluna origem)</Label>
                      <select
                        value={config.from || ""}
                        onChange={(event) => setConfig({ ...config, from: event.target.value })}
                        className={SELECT_CLS}
                      >
                        <option value="">Qualquer coluna</option>
                        {columns.map((column) => (
                          <option key={column.id} value={column.id}>
                            {column.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Para (coluna destino)</Label>
                      <select
                        value={config.to || ""}
                        onChange={(event) => setConfig({ ...config, to: event.target.value })}
                        className={SELECT_CLS}
                      >
                        <option value="">Qualquer coluna</option>
                        {columns.map((column) => (
                          <option key={column.id} value={column.id}>
                            {column.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">O que o sistema deve fazer em seguida?</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Você pode combinar várias ações no mesmo fluxo (ex.: notificar + criar tarefa + definir prioridade).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {availableActions.map((item) => {
                    const Icon = item.icon;
                    const isSelected = selected.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleAction(item.id)}
                        className={`text-left rounded-xl border p-4 transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="text-sm font-semibold text-foreground">{item.label}</div>
                          </div>
                          {isSelected && (
                            <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                              <Check className="h-3 w-3" />
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>

                {(selected.includes("move_status") ||
                  selected.includes("set_priority") ||
                  selected.includes("create_task")) && (
                  <div className="rounded-xl border border-border bg-card p-4 space-y-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Configuração das ações selecionadas
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {selected.includes("move_status") && (
                        <div className="space-y-1.5">
                          <Label>Mover tarefa para</Label>
                          <select
                            value={actionConfig.status}
                            onChange={(event) => setActionConfig({ ...actionConfig, status: event.target.value })}
                            className={SELECT_CLS}
                          >
                            {columns.map((column) => (
                              <option key={column.id} value={column.id}>
                                {column.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {selected.includes("set_priority") && (
                        <div className="space-y-1.5">
                          <Label>Prioridade</Label>
                          <select
                            value={actionConfig.priority}
                            onChange={(event) => setActionConfig({ ...actionConfig, priority: event.target.value })}
                            className={SELECT_CLS}
                          >
                            {(Object.keys(priorityMeta) as Priority[]).map((priority) => (
                              <option key={priority} value={priority}>
                                {priorityMeta[priority].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {selected.includes("create_task") && (
                        <div className="space-y-1.5 sm:col-span-2">
                          <Label>Título da tarefa criada automaticamente</Label>
                          <Input
                            value={actionConfig.title}
                            onChange={(event) => setActionConfig({ ...actionConfig, title: event.target.value })}
                            placeholder="Ex.: Conferir estoque mínimo e abrir cotação"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Revisão e identificação do fluxo</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Dê um nome claro para a regra e confira o resumo antes de salvar.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card p-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="auto-name">Nome da automação</Label>
                    <Input
                      id="auto-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder={`${currentModule.label}: ${currentEvent.label}`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="auto-desc">Descrição (opcional)</Label>
                    <Textarea
                      id="auto-desc"
                      rows={3}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Explique rapidamente o objetivo desta automação para a equipe..."
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Módulo</div>
                    <div className="text-sm font-semibold mt-1">{currentModule.label}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Quando (Gatilho)</div>
                    <div className="text-sm font-semibold mt-1">
                      {eventById(currentEvent.id)?.label ?? currentEvent.label}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Ações ({selected.length})</div>
                    <div className="text-sm font-semibold mt-1">
                      {selected.map((id) => availableActions.find((a) => a.id === id)?.label ?? id).join(", ")}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex items-center justify-between gap-3">
          <div>
            {step > 0 ? (
              <Button type="button" variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Voltar
              </Button>
            ) : (
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancelar
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext}>
                Avançar
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button type="button" onClick={save} disabled={!canNext}>
                <Zap className="h-4 w-4 mr-1.5" />
                {rule ? "Salvar alterações" : "Criar e ativar"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AutomationWizard({
  open,
  rule,
  onClose,
}: {
  open: boolean;
  rule?: AutomationRule | null;
  onClose: () => void;
}) {
  if (!open) return null;
  return <Form key={rule?.id ?? "new"} open={open} rule={rule ?? null} onClose={onClose} />;
}
