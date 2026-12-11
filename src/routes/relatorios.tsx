import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { StockStat } from "@/components/stock-ui";
import { selectCls } from "@/components/erp-wizard";
import {
  useStock,
  useStockSession,
  clinics,
  materials,
  balanceOf,
  daysUntil,
  brl,
  getMaterial,
  getClinic,
} from "@/lib/stock-live";
import { useOrders, useSupplierRequests, statusLabels, supplierStatus } from "@/lib/procurement-live";
import {
  FileBarChart2,
  Boxes,
  BarChart3,
  AlertTriangle,
  CalendarClock,
  ArrowLeftRight,
  ClipboardCheck,
  PieChart,
  ShoppingCart,
  Search,
  SlidersHorizontal,
  Sparkles,
  Download,
  Printer,
  FileCode2,
  FileText,
  ChevronLeft,
  ChevronRight,
  Check,
  Wallet,
  TrendingDown,
  Building2,
} from "lucide-react";

export const Route = createFileRoute("/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios de Estoque | Grupo Sorrisos" },
      { name: "description", content: "Central inteligente de relatórios de estoque, curva ABC, validades FEFO, ressuprimento, movimentações e compras." },
    ],
  }),
  component: ReportsPage,
});

const HERO_BG_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='240' viewBox='0 0 640 240'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23020617'/%3E%3Cstop offset='55%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%23082f49'/%3E%3C/linearGradient%3E%3Cpattern id='grid' width='32' height='32' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 32 0 L 0 0 0 32' fill='none' stroke='rgba(148,163,184,0.10)' stroke-width='1'/%3E%3C/pattern%3E%3CradialGradient id='glow1' cx='82%25' cy='18%25' r='55%25'%3E%3Cstop offset='0%25' stop-color='rgba(56,189,248,0.28)'/%3E%3Cstop offset='100%25' stop-color='rgba(56,189,248,0)'/%3E%3C/radialGradient%3E%3CradialGradient id='glow2' cx='15%25' cy='90%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(16,185,129,0.22)'/%3E%3Cstop offset='100%25' stop-color='rgba(16,185,129,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='640' height='240' fill='url(%23g)'/%3E%3Crect width='640' height='240' fill='url(%23grid)'/%3E%3Crect width='640' height='240' fill='url(%23glow1)'/%3E%3Crect width='640' height='240' fill='url(%23glow2)'/%3E%3Cg stroke='rgba(255,255,255,0.07)' fill='none'%3E%3Ccircle cx='540' cy='48' r='76'/%3E%3Ccircle cx='540' cy='48' r='116'/%3E%3C/g%3E%3C/svg%3E")`;

const SHEET_CLASS =
  "w-full sm:max-w-[1060px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4";

type ReportId =
  | "posicao"
  | "abc"
  | "ruptura"
  | "validades"
  | "movimentacoes"
  | "inventarios"
  | "categorias"
  | "compras";

type ReportCategory = "Estoque" | "Financeiro" | "Qualidade" | "Operação";

interface ReportDef {
  id: ReportId;
  title: string;
  subtitle: string;
  category: ReportCategory;
  icon: typeof Boxes;
  accent: string;
  tags: string[];
}

