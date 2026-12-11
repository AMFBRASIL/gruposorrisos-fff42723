import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  Building2,
  Check,
  FileCheck2,
  MapPin,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  brl,
  clinics,
  distributionId,
  getMaterial,
  materials,
  useStock,
  useStockSession,
} from "@/lib/stock-live";
import { createRequisition } from "@/lib/procurement-live";
import { SupplierRegistrationWizard } from "./supplier-registration-wizard";

const HERO_BG_SVG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23111c33'/%3E%3Cstop offset='100%25' stop-color='%2314263d'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='710' cy='30' r='160' fill='%2338bdf8' fill-opacity='0.10'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%2314b8a6' fill-opacity='0.08'/%3E%3C/svg%3E")`;

const STEPS = [
  { title: "Destino", desc: "Unidade que receberá a compra", icon: MapPin },
  { title: "Itens da compra", desc: "Selecione materiais e quantidades", icon: Boxes },
  { title: "Revisão e envio", desc: "Conferência antes de criar", icon: FileCheck2 },
] as const;

type DraftLine = { materialId: string; qty: number };

export function PurchaseCreationWizard({
  kind,
  onClose,
}: {
  kind: "requisition" | "supplier";
  onClose: () => void;
}) {
  useStock();
  const session = useStockSession();

  const visibleBranches = useMemo(() => {
    const scoped = clinics.filter((c) => session.scope.includes(c.id));
    return scoped.length > 0 ? scoped : clinics;
  }, [session.scope]);

  const defaultBranchId = useMemo(() => {
    const cd = distributionId();
    if (visibleBranches.some((c) => c.id === cd)) return cd;
    return visibleBranches[0]?.id ?? cd;
  }, [visibleBranches]);

  const [step, setStep] = useState(0);
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [lines, setLines] = useState<DraftLine[]>(() =>
    materials[0] ? [{ materialId: materials[0].id, qty: 50 }] : [],
  );
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  if (kind === "supplier") {
    return <SupplierRegistrationWizard onClose={onClose} />;
  }

  const selectedBranch = visibleBranches.find((c) => c.id === branchId) ?? visibleBranches[0];

  const filteredCatalog = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = term
      ? materials.filter(
          (m) =>
            m.name.toLowerCase().includes(term) ||
            m.code.toLowerCase().includes(term) ||
            m.category.toLowerCase().includes(term),
        )
      : materials;
    return list.slice(0, 40);
  }, [search]);

  const validLines = lines.filter((l) => l.materialId && Number.isFinite(l.qty) && l.qty > 0);
  const totalUnits = validLines.reduce((sum, l) => sum + l.qty, 0);
  const totalValue = validLines.reduce((sum, l) => sum + l.qty * getMaterial(l.materialId).cost, 0);
  const progress = Math.round(((step + 1) / STEPS.length) * 100);

  const canAdvance =
    !saving &&
    (step === 0 ? Boolean(branchId) : validLines.length > 0);

  const addMaterialLine = (materialId: string) => {
    setLines((prev) => {
      const exists = prev.find((l) => l.materialId === materialId);
      if (exists) {
        return prev.map((l) => (l.materialId === materialId ? { ...l, qty: l.qty + 10 } : l));
      }
      return [...prev, { materialId, qty: 20 }];
    });
  };

  const updateLineQty = (materialId: string, qty: number) => {
    setLines((prev) =>
      prev.map((l) => (l.materialId === materialId ? { ...l, qty: Math.max(1, Math.round(qty) || 1) } : l)),
    );
  };

  const removeLine = (materialId: string) => {
    setLines((prev) => prev.filter((l) => l.materialId !== materialId));
  };

  const finish = () => {
    if (saving || !branchId || validLines.length === 0) return;
    setSaving(true);
    void Promise.resolve(createRequisition(branchId, validLines)).then((error) => {
      setSaving(false);
      if (error) return toast.error(error);
      toast.success("Requisição de compra criada com sucesso.");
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
              <Badge className="bg-sky-500/20 text-sky-200 border border-sky-400/30 hover:bg-sky-500/20">
                <Sparkles className="h-3 w-3 mr-1" />
                Compras e Suprimentos
              </Badge>
              <Badge className="bg-white/10 text-slate-200 border border-white/15 hover:bg-white/10">
                <ShoppingCart className="h-3 w-3 mr-1" />
                {validLines.length} {validLines.length === 1 ? "item" : "itens"} · {brl(totalValue)}
              </Badge>
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </span>
          </div>

          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Nova Requisição de Compra
            </SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">
              Selecione a unidade de destino, monte a lista de materiais e encaminhe para cotação com fornecedores.
            </SheetDescription>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-teal-400 transition-all duration-300"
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
                const disabled = idx === 2 && validLines.length === 0;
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

            {/* Live Summary Card */}
            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5 text-xs">
              <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                Resumo da requisição
              </div>
              <div className="space-y-1.5 text-muted-foreground">
                <div className="flex justify-between gap-2">
                  <span>Destino</span>
                  <span className="font-medium text-foreground truncate max-w-[140px]">
                    {selectedBranch?.name ?? "Centro de Distribuição"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Materiais</span>
                  <span className="font-medium text-foreground">{validLines.length}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Volume total</span>
                  <span className="font-medium text-foreground">{totalUnits} un</span>
                </div>
                <div className="pt-1.5 border-t border-border flex justify-between gap-2">
                  <span className="font-medium text-foreground">Valor estimado</span>
                  <span className="font-bold text-primary">{brl(totalValue)}</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Unidade de destino</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Escolha a unidade que receberá os materiais desta requisição de compra.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {visibleBranches.map((branch) => {
                    const isSelected = branch.id === branchId;
                    const isCd = branch.id === distributionId();
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => setBranchId(branch.id)}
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
                              <Building2 className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-foreground truncate">{branch.name}</div>
                              <div className="text-xs text-muted-foreground truncate">
                                {isCd ? "Central de compras e distribuição" : branch.city || "Unidade clínica"}
                              </div>
                            </div>
                          </div>
                          {isSelected && (
                            <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                              <Check className="h-3 w-3" />
                            </div>
                          )}
                        </div>
                        {isCd && (
                          <div className="mt-3 pt-2.5 border-t border-border/60">
                            <Badge variant="secondary" className="text-[11px]">
                              Recomendado para compras centralizadas
                            </Badge>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                {/* Selected items */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Itens na requisição ({validLines.length})
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      Total estimado: <strong className="text-foreground">{brl(totalValue)}</strong>
                    </span>
                  </div>

                  {lines.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                      Nenhum item adicionado ainda. Use o catálogo abaixo para incluir materiais.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {lines.map((line) => {
                        const mat = getMaterial(line.materialId);
                        return (
                          <div
                            key={line.materialId}
                            className="rounded-xl border border-border bg-card px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-foreground truncate">{mat.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {mat.code} · {brl(mat.cost)} / {mat.unit}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <Input
                                type="number"
                                min={1}
                                value={line.qty}
                                onChange={(e) => updateLineQty(line.materialId, Number(e.target.value))}
                                className="w-24 h-8 text-right font-semibold"
                              />
                              <span className="text-xs text-muted-foreground w-8">{mat.unit}</span>
                              <span className="text-sm font-semibold text-foreground min-w-[78px] text-right">
                                {brl(line.qty * mat.cost)}
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => removeLine(line.materialId)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Catalog Picker */}
                <div className="space-y-3 pt-2 border-t border-border">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Adicionar do catálogo</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Busque por nome, código ou categoria e clique para adicionar à requisição.
                    </p>
                  </div>

                  <div className="relative">
                    <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar material por nome, código ou categoria..."
                      className="pl-9"
                    />
                  </div>

                  <div className="rounded-xl border border-border divide-y divide-border max-h-[260px] overflow-y-auto">
                    {filteredCatalog.map((m) => {
                      const inCart = lines.find((l) => l.materialId === m.id);
                      return (
                        <div
                          key={m.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">{m.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {m.code} · {m.category} · {brl(m.cost)}/{m.unit}
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={inCart ? "secondary" : "outline"}
                            onClick={() => addMaterialLine(m.id)}
                          >
                            <Plus className="h-3.5 w-3.5 mr-1" />
                            {inCart ? `+10 (${inCart.qty})` : "Adicionar"}
                          </Button>
                        </div>
                      );
                    })}
                    {filteredCatalog.length === 0 && (
                      <div className="p-5 text-center text-xs text-muted-foreground">
                        Nenhum material encontrado para "{search}".
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Revisão da requisição</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Confira os itens e o destino antes de registrar a requisição para cotação.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Destino</div>
                    <div className="text-sm font-semibold mt-1 truncate">
                      {selectedBranch?.name ?? "Centro de Distribuição"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Materiais</div>
                    <div className="text-sm font-semibold mt-1">{validLines.length} itens</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Volume total</div>
                    <div className="text-sm font-semibold mt-1">{totalUnits} un</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Valor estimado</div>
                    <div className="text-sm font-bold text-primary mt-1">{brl(totalValue)}</div>
                  </div>
                </div>

                <div className="rounded-xl border border-border overflow-hidden">
                  <div className="bg-muted/40 px-4 py-2.5 border-b border-border text-xs font-semibold text-muted-foreground flex justify-between">
                    <span>Itens da requisição</span>
                    <span>
                      {validLines.length} {validLines.length === 1 ? "item" : "itens"}
                    </span>
                  </div>
                  <div className="divide-y divide-border max-h-[300px] overflow-y-auto">
                    {validLines.map((line) => {
                      const mat = getMaterial(line.materialId);
                      return (
                        <div key={line.materialId} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div className="min-w-0">
                            <div className="font-medium text-foreground truncate">{mat.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {mat.code} · {brl(mat.cost)} / {mat.unit}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-semibold text-foreground">
                              {line.qty} {mat.unit}
                            </div>
                            <div className="text-xs text-muted-foreground">{brl(line.qty * mat.cost)}</div>
                          </div>
                        </div>
                      );
                    })}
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
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={saving}
              >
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
                <ShoppingCart className="h-4 w-4 mr-1.5" />
                {saving ? "Criando..." : "Criar requisição de compra"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
