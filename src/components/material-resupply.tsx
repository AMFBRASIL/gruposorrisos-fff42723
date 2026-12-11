import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  FileCheck2,
  MapPin,
  RefreshCcw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { brl, clinics, stockInsights, useStock, useStockSession } from "@/lib/stock-live";
import { runResupply } from "@/lib/resupply";

type Channel = "pedido" | "compra";

const HERO_BG_SVG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23102033'/%3E%3Cstop offset='100%25' stop-color='%230d2b2a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='700' cy='30' r='160' fill='%2314b8a6' fill-opacity='0.10'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%233b82f6' fill-opacity='0.08'/%3E%3C/svg%3E")`;

const STEPS = [
  { title: "Destino e canal", desc: "Unidade e origem da reposição", icon: MapPin },
  { title: "Materiais", desc: "Revisar itens e quantidades", icon: Boxes },
  { title: "Revisão e envio", desc: "Confirmar pedido ou compra", icon: FileCheck2 },
] as const;

export function MaterialResupplyWizard({ branchId, onClose }: { branchId?: string; onClose: () => void }) {
  useStock();
  const session = useStockSession();
  const scope = branchId ? [branchId] : session.scope;

  const groups = useMemo(
    () =>
      clinics
        .filter((clinic) => scope.includes(clinic.id))
        .flatMap((clinic) =>
          (["pedido", "compra"] as Channel[]).map((channel) => {
            const items = stockInsights([clinic.id]).filter((row) => row.channel === channel && row.replenish > 0);
            return items.length ? { clinic, channel, items } : null;
          }),
        )
        .filter((group): group is NonNullable<typeof group> => group !== null),
    [scope],
  );

  const [key, setKey] = useState(groups[0] ? `${groups[0].clinic.id}:${groups[0].channel}` : "");
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [qtyOverrides, setQtyOverrides] = useState<Record<string, number>>({});

  const selected = groups.find((group) => `${group.clinic.id}:${group.channel}` === key) ?? groups[0];
  const activeKey = selected ? `${selected.clinic.id}:${selected.channel}` : "";

  useEffect(() => {
    setExcluded({});
    setQtyOverrides({});
    setSearch("");
  }, [activeKey]);

  const allowed = selected
    ? session.can(selected.channel === "pedido" ? "pedidos.criar" : "compras.gerenciar", selected.clinic.id)
    : false;

  const activeItems = useMemo(() => {
    if (!selected) return [];
    return selected.items
      .filter((row) => !excluded[row.materialId])
      .map((row) => {
        const qty = Math.max(1, Math.round(qtyOverrides[row.materialId] ?? row.replenish));
        return { ...row, qty };
      });
  }, [selected, excluded, qtyOverrides]);

  const filteredItems = useMemo(() => {
    if (!selected) return [];
    const term = search.trim().toLowerCase();
    if (!term) return selected.items;
    return selected.items.filter(
      (row) =>
        row.material.name.toLowerCase().includes(term) ||
        row.material.code.toLowerCase().includes(term) ||
        row.material.category.toLowerCase().includes(term),
    );
  }, [selected, search]);

  const totalUnits = activeItems.reduce((sum, row) => sum + row.qty, 0);
  const totalValue = activeItems.reduce((sum, row) => sum + row.qty * row.material.cost, 0);
  const totalAllItems = groups.reduce((sum, g) => sum + g.items.length, 0);
  const totalAllValue = groups.reduce(
    (sum, g) => sum + g.items.reduce((s, r) => s + r.replenish * r.material.cost, 0),
    0,
  );
  const hasCustomizations = Object.keys(qtyOverrides).length > 0 || Object.values(excluded).some(Boolean);

  const canAdvance =
    !saving &&
    Boolean(selected) &&
    (step === 0 ? true : step === 1 ? activeItems.length > 0 : allowed && activeItems.length > 0);

  const progress = Math.round(((step + 1) / STEPS.length) * 100);

  const finish = () => {
    if (!selected || saving || activeItems.length === 0 || !allowed) return;
    setSaving(true);
    void runResupply(
      selected.clinic.id,
      selected.channel,
      activeItems.map((row) => ({ materialId: row.materialId, qty: row.qty })),
    ).then((error) => {
      setSaving(false);
      if (error) return toast.error(error);
      toast.success(
        selected.channel === "compra"
          ? "Requisição de ressuprimento criada com sucesso."
          : "Pedido de ressuprimento enviado ao CD com sucesso.",
      );
      onClose();
    });
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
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
              <Badge className="bg-teal-500/20 text-teal-200 border border-teal-400/30 hover:bg-teal-500/20">
                <Sparkles className="h-3 w-3 mr-1" />
                Ressuprimento Inteligente
              </Badge>
              {groups.length > 0 ? (
                <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/30 hover:bg-amber-500/20">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  {totalAllItems} {totalAllItems === 1 ? "item abaixo do mínimo" : "itens abaixo do mínimo"}
                </Badge>
              ) : (
                <Badge className="bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 hover:bg-emerald-500/20">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Estoque equilibrado
                </Badge>
              )}
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </span>
          </div>

          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Repor até o estoque máximo
            </SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">
              Sugestão automática quando o saldo disponível somado ao que já está a caminho fica abaixo do mínimo.
            </SheetDescription>
          </div>

          {/* Progress bar */}
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Two-column Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Navigation Rail */}
          <aside className="w-full md:w-[270px] shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <nav className="space-y-1.5">
              {STEPS.map((s, idx) => {
                const Icon = s.icon;
                const isActive = idx === step;
                const isDone = idx < step;
                const disabled = idx > 0 && !selected;
                return (
                  <button
                    key={s.title}
                    type="button"
                    disabled={disabled}
                    onClick={() => !disabled && setStep(idx)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition-all flex items-start gap-3 border ${
                      isActive
                        ? "bg-background border-primary/40 shadow-sm text-foreground"
                        : isDone
                          ? "bg-background/60 border-transparent hover:border-border text-foreground"
                          : "border-transparent text-muted-foreground hover:bg-background/40 disabled:opacity-40 disabled:cursor-not-allowed"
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

            {/* Live Selection Summary Card */}
            {selected && (
              <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                    Resumo da reposição
                  </span>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                    {selected.channel === "compra" ? "Compra" : "CD"}
                  </Badge>
                </div>
                <div className="space-y-1.5 text-muted-foreground">
                  <div className="flex justify-between gap-2">
                    <span>Unidade</span>
                    <span className="font-medium text-foreground truncate max-w-[140px]">{selected.clinic.name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Itens selecionados</span>
                    <span className="font-medium text-foreground">
                      {activeItems.length} / {selected.items.length}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Volume total</span>
                    <span className="font-medium text-foreground">+{totalUnits} un</span>
                  </div>
                  <div className="pt-1.5 border-t border-border flex justify-between gap-2">
                    <span className="font-medium text-foreground">Valor estimado</span>
                    <span className="font-bold text-primary">{brl(totalValue)}</span>
                  </div>
                </div>
              </div>
            )}
          </aside>

          {/* Right Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {step === 0 && (
              <div className="space-y-5">
                {groups.length === 0 ? (
                  <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-8 text-center space-y-3">
                    <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">Nenhum material abaixo do mínimo</h3>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      O saldo atual nas unidades visíveis, somado aos itens que já estão a caminho, atende à política de
                      estoque configurada.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Top KPIs */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl border border-border bg-card p-3.5">
                        <div className="text-xs text-muted-foreground">Lotes de reposição</div>
                        <div className="text-xl font-bold mt-1">{groups.length}</div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-3.5">
                        <div className="text-xs text-muted-foreground">Itens em alerta</div>
                        <div className="text-xl font-bold mt-1 text-amber-600">{totalAllItems}</div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-3.5">
                        <div className="text-xs text-muted-foreground">Investimento total sugerido</div>
                        <div className="text-xl font-bold mt-1">{brl(totalAllValue)}</div>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        Selecione a unidade e o canal de reposição
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Cada lote agrupa os itens abaixo do mínimo por unidade e canal (pedido ao CD ou compra direta).
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {groups.map((group) => {
                        const groupKey = `${group.clinic.id}:${group.channel}`;
                        const isSelected = activeKey === groupKey;
                        const groupValue = group.items.reduce((sum, r) => sum + r.replenish * r.material.cost, 0);
                        const ruptures = group.items.filter((r) => r.available <= 0).length;
                        const Icon = group.channel === "compra" ? ShoppingBag : Truck;

                        return (
                          <button
                            key={groupKey}
                            type="button"
                            onClick={() => setKey(groupKey)}
                            className={`text-left rounded-xl border p-4 transition-all ${
                              isSelected
                                ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                                : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                                    isSelected
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-foreground truncate">
                                    {group.clinic.name}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {group.channel === "compra"
                                      ? "Compra com fornecedor"
                                      : "Pedido ao Centro de Distribuição"}
                                  </div>
                                </div>
                              </div>
                              {isSelected && (
                                <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                                  <Check className="h-3 w-3" />
                                </div>
                              )}
                            </div>

                            <div className="mt-3 pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-1.5">
                                <Badge variant="secondary" className="text-[11px]">
                                  {group.items.length} {group.items.length === 1 ? "material" : "materiais"}
                                </Badge>
                                {ruptures > 0 && (
                                  <Badge variant="destructive" className="text-[11px]">
                                    {ruptures} em ruptura
                                  </Badge>
                                )}
                              </div>
                              <span className="font-semibold text-foreground">{brl(groupValue)}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {step === 1 && selected && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Materiais sugeridos — {selected.clinic.name}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Desmarque itens que não deseja repor agora ou ajuste a quantidade sugerida.
                    </p>
                  </div>
                  {hasCustomizations && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setExcluded({});
                        setQtyOverrides({});
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                      Restaurar sugestões
                    </Button>
                  )}
                </div>

                {/* Search bar */}
                <div className="relative">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrar por nome, código ou categoria..."
                    className="pl-9"
                  />
                </div>

                {/* Items list */}
                <div className="space-y-2.5">
                  {filteredItems.map((row) => {
                    const checked = !excluded[row.materialId];
                    const qty = qtyOverrides[row.materialId] ?? row.replenish;
                    const isRupture = row.available <= 0;
                    const pct =
                      row.material.max > 0
                        ? Math.min(100, Math.round(((row.available + row.incoming) / row.material.max) * 100))
                        : 0;

                    return (
                      <div
                        key={row.materialId}
                        className={`rounded-xl border p-3.5 transition-all ${
                          checked ? "border-border bg-card" : "border-border/50 bg-muted/20 opacity-60"
                        }`}
                      >
                        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(v) =>
                                setExcluded((prev) => ({ ...prev, [row.materialId]: !Boolean(v) }))
                              }
                              className="mt-1"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-foreground truncate">
                                  {row.material.name}
                                </span>
                                <Badge variant="outline" className="text-[10px] font-mono">
                                  {row.material.code}
                                </Badge>
                                {isRupture && (
                                  <Badge variant="destructive" className="text-[10px]">
                                    Ruptura
                                  </Badge>
                                )}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                <span>
                                  Disponível: <strong className="text-foreground">{row.available}</strong>
                                </span>
                                <span>
                                  A caminho: <strong className="text-foreground">{row.incoming}</strong>
                                </span>
                                <span>
                                  Mín: <strong className="text-foreground">{row.material.min}</strong>
                                </span>
                                <span>
                                  Máx: <strong className="text-foreground">{row.material.max}</strong>
                                </span>
                              </div>

                              <div className="mt-2 h-1.5 w-full max-w-[260px] rounded-full bg-muted overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${isRupture ? "bg-destructive" : "bg-amber-500"}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0 self-center">
                            <div className="text-right">
                              <div className="text-[11px] text-muted-foreground">Repor ({row.material.unit})</div>
                              <Input
                                type="number"
                                min={1}
                                disabled={!checked}
                                value={qty}
                                onChange={(e) => {
                                  const next = Math.max(1, Number(e.target.value) || 1);
                                  setQtyOverrides((prev) => ({ ...prev, [row.materialId]: next }));
                                }}
                                className="w-24 h-8 text-right font-semibold mt-0.5"
                              />
                            </div>
                            <div className="text-right min-w-[82px]">
                              <div className="text-[11px] text-muted-foreground">Subtotal</div>
                              <div className="text-sm font-semibold text-foreground mt-1">
                                {brl(qty * row.material.cost)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {filteredItems.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                      Nenhum material encontrado para "{search}".
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 2 && selected && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Revisão final do ressuprimento</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Confira os dados abaixo antes de{" "}
                    {selected.channel === "compra"
                      ? "gerar a requisição de compra."
                      : "enviar o pedido ao Centro de Distribuição."}
                  </p>
                </div>

                {!allowed && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex items-start gap-3 text-sm text-destructive">
                    <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Permissão insuficiente</div>
                      <p className="text-xs mt-0.5 opacity-90">
                        Seu perfil não tem permissão para{" "}
                        {selected.channel === "compra" ? "abrir requisições de compra" : "criar pedidos ao CD"} na
                        unidade {selected.clinic.name}.
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Unidade</div>
                    <div className="text-sm font-semibold mt-1 truncate">{selected.clinic.name}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Canal</div>
                    <div className="text-sm font-semibold mt-1">
                      {selected.channel === "compra" ? "Compra direta" : "Pedido ao CD"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Materiais / Volume</div>
                    <div className="text-sm font-semibold mt-1">
                      {activeItems.length} itens · +{totalUnits} un
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Valor estimado</div>
                    <div className="text-sm font-bold text-primary mt-1">{brl(totalValue)}</div>
                  </div>
                </div>

                <div className="rounded-xl border border-border overflow-hidden">
                  <div className="bg-muted/40 px-4 py-2.5 border-b border-border text-xs font-semibold text-muted-foreground flex justify-between">
                    <span>Itens incluídos na reposição</span>
                    <span>{activeItems.length} {activeItems.length === 1 ? "item" : "itens"}</span>
                  </div>
                  <div className="divide-y divide-border max-h-[300px] overflow-y-auto">
                    {activeItems.map((row) => (
                      <div key={row.materialId} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <div className="font-medium text-foreground truncate">{row.material.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {row.material.code} · {brl(row.material.cost)} / {row.material.unit}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-semibold text-foreground">
                            +{row.qty} {row.material.unit}
                          </div>
                          <div className="text-xs text-muted-foreground">{brl(row.qty * row.material.cost)}</div>
                        </div>
                      </div>
                    ))}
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
              <Button type="button" onClick={finish} disabled={!canAdvance}>
                <RefreshCcw className={`h-4 w-4 mr-1.5 ${saving ? "animate-spin" : ""}`} />
                {saving
                  ? "Gerando..."
                  : selected?.channel === "compra"
                    ? "Gerar requisição de compra"
                    : "Enviar pedido ao CD"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
