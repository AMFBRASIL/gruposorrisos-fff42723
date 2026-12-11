import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";
import { StockStat } from "@/components/stock-ui";
import { NewMovementWizard } from "@/components/stock-wizards";
import { NfeImportSheet } from "@/components/nfe-import-sheet";
import { KitsSheet, EpiDeliverySheet } from "@/components/stock-extras-sheets";
import { saveDraft } from "@/lib/procurement-live";
import {
  useStock,
  useStockSession,
  clinics,
  materials,
  balanceOf,
  daysUntil,
  brl,
  getMaterial,
  type StockClinic,
} from "@/lib/stock-live";
import {
  Warehouse,
  Building2,
  AlertTriangle,
  PackageSearch,
  RefreshCw,
  Search,
  ArrowLeftRight,
  ClipboardCheck,
  ShoppingCart,
  Boxes,
  Wallet,
  CheckCircle2,
  TrendingDown,
  History,
  ArrowUpRight,
  Plus,
  FileCode2,
  Layers,
  ShieldCheck,
  CalendarClock,
  BarChart3,
  Loader2,
} from "lucide-react";

const HERO_BG_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/><circle cx='780' cy='50' r='96' fill='none' stroke='rgba(255,255,255,0.07)' stroke-width='1'/><circle cx='780' cy='50' r='148' fill='none' stroke='rgba(255,255,255,0.04)' stroke-width='1'/></svg>`,
)}")`;

export const Route = createFileRoute("/meuestoque")({
  head: () => ({
    meta: [
      { title: "Meu Estoque | Grupo Sorrisos" },
      { name: "description", content: "Visão detalhada de estoque por filial, alertas de estoque baixo, ressuprimento e movimentações rápidas." },
    ],
  }),
  component: MeuEstoquePage,
});

type BranchSummary = {
  clinic: StockClinic;
  totalUnits: number;
  totalValue: number;
  skusInStock: number;
  lowItems: { materialId: string; name: string; code: string; unit: string; qty: number; min: number; max: number; suggest: number; cost: number }[];
  zeroItems: number;
  replenishCost: number;
  healthPct: number;
};

