import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import {
  CalendarDays, FileText, Users as UsersIcon, Layers, Flag, CheckCircle2,
  Sparkles, ArrowRight, ArrowLeft, X, ListChecks, Plus, Trash2,
} from "lucide-react";
import { priorityMeta, type Priority, type ChecklistItem } from "@/lib/mock-data";
import { useKanbanColumns } from "@/lib/settings";
import { tasksStore, useProjects, useUserProfiles } from "@/lib/store";
import wizardBg from "@/assets/wizard-bg.jpg";

const TASK_HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/><circle cx='780' cy='50' r='96' fill='none' stroke='rgba(255,255,255,0.07)' stroke-width='1'/><circle cx='780' cy='50' r='148' fill='none' stroke='rgba(255,255,255,0.04)' stroke-width='1'/></svg>`,
)}")`;

const STEPS = [
  { id: 0, title: "Identidade", desc: "Dê um nome claro à tarefa", icon: FileText },
  { id: 1, title: "Contexto", desc: "Projeto e descrição", icon: Layers },
  { id: 2, title: "Checklist", desc: "Subtarefas internas", icon: ListChecks },
  { id: 3, title: "Pessoas", desc: "Quem vai executar", icon: UsersIcon },
  { id: 4, title: "Prioridade", desc: "Urgência e coluna", icon: Flag },
  { id: 5, title: "Revisão", desc: "Confirme e crie", icon: CheckCircle2 },
];

export type CreateTaskWizardProps = {
  open: boolean;
  onClose: () => void;
  /** ISO date (yyyy-mm-dd). Defaults to the current local day. */
  dueDate?: string | null;
  /** Pre-selected Kanban column id. */
  defaultStatus?: string;
};

