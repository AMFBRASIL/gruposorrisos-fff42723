import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Columns3,
  Eye,
  FileCheck2,
  Gauge,
  LayoutGrid,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_COLUMNS, type KanbanColumn } from "@/lib/mock-data";
import { useTasks } from "@/lib/store";

const HERO_BG_SVG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23121f3a'/%3E%3Cstop offset='100%25' stop-color='%231e3a5f'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='710' cy='30' r='160' fill='%2338bdf8' fill-opacity='0.12'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%236366f1' fill-opacity='0.10'/%3E%3C/svg%3E")`;

const STEPS = [
  { title: "Colunas do quadro", desc: "Adicionar, remover e reorganizar", icon: Columns3 },
  { title: "Limite WIP", desc: "Capacidade por coluna", icon: Gauge },
  { title: "Exibição dos cards", desc: "Campos visíveis no quadro", icon: Eye },
  { title: "Revisão", desc: "Confirme e salve", icon: FileCheck2 },
] as const;

export type KanbanSettingsPayload = {
  selections: Record<string, string>;
  values: Record<string, string>;
  toggles: Record<string, boolean>;
};

function slugify(title: string) {
  const base = title
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return base || `col-${Date.now().toString(36)}`;
}

function uniqueId(title: string, existing: string[]) {
  const base = slugify(title);
  if (!existing.includes(base)) return base;
  let i = 2;
  while (existing.includes(`${base}-${i}`)) i += 1;
  return `${base}-${i}`;
}

function parseSeedColumns(raw?: string): KanbanColumn[] {
  if (!raw?.trim()) return DEFAULT_COLUMNS.map((c) => ({ ...c }));
  try {
    const parsed = JSON.parse(raw) as KanbanColumn[];
    if (!Array.isArray(parsed) || parsed.length < 2) return DEFAULT_COLUMNS.map((c) => ({ ...c }));
    return parsed.map((c) => ({ id: c.id, title: c.title }));
  } catch {
    return DEFAULT_COLUMNS.map((c) => ({ ...c }));
  }
}

