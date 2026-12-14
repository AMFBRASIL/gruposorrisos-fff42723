import { useEffect, useState } from "react";
import {
  LogOut,
  RefreshCw,
  ClipboardList,
  Clock,
  CheckCircle2,
  Search,
  Eye,
  PackageSearch,
  FileCheck2,
  GitBranch,
  Check,
  Lock,
} from "lucide-react";
import { logout, useAuth } from "@/lib/auth";
import { useDemoPortalRequests } from "@/lib/supplier-portal-demo";
import {
  useSupplierRequests as useLiveSupplierRequests,
  usePurchasing as useLivePurchasing,
  branchName as liveBranchName,
  loadProcurement,
} from "@/lib/procurement-live";
import { getMaterial as getLiveMaterial, loadStock, useStock, brl } from "@/lib/stock-live";
import { offeredLineValue } from "@/lib/order-csv";
import { stageCursor, stepColor, type Workflow, type WorkflowEvent } from "@/lib/order-workflow";
import type { PortalRequest } from "@/lib/supplier-portal";
import { PortalPriceWizard } from "@/components/portal-price-wizard";
import { SupplierAuthForm } from "@/components/supplier-auth-form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { StockStat } from "@/components/stock-ui";
import portalImage from "@/assets/wizard-stock-bg.jpg";

const PORTAL_HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/><circle cx='780' cy='50' r='96' fill='none' stroke='rgba(255,255,255,0.07)' stroke-width='1'/><circle cx='780' cy='50' r='148' fill='none' stroke='rgba(255,255,255,0.04)' stroke-width='1'/></svg>`,
)}")`;

type EnrichedPortalRequest = PortalRequest & {
  workflow?: Workflow;
  events?: WorkflowEvent[];
};