const REPORTS: ReportDef[] = [
  {
    id: "posicao",
    title: "Posição de Estoque por Filial",
    subtitle: "Saldo consolidado, custo unitário, valor imobilizado e status mínimo/máximo por unidade.",
    category: "Estoque",
    icon: Boxes,
    accent: "bg-sky-500/10 text-sky-600 border-sky-500/20",
    tags: ["Saldos", "Valorização", "Filiais"],
  },
  {
    id: "abc",
    title: "Curva ABC & Giro de Estoque",
    subtitle: "Classificação A (80%), B (15%) e C (5%) por capital imobilizado + detecção de itens parados há ≥ 60 dias.",
    category: "Financeiro",
    icon: BarChart3,
    accent: "bg-violet-500/10 text-violet-600 border-violet-500/20",
    tags: ["Curva A/B/C", "Capital parado", "Giro"],
  },
  {
    id: "ruptura",
    title: "Ruptura & Ressuprimento",
    subtitle: "Materiais zerados ou abaixo do mínimo, sugestão automática de compra e custo estimado de reposição.",
    category: "Estoque",
    icon: AlertTriangle,
    accent: "bg-amber-500/10 text-amber-600 border-amber-500/20",
    tags: ["Abaixo do mínimo", "Zerados", "Reposição"],
  },
  {
    id: "validades",
    title: "Validades & Risco FEFO",
    subtitle: "Lotes vencidos ou a vencer em 30, 60 e 90 dias ordenados por prioridade FEFO e capital em risco.",
    category: "Qualidade",
    icon: CalendarClock,
    accent: "bg-rose-500/10 text-rose-600 border-rose-500/20",
    tags: ["FEFO", "Vencimentos", "Lotes"],
  },
  {
    id: "movimentacoes",
    title: "Movimentações & Auditoria",
    subtitle: "Extrato detalhado de entradas, saídas, transferências e ajustes por período, filial e responsável.",
    category: "Operação",
    icon: ArrowLeftRight,
    accent: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    tags: ["Entradas", "Saídas", "Transferências"],
  },
  {
    id: "inventarios",
    title: "Acuracidade de Inventários",
    subtitle: "Histórico de contagens físicas, divergências apuradas, status de aprovação e cobertura por filial.",
    category: "Qualidade",
    icon: ClipboardCheck,
    accent: "bg-teal-500/10 text-teal-600 border-teal-500/20",
    tags: ["Contagens", "Divergências", "Auditoria"],
  },
  {
    id: "categorias",
    title: "Valor & Consumo por Categoria",
    subtitle: "Distribuição financeira do estoque e volume de consumo agrupados por categoria de material.",
    category: "Financeiro",
    icon: PieChart,
    accent: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
    tags: ["Categorias", "Custo", "Ranking"],
  },
  {
    id: "compras",
    title: "Pedidos ao CD & Fornecedores",
    subtitle: "Acompanhamento de pedidos internos ao CD e cotações/pedidos de fornecedores por status e filial.",
    category: "Operação",
    icon: ShoppingCart,
    accent: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
    tags: ["Pedidos CD", "Fornecedores", "SLA"],
  },
];

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = "\uFEFF" + [headers.map(esc).join(";"), ...rows.map((r) => r.map(esc).join(";"))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildReportHtml(params: {
  title: string;
  subtitle: string;
  category: string;
  filterSummary: string;
  insight: string;
  kpis: { label: string; value: string }[];
  headers: string[];
  rows: string[][];
}) {
  const esc = (s: string) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const emittedAt = new Date().toLocaleString("pt-BR");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>${esc(params.title)} — Grupo Sorrisos</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Inter, system-ui, -apple-system, sans-serif; margin: 0; padding: 28px; color: #0f172a; background: #f8fafc; }
  .sheet { max-width: 1120px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(2,6,23,.08); border: 1px solid #e2e8f0; }
  .hero { background: linear-gradient(135deg, #020617 0%, #0f172a 55%, #082f49 100%); color: #fff; padding: 28px 32px; }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 600; background: rgba(56,189,248,.18); color: #bae6fd; border: 1px solid rgba(56,189,248,.35); }
  h1 { margin: 10px 0 4px; font-size: 22px; }
  .sub { margin: 0; font-size: 13px; color: #cbd5e1; }
  .meta { margin-top: 12px; font-size: 11px; color: #94a3b8; }
  .body { padding: 24px 32px 32px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 18px; }
  .kpi { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; background: #f8fafc; }
  .kpi-l { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #64748b; font-weight: 600; }
  .kpi-v { font-size: 18px; font-weight: 700; margin-top: 4px; color: #0f172a; }
  .insight { border: 1px solid #bae6fd; background: #f0f9ff; color: #0c4a6e; border-radius: 12px; padding: 12px 16px; font-size: 12px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; padding: 10px 12px; background: #f1f5f9; color: #475569; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; border-bottom: 1px solid #cbd5e1; }
  td { padding: 9px 12px; border-bottom: 1px solid #e2e8f0; }
  tr:nth-child(even) td { background: #f8fafc; }
  .foot { margin-top: 20px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
  @media print { body { padding: 0; background: #fff; } .sheet { box-shadow: none; border: none; border-radius: 0; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="hero">
      <span class="badge">${esc(params.category)}</span>
      <h1>${esc(params.title)}</h1>
      <p class="sub">${esc(params.subtitle)}</p>
      <div class="meta">Filtros: ${esc(params.filterSummary)} · Emitido em ${esc(emittedAt)} · ${params.rows.length} registro(s)</div>
    </div>
    <div class="body">
      <div class="kpis">
        ${params.kpis.map((k) => `<div class="kpi"><div class="kpi-l">${esc(k.label)}</div><div class="kpi-v">${esc(k.value)}</div></div>`).join("")}
      </div>
      <div class="insight"><strong>Análise automática:</strong> ${esc(params.insight)}</div>
      <table>
        <thead><tr>${params.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>
          ${params.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>
      <div class="foot"><span>Grupo Sorrisos — Gestão de Estoque & Compras</span><span>Total de registros: ${params.rows.length}</span></div>
    </div>
  </div>
</body>
</html>`;
}

function downloadHtml(filename: string, html: string) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportPdf(html: string) {
  const win = window.open("", "_blank", "width=1100,height=800");
  if (!win) {
    window.print();
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
}

function ReportsPage() {
  const st = useStock();
  const ses = useStockSession();
  const orders = useOrders();
  const supplierRequests = useSupplierRequests();

  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<"todos" | ReportCategory>("todos");
  const [activeReport, setActiveReport] = useState<ReportDef | null>(null);

  const visibleClinics = useMemo(() => clinics.filter((c) => ses.scope.includes(c.id)), [ses.scope, clinics.length]);

  const topKpis = useMemo(() => {
    let totalValue = 0;
    let lowCount = 0;
    for (const c of visibleClinics) {
      for (const m of materials) {
        const qty = balanceOf(st, m.id, c.id);
        totalValue += qty * m.cost;
        if (m.min > 0 && qty < m.min) lowCount++;
      }
    }
    const expiring30 = st.lots.filter((l) => ses.scope.includes(l.clinicId) && l.qty > 0 && daysUntil(l.expires) <= 30).length;
    return { totalValue, lowCount, expiring30, totalMovements: st.movements.length };
  }, [st, visibleClinics, ses.scope, materials.length]);

  const filteredReports = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REPORTS.filter((r) => {
      if (catFilter !== "todos" && r.category !== catFilter) return false;
      if (q && !`${r.title} ${r.subtitle} ${r.tags.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, catFilter]);

  return (
    <AppShell
      title="Central de Relatórios"
      subtitle="Inteligência de estoque, curva ABC, validades FEFO, ressuprimento e compras"
      primaryAction={null}
    >
      <div className="p-4 md:p-8 space-y-6">
        {/* KPIs Executivos */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <StockStat label="Capital em Estoque" value={brl(topKpis.totalValue)} icon={Wallet} tone="info" />
          <StockStat label="Itens Abaixo do Mínimo" value={topKpis.lowCount} icon={TrendingDown} tone={topKpis.lowCount > 0 ? "warning" : "success"} />
          <StockStat label="Lotes Vencendo (≤30d)" value={topKpis.expiring30} icon={CalendarClock} tone={topKpis.expiring30 > 0 ? "destructive" : "success"} />
          <StockStat label="Movimentações Registradas" value={topKpis.totalMovements} icon={ArrowLeftRight} />
        </div>

        {/* Filtros de catálogo de relatórios */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-56">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar relatório por nome, tema ou indicador..."
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["todos", "Estoque", "Financeiro", "Qualidade", "Operação"] as const).map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={catFilter === cat ? "default" : "outline"}
                onClick={() => setCatFilter(cat)}
              >
                {cat === "todos" ? "Todos" : cat}
              </Button>
            ))}
          </div>
        </div>

        {/* Grid de Cards de Relatórios */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {filteredReports.map((rep) => {
            const Icon = rep.icon;
            return (
              <Card
                key={rep.id}
                onClick={() => setActiveReport(rep)}
                className="group p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all hover:border-primary/50 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`h-11 w-11 rounded-xl border flex items-center justify-center ${rep.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="outline" className="text-[11px]">
                      {rep.category}
                    </Badge>
                  </div>
                  <div>
                    <h3 className="font-semibold text-base leading-snug group-hover:text-primary transition-colors">
                      {rep.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{rep.subtitle}</p>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-border/60">
                  <div className="flex flex-wrap gap-1.5">
                    {rep.tags.map((t) => (
                      <span key={t} className="rounded-md bg-muted/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {t}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs font-medium text-primary">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Configurar e gerar
                    </span>
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {filteredReports.length === 0 && (
          <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
            Nenhum relatório encontrado com os filtros aplicados.
          </div>
        )}
      </div>

      {activeReport && (
        <ReportBuilderSheet
          report={activeReport}
          visibleClinics={visibleClinics}
          orders={orders}
          supplierRequests={supplierRequests}
          onClose={() => setActiveReport(null)}
        />
      )}
    </AppShell>
  );
}

function ReportBuilderSheet({
  report,
  visibleClinics,
  orders,
  supplierRequests,
  onClose,
}: {
  report: ReportDef;
  visibleClinics: typeof clinics;
  orders: ReturnType<typeof useOrders>;
  supplierRequests: ReturnType<typeof useSupplierRequests>;
  onClose: () => void;
}) {
  const st = useStock();
  const [step, setStep] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Smart Filters
  const [branchId, setBranchId] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState(() => new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10));
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [abcClass, setAbcClass] = useState<"all" | "A" | "B" | "C" | "parados">("all");
  const [expiryWindow, setExpiryWindow] = useState<number>(90);
  const [moveType, setMoveType] = useState<string>("all");
  const [onlyCritical, setOnlyCritical] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(materials.map((m) => m.category).filter(Boolean))).sort(),
    [materials.length],
  );

  const targetClinics = useMemo(
    () => (branchId === "all" ? visibleClinics : visibleClinics.filter((c) => c.id === branchId)),
    [branchId, visibleClinics],
  );

  // Build live report dataset + KPIs + Insights
  const computed = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchMat = (m: (typeof materials)[number]) => {
      if (category !== "all" && m.category !== category) return false;
      if (q && !`${m.name} ${m.code} ${m.category}`.toLowerCase().includes(q)) return false;
      return true;
    };

    if (report.id === "posicao") {
      const rows: string[][] = [];
      let totalValue = 0;
      let totalUnits = 0;
      let critical = 0;
      for (const c of targetClinics) {
        for (const m of materials) {
          if (!matchMat(m)) continue;
          const qty = balanceOf(st, m.id, c.id);
          const isLow = m.min > 0 && qty < m.min;
          if (onlyCritical && !isLow) continue;
          if (qty === 0 && !isLow) continue;
          const val = qty * m.cost;
          totalValue += val;
          totalUnits += qty;
          if (isLow) critical++;
          rows.push([c.name, m.code, m.name, m.category, `${qty} ${m.unit}`, `${m.min}`, brl(m.cost), brl(val), isLow ? "Abaixo do mínimo" : "OK"]);
        }
      }
      return {
        headers: ["Filial", "Código", "Material", "Categoria", "Saldo", "Mínimo", "Custo Unit.", "Valor Total", "Status"],
        rows,
        kpis: [
          { label: "Linhas no relatório", value: String(rows.length) },
          { label: "Unidades em estoque", value: String(totalUnits) },
          { label: "Valor imobilizado", value: brl(totalValue) },
          { label: "Itens críticos", value: String(critical) },
        ],
        insight:
          critical > 0
            ? `Foram identificados ${critical} registros abaixo do estoque mínimo nas filiais selecionadas.`
            : "Todos os itens listados estão dentro dos parâmetros de estoque mínimo.",
      };
    }

    if (report.id === "abc") {
      const lastMoveByMat = new Map<string, string>();
      for (const mov of st.movements) {
        if (branchId !== "all" && mov.clinicId !== branchId && mov.toClinicId !== branchId) continue;
        const cur = lastMoveByMat.get(mov.materialId);
        if (!cur || mov.date > cur) lastMoveByMat.set(mov.materialId, mov.date);
      }
      const raw = materials
        .filter(matchMat)
        .map((m) => {
          const qty = targetClinics.reduce((s, c) => s + balanceOf(st, m.id, c.id), 0);
          const val = qty * m.cost;
          const last = lastMoveByMat.get(m.id);
          const idleDays = last ? Math.abs(daysUntil(last)) : 999;
          return { m, qty, val, idle: qty > 0 && idleDays >= 60, last: last ?? "Sem registro" };
        })
        .filter((r) => r.qty > 0)
        .sort((a, b) => b.val - a.val);

      const grand = raw.reduce((s, r) => s + r.val, 0) || 1;
      let acc = 0;
      const classified = raw.map((r) => {
        acc += r.val;
        const pct = (acc / grand) * 100;
        const curve: "A" | "B" | "C" = pct <= 80 ? "A" : pct <= 95 ? "B" : "C";
        return { ...r, curve, share: ((r.val / grand) * 100).toFixed(1) + "%" };
      });

      const filtered = classified.filter((r) => {
        if (abcClass === "parados") return r.idle;
        if (abcClass !== "all") return r.curve === abcClass;
        return true;
      });
      const idleVal = classified.filter((r) => r.idle).reduce((s, r) => s + r.val, 0);

      return {
        headers: ["Código", "Material", "Categoria", "Classe", "Saldo", "Valor Total", "% Capital", "Última Mov.", "Giro"],
        rows: filtered.map((r) => [r.m.code, r.m.name, r.m.category, `Classe ${r.curve}`, `${r.qty} ${r.m.unit}`, brl(r.val), r.share, r.last, r.idle ? "Parado (≥60d)" : "Ativo"]),
        kpis: [
          { label: "Itens Classe A", value: String(classified.filter((r) => r.curve === "A").length) },
          { label: "Capital Total", value: brl(grand) },
          { label: "Itens Parados (≥60d)", value: String(classified.filter((r) => r.idle).length) },
          { label: "Capital Parado", value: brl(idleVal) },
        ],
        insight: `A Classe A concentra 80% do capital em apenas ${classified.filter((r) => r.curve === "A").length} materiais. Há ${brl(idleVal)} em itens parados há mais de 60 dias.`,
      };
    }

    if (report.id === "ruptura") {
      const rows: string[][] = [];
      let totalCost = 0;
      let zeros = 0;
      for (const c of targetClinics) {
        for (const m of materials) {
          if (!matchMat(m) || m.min <= 0) continue;
          const qty = balanceOf(st, m.id, c.id);
          if (qty >= m.min) continue;
          if (onlyCritical && qty > 0) continue;
          const target = Math.max(m.max || m.min * 2, m.min);
          const suggest = Math.max(1, target - qty);
          const est = suggest * m.cost;
          totalCost += est;
          if (qty <= 0) zeros++;
          rows.push([c.name, m.code, m.name, `${qty} ${m.unit}`, `${m.min}`, `${suggest} ${m.unit}`, brl(est), qty <= 0 ? "ZERADO" : "BAIXO"]);
        }
      }
      return {
        headers: ["Filial", "Código", "Material", "Saldo Atual", "Mínimo", "Sugestão Compra", "Custo Estimado", "Urgência"],
        rows,
        kpis: [
          { label: "Itens para repor", value: String(rows.length) },
          { label: "Itens zerados", value: String(zeros) },
          { label: "Investimento estimado", value: brl(totalCost) },
          { label: "Filiais analisadas", value: String(targetClinics.length) },
        ],
        insight:
          rows.length > 0
            ? `Reposição total estimada em ${brl(totalCost)} (${zeros} itens completamente zerados). Você pode gerar o pedido em 1 clique em /meuestoque.`
            : "Nenhuma ruptura ou item abaixo do mínimo encontrado para este filtro.",
      };
    }

    if (report.id === "validades") {
      const clinicIds = new Set(targetClinics.map((c) => c.id));
      const lots = st.lots
        .filter((l) => clinicIds.has(l.clinicId) && l.qty > 0)
        .map((l) => ({ ...l, days: daysUntil(l.expires), m: getMaterial(l.materialId), c: getClinic(l.clinicId) }))
        .filter((l) => matchMat(l.m) && l.days <= expiryWindow)
        .sort((a, b) => a.days - b.days);

      const riskVal = lots.reduce((s, l) => s + l.qty * l.m.cost, 0);
      const expired = lots.filter((l) => l.days <= 0).length;

      return {
        headers: ["Filial", "Código", "Material", "Lote", "Quantidade", "Validade", "Prazo", "Valor em Risco"],
        rows: lots.map((l) => [
          l.c.name,
          l.m.code,
          l.m.name,
          l.lot,
          `${l.qty} ${l.m.unit}`,
          l.expires.split("-").reverse().join("/"),
          l.days <= 0 ? "VENCIDO" : `${l.days} dias`,
          brl(l.qty * l.m.cost),
        ]),
        kpis: [
          { label: "Lotes no alerta", value: String(lots.length) },
          { label: "Já vencidos", value: String(expired) },
          { label: "Vencem em ≤ 30d", value: String(lots.filter((l) => l.days > 0 && l.days <= 30).length) },
          { label: "Capital em risco", value: brl(riskVal) },
        ],
        insight:
          lots.length > 0
            ? `Priorize o consumo FEFO (First Expired, First Out) ou transferência entre filiais para evitar perda de ${brl(riskVal)}.`
            : `Nenhum lote vencendo nos próximos ${expiryWindow} dias.`,
      };
    }

    if (report.id === "movimentacoes") {
      const clinicIds = new Set(targetClinics.map((c) => c.id));
      const movs = st.movements.filter((mov) => {
        if (!clinicIds.has(mov.clinicId) && (!mov.toClinicId || !clinicIds.has(mov.toClinicId))) return false;
        if (moveType !== "all" && mov.type !== moveType) return false;
        if (dateFrom && mov.date < dateFrom) return false;
        if (dateTo && mov.date > dateTo) return false;
        const m = getMaterial(mov.materialId);
        return matchMat(m);
      });
      const totalVal = movs.reduce((s, mov) => s + mov.qty * getMaterial(mov.materialId).cost, 0);
      return {
        headers: ["Data", "Tipo", "Filial", "Material", "Quantidade", "Valor Est.", "Motivo / Obs."],
        rows: movs.map((mov) => {
          const m = getMaterial(mov.materialId);
          return [
            mov.date.split("-").reverse().join("/"),
            mov.type.toUpperCase(),
            getClinic(mov.clinicId).name,
            m.name,
            `${mov.qty} ${m.unit}`,
            brl(mov.qty * m.cost),
            mov.reason || "—",
          ];
        }),
        kpis: [
          { label: "Movimentações", value: String(movs.length) },
          { label: "Entradas", value: String(movs.filter((m) => m.type === "entrada").length) },
          { label: "Saídas", value: String(movs.filter((m) => m.type === "saida").length) },
          { label: "Volume financeiro", value: brl(totalVal) },
        ],
        insight: `Período de ${dateFrom.split("-").reverse().join("/")} a ${dateTo.split("-").reverse().join("/")} com ${movs.length} registros auditáveis.`,
      };
    }

    if (report.id === "inventarios") {
      const clinicIds = new Set(targetClinics.map((c) => c.id));
      const invs = st.inventories.filter((inv) => clinicIds.has(inv.branchId));
      const totalCounted = invs.reduce((s, i) => s + i.counted, 0);
      const totalDiffs = invs.reduce((s, i) => s + i.divergences, 0);
      const totalIn = invs.reduce((s, i) => s + i.valueIn, 0);
      const totalOut = invs.reduce((s, i) => s + i.valueOut, 0);
      return {
        headers: ["Data", "Número", "Filial", "Responsável", "Itens Contados", "Divergências", "Entradas (R$)", "Saídas (R$)", "Modo"],
        rows: invs.map((inv) => [
          inv.date.split("-").reverse().join("/"),
          inv.number,
          getClinic(inv.branchId).name,
          inv.user,
          String(inv.counted),
          String(inv.divergences),
          brl(inv.valueIn),
          brl(inv.valueOut),
          inv.blind ? "Cego" : "Visível",
        ]),
        kpis: [
          { label: "Inventários", value: String(invs.length) },
          { label: "Itens contados", value: String(totalCounted) },
          { label: "Divergências", value: String(totalDiffs) },
          { label: "Ajustes (entradas − saídas)", value: brl(totalIn - totalOut) },
        ],
        insight:
          totalDiffs > 0
            ? `Foram registradas ${totalDiffs} divergências em ${invs.length} contagens físicas, com impacto financeiro líquido de ${brl(totalIn - totalOut)}.`
            : `Nenhuma divergência registrada nas ${invs.length} contagens do período.`,
      };
    }

    if (report.id === "categorias") {
      const map = new Map<string, { skus: number; units: number; value: number }>();
      for (const m of materials) {
        if (!matchMat(m)) continue;
        const qty = targetClinics.reduce((s, c) => s + balanceOf(st, m.id, c.id), 0);
        const cur = map.get(m.category) ?? { skus: 0, units: 0, value: 0 };
        cur.skus++;
        cur.units += qty;
        cur.value += qty * m.cost;
        map.set(m.category, cur);
      }
      const list = Array.from(map.entries()).sort((a, b) => b[1].value - a[1].value);
      const grand = list.reduce((s, [, v]) => s + v.value, 0) || 1;
      return {
        headers: ["Categoria", "Materiais (SKUs)", "Unidades em Estoque", "Valor Imobilizado", "% do Total"],
        rows: list.map(([cat, v]) => [cat, String(v.skus), String(v.units), brl(v.value), `${((v.value / grand) * 100).toFixed(1)}%`]),
        kpis: [
          { label: "Categorias", value: String(list.length) },
          { label: "Maior categoria", value: list[0]?.[0] ?? "—" },
          { label: "Valor total", value: brl(grand) },
          { label: "Filiais", value: String(targetClinics.length) },
        ],
        insight: list[0] ? `A categoria "${list[0][0]}" lidera o capital imobilizado com ${brl(list[0][1].value)}.` : "Sem dados para o filtro.",
      };
    }

    // compras
    const clinicIds = new Set(targetClinics.map((c) => c.id));
    const cdRows = orders
      .filter((o) => clinicIds.has(o.branchId))
      .map((o) => ["Pedido CD", o.number, getClinic(o.branchId).name, o.desiredDate.split("-").reverse().join("/"), String(o.items.length), statusLabels[o.status] ?? o.status]);
    const supRows = supplierRequests
      .filter((r) => clinicIds.has(r.branchId))
      .map((r) => ["Fornecedor", r.number, getClinic(r.branchId).name, r.desiredDate.split("-").reverse().join("/"), String(r.items.length), supplierStatus[r.status] ?? r.status]);
    const all = [...cdRows, ...supRows];
    return {
      headers: ["Origem", "Número", "Filial", "Data Desejada", "Qtd. Itens", "Situação"],
      rows: all,
      kpis: [
        { label: "Total de pedidos", value: String(all.length) },
        { label: "Pedidos ao CD", value: String(cdRows.length) },
        { label: "Pedidos Fornecedores", value: String(supRows.length) },
        { label: "Filiais", value: String(targetClinics.length) },
      ],
      insight: `Consolidado de ${cdRows.length} pedidos internos ao CD e ${supRows.length} pedidos de fornecedores.`,
    };
  }, [report.id, targetClinics, branchId, category, search, dateFrom, dateTo, abcClass, expiryWindow, moveType, onlyCritical, st, orders, supplierRequests]);

  const steps = [
    { title: "Filtros inteligentes", desc: "Escopo, período e critérios", icon: SlidersHorizontal },
    { title: "Relatório & Análise", desc: `${computed.rows.length} registros apurados`, icon: FileBarChart2 },
  ] as const;

  const progressPct = Math.round(((step + 1) / steps.length) * 100);
  const Icon = report.icon;
  const filterSummary = [
    `Filial: ${branchId === "all" ? "Todas" : getClinic(branchId).name}`,
    report.id !== "inventarios" && report.id !== "compras" ? `Categoria: ${category === "all" ? "Todas" : category}` : null,
    report.id === "movimentacoes" ? `Período: ${dateFrom.split("-").reverse().join("/")} a ${dateTo.split("-").reverse().join("/")}` : null,
    report.id === "validades" ? `Janela: até ${expiryWindow} dias` : null,
    report.id === "abc" && abcClass !== "all" ? `Filtro ABC: ${abcClass}` : null,
    search.trim() ? `Busca: "${search.trim()}"` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const buildHtml = () =>
    buildReportHtml({
      title: report.title,
      subtitle: report.subtitle,
      category: report.category,
      filterSummary,
      insight: computed.insight,
      kpis: computed.kpis,
      headers: computed.headers,
      rows: computed.rows,
    });

  return (
    <>
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className={SHEET_CLASS}>
        {/* Dark Hero Header */}
        <div
          className="relative shrink-0 px-6 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-sm">
                <Icon className="h-3 w-3" />
                {report.category}
              </span>
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] text-white/90">
                {computed.rows.length} registro(s)
              </span>
            </div>
            <span className="text-xs font-medium text-slate-300">
              Etapa {step + 1} de {steps.length} · {progressPct}%
            </span>
          </div>

          <SheetTitle className="mt-2.5 text-xl font-semibold tracking-tight text-white">{report.title}</SheetTitle>
          <SheetDescription className="mt-1 text-xs leading-relaxed text-slate-300 max-w-2xl">
            {report.subtitle}
          </SheetDescription>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Body: Left Rail + Content */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          <aside className="shrink-0 max-h-[30dvh] md:max-h-none md:w-64 border-b md:border-b-0 md:border-r border-border bg-muted/25 p-4 md:p-5 overflow-auto">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3 hidden md:block">
              Etapas do relatório
            </div>
            <ol className="flex md:flex-col gap-2">
              {steps.map((s, idx) => {
                const SIcon = s.icon;
                const active = idx === step;
                const done = idx < step;
                return (
                  <li key={s.title} className="shrink-0 md:shrink">
                    <button
                      type="button"
                      onClick={() => setStep(idx)}
                      className={`w-full text-left flex items-start gap-3 rounded-xl px-3 py-2.5 transition-all border ${
                        active
                          ? "bg-background border-primary/40 shadow-sm"
                          : done
                            ? "bg-success/5 border-success/20 hover:bg-success/10"
                            : "bg-transparent border-transparent hover:bg-muted/60"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                          active ? "bg-primary text-primary-foreground" : done ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : <SIcon className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{idx + 1}. {s.title}</div>
                        <div className="text-[11px] text-muted-foreground hidden md:block mt-0.5 truncate">{s.desc}</div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 hidden md:block rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Filtros ativos</div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Filial</span>
                <span className="font-medium truncate">{branchId === "all" ? "Todas" : getClinic(branchId).name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Categoria</span>
                <span className="font-medium truncate">{category === "all" ? "Todas" : category}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Registros</span>
                <span className="font-semibold text-primary tabular-nums">{computed.rows.length}</span>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
              {step === 0 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold">Configure os filtros do relatório</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Ajuste o escopo desejado e clique em <strong>Gerar relatório completo</strong> para visualizar os indicadores e exportar.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                        Filial / Unidade
                      </Label>
                      <select className={selectCls} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                        <option value="all">Todas as filiais ({visibleClinics.length})</option>
                        {visibleClinics.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    {report.id !== "inventarios" && report.id !== "compras" && (
                      <div className="space-y-1.5">
                        <Label>Categoria de Material</Label>
                        <select className={selectCls} value={category} onChange={(e) => setCategory(e.target.value)}>
                          <option value="all">Todas as categorias</option>
                          {categories.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {report.id === "movimentacoes" && (
                      <>
                        <div className="space-y-1.5">
                          <Label>Data inicial</Label>
                          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Data final</Label>
                          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Tipo de movimentação</Label>
                          <select className={selectCls} value={moveType} onChange={(e) => setMoveType(e.target.value)}>
                            <option value="all">Todos os tipos</option>
                            <option value="entrada">Entradas</option>
                            <option value="saida">Saídas</option>
                            <option value="transferencia">Transferências</option>
                            <option value="ajuste">Ajustes</option>
                          </select>
                        </div>
                      </>
                    )}

                    {report.id === "abc" && (
                      <div className="space-y-1.5">
                        <Label>Filtrar por Classe / Giro</Label>
                        <select className={selectCls} value={abcClass} onChange={(e) => setAbcClass(e.target.value as typeof abcClass)}>
                          <option value="all">Todas as classes (A, B e C)</option>
                          <option value="A">Somente Classe A (80% do valor)</option>
                          <option value="B">Somente Classe B (15%)</option>
                          <option value="C">Somente Classe C (5%)</option>
                          <option value="parados">Somente itens parados (≥ 60 dias)</option>
                        </select>
                      </div>
                    )}

                    {report.id === "validades" && (
                      <div className="space-y-1.5">
                        <Label>Janela de vencimento</Label>
                        <select className={selectCls} value={expiryWindow} onChange={(e) => setExpiryWindow(Number(e.target.value))}>
                          <option value={30}>Vencidos ou vencendo em até 30 dias</option>
                          <option value={60}>Até 60 dias</option>
                          <option value={90}>Até 90 dias</option>
                          <option value={180}>Até 180 dias</option>
                          <option value={3650}>Todos os lotes cadastrados</option>
                        </select>
                      </div>
                    )}

                    {report.id !== "inventarios" && report.id !== "compras" && (
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>Busca rápida por material ou código</Label>
                        <div className="relative">
                          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Ex.: Luva, Resina, Anestésico..."
                            className="pl-9"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {(report.id === "posicao" || report.id === "ruptura") && (
                    <label className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/20 px-4 py-3 cursor-pointer text-sm">
                      <input
                        type="checkbox"
                        checked={onlyCritical}
                        onChange={(e) => setOnlyCritical(e.target.checked)}
                        className="h-4 w-4 rounded border-input accent-primary"
                      />
                      <span>
                        {report.id === "posicao"
                          ? "Exibir apenas itens abaixo do estoque mínimo"
                          : "Exibir apenas itens completamente zerados"}
                      </span>
                    </label>
                  )}

                  {/* Prévia inteligente */}
                  <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 flex items-start gap-3">
                    <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <div className="text-xs leading-relaxed">
                      <div className="font-semibold text-foreground mb-0.5">Prévia inteligente</div>
                      <div className="text-muted-foreground">{computed.insight}</div>
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {computed.kpis.map((k) => (
                      <div key={k.label} className="rounded-xl border border-border bg-card p-3.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{k.label}</div>
                        <div className="mt-1 text-lg font-bold tracking-tight tabular-nums truncate">{k.value}</div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 flex items-start gap-2.5 text-xs">
                    <Sparkles className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{computed.insight}</span>
                  </div>

                  {computed.rows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
                      Nenhum registro encontrado com os filtros aplicados. Volte à etapa 1 para ajustar os critérios.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border overflow-x-auto bg-card">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/50 text-[11px] text-muted-foreground uppercase tracking-wide">
                          <tr>
                            {computed.headers.map((h) => (
                              <th key={h} className="text-left px-3.5 py-2.5 font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {computed.rows.slice(0, 200).map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-muted/20">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-3.5 py-2.5 whitespace-nowrap">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {computed.rows.length > 200 && (
                        <div className="px-4 py-2.5 text-[11px] text-muted-foreground border-t border-border bg-muted/20">
                          Exibindo os primeiros 200 de {computed.rows.length} registros. Exporte em CSV para baixar o relatório completo.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <Button type="button" variant="outline" onClick={step === 0 ? onClose : () => setStep(0)}>
                {step === 0 ? (
                  "Fechar"
                ) : (
                  <>
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Ajustar filtros
                  </>
                )}
              </Button>

              {step === 0 ? (
                <Button type="button" onClick={() => setPreviewOpen(true)}>
                  <Sparkles className="h-4 w-4 mr-1.5" />
                  Gerar relatório completo ({computed.rows.length})
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
                    <FileBarChart2 className="h-4 w-4 mr-1.5" />
                    Abrir modal completo
                  </Button>
                  <Button type="button" variant="outline" onClick={() => exportPdf(buildHtml())}>
                    <Printer className="h-4 w-4 mr-1.5" />
                    PDF
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => downloadHtml(`relatorio-${report.id}-${new Date().toISOString().slice(0, 10)}.html`, buildHtml())}
                  >
                    <FileCode2 className="h-4 w-4 mr-1.5" />
                    HTML
                  </Button>
                  <Button
                    type="button"
                    disabled={computed.rows.length === 0}
                    onClick={() =>
                      downloadCsv(
                        `relatorio-${report.id}-${new Date().toISOString().slice(0, 10)}.csv`,
                        computed.headers,
                        computed.rows,
                      )
                    }
                  >
                    <Download className="h-4 w-4 mr-1.5" />
                    CSV
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>

    {/* Modal Central Completo do Relatório Gerado */}
    <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
      <DialogContent className="max-w-6xl w-[95vw] h-[92dvh] p-0 gap-0 flex flex-col overflow-hidden [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:top-4 [&>button]:right-4">
        {/* Topo Escuro com Imagem SVG */}
        <div
          className="relative shrink-0 px-7 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-sm">
                <Icon className="h-3 w-3" />
                {report.category}
              </span>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
                {computed.rows.length} registro(s) filtrados
              </span>
            </div>
            <span className="text-[11px] text-slate-300">
              Emitido em {new Date().toLocaleString("pt-BR")}
            </span>
          </div>

          <DialogTitle className="mt-2.5 text-2xl font-semibold tracking-tight text-white">
            {report.title}
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs leading-relaxed text-slate-300">
            {filterSummary}
          </DialogDescription>
        </div>

        {/* Corpo do Relatório */}
        <div className="flex-1 min-h-0 overflow-y-auto px-7 py-6 space-y-5 bg-background">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {computed.kpis.map((k) => (
              <div key={k.label} className="rounded-xl border border-border bg-card p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{k.label}</div>
                <div className="mt-1 text-xl font-bold tracking-tight tabular-nums truncate">{k.value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 flex items-start gap-3 text-sm">
            <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-xs uppercase tracking-wider text-primary mb-0.5">Análise Inteligente</div>
              <div className="text-foreground/90 text-xs leading-relaxed">{computed.insight}</div>
            </div>
          </div>

          {computed.rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
              Nenhum registro encontrado com os filtros selecionados.
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-x-auto bg-card">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-[11px] text-muted-foreground uppercase tracking-wide sticky top-0">
                  <tr>
                    {computed.headers.map((h) => (
                      <th key={h} className="text-left px-4 py-3 font-semibold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {computed.rows.slice(0, 300).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-muted/20">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-2.5 whitespace-nowrap">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {computed.rows.length > 300 && (
                <div className="px-4 py-2.5 text-[11px] text-muted-foreground border-t border-border bg-muted/20">
                  Exibindo os primeiros 300 de {computed.rows.length} registros. Use as opções abaixo para exportar o relatório completo.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rodapé com Exportações PDF, HTML e CSV */}
        <div className="shrink-0 border-t border-border bg-muted/25 px-7 py-4 flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="outline" onClick={() => setPreviewOpen(false)}>
            Voltar aos filtros
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => exportPdf(buildHtml())}>
              <FileText className="h-4 w-4 mr-1.5" />
              Exportar PDF
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => downloadHtml(`relatorio-${report.id}-${new Date().toISOString().slice(0, 10)}.html`, buildHtml())}
            >
              <FileCode2 className="h-4 w-4 mr-1.5" />
              Exportar HTML
            </Button>
            <Button
              type="button"
              disabled={computed.rows.length === 0}
              onClick={() =>
                downloadCsv(
                  `relatorio-${report.id}-${new Date().toISOString().slice(0, 10)}.csv`,
                  computed.headers,
                  computed.rows,
                )
              }
            >
              <Download className="h-4 w-4 mr-1.5" />
              Exportar CSV
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