export function KanbanSettingsSheet({
  open,
  seed,
  onClose,
  onSave,
}: {
  open: boolean;
  seed?: Partial<KanbanSettingsPayload>;
  onClose: () => void;
  onSave: (payload: KanbanSettingsPayload) => Promise<void> | void;
}) {
  const tasks = useTasks();
  const [step, setStep] = useState(0);
  const [columns, setColumns] = useState<KanbanColumn[]>(() => parseSeedColumns(seed?.values?.columns));
  const [draftTitle, setDraftTitle] = useState("");
  const [wip, setWip] = useState(seed?.values?.wip || "8");
  const [toggles, setToggles] = useState({
    capa: seed?.toggles?.capa ?? true,
    avatares: seed?.toggles?.avatares ?? true,
    checklist: seed?.toggles?.checklist ?? true,
    tags: seed?.toggles?.tags ?? true,
    prazo: seed?.toggles?.prazo ?? true,
    arquivar: seed?.toggles?.arquivar ?? false,
  });
  const [saving, setSaving] = useState(false);

  const taskCountByStatus = useMemo(() => {
    const map: Record<string, number> = {};
    for (const task of tasks) map[task.status] = (map[task.status] ?? 0) + 1;
    return map;
  }, [tasks]);

  const progress = Math.round(((step + 1) / STEPS.length) * 100);
  const canAdvance = step === 0 ? columns.length >= 2 && columns.every((c) => c.title.trim()) : true;

  const moveColumn = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= columns.length) return;
    setColumns((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const renameColumn = (index: number, title: string) => {
    setColumns((prev) => prev.map((c, i) => (i === index ? { ...c, title } : c)));
  };

  const removeColumn = (index: number) => {
    const column = columns[index];
    if (!column) return;
    if (columns.length <= 2) {
      toast.error("Mantenha ao menos 2 colunas no quadro.");
      return;
    }
    const occupied = taskCountByStatus[column.id] ?? 0;
    if (occupied > 0) {
      toast.error(`A coluna "${column.title}" tem ${occupied} tarefa(s). Mova ou conclua antes de remover.`);
      return;
    }
    setColumns((prev) => prev.filter((_, i) => i !== index));
  };

  const addColumn = () => {
    const title = draftTitle.trim();
    if (!title) {
      toast.error("Informe o nome da nova coluna.");
      return;
    }
    if (columns.length >= 12) {
      toast.error("O quadro pode ter no máximo 12 colunas.");
      return;
    }
    const id = uniqueId(title, columns.map((c) => c.id));
    setColumns((prev) => [...prev, { id, title }]);
    setDraftTitle("");
  };

  const restoreDefaults = () => {
    setColumns(DEFAULT_COLUMNS.map((c) => ({ ...c })));
    toast.success("Colunas padrão restauradas.");
  };

  const handleSave = async () => {
    if (!canAdvance) return;
    setSaving(true);
    try {
      await onSave({
        selections: {},
        values: { wip, columns: JSON.stringify(columns.map((c) => ({ id: c.id, title: c.title.trim() }))) },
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
        <div
          className="relative shrink-0 px-6 pt-6 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-sky-500/20 text-sky-200 border border-sky-400/30 hover:bg-sky-500/20">
                <LayoutGrid className="h-3 w-3 mr-1" />
                Kanban & Cards
              </Badge>
              <Badge className="bg-white/10 text-slate-200 border border-white/15 hover:bg-white/10">
                {columns.length} colunas · WIP {wip}
              </Badge>
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </span>
          </div>

          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Gerenciar quadro Kanban
            </SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">
              Adicione, remova e reorganize as colunas do quadro. Ajuste WIP e o que aparece em cada card.
            </SheetDescription>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-400 transition-all duration-300"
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

            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2 text-xs">
              <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">Prévia do fluxo</div>
              <div className="flex flex-wrap gap-1.5">
                {columns.map((c, i) => (
                  <span key={c.id} className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                    {i + 1}. {c.title}
                  </span>
                ))}
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {step === 0 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-sky-500" />
                      Colunas do quadro
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Reorganize a ordem, renomeie, remova colunas vazias ou adicione novas etapas.
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={restoreDefaults}>
                    Restaurar padrão
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {columns.map((column, index) => {
                    const count = taskCountByStatus[column.id] ?? 0;
                    return (
                      <div
                        key={column.id}
                        className="rounded-xl border border-border bg-card px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center gap-3"
                      >
                        <div className="h-8 w-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center text-xs font-bold shrink-0">
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <Input
                            value={column.title}
                            onChange={(e) => renameColumn(index, e.target.value)}
                            className="h-9 font-medium"
                          />
                          <div className="text-[11px] text-muted-foreground font-mono truncate">
                            id: {column.id} · {count} {count === 1 ? "tarefa" : "tarefas"}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            disabled={index === 0}
                            onClick={() => moveColumn(index, -1)}
                            aria-label="Mover para cima"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            disabled={index === columns.length - 1}
                            onClick={() => moveColumn(index, 1)}
                            aria-label="Mover para baixo"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => removeColumn(index)}
                            aria-label={`Remover ${column.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-dashed border-border p-4 space-y-3">
                  <Label>Nova coluna</Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="Ex.: Em Revisão, Bloqueado, Entrega..."
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addColumn();
                        }
                      }}
                    />
                    <Button type="button" onClick={addColumn}>
                      <Plus className="h-4 w-4 mr-1.5" />
                      Adicionar
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Limite de trabalho (WIP)</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Controla quantos cards podem estar em andamento por coluna.
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-4 max-w-sm space-y-2">
                  <Label htmlFor="kanban-wip">Limite WIP por coluna</Label>
                  <Input
                    id="kanban-wip"
                    type="number"
                    min={1}
                    max={50}
                    value={wip}
                    onChange={(e) => setWip(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Recomendado: entre 5 e 12 para times clínicos e operacionais.</p>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">O que mostrar nos cards?</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Personalize as informações visíveis no quadro Kanban.
                  </p>
                </div>
                <div className="space-y-2.5">
                  {[
                    { id: "capa" as const, label: "Mostrar capa do card", desc: "Exibir imagem de destaque" },
                    { id: "avatares" as const, label: "Mostrar avatares", desc: "Responsáveis e participantes" },
                    { id: "checklist" as const, label: "Mostrar checklist no card", desc: "Progresso de subtarefas" },
                    { id: "tags" as const, label: "Mostrar tags coloridas", desc: "Etiquetas da tarefa" },
                    { id: "prazo" as const, label: "Mostrar prazo no card", desc: "Data e atraso" },
                    { id: "arquivar" as const, label: "Auto-arquivar concluídos", desc: "Após 30 dias na última coluna" },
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
                        checked={toggles[item.id]}
                        onCheckedChange={(checked) => setToggles((prev) => ({ ...prev, [item.id]: checked }))}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Revisão das configurações</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Confira as colunas e preferências antes de aplicar no quadro `/kanban`.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Colunas</div>
                    <div className="text-sm font-semibold mt-1">{columns.length}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">WIP por coluna</div>
                    <div className="text-sm font-semibold mt-1">{wip}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Campos ativos nos cards</div>
                    <div className="text-sm font-semibold mt-1">
                      {Object.values(toggles).filter(Boolean).length} de {Object.keys(toggles).length}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border overflow-hidden">
                  <div className="bg-muted/40 px-4 py-2.5 border-b border-border text-xs font-semibold text-muted-foreground">
                    Ordem das colunas
                  </div>
                  <ol className="divide-y divide-border">
                    {columns.map((c, i) => (
                      <li key={c.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium">
                          {i + 1}. {c.title}
                        </span>
                        <span className="text-xs font-mono text-muted-foreground">{c.id}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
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
              <Button type="button" onClick={handleSave} disabled={saving || !canAdvance}>
                <Check className="h-4 w-4 mr-1.5" />
                {saving ? "Salvando..." : "Salvar Kanban"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