export function SupplierPortal({
  embedded = false,
  skipLogin = false,
  live = false,
  destination = "/portal-fornecedor",
}: {
  embedded?: boolean;
  skipLogin?: boolean;
  live?: boolean;
  destination?: "/portal-fornecedor" | "/portal-cliente";
}) {
  useStock();
  const auth = useAuth();
  const [identity, setIdentity] = useState<string | null>(skipLogin ? "Portal do Fornecedor" : live && auth.user ? auth.user.name : null);
  const effectiveIdentity = skipLogin ? "Portal do Fornecedor" : live ? (auth.user?.name ?? null) : identity;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("todos");
  const [selected, setSelected] = useState<PortalRequest>();
  const [detail, setDetail] = useState<EnrichedPortalRequest | null>(null);
  const [detailTab, setDetailTab] = useState<"visao" | "itens" | "historico">("visao");

  useEffect(() => {
    if (!live) return;
    void loadStock();
    void loadProcurement();
  }, [live]);

  const demoRows = useDemoPortalRequests();
  const liveRequests = useLiveSupplierRequests();
  const { sup: liveSuppliers } = useLivePurchasing();

  const userEmail = auth.user?.email?.trim().toLowerCase() ?? "";
  const matchedSupplierIds = userEmail
    ? liveSuppliers
        .filter((s) => s.portalEmail?.trim().toLowerCase() === userEmail || s.email?.trim().toLowerCase() === userEmail)
        .map((s) => s.id)
    : [];
  const isSupplierProfile = auth.user?.profileName?.toLowerCase() === "fornecedor";

  const liveRows: EnrichedPortalRequest[] = liveRequests
    .filter((r) => r.status !== "rascunho")
    .filter((r) => (!isSupplierProfile || matchedSupplierIds.length === 0 ? true : matchedSupplierIds.includes(r.supplierId)))
    .map((r) => ({
      id: r.id,
      supplier_id: r.supplierId,
      number: r.number,
      status: r.status,
      created_at: r.createdAt,
      workflow: r.workflow,
      events: r.events,
      responses: r.versions.map((v, index) => ({
        id: `${r.id}-${index}`,
        created_at: v.at,
        items: v.items,
        notes: v.notes ?? "",
        file_name: v.file ?? null,
      })),
      payload: {
        supplierName: liveSuppliers.find((s) => s.id === r.supplierId)?.name ?? r.supplierId,
        branchName: liveBranchName(r.branchId),
        desiredDate: r.desiredDate,
        priority: r.priority,
        notes: r.notes,
        items: r.items.map((i) => {
          const m = getLiveMaterial(i.materialId);
          return { ...i, name: m.name, code: m.code, unit: m.unit, barcode: m.barcode };
        }),
      },
    }));

  const rows: EnrichedPortalRequest[] = live ? liveRows : demoRows;
  const open = rows.filter((r) => ["aguardando", "correcao"].includes(r.status));
  const statuses: Record<string, string> = {
    aguardando: "Aguardando preços",
    resposta: "Em conferência",
    correcao: "Correção solicitada",
    aprovado: "Proposta aprovada",
  };

  function signOut() {
    setIdentity(null);
    if (live) void logout();
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      {!live && (
        <div className="border-b border-border bg-muted px-5 py-2 text-sm text-muted-foreground">
          Demonstração · dados temporários, sem gravação
        </div>
      )}
      {!embedded && (
        <header className="border-b border-border px-5 md:px-10 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 bg-primary text-primary-foreground rounded-md flex items-center justify-center font-bold">
              GS
            </span>
            <div>
              <div className="font-semibold">Grupo | Sorrisos</div>
              <div className="text-xs text-muted-foreground">Portal do Fornecedor</div>
            </div>
          </div>
          {effectiveIdentity && (
            <div className="flex items-center gap-2">
              <span className="hidden sm:block text-xs text-muted-foreground">{effectiveIdentity}</span>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                <LogOut className="h-4 w-4 mr-2" />
                Sair
              </Button>
            </div>
          )}
        </header>
      )}
      {!effectiveIdentity ? (
        <section className="relative min-h-[70dvh] flex items-center p-6 md:p-16 bg-sidebar text-sidebar-foreground">
          <img src={portalImage} alt="" className="absolute inset-0 w-full h-full object-cover opacity-15" />
          <div className="relative w-full max-w-lg space-y-8">
            <div>
              <p className="text-sm mb-3 text-sidebar-foreground/70">Grupo | Sorrisos</p>
              <h1 className="text-4xl font-semibold">
                {destination === "/portal-cliente" ? "Portal do Cliente" : "Portal do Fornecedor"}
              </h1>
            </div>
            <div className="bg-background text-foreground p-6 rounded-lg border border-border">
              <SupplierAuthForm destination={destination} onEnter={() => setIdentity("Fornecedor demonstrativo")} />
            </div>
          </div>
        </section>
      ) : (
        <div className="max-w-7xl mx-auto px-5 md:px-10 py-8 space-y-7">
          <div className="flex justify-between items-start gap-4">
            <div>
              <h1 className="text-3xl font-semibold">Seus pedidos</h1>
              <p className="text-sm text-muted-foreground mt-2">
                {[...new Set(rows.map((r) => r.payload.supplierName))].join(" · ") || "Nenhum pedido enviado a fornecedores ainda"}
              </p>
            </div>
            <div className="flex gap-2">
              {embedded && !skipLogin && (
                <Button variant="outline" size="sm" onClick={() => void signOut()}>
                  <LogOut className="h-4 w-4 mr-2" />
                  Sair
                </Button>
              )}
              <Button
                variant="outline"
                size="icon"
                aria-label="Atualizar pedidos"
                onClick={() => {
                  setQuery("");
                  if (live) void loadProcurement();
                }}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <StockStat label="Pedidos recebidos" value={rows.length} icon={ClipboardList} />
            <StockStat label="A responder" value={open.length} icon={Clock} tone="warning" />
            <StockStat label="Em conferência" value={rows.filter((r) => r.status === "resposta").length} icon={CheckCircle2} />
          </div>

          <div className="flex flex-wrap justify-between gap-4 border-b border-border pb-4">
            <div className="flex flex-wrap gap-2" role="tablist">
              {[
                ["todos", "Todos"],
                ["aguardando", "Pendentes"],
                ["resposta", "Respondidos"],
                ["correcao", "Correções"],
                ["aprovado", "Aprovados"],
              ].map(([id, label]) => (
                <Button
                  key={id}
                  role="tab"
                  aria-selected={id === filter}
                  variant={id === filter ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setFilter(id)}
                >
                  {label}
                </Button>
              ))}
            </div>
            <div className="relative max-w-72">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Buscar pedido"
                placeholder="Número, fornecedor ou filial"
                className="pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-4">
            {rows.length === 0 && (
              <div className="border border-dashed border-border rounded-xl p-10 text-center text-sm text-muted-foreground">
                Nenhum pedido para fornecedor foi enviado ainda. Crie um pedido selecionando <strong>Fornecedor definido</strong> em <strong>Pedidos de Materiais</strong>.
              </div>
            )}
            {rows
              .filter(
                (r) =>
                  (filter === "todos" || r.status === filter) &&
                  `${r.number} ${r.payload.branchName} ${r.payload.supplierName}`.toLowerCase().includes(query.toLowerCase()),
              )
              .map((r) => {
                const place = stageCursor(r.workflow);
                const stageLabel = place
                  ? place.finished
                    ? "Finalizado"
                    : place.current?.name ?? (statuses[r.status] ?? r.status)
                  : null;
                const stageHex =
                  place && !place.finished && place.current
                    ? stepColor(place.current, place.currentIndex)
                    : undefined;
                const stagePct = r.workflow?.steps.length
                  ? Math.min(
                      100,
                      Math.round(
                        (((place?.finished ? r.workflow.steps.length : (place?.cursor ?? 0) + 1)) /
                          r.workflow.steps.length) *
                          100,
                      ),
                    )
                  : 0;
                const lastProposalValue = r.responses.length
                  ? r.responses.at(-1)?.items.reduce((a, i) => a + offeredLineValue(i), 0) ?? 0
                  : null;

                return (
                  <article
                    key={r.id}
                    onClick={() => {
                      setDetail(r);
                      setDetailTab("visao");
                    }}
                    className="border border-border rounded-xl p-5 md:p-6 space-y-4 bg-card hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer"
                  >
                    <div className="flex justify-between items-start flex-wrap gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-semibold">{r.number}</h2>
                          <Badge variant="outline">{statuses[r.status] ?? r.status}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {r.payload.supplierName} · {r.payload.branchName} · {r.payload.items.length} itens
                        </p>
                      </div>
                      {stageLabel && (
                        <Badge
                          variant="outline"
                          className="font-semibold px-3 py-1"
                          style={
                            stageHex
                              ? { borderColor: stageHex, color: stageHex, backgroundColor: `${stageHex}16` }
                              : undefined
                          }
                        >
                          <GitBranch className="h-3.5 w-3.5 mr-1.5" />
                          {stageLabel}
                        </Badge>
                      )}
                    </div>

                    {r.workflow?.steps.length ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>Fluxo do pedido</span>
                          <span className="font-medium tabular-nums">
                            Etapa {place?.finished ? r.workflow.steps.length : (place?.cursor ?? 0) + 1} de{" "}
                            {r.workflow.steps.length} · {stagePct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${stagePct}%`, backgroundColor: stageHex ?? "var(--primary)" }}
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap justify-between gap-4 items-end pt-1">
                      <div className="flex flex-wrap gap-6">
                        <div className="text-sm">
                          <span className="text-xs text-muted-foreground">Entrega desejada</span>
                          <div className="font-medium mt-0.5">{r.payload.desiredDate.split("-").reverse().join("/")}</div>
                        </div>
                        <div className="text-sm">
                          <span className="text-xs text-muted-foreground">Última proposta</span>
                          <div className="font-semibold mt-0.5">
                            {lastProposalValue !== null ? brl(lastProposalValue) : "A preencher"}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetail(r);
                            setDetailTab("visao");
                          }}
                        >
                          <Eye className="h-4 w-4 mr-1.5" />
                          Ver detalhes
                        </Button>
                        {["aguardando", "correcao"].includes(r.status) && (
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(r);
                            }}
                          >
                            Responder pedido
                          </Button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        </div>
      )}
      {selected && (
        <PortalPriceWizard
          live={live}
          request={selected}
          onClose={() => setSelected(undefined)}
          onSaved={() => {
            if (live) void loadProcurement();
          }}
        />
      )}
      {detail && (() => {
        const place = stageCursor(detail.workflow);
        const stageLabel = place
          ? place.finished
            ? "Finalizado"
            : place.current?.name ?? (statuses[detail.status] ?? detail.status)
          : statuses[detail.status] ?? detail.status;
        const progressPct = detail.workflow?.steps.length
          ? Math.min(
              100,
              Math.round(
                (((place?.finished ? detail.workflow.steps.length : (place?.cursor ?? 0) + 1)) /
                  detail.workflow.steps.length) *
                  100,
              ),
            )
          : detail.status === "aprovado"
            ? 100
            : detail.status === "resposta"
              ? 65
              : 30;
        const latestResponse = detail.responses.at(-1);
        const latestValue = latestResponse
          ? latestResponse.items.reduce((a, i) => a + offeredLineValue(i), 0)
          : 0;

        const navItems = [
          { id: "visao" as const, title: "Visão geral & Fluxo", desc: "Etapas, prazos e contexto", icon: ClipboardList },
          { id: "itens" as const, title: `Itens (${detail.payload.items.length})`, desc: "Materiais e preços", icon: PackageSearch },
          { id: "historico" as const, title: `Propostas (${detail.responses.length})`, desc: "Versões e histórico", icon: FileCheck2 },
        ];

        return (
          <Sheet open onOpenChange={(v) => { if (!v) setDetail(null); }}>
            <SheetContent side="right" className="w-full sm:max-w-[1020px] p-0 flex flex-col gap-0 overflow-hidden">
              <div
                className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
                style={{ backgroundImage: PORTAL_HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-sky-200">
                        {detail.number}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                        {statuses[detail.status] ?? detail.status}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                        <GitBranch className="h-3 w-3" /> Etapa: {stageLabel}
                      </span>
                    </div>
                    <SheetTitle className="text-xl font-bold tracking-tight text-white">
                      Pedido {detail.number}
                    </SheetTitle>
                    <SheetDescription className="text-xs text-slate-300">
                      {detail.payload.supplierName} · {detail.payload.branchName}
                    </SheetDescription>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-medium text-slate-300">Progresso · {progressPct}%</div>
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
                      Seções do pedido
                    </div>
                    {navItems.map((item, idx) => {
                      const Icon = item.icon;
                      const active = detailTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDetailTab(item.id)}
                          className={`w-full flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                            active
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-transparent hover:bg-muted/40"
                          }`}
                        >
                          <div
                            className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center ${
                              active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className={`text-sm font-medium leading-tight ${active ? "text-primary" : ""}`}>
                              {idx + 1}. {item.title}
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">{item.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Resumo
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Entrega</span>
                      <span className="font-medium">{detail.payload.desiredDate.split("-").reverse().join("/")}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Prioridade</span>
                      <span className="font-medium capitalize">{detail.payload.priority}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Versões</span>
                      <span className="font-medium">{detail.responses.length}</span>
                    </div>
                    <div className="flex justify-between gap-2 border-t border-border pt-2">
                      <span className="text-muted-foreground">Última proposta</span>
                      <span className="font-semibold text-primary tabular-nums">
                        {latestResponse ? brl(latestValue) : "—"}
                      </span>
                    </div>
                  </div>
                </aside>

                <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
                  {detailTab === "visao" && (
                    <>
                      <div className="grid sm:grid-cols-3 gap-3">
                        <div className="rounded-xl border border-border bg-card p-3.5">
                          <div className="text-[11px] text-muted-foreground">Filial solicitante</div>
                          <div className="text-sm font-semibold mt-1">{detail.payload.branchName}</div>
                        </div>
                        <div className="rounded-xl border border-border bg-card p-3.5">
                          <div className="text-[11px] text-muted-foreground">Entrega desejada</div>
                          <div className="text-sm font-semibold mt-1">
                            {detail.payload.desiredDate.split("-").reverse().join("/")}
                          </div>
                        </div>
                        <div className="rounded-xl border border-border bg-card p-3.5">
                          <div className="text-[11px] text-muted-foreground">Solicitado em</div>
                          <div className="text-sm font-semibold mt-1">
                            {new Date(detail.created_at).toLocaleDateString("pt-BR")}
                          </div>
                        </div>
                      </div>

                      {detail.workflow?.steps.length ? (
                        <section className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                          <div>
                            <h3 className="text-sm font-semibold">Fluxo de status do pedido</h3>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Acompanhe em tempo real em qual etapa o pedido se encontra no Grupo Sorrisos.
                            </p>
                          </div>
                          <ol
                            className="grid gap-2"
                            style={{
                              gridTemplateColumns: `repeat(${Math.min(detail.workflow.steps.length, 5)}, minmax(0, 1fr))`,
                            }}
                          >
                            {detail.workflow.steps.map((step, index) => {
                              const color = stepColor(step, index);
                              const done = place?.finished || index < (place?.cursor ?? 0);
                              const isCurrent = !place?.finished && index === (place?.cursor ?? 0);
                              return (
                                <li
                                  key={step.id}
                                  className="rounded-lg border p-2.5"
                                  style={
                                    done || isCurrent
                                      ? { backgroundColor: `${color}16`, borderColor: color }
                                      : { opacity: 0.55 }
                                  }
                                >
                                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wide font-semibold">
                                    <span style={done || isCurrent ? { color } : undefined}>
                                      {isCurrent ? "Atual" : done ? "Concluída" : "Pendente"}
                                    </span>
                                    {done || isCurrent ? (
                                      <Check className="h-3.5 w-3.5" style={{ color }} />
                                    ) : (
                                      <Lock className="h-3 w-3 text-muted-foreground" />
                                    )}
                                  </div>
                                  <div className="text-xs font-semibold mt-1 leading-snug">{step.name}</div>
                                </li>
                              );
                            })}
                          </ol>
                        </section>
                      ) : null}

                      {detail.payload.notes && (
                        <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
                          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Observações do pedido
                          </div>
                          <p className="text-sm whitespace-pre-wrap">{detail.payload.notes}</p>
                        </div>
                      )}
                    </>
                  )}

                  {detailTab === "itens" && (
                    <div className="rounded-xl border border-border overflow-hidden bg-card">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide">
                          <tr>
                            <th className="text-left px-4 py-3 font-medium">Material</th>
                            <th className="text-right px-4 py-3 font-medium">Solicitado</th>
                            <th className="text-right px-4 py-3 font-medium">Preço unit.</th>
                            <th className="text-right px-4 py-3 font-medium">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {detail.payload.items.map((item) => {
                            const respItem = latestResponse?.items.find((x) => x.materialId === item.materialId);
                            const unitPrice = respItem?.unitPrice ?? item.unitPrice ?? 0;
                            const qty = respItem?.requested ?? item.requested;
                            return (
                              <tr key={item.materialId} className="hover:bg-muted/20">
                                <td className="px-4 py-3">
                                  <div className="font-medium">{item.name}</div>
                                  <div className="text-xs text-muted-foreground font-mono">{item.code}</div>
                                </td>
                                <td className="px-4 py-3 text-right tabular-nums">
                                  {qty} {item.unit}
                                </td>
                                <td className="px-4 py-3 text-right tabular-nums">
                                  {unitPrice > 0 ? brl(unitPrice) : "—"}
                                </td>
                                <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                  {unitPrice > 0 ? brl(qty * unitPrice) : "—"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {detailTab === "historico" && (
                    <div className="space-y-4">
                      {detail.responses.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                          Nenhuma proposta enviada ainda para este pedido.
                        </div>
                      ) : (
                        detail.responses.map((v, index) => (
                          <div key={v.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-sm font-semibold">
                                Resposta {index + 1} · {v.file_name || "Manual"}
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {new Date(v.created_at).toLocaleString("pt-BR")}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-primary">
                              Total: {brl(v.items.reduce((a, i) => a + offeredLineValue(i), 0))}
                            </div>
                            {v.notes && (
                              <p className="text-xs text-muted-foreground whitespace-pre-wrap border-t border-border pt-2">
                                {v.notes}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex items-center justify-between gap-3">
                <Button variant="outline" onClick={() => setDetail(null)}>Fechar</Button>
                {["aguardando", "correcao"].includes(detail.status) && (
                  <Button
                    onClick={() => {
                      const req = detail;
                      setDetail(null);
                      setSelected(req);
                    }}
                  >
                    Responder pedido
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        );
      })()}
    </main>
  );
}
