import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { StockStat, ChartCard } from "@/components/stock-ui";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { useAuth } from "@/lib/auth";
import { useDirectory } from "@/lib/directory";
import { saveLiveBranch, toggleLiveBranch, useBranches } from "@/lib/branches-live";
import { BranchDetailModal } from "@/components/branch-detail";
import type { Branch, BranchType } from "@/lib/erp";
import { Plus, MapPin, Warehouse, Users, Building2, Truck, Landmark, Trash2, Search, FileCheck2, Contact, Check, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

export const Route = createFileRoute("/filiais")({
  head: () => ({ meta: [
    { title: "Filiais | Grupo Sorrisos" },
    { name: "description", content: "Cadastro e gestão das filiais, centros de distribuição e depósitos do Grupo Sorrisos." },
    { property: "og:title", content: "Filiais | Grupo Sorrisos" },
    { property: "og:description", content: "Gestão de filiais e depósitos." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: FiliaisPage,
});

const typeMeta: Record<BranchType, { label: string; icon: typeof Building2 }> = {
  administracao: { label: "Administração", icon: Landmark }, cd: { label: "Centro de Distribuição", icon: Truck }, clinica: { label: "Clínica", icon: Building2 },
};

function FiliaisPage() {
  const auth = useAuth();
  const directory = useDirectory();
  const branches = useBranches();
  const [edit, setEdit] = useState<Branch | null>(null);
  const [detail, setDetail] = useState<Branch | null>(null);
  const [query, setQuery] = useState(""); const [type, setType] = useState("all"); const [status, setStatus] = useState("all");
  const canManage = !!auth.user?.permissions.includes("filiais.gerenciar");
  const list = branches;
  const shown = list.filter(b => `${b.name} ${b.code} ${b.city} ${b.manager}`.toLowerCase().includes(query.toLowerCase()) && (type === "all" || b.type === type) && (status === "all" || b.active === (status === "active")));
  const regions = [...new Set(list.map(b => b.region))].map(name => ({ name: name || "Não definida", unidades: list.filter(b => b.region === name).length }));
  const blank = (): Branch => ({ id: "", code: "", name: "", type: "clinica", legalName: "", cnpj: "", address: "", city: "", state: "SP", phone: "", email: "", manager: "", costCenter: "", region: "", active: true, openedAt: new Date().toISOString().slice(0, 10), warehouses: [{ id: "", name: "Almoxarifado", locations: ["Armário 1"] }] });
  return (
    <AppShell title="Filiais" subtitle="Unidades, centros de distribuição e depósitos" primaryAction={canManage ? <Button size="sm" onClick={() => setEdit(blank())}><Plus className="h-4 w-4 mr-1" /> Nova Filial</Button> : null}>
      <div className="p-4 md:p-8 space-y-6">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3"><StockStat label="Unidades" value={list.length} icon={Building2} /><StockStat label="Em operação" value={list.filter(b => b.active).length} icon={MapPin} tone="success" /><StockStat label="Depósitos" value={list.reduce((n,b) => n+b.warehouses.length,0)} icon={Warehouse} /><StockStat label="Equipe vinculada" value={directory.users.filter(u => u.memberships.some(m => list.some(b => b.id === m.branchId))).length} icon={Users} tone="info" /></div>
        <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6 border-y border-border py-5"><div><h2 className="text-lg font-semibold">Rede Grupo Sorrisos</h2><div className="grid grid-cols-3 gap-4 mt-5">{Object.entries(typeMeta).map(([key, meta]) => <div key={key}><meta.icon className="h-5 w-5 text-primary mb-3" /><div className="text-2xl font-semibold">{list.filter(b => b.type === key).length}</div><div className="text-xs text-muted-foreground mt-1">{meta.label}</div></div>)}</div></div><ChartCard title="Distribuição regional" desc="Unidades por região"><ResponsiveContainer><BarChart data={regions} layout="vertical"><XAxis type="number" hide /><YAxis type="category" dataKey="name" width={90} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} /><Tooltip /><Bar dataKey="unidades" fill="var(--chart-2)" radius={4} /></BarChart></ResponsiveContainer></ChartCard></div>
        <div className="flex flex-wrap items-center gap-3"><div className="relative flex-1 min-w-48"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar filial" placeholder="Nome, código, cidade ou gestor" className="pl-9" value={query} onChange={e => setQuery(e.target.value)} /></div><select aria-label="Tipo de filial" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={type} onChange={e => setType(e.target.value)}><option value="all">Todos os tipos</option>{Object.entries(typeMeta).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}</select><select aria-label="Situação da filial" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={status} onChange={e => setStatus(e.target.value)}><option value="all">Todas as situações</option><option value="active">Ativas</option><option value="inactive">Inativas</option></select><span className="text-xs text-muted-foreground">{shown.length} unidades</span></div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown.map(b => { const T = typeMeta[b.type]; const users = directory.users.filter(u => u.memberships.some(m => m.branchId === b.id)).length; return (
          <Card key={b.id} onClick={() => setDetail(b)} className={`p-5 space-y-4 rounded-lg cursor-pointer ${b.active ? "" : "opacity-60"}`}>
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><T.icon className="h-5 w-5" /></div>
              <div className="flex-1 min-w-0"><div className="font-semibold truncate">{b.name}</div><div className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{b.city} · {b.code}</div></div>
              <Badge variant="outline" className={b.active ? "bg-success/10 text-success border-success/30" : ""}>{b.active ? "Ativa" : "Inativa"}</Badge>
            </div>
            <div className="text-xs text-muted-foreground space-y-2"><div>{b.address} · {b.city}/{b.state}</div><div>Gestor: <span className="text-foreground">{b.manager || "Não informado"}</span></div><div>Centro de custo: {b.costCenter || "—"} · {b.region}</div></div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-md bg-muted/50 py-2"><div className="text-muted-foreground">Tipo</div><div className="font-medium truncate px-1">{T.label}</div></div>
              <div className="rounded-md bg-muted/50 py-2"><div className="text-muted-foreground flex items-center justify-center gap-1"><Warehouse className="h-3 w-3" />Depósitos</div><div className="font-medium">{b.warehouses.length}</div></div>
              <div className="rounded-md bg-muted/50 py-2"><div className="text-muted-foreground flex items-center justify-center gap-1"><Users className="h-3 w-3" />Usuários</div><div className="font-medium">{users}</div></div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={(event) => { event.stopPropagation(); setDetail(b); }}>Detalhes</Button>
              {canManage && <Button size="sm" variant="outline" onClick={(event) => { event.stopPropagation(); setEdit(b); }}>Editar</Button>}
              {canManage && <Button size="sm" variant="ghost" onClick={(event) => { event.stopPropagation(); void toggleLiveBranch(b.id).then(err => { if (err) toast.error(err); else toast.success(b.active ? "Filial inativada" : "Filial reativada"); }); }}>{b.active ? "Inativar" : "Ativar"}</Button>}
            </div>
          </Card>
        ); })}
        </div>{!shown.length && <div className="py-12 text-center text-muted-foreground">Nenhuma filial encontrada.</div>}
      </div>
      {detail && <BranchDetailModal branch={detail} canEdit={canManage} onClose={() => setDetail(null)} onEdit={(branch) => { setDetail(null); setEdit(branch); }} />}
      {edit && <BranchDialog branch={edit} onClose={() => setEdit(null)} />}
    </AppShell>
  );
}

const HERO_BG_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='240' viewBox='0 0 640 240'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23020617'/%3E%3Cstop offset='55%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%23082f49'/%3E%3C/linearGradient%3E%3Cpattern id='grid' width='32' height='32' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 32 0 L 0 0 0 32' fill='none' stroke='rgba(148,163,184,0.10)' stroke-width='1'/%3E%3C/pattern%3E%3CradialGradient id='glow1' cx='82%25' cy='18%25' r='55%25'%3E%3Cstop offset='0%25' stop-color='rgba(56,189,248,0.28)'/%3E%3Cstop offset='100%25' stop-color='rgba(56,189,248,0)'/%3E%3C/radialGradient%3E%3CradialGradient id='glow2' cx='15%25' cy='90%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(16,185,129,0.20)'/%3E%3Cstop offset='100%25' stop-color='rgba(16,185,129,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='640' height='240' fill='url(%23g)'/%3E%3Crect width='640' height='240' fill='url(%23grid)'/%3E%3Crect width='640' height='240' fill='url(%23glow1)'/%3E%3Crect width='640' height='240' fill='url(%23glow2)'/%3E%3Cg stroke='rgba(255,255,255,0.07)' fill='none'%3E%3Ccircle cx='540' cy='48' r='76'/%3E%3Ccircle cx='540' cy='48' r='116'/%3E%3C/g%3E%3C/svg%3E")`;

const FORM_SHEET_CLASS =
  "w-full sm:max-w-[920px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4";

function BranchDialog({ branch, onClose }: { branch: Branch; onClose: () => void }) {
  const [b, setB] = useState(branch);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const isEdit = Boolean(branch.id);
  const steps = [
    { title: "Identificação", desc: "Tipo, nome, código e CNPJ", icon: Building2 },
    { title: "Localização e gestão", desc: "Endereço, contato e responsáveis", icon: Contact },
    { title: "Depósitos", desc: "Estrutura e localizações", icon: Warehouse },
    { title: "Revisão", desc: "Conferência do cadastro", icon: FileCheck2 },
  ] as const;

  const f = (k: keyof Branch) => ({
    value: String(b[k] ?? ""),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setB({ ...b, [k]: e.target.value }),
  });

  const stepValid = (idx: number) => {
    if (idx === 0) return b.name.trim().length > 0 && b.code.trim().length > 0;
    return true;
  };

  const canNext = stepValid(step);
  const canSubmit = stepValid(0);
  const progressPct = Math.round(((step + 1) / steps.length) * 100);

  function goNext() {
    if (!canNext) {
      toast.error("Informe o nome e o código interno da filial.");
      return;
    }
    setStep((s) => Math.min(steps.length - 1, s + 1));
  }

  async function save() {
    if (!canSubmit) {
      toast.error("Informe o nome e o código interno da filial.");
      return;
    }
    setSaving(true);
    const err = await saveLiveBranch(b);
    setSaving(false);
    if (err) {
      toast.error(err);
      return;
    }
    toast.success(isEdit ? "Filial atualizada com sucesso." : "Filial cadastrada com sucesso.");
    onClose();
  }

  const step0Fields: [keyof Branch, string, boolean?][] = [
    ["name", "Nome da filial", true],
    ["code", "Código interno", true],
    ["legalName", "Razão social"],
    ["cnpj", "CNPJ"],
    ["openedAt", "Data de abertura"],
  ];

  const step1Fields: [keyof Branch, string][] = [
    ["address", "Endereço"],
    ["city", "Cidade"],
    ["state", "Estado (UF)"],
    ["phone", "Telefone"],
    ["email", "E-mail"],
    ["manager", "Gestor responsável"],
    ["costCenter", "Centro de custo"],
    ["region", "Região"],
  ];

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className={FORM_SHEET_CLASS}>
        {/* Dark top hero banner with progress */}
        <div
          className="relative shrink-0 px-6 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-sm">
              <Building2 className="h-3 w-3" />
              {isEdit ? `Editando ${branch.code}` : "Rede Grupo Sorrisos"}
            </div>
            <span className="text-xs font-medium text-slate-300">
              Etapa {step + 1} de {steps.length} · {progressPct}%
            </span>
          </div>

          <SheetTitle className="mt-2.5 text-xl font-semibold tracking-tight text-white">
            {isEdit ? "Editar Filial" : "Nova Filial"}
          </SheetTitle>
          <SheetDescription className="mt-1 text-xs leading-relaxed text-slate-300 max-w-xl">
            {steps[step].title} — {steps[step].desc}
          </SheetDescription>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Body: left steps rail + right content */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          <aside className="shrink-0 max-h-[30dvh] md:max-h-none md:w-64 border-b md:border-b-0 md:border-r border-border bg-muted/25 p-4 md:p-5 overflow-auto">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3 hidden md:block">
              Etapas do cadastro
            </div>
            <ol className="flex md:flex-col gap-2">
              {steps.map((s, idx) => {
                const Icon = s.icon;
                const active = idx === step;
                const done = idx < step && stepValid(idx);
                const clickable = idx <= step || stepValid(step);
                return (
                  <li key={s.title} className="shrink-0 md:shrink">
                    <button
                      type="button"
                      disabled={!clickable}
                      onClick={() => clickable && setStep(idx)}
                      className={`w-full text-left flex items-start gap-3 rounded-xl px-3 py-2.5 transition-all border ${
                        active
                          ? "bg-background border-primary/40 shadow-sm"
                          : done
                            ? "bg-success/5 border-success/20 hover:bg-success/10"
                            : "bg-transparent border-transparent hover:bg-muted/60 disabled:opacity-45 disabled:cursor-not-allowed"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                          active
                            ? "bg-primary text-primary-foreground"
                            : done
                              ? "bg-success text-success-foreground"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className={`text-xs font-semibold truncate ${active ? "text-foreground" : "text-foreground/80"}`}>
                          {idx + 1}. {s.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground hidden md:block leading-snug mt-0.5">
                          {s.desc}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 hidden md:block rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumo da unidade
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Tipo</span>
                <span className="font-medium truncate">{typeMeta[b.type].label}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Código</span>
                <span className="font-mono font-medium">{b.code || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Cidade</span>
                <span className="font-medium truncate">{b.city ? `${b.city}/${b.state}` : "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Depósitos</span>
                <span className="font-medium">{b.warehouses.length}</span>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {step === 0 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold">Tipo e identificação da unidade</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Escolha o perfil operacional e informe os dados fiscais da filial.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    {(Object.keys(typeMeta) as BranchType[]).map((k) => {
                      const T = typeMeta[k];
                      const selected = b.type === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setB({ ...b, type: k })}
                          className={`text-left rounded-xl border p-4 transition-all flex items-start gap-3 ${
                            selected
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                              : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                          }`}
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            <T.icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold leading-tight">{T.label}</div>
                          </div>
                          {selected && <Check className="h-4 w-4 text-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {step0Fields.map(([k, l, req]) => (
                      <div key={k} className={`space-y-1.5 ${k === "name" || k === "legalName" ? "sm:col-span-2" : ""}`}>
                        <Label htmlFor={`branch-${k}`}>
                          {l} {req && <span className="text-destructive">*</span>}
                        </Label>
                        <Input
                          id={`branch-${k}`}
                          {...f(k)}
                          type={k === "openedAt" ? "date" : "text"}
                          className={k === "code" || k === "cnpj" ? "font-mono" : undefined}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold">Localização, contato e gestão</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Informe endereço, canais de comunicação e o gestor responsável pela unidade.
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {step1Fields.map(([k, l]) => (
                      <div key={k} className={`space-y-1.5 ${k === "address" ? "sm:col-span-2" : ""}`}>
                        <Label htmlFor={`branch-${k}`}>{l}</Label>
                        <Input id={`branch-${k}`} {...f(k)} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">Depósitos e localizações</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Estruture os almoxarifados e armários internos vinculados a esta filial.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setB({ ...b, warehouses: [...b.warehouses, { id: "", name: "Novo depósito", locations: [] }] })}
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Adicionar depósito
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {b.warehouses.map((w, i) => (
                      <div
                        key={`${w.id}-${i}`}
                        className="rounded-xl border border-border bg-card p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_1.6fr_auto] gap-3 items-end"
                      >
                        <div className="space-y-1">
                          <Label className="text-xs">Nome do depósito {i + 1}</Label>
                          <Input
                            aria-label={`Nome do depósito ${i + 1}`}
                            value={w.name}
                            onChange={(e) =>
                              setB({
                                ...b,
                                warehouses: b.warehouses.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)),
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Localizações (separadas por vírgula)</Label>
                          <Input
                            placeholder="Ex.: Armário 1, Prateleira A"
                            value={w.locations.join(", ")}
                            onChange={(e) =>
                              setB({
                                ...b,
                                warehouses: b.warehouses.map((x, j) =>
                                  j === i
                                    ? { ...x, locations: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) }
                                    : x,
                                ),
                              })
                            }
                          />
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          aria-label="Remover depósito"
                          onClick={() => setB({ ...b, warehouses: b.warehouses.filter((_, j) => j !== i) })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold">Revisão final</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Confira os dados antes de {isEdit ? "salvar as alterações" : "cadastrar a filial"}.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    {[
                      ["Unidade", b.name || "—", 0],
                      ["Código", b.code || "—", 0],
                      ["Tipo", typeMeta[b.type].label, 0],
                      ["CNPJ", b.cnpj || "—", 0],
                      ["Cidade / UF", `${b.city || "—"} / ${b.state || "—"}`, 1],
                      ["Endereço", b.address || "—", 1],
                      ["Gestor", b.manager || "—", 1],
                      ["Contato", b.email || b.phone || "—", 1],
                      ["Centro de custo / Região", `${b.costCenter || "—"} · ${b.region || "—"}`, 1],
                      ["Depósitos", String(b.warehouses.length), 2],
                    ].map(([label, value, targetStep]) => (
                      <div key={label} className="rounded-xl border border-border bg-card p-3.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
                          <div className="mt-1 text-sm font-semibold break-words">{value}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep(targetStep as number)}
                          className="text-[11px] text-primary hover:underline shrink-0"
                        >
                          Alterar
                        </button>
                      </div>
                    ))}
                  </div>

                  {b.warehouses.length > 0 && (
                    <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Depósitos configurados
                      </div>
                      {b.warehouses.map((w, idx) => (
                        <div key={`${w.id}-${idx}`} className="flex items-center justify-between text-xs border-b border-border/60 last:border-0 pb-2 last:pb-0">
                          <span className="font-medium">{w.name}</span>
                          <span className="text-muted-foreground">{w.locations.join(" · ") || "Sem localizações"}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sticky footer */}
            <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={step === 0 ? onClose : () => setStep((s) => s - 1)}
                disabled={saving}
              >
                {step === 0 ? (
                  "Cancelar"
                ) : (
                  <>
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Voltar
                  </>
                )}
              </Button>

              {step < steps.length - 1 ? (
                <Button type="button" onClick={goNext} disabled={!canNext}>
                  Próxima etapa
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              ) : (
                <Button type="button" onClick={save} disabled={saving || !canSubmit}>
                  {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                  {isEdit ? "Salvar alterações" : "Cadastrar filial"}
                </Button>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
