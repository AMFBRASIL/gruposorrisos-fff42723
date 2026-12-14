import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Boxes,
  Check,
  CheckCircle2,
  FileCheck2,
  ListChecks,
  MapPin,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import {
  materials,
  clinics,
  getMaterial,
  useStock,
  balanceOf,
  brl,
  useStockSession,
  branchName,
  useAdvancedStock,
  consumeProcedure,
  saveRecipe,
  configureStock,
  stockInsights,
} from "@/lib/stock-live";
import { runResupply } from "@/lib/resupply";
import { recipeLines } from "@/lib/stock-intelligence";

const HERO_BG =
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/></svg>`,
  )}")`;

type StepDef = { title: string; desc: string; icon: typeof Boxes };

function AdvancedProcessSheet({
  onClose,
  badge,
  toneBadge,
  title,
  description,
  steps,
  step,
  setStep,
  canNext,
  onFinish,
  finishLabel,
  busy = false,
  summary,
  children,
}: {
  onClose: () => void;
  badge: string;
  toneBadge?: ReactNode;
  title: string;
  description: string;
  steps: StepDef[];
  step: number;
  setStep: (n: number) => void;
  canNext: boolean;
  onFinish: () => void;
  finishLabel: string;
  busy?: boolean;
  summary?: ReactNode;
  children: ReactNode;
}) {
  const last = steps.length - 1;
  const progress = Math.round(((step + 1) / steps.length) * 100);
  return (
    <Sheet open onOpenChange={(open) => !open && !busy && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-[1020px] p-0 gap-0 flex flex-col overflow-hidden bg-background">
        <div
          className="relative shrink-0 px-6 pt-6 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-sky-500/20 text-sky-200 border border-sky-400/30 hover:bg-sky-500/20">
                <Sparkles className="h-3 w-3 mr-1" />
                {badge}
              </Badge>
              {toneBadge}
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {steps.length} · {progress}%
            </span>
          </div>
          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">{title}</SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">{description}</SheetDescription>
          </div>
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-teal-300 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="w-full md:w-[270px] shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <nav className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Etapas do processo
              </div>
              {steps.map((item, idx) => {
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
                        ? "bg-background border-primary/40 shadow-sm text-foreground"
                        : done
                          ? "bg-background/60 border-transparent hover:border-border text-foreground"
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
                      <div className="text-sm font-semibold leading-tight truncate">{item.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-snug">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>
            {summary}
          </aside>

          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto p-6">{children}</div>
            <div className="shrink-0 border-t border-border bg-muted/10 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
                Cancelar
              </Button>
              <div className="flex items-center gap-2">
                {step > 0 && (
                  <Button type="button" variant="outline" disabled={busy} onClick={() => setStep(step - 1)}>
                    <ArrowLeft className="h-4 w-4 mr-1.5" />
                    Voltar
                  </Button>
                )}
                {step < last ? (
                  <Button type="button" disabled={!canNext || busy} onClick={() => setStep(step + 1)}>
                    Continuar
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                ) : (
                  <Button type="button" disabled={!canNext || busy} onClick={onFinish}>
                    {busy ? "Processando…" : finishLabel}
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

function SummaryCard({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5 text-xs">
      <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">{title}</div>
      <div className="space-y-1.5 text-muted-foreground">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2">
            <span>{label}</span>
            <span className="font-medium text-foreground text-right truncate max-w-[150px]">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function OptionTile({
  selected,
  onClick,
  icon: Icon,
  title,
  desc,
}: {
  selected: boolean;
  onClick: () => void;
  icon: typeof Boxes;
  title: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-xl border p-4 transition-all ${
        selected
          ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
          : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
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
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{desc}</div>
        </div>
      </div>
    </button>
  );
}

export function ProcedureWizard({ onClose, mode }: { onClose: () => void; mode: "consumo" | "ficha" }) {
  const ses = useStockSession();
  const advanced = useAdvancedStock();
  const stock = useStock();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [recipeId, setRecipe] = useState(advanced.recipes[0]?.id ?? "");
  const [branchId, setBranch] = useState(
    ses.scope.find((id) => clinics.some((c) => c.id === id)) ?? clinics[0]?.id ?? "",
  );
  const [repetitions, setRepetitions] = useState(1);
  const [items, setItems] = useState<{ materialId: string; qty: number }[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  const recipe = advanced.recipes.find((r) => r.id === recipeId);
  const lines = recipeLines(mode === "ficha" ? items : (recipe?.items ?? []), mode === "ficha" ? 1 : repetitions) ?? [];
  const estimated = lines.reduce((sum, line) => sum + line.qty * getMaterial(line.materialId).cost, 0);
  const materialQuery = query.trim().toLowerCase();
  const materialOptions = materials.filter(
    (m) => !materialQuery || `${m.name} ${m.code}`.toLowerCase().includes(materialQuery),
  );

  const steps: StepDef[] =
    mode === "ficha"
      ? [
          { title: "Identificação", desc: "Nome da ficha técnica", icon: Stethoscope },
          { title: "Materiais", desc: "Composição e quantidades", icon: ListChecks },
          { title: "Revisão", desc: "Conferir antes de salvar", icon: FileCheck2 },
        ]
      : [
          { title: "Procedimento", desc: "Ficha, filial e volume", icon: Stethoscope },
          { title: "Impacto", desc: "Consumo previsto no estoque", icon: ListChecks },
          { title: "Confirmação", desc: "Registrar baixa clínica", icon: FileCheck2 },
        ];

  const canNext =
    mode === "ficha"
      ? step === 0
        ? name.trim().length > 0
        : lines.length > 0
      : Boolean(recipeId) && repetitions >= 1 && Boolean(branchId) && lines.length > 0;

  const finish = () => {
    if (busy || !canNext) return;
    setBusy(true);
    void (mode === "ficha" ? saveRecipe(name.trim(), items) : consumeProcedure(recipeId, branchId, repetitions)).then(
      (error) => {
        setBusy(false);
        if (error) return toast.error(error);
        toast.success(mode === "ficha" ? "Ficha cadastrada" : "Procedimentos registrados e estoque atualizado");
        onClose();
      },
    );
  };

  return (
    <AdvancedProcessSheet
      onClose={onClose}
      busy={busy}
      badge={mode === "ficha" ? "Nova ficha técnica" : "Consumo clínico"}
      toneBadge={
        <Badge className="bg-emerald-500/15 text-emerald-200 border border-emerald-400/25 hover:bg-emerald-500/15">
          {mode === "ficha" ? "Cadastro" : "Baixa de estoque"}
        </Badge>
      }
      title={mode === "ficha" ? "Padronize o consumo por procedimento" : "Registre procedimentos com impacto no estoque"}
      description={
        mode === "ficha"
          ? "Monte a ficha uma vez e reutilize nas próximas baixas clínicas."
          : "Selecione a ficha, a filial e a quantidade de procedimentos realizados."
      }
      steps={steps}
      step={step}
      setStep={setStep}
      canNext={canNext}
      onFinish={finish}
      finishLabel={mode === "ficha" ? "Salvar ficha" : "Registrar consumo"}
      summary={
        <SummaryCard
          title="Resumo"
          rows={[
            ["Modo", mode === "ficha" ? "Nova ficha" : "Consumo"],
            ["Ficha", mode === "ficha" ? name.trim() || "—" : recipe?.name ?? "—"],
            ["Filial", mode === "ficha" ? "Todas" : branchName(branchId)],
            ["Materiais", String(lines.length)],
            ["Custo est.", brl(estimated)],
          ]}
        />
      }
    >
      {step === 0 &&
        (mode === "ficha" ? (
          <div className="space-y-4 max-w-xl">
            <div>
              <h3 className="text-base font-semibold">Identificação da ficha</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Use um nome claro para a equipe clínica reconhecer o procedimento.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="recipe-name">Nome da ficha</Label>
              <Input id="recipe-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Restauração classe I" />
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-semibold">Escolha o procedimento</h3>
              <p className="text-xs text-muted-foreground mt-0.5">A ficha define os materiais consumidos por repetição.</p>
            </div>
            {!advanced.recipes.length ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Nenhuma ficha cadastrada. Crie uma ficha antes de registrar o consumo.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {advanced.recipes.map((r) => (
                  <OptionTile
                    key={r.id}
                    selected={recipeId === r.id}
                    onClick={() => setRecipe(r.id)}
                    icon={Stethoscope}
                    title={r.name}
                    desc={`${r.items.length} materiais por procedimento`}
                  />
                ))}
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="procedure-branch">Filial</Label>
                <select
                  id="procedure-branch"
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={branchId}
                  onChange={(e) => setBranch(e.target.value)}
                >
                  {clinics
                    .filter((c) => ses.can("estoque.movimentar", c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="procedure-count">Procedimentos realizados</Label>
                <Input
                  id="procedure-count"
                  type="number"
                  min={1}
                  value={repetitions}
                  onChange={(e) => setRepetitions(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </div>
          </div>
        ))}

      {step === 1 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">{mode === "ficha" ? "Composição da ficha" : "Impacto no estoque"}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {mode === "ficha"
                  ? "Marque os materiais e ajuste a quantidade por procedimento."
                  : "Confira o saldo atual e o consumo previsto após o registro."}
              </p>
            </div>
            {mode === "ficha" && (
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="Buscar material" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
            )}
          </div>

          {mode === "ficha" && (
            <div className="grid sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto rounded-xl border border-border p-2">
              {materialOptions.map((m) => {
                const selected = items.some((i) => i.materialId === m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      setItems(
                        selected
                          ? items.filter((i) => i.materialId !== m.id)
                          : [...items, { materialId: m.id, qty: 1 }],
                      )
                    }
                    className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                      selected ? "border-primary bg-primary/5" : "border-transparent hover:bg-muted/50"
                    }`}
                  >
                    <div className="font-medium truncate">{m.name}</div>
                    <div className="text-[11px] text-muted-foreground">{m.code}</div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="rounded-xl border border-border overflow-hidden">
            <div className="divide-y divide-border">
              {lines.map((line) => {
                const material = getMaterial(line.materialId);
                const before = balanceOf(stock, line.materialId, branchId);
                return (
                  <div key={line.materialId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{material.name}</div>
                      {mode === "consumo" ? (
                        <div className="text-xs text-muted-foreground">
                          Saldo {before} → {Math.max(0, before - line.qty)} {material.unit}
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground">{material.code}</div>
                      )}
                    </div>
                    {mode === "ficha" ? (
                      <Input
                        aria-label={`Quantidade ${material.name}`}
                        className="w-24"
                        type="number"
                        min={0.01}
                        step={0.01}
                        value={line.qty}
                        onChange={(e) =>
                          setItems(
                            items.map((x) =>
                              x.materialId === line.materialId ? { ...x, qty: Number(e.target.value) } : x,
                            ),
                          )
                        }
                      />
                    ) : (
                      <span className="font-semibold tabular-nums">
                        {line.qty} {material.unit}
                      </span>
                    )}
                  </div>
                );
              })}
              {!lines.length && (
                <div className="px-4 py-10 text-center text-sm text-muted-foreground">Nenhum material selecionado.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4 max-w-2xl">
          <div>
            <h3 className="text-base font-semibold">Conferência final</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {mode === "ficha"
                ? "A ficha fica disponível para baixas futuras. Nenhum estoque é alterado agora."
                : "Ao confirmar, o consumo é aplicado imediatamente no estoque da filial."}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              ["Ficha", mode === "ficha" ? name.trim() : recipe?.name ?? "—"],
              ["Filial", mode === "ficha" ? "Todas" : branchName(branchId)],
              ["Procedimentos", mode === "ficha" ? "1" : String(repetitions)],
              ["Materiais", String(lines.length)],
              ["Custo estimado", brl(estimated)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="text-sm font-semibold mt-1">{value}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AdvancedProcessSheet>
  );
}

export function StockPolicyWizard({ onClose }: { onClose: () => void }) {
  const advanced = useAdvancedStock();
  const [step, setStep] = useState(0);
  const [limit, setLimit] = useState(advanced.limit);
  const [days, setDays] = useState(advanced.alertDays);
  const [busy, setBusy] = useState(false);
  const steps: StepDef[] = [
    { title: "Aprovações", desc: "Limite de divergência sem revisão", icon: Settings },
    { title: "Alertas", desc: "Antecedência de vencimento", icon: Bell },
    { title: "Revisão", desc: "Confirmar políticas", icon: FileCheck2 },
  ];
  const canNext = limit >= 0 && days >= 1;

  return (
    <AdvancedProcessSheet
      onClose={onClose}
      busy={busy}
      badge="Políticas de estoque"
      toneBadge={
        <Badge className="bg-violet-500/15 text-violet-200 border border-violet-400/25 hover:bg-violet-500/15">
          <ShieldCheck className="h-3 w-3 mr-1" />
          Governança
        </Badge>
      }
      title="Controle de aprovações e alertas"
      description="Defina quando um ajuste de inventário precisa de outro gestor e com quanta antecedência alertar vencimentos."
      steps={steps}
      step={step}
      setStep={setStep}
      canNext={canNext}
      finishLabel="Salvar políticas"
      onFinish={() => {
        if (busy) return;
        setBusy(true);
        void configureStock(limit, days).then((error) => {
          setBusy(false);
          if (error) return toast.error(error);
          toast.success("Políticas atualizadas");
          onClose();
        });
      }}
      summary={
        <SummaryCard
          title="Política atual"
          rows={[
            ["Limite", brl(limit)],
            ["Alertas", `${days} dias`],
            ["Revisão", "Gestor diferente"],
          ]}
        />
      }
    >
      {step === 0 && (
        <div className="space-y-4 max-w-xl">
          <div>
            <h3 className="text-base font-semibold">Limite sem aprovação</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Divergências acima deste valor absoluto ficam pendentes até outro gestor revisar. O saldo não muda antes da aprovação.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="adjust-limit">Limite sem aprovação (R$)</Label>
            <CurrencyInput id="adjust-limit" value={limit} onValueChange={(value) => setLimit(value === "" ? 0 : value)} />
          </div>
          <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
            Acima de <span className="font-semibold text-foreground">{brl(limit)}</span>, a contagem aguarda parecer.
          </div>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-4 max-w-xl">
          <div>
            <h3 className="text-base font-semibold">Janela de validade</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Lotes a vencer dentro deste prazo entram nos alertas da inteligência de estoque.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="alert-days">Antecedência de vencimento (dias)</Label>
            <Input id="alert-days" type="number" min={1} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))} />
          </div>
        </div>
      )}
      {step === 2 && (
        <div className="grid sm:grid-cols-3 gap-3 max-w-3xl">
          {[
            ["Limite", brl(limit)],
            ["Alertas", `${days} dias`],
            ["Revisão", "Gestor diferente do solicitante"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="text-sm font-semibold mt-1">{value}</div>
            </div>
          ))}
        </div>
      )}
    </AdvancedProcessSheet>
  );
}

export function RestockWizard({ branchId, channel, onClose }: { branchId: string; channel: string; onClose: () => void }) {
  useStock();
  useAdvancedStock();
  const ses = useStockSession();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [qtyOverrides, setQtyOverrides] = useState<Record<string, number>>({});

  const rows = stockInsights([branchId]).filter((r) => r.replenish > 0 && r.channel === channel);
  const activeItems = useMemo(
    () =>
      rows
        .filter((row) => !excluded[row.materialId])
        .map((row) => ({ ...row, qty: Math.max(1, Math.round(qtyOverrides[row.materialId] ?? row.replenish)) })),
    [rows, excluded, qtyOverrides],
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(
      (row) =>
        row.material.name.toLowerCase().includes(term) ||
        row.material.code.toLowerCase().includes(term) ||
        row.material.category.toLowerCase().includes(term),
    );
  }, [rows, search]);

  const totalUnits = activeItems.reduce((sum, row) => sum + row.qty, 0);
  const totalValue = activeItems.reduce((sum, row) => sum + row.qty * row.material.cost, 0);
  const allowed = ses.can(channel === "pedido" ? "pedidos.criar" : "compras.gerenciar", branchId);
  const steps: StepDef[] = [
    { title: "Destino", desc: "Filial e canal de abastecimento", icon: MapPin },
    { title: "Materiais", desc: "Revisar quantidades sugeridas", icon: Boxes },
    { title: "Revisão", desc: "Gerar pedido ou compra", icon: FileCheck2 },
  ];
  const canNext = rows.length > 0 && (step === 0 ? true : activeItems.length > 0) && (step < 2 || allowed);

  return (
    <AdvancedProcessSheet
      onClose={onClose}
      busy={saving}
      badge="Reposição sugerida"
      toneBadge={
        <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/30 hover:bg-amber-500/20">
          {rows.length} {rows.length === 1 ? "item abaixo do mínimo" : "itens abaixo do mínimo"}
        </Badge>
      }
      title="Abastecimento inteligente sem retrabalho"
      description="Revise a sugestão automática, ajuste quantidades e gere o pedido ao CD ou a requisição de compra."
      steps={steps}
      step={step}
      setStep={setStep}
      canNext={canNext}
      finishLabel={
        saving ? "Gerando…" : channel === "compra" ? "Gerar requisição de compra" : "Enviar pedido ao CD"
      }
      onFinish={() => {
        if (saving || !allowed || !activeItems.length) return;
        setSaving(true);
        void runResupply(
          branchId,
          channel,
          activeItems.map((row) => ({ materialId: row.materialId, qty: row.qty })),
        ).then((error) => {
          setSaving(false);
          if (error) return toast.error(error);
          toast.success(channel === "compra" ? "Requisição de ressuprimento criada" : "Pedido de ressuprimento enviado ao CD");
          onClose();
        });
      }}
      summary={
        <SummaryCard
          title="Resumo da reposição"
          rows={[
            ["Unidade", branchName(branchId)],
            ["Canal", channel === "compra" ? "Compra" : "CD"],
            ["Itens", `${activeItems.length}/${rows.length}`],
            ["Volume", `+${totalUnits}`],
            ["Valor", brl(totalValue)],
          ]}
        />
      }
    >
      {step === 0 && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-border bg-card p-3.5">
              <div className="text-xs text-muted-foreground">Filial</div>
              <div className="text-sm font-semibold mt-1">{branchName(branchId)}</div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3.5">
              <div className="text-xs text-muted-foreground">Origem</div>
              <div className="text-sm font-semibold mt-1">{channel === "compra" ? "Fornecedor · compras" : "Centro de Distribuição"}</div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3.5">
              <div className="text-xs text-muted-foreground">Itens sugeridos</div>
              <div className="text-xl font-bold mt-1 text-amber-600">{rows.length}</div>
            </div>
          </div>
          {!rows.length ? (
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-8 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
              <div className="font-semibold">Nada a repor neste canal</div>
              <p className="text-sm text-muted-foreground">O saldo disponível e o que já está a caminho atendem ao mínimo.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
              Valor estimado da sugestão completa: <span className="font-semibold text-foreground">{brl(rows.reduce((v, r) => v + r.replenish * r.material.cost, 0))}</span>
            </div>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">Materiais sugeridos</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Desmarque o que não quiser agora ou ajuste a quantidade.</p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Buscar material" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="divide-y divide-border">
              {filtered.map((row) => {
                const excludedRow = Boolean(excluded[row.materialId]);
                const qty = Math.max(1, Math.round(qtyOverrides[row.materialId] ?? row.replenish));
                return (
                  <div
                    key={row.materialId}
                    className={`flex flex-wrap items-center gap-3 px-4 py-3 ${excludedRow ? "opacity-50 bg-muted/20" : ""}`}
                  >
                    <Checkbox
                      checked={!excludedRow}
                      onCheckedChange={(checked) => setExcluded((prev) => ({ ...prev, [row.materialId]: !checked }))}
                      aria-label={`Incluir ${row.material.name}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{row.material.name}</div>
                      <div className="text-xs text-muted-foreground">
                        Disponível {row.available} · pendente {row.incoming} · máx. {row.material.max}
                      </div>
                    </div>
                    <Input
                      className="w-24"
                      type="number"
                      min={1}
                      disabled={excludedRow}
                      value={qty}
                      onChange={(e) =>
                        setQtyOverrides((prev) => ({
                          ...prev,
                          [row.materialId]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      aria-label={`Quantidade ${row.material.name}`}
                    />
                  </div>
                );
              })}
              {!filtered.length && (
                <div className="px-4 py-10 text-center text-sm text-muted-foreground">Nenhum material encontrado.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4 max-w-2xl">
          <div>
            <h3 className="text-base font-semibold">Confirmar geração</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {channel === "compra"
                ? "Será criada uma requisição de compra com os itens selecionados."
                : "Será enviado um pedido de material ao Centro de Distribuição."}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              ["Destino", branchName(branchId)],
              ["Canal", channel === "compra" ? "Compra" : "Pedido ao CD"],
              ["Itens", String(activeItems.length)],
              ["Valor estimado", brl(totalValue)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="text-sm font-semibold mt-1">{value}</div>
              </div>
            ))}
          </div>
          {!allowed && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              Sem permissão para gerar esta reposição nesta filial.
            </div>
          )}
        </div>
      )}
    </AdvancedProcessSheet>
  );
}