const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export function CreateTaskWizard({ open, onClose, dueDate, defaultStatus }: CreateTaskWizardProps) {
  const columns = useKanbanColumns();
  const projects = useProjects();
  const users = useUserProfiles();
  const iso = dueDate ?? localToday();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [status, setStatus] = useState(defaultStatus ?? columns[1]?.id ?? "todo");
  const [estimatedHours, setEstimatedHours] = useState("4");
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newItem, setNewItem] = useState("");

  useEffect(() => {
    if (!projectId && projects[0]) setProjectId(projects[0].id);
    if (!assigneeId && users[0]) setAssigneeId(users[0].id);
  }, [assigneeId, projectId, projects, users]);

  const addChecklistItem = () => {
    const text = newItem.trim();
    if (!text) return;
    setChecklist(list => [...list, { id: `c_${Date.now().toString(36)}_${list.length}`, text, done: false }]);
    setNewItem("");
  };

  const prettyDate = new Date(iso + "T00:00:00").toLocaleDateString("pt-BR", {
    weekday: "long", day: "2-digit", month: "long", year: "numeric",
  });

  const reset = () => {
    setStep(0);
    setTitle(""); setDescription(""); setProjectId(projects[0]?.id ?? "");
    setAssigneeId(users[0]?.id ?? ""); setPriority("normal");
    setStatus(defaultStatus ?? columns[1]?.id ?? "todo"); setEstimatedHours("4");
    setChecklist([]); setNewItem("");
  };

  const close = () => { reset(); onClose(); };

  const submit = () => {
    if (!title.trim() || !projectId || !assigneeId) return;
    const id = `t_${Date.now().toString(36)}`;
    tasksStore.addTask({
      id, title: title.trim(), description: description.trim(),
      projectId, assigneeId, participantIds: [assigneeId],
      department: users.find(u => u.id === assigneeId)?.department ?? "",
      tags: [], priority, status,
      createdAt: localToday(), startDate: localToday(), dueDate: iso,
      checklist, comments: [], attachments: [],
      estimatedHours: Number(estimatedHours) || 0, loggedHours: 0,
    });
    close();
  };

  const canNext = step === 0 ? title.trim().length > 0 : true;
  const project = projects.find(p => p.id === projectId);
  const assignee = users.find(u => u.id === assigneeId);
  const column = columns.find(c => c.id === status);

  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);
  const selectedProject = projects.find((p) => p.id === projectId);
  const selectedAssignee = users.find((u) => u.id === assigneeId);
  const selectedColumn = columns.find((c) => c.id === status);

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[1040px] p-0 overflow-hidden gap-0 flex flex-col">
        {/* Dark Hero Header */}
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: TASK_HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                  <Sparkles className="h-3 w-3" /> Nova tarefa
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                  <CalendarDays className="h-3 w-3" /> <span className="capitalize">{prettyDate}</span>
                </span>
                {selectedColumn && (
                  <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                    {selectedColumn.title}
                  </span>
                )}
              </div>
              <SheetTitle className="text-xl font-bold tracking-tight text-white truncate">
                {title.trim() || "Crie tarefas com intenção e clareza"}
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-300">
                Estruture projeto, subtarefas, responsável, prioridade e coluna do Kanban em etapas guiadas.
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

        {/* Body: Left Rail + Main Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="w-full md:w-64 shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <div className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Etapas da tarefa
              </div>
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const active = i === step;
                const done = i < step;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { if (i <= step || title.trim()) setStep(i); }}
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
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Projeto</span>
                <span className="font-medium truncate max-w-[130px]">{selectedProject?.name || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Responsável</span>
                <span className="font-medium truncate max-w-[130px]">{selectedAssignee?.name || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Prioridade</span>
                <span className="font-medium">{priorityMeta[priority].label}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Checklist</span>
                <span className="font-medium tabular-nums">{checklist.length} subtarefa(s)</span>
              </div>
              <div className="flex justify-between gap-2 border-t border-border pt-2">
                <span className="text-muted-foreground">Estimativa</span>
                <span className="font-semibold text-primary tabular-nums">{estimatedHours || "0"}h</span>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 px-7 py-6 overflow-y-auto">
              <div key={step} className="animate-fade-in">
                {step === 0 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-xl font-semibold">Qual é a tarefa?</h3>
                      <p className="text-sm text-muted-foreground mt-1">Um bom título descreve o resultado esperado em poucas palavras.</p>
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Título</Label>
                      <Input
                        autoFocus value={title} onChange={(e) => setTitle(e.target.value)}
                        placeholder="Ex.: Revisar contrato com fornecedor"
                        className="mt-2 h-12 text-base"
                      />
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Horas estimadas</Label>
                      <div className="flex items-center gap-2 mt-2">
                        <Input type="number" min="0" value={estimatedHours} onChange={(e) => setEstimatedHours(e.target.value)} className="w-28 h-11" />
                        <span className="text-sm text-muted-foreground">horas</span>
                      </div>
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-xl font-semibold">Em qual contexto?</h3>
                      <p className="text-sm text-muted-foreground mt-1">Vincule a um projeto e descreva o que precisa ser feito.</p>
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Projeto</Label>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                        {projects.map(p => (
                          <button
                            key={p.id} type="button" onClick={() => setProjectId(p.id)}
                            className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-all ${
                              projectId === p.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/50"
                            }`}
                          >
                            <span className="h-8 w-8 rounded-md shrink-0" style={{ backgroundColor: p.color }} />
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{p.name}</div>
                              <div className="text-[11px] text-muted-foreground truncate">{p.status}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Descrição</Label>
                      <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detalhes, contexto, links..." className="mt-2 min-h-28" />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-xl font-semibold">Divida em subtarefas</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Crie um checklist de passos menores. A tarefa só poderá ser concluída quando todas as subtarefas forem finalizadas.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        value={newItem}
                        onChange={(e) => setNewItem(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addChecklistItem(); } }}
                        placeholder="Ex.: Levantar documentos necessários"
                        className="h-11"
                      />
                      <Button type="button" onClick={addChecklistItem} disabled={!newItem.trim()} className="h-11 shrink-0">
                        <Plus className="h-4 w-4" /> Adicionar
                      </Button>
                    </div>
                    {checklist.length === 0 ? (
                      <div className="rounded-xl border border-dashed p-8 text-center">
                        <ListChecks className="h-8 w-8 mx-auto text-muted-foreground/50" />
                        <p className="mt-3 text-sm text-muted-foreground">Nenhuma subtarefa ainda.</p>
                        <p className="text-xs text-muted-foreground/70 mt-1">Este passo é opcional — você também pode adicionar depois.</p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {checklist.map((item, i) => (
                          <div key={item.id} className="group flex items-center gap-3 rounded-lg border bg-card/40 p-3">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary text-[11px] font-semibold">{i + 1}</span>
                            <span className="text-sm flex-1 min-w-0 truncate">{item.text}</span>
                            <Button
                              variant="ghost" size="icon" type="button"
                              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                              onClick={() => setChecklist(list => list.filter(x => x.id !== item.id))}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                        <p className="text-[11px] text-muted-foreground pt-1">{checklist.length} subtarefa{checklist.length > 1 ? "s" : ""} adicionada{checklist.length > 1 ? "s" : ""}</p>
                      </div>
                    )}
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-xl font-semibold">Quem vai executar?</h3>
                      <p className="text-sm text-muted-foreground mt-1">Selecione o responsável principal pela tarefa.</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1">
                      {users.map(u => (
                        <button
                          key={u.id} type="button" onClick={() => setAssigneeId(u.id)}
                          className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-all ${
                            assigneeId === u.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/50"
                          }`}
                        >
                          <span className="h-10 w-10 rounded-full flex items-center justify-center text-white text-sm font-semibold shrink-0" style={{ backgroundColor: u.color }}>
                            {u.initials}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{u.name}</div>
                            <div className="text-[11px] text-muted-foreground truncate">{u.role} · {u.department}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-xl font-semibold">Qual a urgência?</h3>
                      <p className="text-sm text-muted-foreground mt-1">Defina a prioridade e em qual coluna do Kanban irá aparecer.</p>
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Prioridade</Label>
                      <div className="mt-2 grid grid-cols-5 gap-2">
                        {(["baixa","normal","alta","urgente","critica"] as Priority[]).map(p => (
                          <button
                            key={p} type="button" onClick={() => setPriority(p)}
                            className={`rounded-lg border p-3 text-center transition-all ${
                              priority === p ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/50"
                            }`}
                          >
                            <span className={`inline-block text-[10px] font-semibold uppercase rounded px-1.5 py-0.5 ${priorityMeta[p].className}`}>{priorityMeta[p].label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Coluna do Kanban</Label>
                      <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {columns.map(c => (
                          <button
                            key={c.id} type="button" onClick={() => setStatus(c.id)}
                            className={`rounded-lg border p-3 text-left transition-all ${
                              status === c.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/50"
                            }`}
                          >
                            <div className="text-sm font-medium">{c.title}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {step === 5 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-xl font-semibold">Tudo certo?</h3>
                      <p className="text-sm text-muted-foreground mt-1">Revise as informações antes de criar a tarefa.</p>
                    </div>
                    <div className="rounded-xl border bg-card/40 p-5 space-y-4">
                      <div className="flex items-start gap-3">
                        <span className="h-10 w-10 rounded-lg shrink-0" style={{ backgroundColor: project?.color }} />
                        <div className="min-w-0 flex-1">
                          <div className="text-base font-semibold truncate">{title || "Sem título"}</div>
                          <div className="text-xs text-muted-foreground">{project?.name}</div>
                          {description && <p className="text-sm text-muted-foreground mt-2 line-clamp-3">{description}</p>}
                        </div>
                      </div>
                      <div className="h-px bg-border" />
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <Field label="Responsável">
                          <div className="flex items-center gap-2">
                            <span className="h-6 w-6 rounded-full flex items-center justify-center text-white text-[10px] font-semibold" style={{ backgroundColor: assignee?.color }}>{assignee?.initials}</span>
                            <span>{assignee?.name}</span>
                          </div>
                        </Field>
                        <Field label="Coluna"><Badge variant="secondary">{column?.title}</Badge></Field>
                        <Field label="Prioridade"><span className={`text-xs font-semibold uppercase rounded px-1.5 py-0.5 ${priorityMeta[priority].className}`}>{priorityMeta[priority].label}</span></Field>
                        <Field label="Prazo"><span className="capitalize">{prettyDate}</span></Field>
                        <Field label="Estimativa">{estimatedHours}h</Field>
                        <Field label="Checklist">
                          <span className="inline-flex items-center gap-1.5 text-sm">
                            <ListChecks className="h-3.5 w-3.5 text-muted-foreground" />
                            {checklist.length > 0 ? `${checklist.length} subtarefa${checklist.length > 1 ? "s" : ""}` : "Sem subtarefas"}
                          </span>
                        </Field>
                      </div>
                      {checklist.length > 0 && (
                        <>
                          <div className="h-px bg-border" />
                          <ul className="space-y-1.5">
                            {checklist.map((item, i) => (
                              <li key={item.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary/10 text-primary text-[10px] font-semibold">{i + 1}</span>
                                <span className="truncate">{item.text}</span>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t px-7 py-4 bg-muted/30">
              <Button variant="ghost" onClick={step === 0 ? close : () => setStep(s => s - 1)}>
                {step === 0 ? "Cancelar" : (<><ArrowLeft className="h-4 w-4" /> Voltar</>)}
              </Button>
              {step < STEPS.length - 1 ? (
                <Button onClick={() => setStep(s => s + 1)} disabled={!canNext}>
                  Continuar <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={submit} disabled={!title.trim()}>
                  <CheckCircle2 className="h-4 w-4" /> Criar tarefa
                </Button>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">{label}</div>
      <div>{children}</div>
    </div>
  );
}