function MeuEstoquePage() {
  const st = useStock();
  const ses = useStockSession();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"todos" | "baixo" | "ressuprimento" | "saudavel">("todos");
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<"visao" | "estoque" | "ressuprimento" | "validades" | "abc" | "movimentacoes">("visao");
  const [itemQuery, setItemQuery] = useState("");
  const [moveOpen, setMoveOpen] = useState(false);
  const [nfeOpen, setNfeOpen] = useState(false);
  const [kitsOpen, setKitsOpen] = useState(false);
  const [epiOpen, setEpiOpen] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);

  const visibleClinics = useMemo(
    () => clinics.filter((c) => ses.scope.includes(c.id)),
    [ses.scope, clinics.length],
  );

  const summaries = useMemo<BranchSummary[]>(() => {
    return visibleClinics.map((clinic) => {
      let totalUnits = 0;
      let totalValue = 0;
      let skusInStock = 0;
      let zeroItems = 0;
      let monitored = 0;
      let healthy = 0;
      const lowItems: BranchSummary["lowItems"] = [];

      for (const m of materials) {
        const qty = balanceOf(st, m.id, clinic.id);
        totalUnits += qty;
        totalValue += qty * m.cost;
        if (qty > 0) skusInStock++;
        if (m.min > 0) {
          monitored++;
          if (qty <= 0) zeroItems++;
          if (qty < m.min) {
            const target = Math.max(m.max || m.min * 2, m.min);
            const suggest = Math.max(1, target - qty);
            lowItems.push({
              materialId: m.id,
              name: m.name,
              code: m.code,
              unit: m.unit,
              qty,
              min: m.min,
              max: m.max,
              suggest,
              cost: suggest * m.cost,
            });
          } else {
            healthy++;
          }
        }
      }

      const replenishCost = lowItems.reduce((acc, item) => acc + item.cost, 0);
      const healthPct = monitored > 0 ? Math.round((healthy / monitored) * 100) : 100;
      return { clinic, totalUnits, totalValue, skusInStock, lowItems, zeroItems, replenishCost, healthPct };
    });
  }, [visibleClinics, st, materials.length]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return summaries.filter((row) => {
      if (q && !`${row.clinic.name} ${row.clinic.city}`.toLowerCase().includes(q)) return false;
      if (filter === "baixo" && row.lowItems.length === 0) return false;
      if (filter === "ressuprimento" && row.replenishCost <= 0) return false;
      if (filter === "saudavel" && row.lowItems.length > 0) return false;
      return true;
    });
  }, [summaries, query, filter]);

  const totalValueAll = summaries.reduce((a, b) => a + b.totalValue, 0);
  const totalLowAll = summaries.reduce((a, b) => a + b.lowItems.length, 0);
  const totalReplenishAll = summaries.reduce((a, b) => a + b.replenishCost, 0);
  const selected = summaries.find((s) => s.clinic.id === selectedBranchId) ?? null;

  const branchMovements = useMemo(() => {
    if (!selected) return [];
    return st.movements
      .filter((m) => m.clinicId === selected.clinic.id || m.toClinicId === selected.clinic.id)
      .slice(0, 30);
  }, [selected, st.movements]);

  const branchFefoLots = useMemo(() => {
    if (!selected) return [];
    return st.lots
      .filter((l) => l.clinicId === selected.clinic.id && l.qty > 0)
      .map((l) => ({ ...l, days: daysUntil(l.expires), material: getMaterial(l.materialId) }))
      .sort((a, b) => a.days - b.days);
  }, [selected, st.lots]);

  const branchAbc = useMemo(() => {
    if (!selected) return { rows: [], idleCount: 0, idleValue: 0 };
    const lastMoveByMat = new Map<string, string>();
    for (const mov of st.movements) {
      if (mov.clinicId === selected.clinic.id || mov.toClinicId === selected.clinic.id) {
        const cur = lastMoveByMat.get(mov.materialId);
        if (!cur || mov.date > cur) lastMoveByMat.set(mov.materialId, mov.date);
      }
    }
    const priced = materials
      .map((m) => {
        const qty = balanceOf(st, m.id, selected.clinic.id);
        const value = qty * m.cost;
        const lastDate = lastMoveByMat.get(m.id);
        const idleDays = lastDate ? Math.abs(daysUntil(lastDate)) : 999;
        return { m, qty, value, idle: qty > 0 && idleDays >= 60, idleDays };
      })
      .filter((r) => r.qty > 0)
      .sort((a, b) => b.value - a.value);
    const grand = priced.reduce((s, r) => s + r.value, 0) || 1;
    let acc = 0;
    const rows = priced.map((r) => {
      acc += r.value;
      const share = acc / grand;
      const curve: "A" | "B" | "C" = share <= 0.8 ? "A" : share <= 0.95 ? "B" : "C";
      return { ...r, curve };
    });
    const idleRows = rows.filter((r) => r.idle);
    return { rows, idleCount: idleRows.length, idleValue: idleRows.reduce((s, r) => s + r.value, 0) };
  }, [selected, st, materials.length]);

  const generateReplenishOrder = async () => {
    if (!selected || selected.lowItems.length === 0 || creatingOrder) return;
    setCreatingOrder(true);
    try {
      const desired = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
      const res = await saveDraft({
        branchId: selected.clinic.id,
        priority: "alta",
        desiredDate: desired,
        notes: `Pedido automático de ressuprimento gerado via Meu Estoque (${selected.lowItems.length} itens abaixo do mínimo).`,
        items: selected.lowItems.map((i) => ({ materialId: i.materialId, requested: i.suggest })),
      });
      if (!res.ok) return toast.error(res.error);
      toast.success(`Pedido de reposição gerado para ${selected.clinic.name} (${selected.lowItems.length} itens)!`);
    } finally {
      setCreatingOrder(false);
    }
  };

  const branchItems = useMemo(() => {
    if (!selected) return [];
    const q = itemQuery.trim().toLowerCase();
    return materials
      .map((m) => {
        const qty = balanceOf(st, m.id, selected.clinic.id);
        return { m, qty, value: qty * m.cost, isLow: m.min > 0 && qty < m.min };
      })
      .filter((row) => !q || `${row.m.name} ${row.m.code} ${row.m.category}`.toLowerCase().includes(q))
      .sort((a, b) => Number(b.isLow) - Number(a.isLow) || b.qty - a.qty);
  }, [selected, st, itemQuery, materials.length]);

  const kindLabel = (kind: StockClinic["kind"]) =>
    kind === "cd" ? "Centro de Distribuição" : kind === "administracao" ? "Administração" : "Filial / Clínica";

  return (
    <AppShell
      title="Meu Estoque"
      subtitle="Visão detalhada de estoque, alertas de mínimo e ressuprimento por filial"
      primaryAction={
        <div className="flex flex-wrap items-center gap-2">
          {ses.can("estoque.movimentar") && (
            <>
              <Button size="sm" variant="outline" onClick={() => setNfeOpen(true)}>
                <FileCode2 className="h-4 w-4 mr-1.5" />
                Importar XML NF-e
              </Button>
              <Button size="sm" variant="outline" onClick={() => setKitsOpen(true)}>
                <Layers className="h-4 w-4 mr-1.5" />
                Kits
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEpiOpen(true)}>
                <ShieldCheck className="h-4 w-4 mr-1.5" />
                EPIs & CA
              </Button>
              <Button size="sm" onClick={() => setMoveOpen(true)}>
                <Plus className="h-4 w-4 mr-1" />
                Nova Movimentação
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="p-4 md:p-8 space-y-6">
        {/* Top KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StockStat label="Filiais monitoradas" value={summaries.length} icon={Building2} hint="unidades no escopo" />
          <StockStat label="Valor total em estoque" value={brl(totalValueAll)} icon={Wallet} tone="info" />
          <StockStat
            label="Itens abaixo do mínimo"
            value={totalLowAll}
            icon={AlertTriangle}
            tone={totalLowAll > 0 ? "warning" : "success"}
            hint="em todas as filiais"
          />
          <StockStat
            label="Ressuprimento sugerido"
            value={brl(totalReplenishAll)}
            icon={RefreshCw}
            tone={totalReplenishAll > 0 ? "destructive" : "success"}
            hint="custo estimado de reposição"
          />
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5">
          <div className="relative flex-1 min-w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Buscar filial por nome ou cidade..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              ["todos", `Todas (${summaries.length})`],
              ["baixo", `Estoque baixo (${summaries.filter((s) => s.lowItems.length > 0).length})`],
              ["ressuprimento", `Ressuprimento (${summaries.filter((s) => s.replenishCost > 0).length})`],
              ["saudavel", `Saudáveis (${summaries.filter((s) => s.lowItems.length === 0).length})`],
            ].map(([id, label]) => (
              <Button
                key={id}
                size="sm"
                variant={filter === id ? "default" : "outline"}
                onClick={() => setFilter(id as typeof filter)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>

        {/* Branch Cards Grid */}
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.length === 0 && (
            <Card className="col-span-full p-10 text-center text-sm text-muted-foreground">
              Nenhuma filial encontrada com os filtros selecionados.
            </Card>
          )}
          {filtered.map((row) => (
            <Card
              key={row.clinic.id}
              onClick={() => {
                setSelectedBranchId(row.clinic.id);
                setDetailTab("visao");
                setItemQuery("");
              }}
              className="p-5 flex flex-col justify-between gap-4 border-border/70 hover:border-primary/50 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 shrink-0 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                      {row.clinic.kind === "cd" ? <Warehouse className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold truncate group-hover:text-primary transition-colors">
                        {row.clinic.name}
                      </h3>
                      <p className="text-xs text-muted-foreground truncate">
                        {kindLabel(row.clinic.kind)}{row.clinic.city ? ` · ${row.clinic.city}` : ""}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      row.lowItems.length > 0
                        ? "border-warning/50 bg-warning/10 text-warning shrink-0"
                        : "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 shrink-0"
                    }
                  >
                    {row.lowItems.length > 0 ? `${row.lowItems.length} baixo(s)` : "Saudável"}
                  </Badge>
                </div>

                {/* Health Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Saúde do estoque</span>
                    <span className="font-semibold tabular-nums">{row.healthPct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        row.healthPct >= 80 ? "bg-emerald-500" : row.healthPct >= 50 ? "bg-warning" : "bg-destructive"
                      }`}
                      style={{ width: `${row.healthPct}%` }}
                    />
                  </div>
                </div>

                {/* Metrics Row */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <div className="text-[10px] text-muted-foreground">Em estoque</div>
                    <div className="text-sm font-semibold tabular-nums mt-0.5">{row.totalUnits.toLocaleString("pt-BR")} un</div>
                  </div>
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <div className="text-[10px] text-muted-foreground">Valor</div>
                    <div className="text-sm font-semibold tabular-nums mt-0.5 truncate">{brl(row.totalValue)}</div>
                  </div>
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <div className="text-[10px] text-muted-foreground">Reposição</div>
                    <div className={`text-sm font-semibold tabular-nums mt-0.5 truncate ${row.replenishCost > 0 ? "text-warning" : "text-muted-foreground"}`}>
                      {row.replenishCost > 0 ? brl(row.replenishCost) : "—"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>{row.skusInStock} SKUs ativos · {row.zeroItems} zerados</span>
                <span className="inline-flex items-center gap-1 font-medium text-primary">
                  Detalhar <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Rich Right-Side Branch Stock Detail Sheet */}
      {selected && (
        <Sheet open onOpenChange={(v) => { if (!v) setSelectedBranchId(null); }}>
          <SheetContent side="right" className="w-full sm:max-w-[1060px] p-0 flex flex-col gap-0 overflow-hidden">
            {/* Dark Hero Header */}
            <div
              className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
              style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
            >
              <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                      <Warehouse className="h-3.5 w-3.5" /> {kindLabel(selected.clinic.kind)}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        selected.lowItems.length > 0
                          ? "bg-amber-500/15 border-amber-400/25 text-amber-200"
                          : "bg-emerald-500/15 border-emerald-400/25 text-emerald-200"
                      }`}
                    >
                      {selected.lowItems.length > 0 ? `${selected.lowItems.length} item(ns) abaixo do mínimo` : "Estoque saudável"}
                    </span>
                  </div>
                  <SheetTitle className="text-xl font-bold tracking-tight text-white truncate">
                    {selected.clinic.name}
                  </SheetTitle>
                  <SheetDescription className="text-xs text-slate-300">
                    {selected.clinic.city || "Unidade do Grupo Sorrisos"} · {selected.totalUnits.toLocaleString("pt-BR")} unidades em estoque · {brl(selected.totalValue)}
                  </SheetDescription>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-medium text-slate-300">Saúde do estoque · {selected.healthPct}%</div>
                </div>
              </div>
              <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-teal-300 transition-all duration-300"
                  style={{ width: `${selected.healthPct}%` }}
                />
              </div>
            </div>

            {/* Body: Left Rail + Main Content */}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
              <aside className="w-full md:w-64 shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
                <div className="space-y-1.5">
                  <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Seções da filial
                  </div>
                  {[
                    { id: "visao" as const, title: "Visão geral", desc: "Indicadores e ações rápidas", icon: Boxes },
                    { id: "estoque" as const, title: `Estoque (${selected.skusInStock})`, desc: "Saldos por material", icon: PackageSearch },
                    { id: "ressuprimento" as const, title: `Ressuprimento (${selected.lowItems.length})`, desc: "Reposição em 1 clique", icon: TrendingDown },
                    { id: "validades" as const, title: `Validades FEFO (${branchFefoLots.length})`, desc: "Vencimentos 30/60/90d", icon: CalendarClock },
                    { id: "abc" as const, title: "Curva ABC & Giro", desc: "Capital e itens parados", icon: BarChart3 },
                    { id: "movimentacoes" as const, title: `Movimentações (${branchMovements.length})`, desc: "Entradas e saídas", icon: History },
                  ].map((item, idx) => {
                    const Icon = item.icon;
                    const active = detailTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDetailTab(item.id)}
                        className={`w-full flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                          active ? "border-primary bg-primary/5 shadow-sm" : "border-transparent hover:bg-muted/40"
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

                {/* Live Branch Summary */}
                <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Resumo da filial
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Unidades</span>
                    <span className="font-medium tabular-nums">{selected.totalUnits.toLocaleString("pt-BR")}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">SKUs com saldo</span>
                    <span className="font-medium tabular-nums">{selected.skusInStock}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Abaixo mínimo</span>
                    <span className={`font-semibold tabular-nums ${selected.lowItems.length > 0 ? "text-warning" : "text-emerald-600"}`}>
                      {selected.lowItems.length}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-border pt-2">
                    <span className="text-muted-foreground">Valor total</span>
                    <span className="font-semibold text-primary tabular-nums">{brl(selected.totalValue)}</span>
                  </div>
                </div>
              </aside>

              {/* Main Content */}
              <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
                {detailTab === "visao" && (
                  <>
                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="text-xs text-muted-foreground">Valor em estoque</div>
                        <div className="text-xl font-bold mt-1 tabular-nums">{brl(selected.totalValue)}</div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="text-xs text-muted-foreground">Itens críticos / baixos</div>
                        <div className={`text-xl font-bold mt-1 tabular-nums ${selected.lowItems.length > 0 ? "text-warning" : "text-emerald-600"}`}>
                          {selected.lowItems.length}
                        </div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="text-xs text-muted-foreground">Reposição estimada</div>
                        <div className="text-xl font-bold mt-1 tabular-nums">{brl(selected.replenishCost)}</div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                      <div className="text-sm font-semibold">Ações rápidas de movimentação</div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {ses.can("estoque.movimentar") && (
                          <Button variant="outline" className="justify-start h-auto py-3" onClick={() => setMoveOpen(true)}>
                            <ArrowLeftRight className="h-4 w-4 mr-2 text-primary shrink-0" />
                            <div className="text-left">
                              <div className="text-xs font-semibold">Movimentar</div>
                              <div className="text-[10px] text-muted-foreground">Entrada / saída</div>
                            </div>
                          </Button>
                        )}
                        <Button variant="outline" className="justify-start h-auto py-3" asChild>
                          <Link to="/transferencias">
                            <Warehouse className="h-4 w-4 mr-2 text-sky-500 shrink-0" />
                            <div className="text-left">
                              <div className="text-xs font-semibold">Transferir</div>
                              <div className="text-[10px] text-muted-foreground">Entre filiais</div>
                            </div>
                          </Link>
                        </Button>
                        <Button variant="outline" className="justify-start h-auto py-3" asChild>
                          <Link to="/inventarios">
                            <ClipboardCheck className="h-4 w-4 mr-2 text-emerald-500 shrink-0" />
                            <div className="text-left">
                              <div className="text-xs font-semibold">Inventário</div>
                              <div className="text-[10px] text-muted-foreground">Contagem física</div>
                            </div>
                          </Link>
                        </Button>
                        <Button variant="outline" className="justify-start h-auto py-3" asChild>
                          <Link to="/pedidos">
                            <ShoppingCart className="h-4 w-4 mr-2 text-amber-500 shrink-0" />
                            <div className="text-left">
                              <div className="text-xs font-semibold">Novo pedido</div>
                              <div className="text-[10px] text-muted-foreground">CD ou fornecedor</div>
                            </div>
                          </Link>
                        </Button>
                      </div>
                    </div>

                    {selected.lowItems.length > 0 && (
                      <div className="rounded-xl border border-warning/30 bg-warning/5 p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-semibold flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-warning" />
                            Principais itens em estoque baixo
                          </div>
                          <Button size="sm" variant="outline" onClick={() => setDetailTab("ressuprimento")}>
                            Ver todos ({selected.lowItems.length})
                          </Button>
                        </div>
                        <div className="divide-y divide-border/60">
                          {selected.lowItems.slice(0, 5).map((item) => (
                            <div key={item.materialId} className="py-2 flex items-center justify-between gap-3 text-sm">
                              <div className="min-w-0">
                                <div className="font-medium truncate">{item.name}</div>
                                <div className="text-xs text-muted-foreground font-mono">{item.code}</div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-xs font-semibold text-destructive tabular-nums">
                                  Saldo: {item.qty} / Mín: {item.min} {item.unit}
                                </div>
                                <div className="text-[11px] text-muted-foreground">Sugerido: +{item.suggest} {item.unit}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {detailTab === "estoque" && (
                  <div className="space-y-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="pl-9"
                        placeholder="Filtrar material por nome, código ou categoria..."
                        value={itemQuery}
                        onChange={(e) => setItemQuery(e.target.value)}
                      />
                    </div>
                    <div className="rounded-xl border border-border overflow-hidden bg-card">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide">
                          <tr>
                            <th className="text-left px-4 py-3 font-medium">Material</th>
                            <th className="text-right px-4 py-3 font-medium">Saldo</th>
                            <th className="text-right px-4 py-3 font-medium">Mínimo</th>
                            <th className="text-right px-4 py-3 font-medium">Valor</th>
                            <th className="text-right px-4 py-3 font-medium">Situação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {branchItems.slice(0, 150).map((row) => (
                            <tr key={row.m.id} className="hover:bg-muted/20">
                              <td className="px-4 py-3">
                                <div className="font-medium">{row.m.name}</div>
                                <div className="text-xs text-muted-foreground">{row.m.code} · {row.m.category}</div>
                              </td>
                              <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                {row.qty} {row.m.unit}
                              </td>
                              <td className="px-4 py-3 text-right text-muted-foreground tabular-nums">{row.m.min}</td>
                              <td className="px-4 py-3 text-right tabular-nums">{brl(row.value)}</td>
                              <td className="px-4 py-3 text-right">
                                {row.isLow ? (
                                  <Badge variant="outline" className="border-warning/50 bg-warning/10 text-warning">Baixo</Badge>
                                ) : (
                                  <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600">OK</Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {detailTab === "ressuprimento" && (
                  <div className="space-y-4">
                    {selected.lowItems.length > 0 && (
                      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold">Reposição automática em 1 clique</div>
                          <div className="text-xs text-muted-foreground">
                            Gera um pedido ao CD com os {selected.lowItems.length} itens abaixo do mínimo ({brl(selected.replenishCost)}).
                          </div>
                        </div>
                        <Button size="sm" disabled={creatingOrder} onClick={() => void generateReplenishOrder()}>
                          {creatingOrder ? (
                            <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Gerando...</>
                          ) : (
                            <><ShoppingCart className="h-4 w-4 mr-1.5" />Gerar Pedido de Reposição</>
                          )}
                        </Button>
                      </div>
                    )}
                    {selected.lowItems.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border p-10 text-center space-y-2">
                        <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                        <div className="text-sm font-semibold">Nenhum item abaixo do mínimo</div>
                        <p className="text-xs text-muted-foreground">Todos os materiais monitorados nesta filial estão dentro do nível ideal.</p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-border overflow-hidden bg-card">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide">
                            <tr>
                              <th className="text-left px-4 py-3 font-medium">Material</th>
                              <th className="text-right px-4 py-3 font-medium">Saldo</th>
                              <th className="text-right px-4 py-3 font-medium">Mínimo</th>
                              <th className="text-right px-4 py-3 font-medium">Sugerido</th>
                              <th className="text-right px-4 py-3 font-medium">Custo est.</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {selected.lowItems.map((item) => (
                              <tr key={item.materialId} className="hover:bg-muted/20">
                                <td className="px-4 py-3">
                                  <div className="font-medium">{item.name}</div>
                                  <div className="text-xs text-muted-foreground font-mono">{item.code}</div>
                                </td>
                                <td className="px-4 py-3 text-right font-semibold text-destructive tabular-nums">
                                  {item.qty} {item.unit}
                                </td>
                                <td className="px-4 py-3 text-right text-muted-foreground tabular-nums">{item.min}</td>
                                <td className="px-4 py-3 text-right font-semibold text-primary tabular-nums">
                                  +{item.suggest} {item.unit}
                                </td>
                                <td className="px-4 py-3 text-right tabular-nums">{brl(item.cost)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === "validades" && (
                  <div className="space-y-4">
                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3.5">
                        <div className="text-xs text-muted-foreground">Vence em até 30 dias</div>
                        <div className="text-xl font-bold text-destructive mt-1 tabular-nums">
                          {branchFefoLots.filter((l) => l.days <= 30).length} lote(s)
                        </div>
                      </div>
                      <div className="rounded-xl border border-warning/30 bg-warning/5 p-3.5">
                        <div className="text-xs text-muted-foreground">31 a 60 dias</div>
                        <div className="text-xl font-bold text-warning mt-1 tabular-nums">
                          {branchFefoLots.filter((l) => l.days > 30 && l.days <= 60).length} lote(s)
                        </div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-3.5">
                        <div className="text-xs text-muted-foreground">61 a 90 dias</div>
                        <div className="text-xl font-bold mt-1 tabular-nums">
                          {branchFefoLots.filter((l) => l.days > 60 && l.days <= 90).length} lote(s)
                        </div>
                      </div>
                    </div>
                    {branchFefoLots.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        Nenhum lote com controle de validade cadastrado nesta filial.
                      </div>
                    ) : (
                      <div className="rounded-xl border border-border overflow-hidden bg-card">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide">
                            <tr>
                              <th className="text-left px-4 py-3 font-medium">Material (FEFO)</th>
                              <th className="text-left px-4 py-3 font-medium">Lote</th>
                              <th className="text-right px-4 py-3 font-medium">Saldo</th>
                              <th className="text-right px-4 py-3 font-medium">Validade</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {branchFefoLots.map((lot) => (
                              <tr key={lot.id} className="hover:bg-muted/20">
                                <td className="px-4 py-3">
                                  <div className="font-medium">{lot.material.name}</div>
                                  <div className="text-xs text-muted-foreground font-mono">{lot.material.code}</div>
                                </td>
                                <td className="px-4 py-3 font-mono text-xs">{lot.lot}</td>
                                <td className="px-4 py-3 text-right font-semibold tabular-nums">{lot.qty} {lot.material.unit}</td>
                                <td className="px-4 py-3 text-right">
                                  <Badge
                                    variant="outline"
                                    className={
                                      lot.days <= 30
                                        ? "border-destructive/50 bg-destructive/10 text-destructive"
                                        : lot.days <= 60
                                          ? "border-warning/50 bg-warning/10 text-warning"
                                          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-600"
                                    }
                                  >
                                    {lot.expires.split("-").reverse().join("/")} ({lot.days <= 0 ? "Vencido" : `${lot.days}d`})
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === "abc" && (
                  <div className="space-y-4">
                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="rounded-xl border border-border bg-card p-3.5">
                        <div className="text-xs text-muted-foreground">Curva A (80% do valor)</div>
                        <div className="text-xl font-bold text-primary mt-1 tabular-nums">
                          {branchAbc.rows.filter((r) => r.curve === "A").length} itens
                        </div>
                      </div>
                      <div className="rounded-xl border border-warning/30 bg-warning/5 p-3.5">
                        <div className="text-xs text-muted-foreground">Itens parados (&ge; 60 dias)</div>
                        <div className="text-xl font-bold text-warning mt-1 tabular-nums">{branchAbc.idleCount} itens</div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-3.5">
                        <div className="text-xs text-muted-foreground">Capital parado</div>
                        <div className="text-xl font-bold mt-1 tabular-nums">{brl(branchAbc.idleValue)}</div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-border overflow-hidden bg-card">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide">
                          <tr>
                            <th className="text-left px-4 py-3 font-medium">Material</th>
                            <th className="text-center px-4 py-3 font-medium">Curva</th>
                            <th className="text-right px-4 py-3 font-medium">Saldo</th>
                            <th className="text-right px-4 py-3 font-medium">Valor</th>
                            <th className="text-right px-4 py-3 font-medium">Giro</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {branchAbc.rows.slice(0, 100).map((row) => (
                            <tr key={row.m.id} className="hover:bg-muted/20">
                              <td className="px-4 py-3">
                                <div className="font-medium">{row.m.name}</div>
                                <div className="text-xs text-muted-foreground font-mono">{row.m.code}</div>
                              </td>
                              <td className="px-4 py-3 text-center">
                                <Badge variant={row.curve === "A" ? "default" : "outline"}>Classe {row.curve}</Badge>
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums">{row.qty} {row.m.unit}</td>
                              <td className="px-4 py-3 text-right font-semibold tabular-nums">{brl(row.value)}</td>
                              <td className="px-4 py-3 text-right">
                                {row.idle ? (
                                  <Badge variant="outline" className="border-warning/50 bg-warning/10 text-warning">Parado</Badge>
                                ) : (
                                  <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600">Ativo</Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {detailTab === "movimentacoes" && (
                  <div className="space-y-3">
                    {branchMovements.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        Nenhuma movimentação registrada para esta filial ainda.
                      </div>
                    ) : (
                      <div className="rounded-xl border border-border divide-y divide-border bg-card">
                        {branchMovements.map((mov) => {
                          const mat = getMaterial(mov.materialId);
                          return (
                            <div key={mov.id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                              <div className="min-w-0">
                                <div className="font-medium truncate">{mat.name}</div>
                                <div className="text-xs text-muted-foreground truncate">
                                  {mov.reason} · {mov.user} · {mov.date}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <Badge variant="outline" className="capitalize">{mov.type}</Badge>
                                <div className="text-xs font-semibold mt-1 tabular-nums">
                                  {mov.qty} {mat.unit}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <Button variant="outline" onClick={() => setSelectedBranchId(null)}>Fechar</Button>
              <div className="flex items-center gap-2">
                <Button variant="outline" asChild>
                  <Link to="/pedidos">
                    <ShoppingCart className="h-4 w-4 mr-1.5" />
                    Gerar pedido
                  </Link>
                </Button>
                {ses.can("estoque.movimentar") && (
                  <Button onClick={() => setMoveOpen(true)}>
                    <ArrowLeftRight className="h-4 w-4 mr-1.5" />
                    Movimentar estoque
                  </Button>
                )}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      )}

      {moveOpen && <NewMovementWizard open onClose={() => setMoveOpen(false)} />}
      {nfeOpen && <NfeImportSheet open defaultBranchId={selected?.clinic.id} onClose={() => setNfeOpen(false)} />}
      {kitsOpen && <KitsSheet open defaultBranchId={selected?.clinic.id} onClose={() => setKitsOpen(false)} />}
      {epiOpen && <EpiDeliverySheet open defaultBranchId={selected?.clinic.id} onClose={() => setEpiOpen(false)} />}
    </AppShell>
  );
}
