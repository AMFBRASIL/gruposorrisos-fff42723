import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StockStat, ChartCard, tooltipStyle, axisProps } from "@/components/stock-ui";
import { NewInventoryWizard, getInventoryDrafts, upsertInventoryDraft, type InventoryDraft } from "@/components/stock-wizards";
import { buildInventoryDraftCounts, type LegacyInventoryRow } from "@/lib/inventory-import";
import { tryUploadStorageFile } from "@/lib/storage";
import { useStock, getClinic, brl, daysUntil, clinics, materials, useStockSession } from "@/lib/stock-live";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { Plus, ClipboardCheck, Target, TrendingDown, TrendingUp, CalendarClock, Building2, FileDown, Loader2 } from "lucide-react";

export const Route = createFileRoute("/inventarios")({
  head: () => ({ meta: [
    { title: "Inventários | Grupo Sorrisos" },
    { name: "description", content: "Inventário completo ou cíclico por filial, com contagem cega e conciliação automática." },
    { property: "og:title", content: "Inventários | Grupo Sorrisos" },
    { property: "og:description", content: "Inventário por filial com ajuste de diferenças." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: InvPage,
});

function InvPage() {
  const st = useStock(); const ses = useStockSession();
  const [open, setOpen] = useState(false);
  const [activeDraft, setActiveDraft] = useState<InventoryDraft | null>(null);
  const [overdueOpen, setOverdueOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importBranchId, setImportBranchId] = useState("");
  const [importing, setImporting] = useState(false);
  const [draftTick, setDraftTick] = useState(0);
  const allowedBranches = clinics.filter((c) => ses.visible.includes(c.id) && ses.can("inventario.realizar", c.id));
  void draftTick;
  const drafts = getInventoryDrafts().filter((d) => ses.scope.includes(d.branchId));
  const list = st.inventories.filter(i => ses.scope.includes(i.branchId)).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
  const counted = list.reduce((a, i) => a + i.counted, 0);
  const divs = list.reduce((a, i) => a + i.divergences, 0);
  const accuracy = counted ? Math.round(((counted - divs) / counted) * 100) : 100;
  const chart = list.slice().reverse().map(i => ({ name: i.number, Sobras: Math.round(i.valueIn), Faltas: Math.round(i.valueOut) }));
  const overdue = clinics.filter(c => ses.visible.includes(c.id) && !list.some(i => i.branchId === c.id && daysUntil(i.date) > -30));

  async function importLegacyDraft() {
    if (!importBranchId) return toast.error("Selecione a filial do inventário");
    if (!ses.can("inventario.realizar", importBranchId)) return toast.error("Sem permissão de inventário nesta filial");
    if (!materials.length) return toast.error("Cadastro de materiais ainda não carregou");
    setImporting(true);
    try {
      const response = await fetch("/imports/inventario-legado.json");
      if (!response.ok) throw new Error("Arquivo de inventário legado não encontrado");
      const rows = (await response.json()) as LegacyInventoryRow[];
      if (!Array.isArray(rows) || !rows.length) throw new Error("JSON de inventário inválido");
      const { counts, report } = buildInventoryDraftCounts(rows, materials);
      if (!report.filled) throw new Error("Nenhuma contagem casou com materiais do cadastro");
      const draft: InventoryDraft = {
        id: crypto.randomUUID(),
        branchId: importBranchId,
        scope: "Completo",
        blind: true,
        counts,
        step: 2,
        savedAt: new Date().toISOString(),
      };
      upsertInventoryDraft(draft);
      const payload = new Blob([JSON.stringify(rows)], { type: "application/json" });
      const archived = await tryUploadStorageFile("inventario", payload, `inventario-legado-${importBranchId}.json`);
      setDraftTick((n) => n + 1);
      setImportOpen(false);
      setActiveDraft(draft);
      setOpen(true);
      toast.success(
        `Rascunho criado · ${report.filled} contagens importadas (estoque não alterado)`,
      );
      if (archived) toast.message(`JSON arquivado no storage (${archived.provider}).`);
      if (report.conflicts.length || report.unmatched.length || report.ambiguousMaterials.length) {
        toast.message(
          `Revisar: ${report.conflicts.length} conflito(s), ${report.unmatched.length} código(s) sem material, ${report.ambiguousMaterials.length} ambíguo(s)`,
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao importar inventário");
    } finally {
      setImporting(false);
    }
  }

  return (
    <AppShell
      title="Inventários"
      subtitle="Contagem completa ou cíclica com conciliação automática"
      primaryAction={
        <div className="flex items-center gap-2">
          {overdue.length > 0 && (
            <Button size="sm" variant="outline" onClick={() => setOverdueOpen(true)}>
              <CalendarClock className="h-4 w-4 mr-1.5 text-warning" />
              Sem inventário ({overdue.length})
            </Button>
          )}
          {ses.can("inventario.realizar") && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setImportBranchId(allowedBranches[0]?.id ?? "");
                  setImportOpen(true);
                }}
              >
                <FileDown className="h-4 w-4 mr-1" />
                Importar legado
              </Button>
              <Button size="sm" onClick={() => { setActiveDraft(null); setOpen(true); }}>
                <Plus className="h-4 w-4 mr-1" />Novo Inventário
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="p-4 md:p-8 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StockStat label="Inventários realizados" value={list.length} icon={ClipboardCheck} hint={`${counted} itens contados`} />
          <StockStat label="Acurácia de estoque" value={`${accuracy}%`} icon={Target} tone="success" hint="itens sem divergência" />
          <StockStat label="Sobras ajustadas" value={brl(list.reduce((a, i) => a + i.valueIn, 0))} icon={TrendingUp} tone="info" />
          <StockStat label="Faltas ajustadas" value={brl(list.reduce((a, i) => a + i.valueOut, 0))} icon={TrendingDown} tone="destructive" />
        </div>
        <ChartCard title="Impacto financeiro por inventário" desc="Valor de sobras e faltas ajustadas">
          <ResponsiveContainer><BarChart data={chart}><CartesianGrid vertical={false} stroke="var(--border)" /><XAxis dataKey="name" {...axisProps} /><YAxis {...axisProps} width={50} /><Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)" }} formatter={(v: number) => brl(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="Sobras" fill="var(--success)" radius={[6, 6, 0, 0]} /><Bar dataKey="Faltas" fill="var(--destructive)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
        </ChartCard>
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide"><tr>{["Número", "Filial", "Escopo", "Itens", "Divergências", "Sobras", "Faltas", "Responsável", "Data"].map(h => <th key={h} className="text-left font-medium px-4 py-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">
              {drafts.map((d) => {
                const count = Object.values(d.counts).filter((v) => v !== "").length;
                return (
                  <tr
                    key={d.id}
                    className="bg-warning/5 hover:bg-warning/10 cursor-pointer transition-colors"
                    onClick={() => { setActiveDraft(d); setOpen(true); }}
                  >
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="border-warning/50 bg-warning/15 text-warning font-semibold">
                        Rascunho
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium">{getClinic(d.branchId).name}</td>
                    <td className="px-4 py-3"><Badge variant="outline">{d.scope}{d.blind ? " · cega" : ""}</Badge></td>
                    <td className="px-4 py-3 font-medium">{count}</td>
                    <td className="px-4 py-3 text-muted-foreground">—</td>
                    <td className="px-4 py-3 text-muted-foreground">—</td>
                    <td className="px-4 py-3 text-muted-foreground">—</td>
                    <td className="px-4 py-3 text-muted-foreground">{ses.user.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(d.savedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </td>
                  </tr>
                );
              })}
              {list.length === 0 && drafts.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">Nenhum inventário ainda.</td></tr>}
              {list.map(i => <tr key={i.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 font-mono text-xs font-semibold">{i.number}</td><td className="px-4 py-3 font-medium">{getClinic(i.branchId).name}</td>
                <td className="px-4 py-3"><Badge variant="outline">{i.scope}{i.blind ? " · cega" : ""}</Badge></td><td className="px-4 py-3">{i.counted}</td>
                <td className="px-4 py-3">{i.divergences}</td><td className="px-4 py-3 text-success">{brl(i.valueIn)}</td><td className="px-4 py-3 text-destructive">{brl(i.valueOut)}</td>
                <td className="px-4 py-3">{i.user}</td><td className="px-4 py-3 text-muted-foreground">{i.date.split("-").reverse().join("/")}</td>
              </tr>)}
            </tbody>
          </table>
        </Card>
      </div>
      {open && <NewInventoryWizard key={activeDraft?.id ?? "new"} open initialDraft={activeDraft} onClose={() => { setOpen(false); setActiveDraft(null); }} />}
      <Sheet open={overdueOpen} onOpenChange={setOverdueOpen}>
        <SheetContent side="right" className="w-full sm:max-w-lg flex flex-col p-0">
          <SheetHeader className="p-6 border-b border-border">
            <SheetTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-warning" />
              Filiais sem inventário ({overdue.length})
            </SheetTitle>
            <SheetDescription>
              Unidades que não realizaram inventário nos últimos 30 dias.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-6 space-y-2.5">
            {overdue.map((c) => {
              const last = st.inventories.find((i) => i.branchId === c.id);
              return (
                <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 shrink-0 rounded-md bg-muted flex items-center justify-center text-muted-foreground">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{c.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {last ? `Último inventário em ${last.date.split("-").reverse().join("/")}` : "Nenhum inventário realizado"}
                      </div>
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-warning border-warning/40 bg-warning/10">
                    Pendente
                  </Badge>
                </div>
              );
            })}
          </div>
          <div className="p-4 border-t border-border flex justify-end">
            <Button variant="outline" onClick={() => setOverdueOpen(false)}>Fechar</Button>
          </div>
        </SheetContent>
      </Sheet>
      <Sheet open={importOpen} onOpenChange={(next) => !importing && setImportOpen(next)}>
        <SheetContent side="right" className="w-full sm:max-w-lg flex flex-col p-0">
          <SheetHeader className="p-6 border-b border-border">
            <SheetTitle className="flex items-center gap-2">
              <FileDown className="h-5 w-5 text-primary" />
              Importar inventário legado
            </SheetTitle>
            <SheetDescription>
              Cria apenas um rascunho para conferência. Não altera saldo até você concluir o inventário.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-950 dark:text-amber-100">
              Contagens com conflito no JSON ficam em branco para revisão manual. Itens sem quantidade contada também não são preenchidos.
            </div>
            <div className="space-y-2">
              <Label htmlFor="import-branch">Filial da contagem</Label>
              <select
                id="import-branch"
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={importBranchId}
                onChange={(e) => setImportBranchId(e.target.value)}
                disabled={importing}
              >
                <option value="">Selecione…</option>
                {allowedBranches.map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </select>
            </div>
            <p className="text-xs text-muted-foreground">
              Fonte: <span className="font-mono">/imports/inventario-legado.json</span> · casa pelo código do material.
            </p>
          </div>
          <div className="p-4 border-t border-border flex justify-end gap-2">
            <Button variant="outline" disabled={importing} onClick={() => setImportOpen(false)}>Cancelar</Button>
            <Button disabled={importing || !importBranchId} onClick={() => void importLegacyDraft()}>
              {importing ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileDown className="h-4 w-4 mr-1.5" />}
              Criar rascunho
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}
