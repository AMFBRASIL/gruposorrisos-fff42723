import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CurrencyInput } from "@/components/ui/currency-input";
import { usePurchasing } from "@/lib/purchasing";
import {
  useStock,
  useAdvancedStock,
  useStockSession,
  materials,
  categories,
  categoryItems,
  manufacturerItems,
  addManufacturer,
  clinics,
  getMaterial,
  getClinic,
  brl,
  daysUntil,
  transferLabels,
  addMaterial,
  updateMaterial,
  deleteMaterial,
} from "@/lib/stock-live";
import { abcClassification, demand } from "@/lib/stock-intelligence";
import type { Material } from "@/lib/stock";
import {
  Package,
  Pencil,
  ShieldCheck,
  Boxes,
  MapPin,
  CalendarClock,
  ArrowLeftRight,
  Warehouse,
  ClipboardList,
  Loader2,
  Plus,
  Tag,
  Info,
  Sparkles,
  Check,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Stethoscope,
  Trash2,
  Wrench,
  Scissors,
  Briefcase,
  FileText,
  Shapes,
} from "lucide-react";

const catIcons: Record<string, typeof Package> = {
  "Materiais odontológicos": Stethoscope,
  Descartáveis: Trash2,
  Equipamentos: Wrench,
  Instrumentais: Scissors,
  Limpeza: Sparkles,
  Escritório: Briefcase,
  EPIs: ShieldCheck,
  Administrativos: FileText,
  Outros: Shapes,
};

const HERO_BG_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='240' viewBox='0 0 640 240'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23020617'/%3E%3Cstop offset='55%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%23082f49'/%3E%3C/linearGradient%3E%3Cpattern id='grid' width='32' height='32' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 32 0 L 0 0 0 32' fill='none' stroke='rgba(148,163,184,0.10)' stroke-width='1'/%3E%3C/pattern%3E%3CradialGradient id='glow1' cx='82%25' cy='18%25' r='55%25'%3E%3Cstop offset='0%25' stop-color='rgba(56,189,248,0.28)'/%3E%3Cstop offset='100%25' stop-color='rgba(56,189,248,0)'/%3E%3C/radialGradient%3E%3CradialGradient id='glow2' cx='15%25' cy='90%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(16,185,129,0.20)'/%3E%3Cstop offset='100%25' stop-color='rgba(16,185,129,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='640' height='240' fill='url(%23g)'/%3E%3Crect width='640' height='240' fill='url(%23grid)'/%3E%3Crect width='640' height='240' fill='url(%23glow1)'/%3E%3Crect width='640' height='240' fill='url(%23glow2)'/%3E%3Cg stroke='rgba(255,255,255,0.07)' fill='none'%3E%3Ccircle cx='540' cy='48' r='76'/%3E%3Ccircle cx='540' cy='48' r='116'/%3E%3C/g%3E%3C/svg%3E")`;

const DETAIL_SHEET_CLASS =
  "w-full sm:max-w-[720px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4";

const FORM_SHEET_CLASS =
  "w-full sm:max-w-[920px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4";

const UNITS = ["un", "cx", "pct", "fr", "kit", "par", "rolo", "l"];

const dateOf = (value?: string) => {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
};

const situationOf = (qty: number, min: number) =>
  qty === 0
    ? { label: "Sem estoque", className: "bg-destructive/15 text-red-200 border-red-400/30" }
    : qty < min
      ? { label: "Abaixo do mínimo", className: "bg-amber-500/20 text-amber-200 border-amber-400/30" }
      : { label: "Normal", className: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30" };

export function MaterialFormSheet({
  open,
  onClose,
  material,
}: {
  open: boolean;
  onClose: () => void;
  material?: Material;
}) {
  const { sup } = usePurchasing();
  const manufacturers = useMemo(
    () => [...new Set([...manufacturerItems.map((m) => m.name), ...materials.flatMap((m) => [m.manufacturer || m.brand]).filter(Boolean)])],
    [materials.length, manufacturerItems.length],
  );
  const brands = useMemo(
    () => [...new Set(materials.map((m) => m.brand).filter(Boolean))],
    [materials.length],
  );
  const [mfgOpen, setMfgOpen] = useState(false);
  const [mfgForm, setMfgForm] = useState({ name: "", tradeName: "", cnpj: "", email: "", phone: "" });
  const [mfgSaving, setMfgSaving] = useState(false);
  const [brandOpen, setBrandOpen] = useState(false);
  const [brandDraft, setBrandDraft] = useState("");
  const [customBrands, setCustomBrands] = useState<string[]>([]);
  const allBrands = useMemo(() => [...new Set([...brands, ...customBrands])], [brands, customBrands]);

  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    name: material?.name ?? "",
    code: material?.code ?? `MAT-${String(materials.length + 1).padStart(4, "0")}`,
    sku: material?.sku ?? "",
    barcode: material?.barcode ?? "",
    approvalCertificate: material?.approvalCertificate ?? "",
    supplierId: material?.supplierId ?? "",
    manufacturer: material?.manufacturer ?? "",
    description: material?.description ?? "",
    brand: material?.brand ?? "",
    category: material?.category ?? categories[0] ?? "",
    unit: material?.unit ?? "un",
    cost: material?.cost ?? 0,
    min: material?.min ?? 10,
    max: material?.max ?? 50,
    lotControl: material?.lotControl ?? true,
  });
  const [initial, setInitial] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((prev) => ({ ...prev, [k]: v }));
  const unitOptions = f.unit && !UNITS.includes(f.unit) ? [f.unit, ...UNITS] : UNITS;

  const selectedCat = categoryItems.find((c) => c.name === f.category);
  const caRequired = Boolean(selectedCat?.requiresCa || f.category === "EPIs");

  const steps = [
    { title: "Categoria", desc: "Classificação no catálogo", icon: Tag },
    { title: "Identificação", desc: "Nome, códigos, marca e custo", icon: Package },
    { title: "Política de Estoque", desc: material ? "Mínimo, máximo e lote" : "Mín/máx, lote e saldo inicial", icon: Boxes },
    { title: "Revisão", desc: material ? "Confirme as alterações" : "Confirme o cadastro", icon: FileCheck2 },
  ] as const;

  const stepValid = (idx: number) => {
    if (idx === 0) return f.category.trim().length > 0;
    if (idx === 1) return f.name.trim().length > 1 && f.code.trim().length > 0 && (!caRequired || f.approvalCertificate.trim().length > 0);
    if (idx === 2) return f.min >= 0 && f.max >= f.min;
    return true;
  };

  const canNext = stepValid(step);
  const canSubmit = stepValid(0) && stepValid(1) && stepValid(2);
  const progressPct = Math.round(((step + 1) / steps.length) * 100);
  const totalInitial = Object.values(initial).reduce((sum, n) => sum + (n > 0 ? n : 0), 0);

  function goNext() {
    if (!canNext) {
      if (step === 1 && caRequired && !f.approvalCertificate.trim()) {
        toast.error(`Informe o Certificado de Aprovação (CA) para a categoria ${f.category}.`);
      } else if (step === 2 && f.max < f.min) {
        toast.error("O estoque máximo deve ser maior ou igual ao mínimo.");
      } else {
        toast.error("Preencha os campos obrigatórios desta etapa.");
      }
      return;
    }
    setStep((s) => Math.min(steps.length - 1, s + 1));
  }

  async function handleSubmit() {
    if (!canSubmit) {
      toast.error("Verifique os campos obrigatórios antes de salvar.");
      return;
    }
    setSaving(true);
    const err = material
      ? await updateMaterial(material.id, f)
      : await addMaterial(
          f,
          Object.entries(initial)
            .filter(([, qty]) => qty > 0)
            .map(([clinicId, qty]) => ({ clinicId, qty })),
        );
    setSaving(false);
    if (err) {
      toast.error(err);
      return;
    }
    toast.success(material ? "Material atualizado com sucesso." : "Material cadastrado com sucesso.");
    onClose();
  }

  return (
    <>
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className={FORM_SHEET_CLASS}>
        {/* Dark top hero banner with progress */}
        <div
          className="relative shrink-0 px-6 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-sm">
              <Package className="h-3 w-3" />
              {material ? `Editando ${material.code}` : "Catálogo de Estoque"}
            </div>
            <span className="text-xs font-medium text-slate-300">
              Etapa {step + 1} de {steps.length} · {progressPct}%
            </span>
          </div>

          <SheetTitle className="mt-2.5 text-xl font-semibold tracking-tight text-white">
            {material ? "Editar Material" : "Novo Material"}
          </SheetTitle>
          <SheetDescription className="mt-1 text-xs leading-relaxed text-slate-300 max-w-xl">
            {steps[step].title} — {steps[step].desc}
          </SheetDescription>

          {/* Progress bar */}
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Body: left steps rail + right content */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          {/* Left steps rail */}
          <aside className="shrink-0 md:w-64 border-b md:border-b-0 md:border-r border-border bg-muted/25 p-4 md:p-5 overflow-x-auto md:overflow-y-auto">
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

            {/* Quick summary card in rail */}
            <div className="mt-5 hidden md:block rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumo atual
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Categoria</span>
                <span className="font-medium truncate">{f.category || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Código</span>
                <span className="font-mono font-medium">{f.code || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Custo</span>
                <span className="font-medium">{brl(f.cost)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Mín / Máx</span>
                <span className="font-medium">
                  {f.min} / {f.max} {f.unit}
                </span>
              </div>
            </div>
          </aside>

          {/* Right step content */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {step === 0 && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-semibold">Selecione a categoria do material</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Categorias cadastradas em Estoque → Categorias de Materiais.
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {(categoryItems.length ? categoryItems : categories.map((c, i) => ({ id: String(i), name: c, requiresCa: c === "EPIs" }))).map((cat) => {
                      const Icon = catIcons[cat.name] ?? (cat.requiresCa ? ShieldCheck : Shapes);
                      const selected = f.category === cat.name;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => set("category", cat.name)}
                          className={`text-left rounded-xl border p-4 transition-all flex items-start gap-3 ${
                            selected
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                              : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                          }`}
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                              selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold truncate">{cat.name}</div>
                            <div className="mt-1 flex items-center gap-1.5">
                              {cat.requiresCa ? (
                                <Badge variant="outline" className="text-[10px] bg-warning/10 text-warning border-warning/30">
                                  Exige CA
                                </Badge>
                              ) : (
                                <span className="text-[11px] text-muted-foreground">Classificação padrão</span>
                              )}
                            </div>
                          </div>
                          {selected && <Check className="h-4 w-4 text-primary shrink-0 mt-1" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold">Identificação, fornecimento e custo</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Preencha os dados principais para identificar o item em todas as unidades.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label htmlFor="mat-name">
                        Nome do material <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="mat-name"
                        autoFocus
                        required
                        value={f.name}
                        onChange={(e) => set("name", e.target.value)}
                        placeholder="Ex.: Resina composta A2 4g"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mat-code">
                        Código do material <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="mat-code"
                        required
                        value={f.code}
                        onChange={(e) => set("code", e.target.value)}
                        className="font-mono"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mat-barcode">Código de barras</Label>
                      <Input
                        id="mat-barcode"
                        value={f.barcode}
                        onChange={(e) => set("barcode", e.target.value)}
                        placeholder="Ex.: 7891234567890"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mat-sku">SKU</Label>
                      <Input id="mat-sku" value={f.sku} onChange={(e) => set("sku", e.target.value)} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mat-ca">
                        Certificado de Aprovação (CA) {caRequired && <span className="text-destructive">*</span>}
                      </Label>
                      <Input
                        id="mat-ca"
                        required={caRequired}
                        value={f.approvalCertificate}
                        onChange={(e) => set("approvalCertificate", e.target.value)}
                        placeholder="Ex.: CA-12345"
                      />
                      {caRequired && (
                        <p className="text-[11px] text-warning flex items-center gap-1">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Obrigatório para {f.category}.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mat-supplier">Fornecedor padrão</Label>
                      <select
                        id="mat-supplier"
                        value={f.supplierId}
                        onChange={(e) => set("supplierId", e.target.value)}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="">Selecione um fornecedor</option>
                        {sup.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mat-cost">Custo unitário (R$)</Label>
                      <CurrencyInput
                        id="mat-cost"
                        value={f.cost}
                        onValueChange={(value) => set("cost", value === "" ? 0 : value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mat-manufacturer">Fabricante</Label>
                      <div className="flex items-center gap-1.5">
                        <Input
                          id="mat-manufacturer"
                          list="mat-manufacturers-list"
                          value={f.manufacturer}
                          onChange={(e) => set("manufacturer", e.target.value)}
                          placeholder="Selecione ou informe"
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-10 w-10 shrink-0"
                          title="Cadastrar novo fabricante"
                          aria-label="Cadastrar novo fabricante"
                          onClick={() => {
                            setMfgForm({ name: f.manufacturer.trim(), tradeName: "", cnpj: "", email: "", phone: "" });
                            setMfgOpen(true);
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      <datalist id="mat-manufacturers-list">
                        {manufacturers.map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mat-brand">Marca</Label>
                      <div className="flex items-center gap-1.5">
                        <Input
                          id="mat-brand"
                          list="mat-brands-list"
                          value={f.brand}
                          onChange={(e) => set("brand", e.target.value)}
                          placeholder="Selecione ou informe"
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-10 w-10 shrink-0"
                          title="Cadastrar nova marca"
                          aria-label="Cadastrar nova marca"
                          onClick={() => {
                            setBrandDraft(f.brand.trim());
                            setBrandOpen(true);
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      <datalist id="mat-brands-list">
                        {allBrands.map((b) => (
                          <option key={b} value={b} />
                        ))}
                      </datalist>
                    </div>

                    <div className="sm:col-span-2 space-y-1.5">
                      <Label>Unidade de medida</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {unitOptions.map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => set("unit", u)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                              f.unit === u
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background hover:bg-muted"
                            }`}
                          >
                            {u}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sm:col-span-2 space-y-1.5">
                      <Label htmlFor="mat-desc">Descrição</Label>
                      <Textarea
                        id="mat-desc"
                        rows={2}
                        value={f.description}
                        onChange={(e) => set("description", e.target.value)}
                        placeholder="Especificações técnicas ou observações do item..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold">Política de estoque e reposição</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Defina os níveis mínimo e máximo por filial e se o item controla lote/validade.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="mat-min">Estoque mínimo (por filial)</Label>
                      <Input
                        id="mat-min"
                        type="number"
                        min={0}
                        value={f.min}
                        onChange={(e) => set("min", Math.max(0, Number(e.target.value)))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mat-max">Estoque máximo (por filial)</Label>
                      <Input
                        id="mat-max"
                        type="number"
                        min={0}
                        value={f.max}
                        onChange={(e) => set("max", Math.max(0, Number(e.target.value)))}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/25 p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium">Controle de lote e validade</div>
                      <div className="text-xs text-muted-foreground">
                        Rastreia lotes ativos e alertas de vencimento nas unidades.
                      </div>
                    </div>
                    <Switch checked={f.lotControl} onCheckedChange={(v) => set("lotControl", v)} />
                  </div>

                  {!material && (
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center justify-between">
                        <Label>Saldo inicial por filial (opcional)</Label>
                        <span className="text-xs text-muted-foreground">
                          Total inicial: <strong className="text-foreground">{totalInitial} {f.unit}</strong>
                        </span>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        {clinics.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-xl border border-border bg-card p-3 flex items-center gap-2.5"
                          >
                            <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-medium truncate">{c.name}</div>
                              <div className="text-[11px] text-muted-foreground truncate">{c.city}</div>
                            </div>
                            <Input
                              type="number"
                              min={0}
                              placeholder="0"
                              className="h-8 w-20 text-right"
                              value={initial[c.id] ?? ""}
                              onChange={(e) => setInitial({ ...initial, [c.id]: Number(e.target.value) })}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold">Revisão final</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Confira todas as informações antes de {material ? "salvar as alterações" : "cadastrar o material"}.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    {[
                      ["Material", f.name || "—", 1],
                      ["Categoria", f.category || "—", 0],
                      ["Código / SKU", `${f.code} · ${f.sku || "—"}`, 1],
                      ["Código de barras", f.barcode || "—", 1],
                      ["Certificado (CA)", f.approvalCertificate || "—", 1],
                      ["Fornecedor", sup.find((s) => s.id === f.supplierId)?.name || material?.supplier || "—", 1],
                      ["Fabricante / Marca", `${f.manufacturer || "—"} · ${f.brand || "—"}`, 1],
                      ["Custo unitário", brl(f.cost), 1],
                      ["Mín / Máx por filial", `${f.min} / ${f.max} ${f.unit}`, 2],
                      ["Controle de lote", f.lotControl ? "Ativado" : "Desativado", 2],
                      ...(!material ? [["Saldo inicial total", `${totalInitial} ${f.unit}`, 2] as const] : []),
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

                  {f.description && (
                    <div className="rounded-xl border border-border bg-muted/25 p-3.5">
                      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Descrição</div>
                      <p className="mt-1 text-sm">{f.description}</p>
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
                <Button type="button" onClick={handleSubmit} disabled={saving || !canSubmit}>
                  {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                  {material ? "Salvar alterações" : "Cadastrar material"}
                </Button>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>

    <Sheet open={mfgOpen} onOpenChange={(v) => { if (!v && !mfgSaving) setMfgOpen(false); }}>
      <SheetContent side="right" className="w-full sm:max-w-[600px] p-0 flex flex-col gap-0 overflow-hidden z-[60]">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <SheetTitle className="text-lg font-bold text-white">Gerenciar Fabricantes</SheetTitle>
          <SheetDescription className="text-xs text-slate-300 mt-1">
            Cadastre um novo fabricante para selecioná-lo automaticamente no material.
          </SheetDescription>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="rounded-xl border border-border bg-card p-4 space-y-4">
            <div className="text-sm font-semibold">Adicionar novo fabricante</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mfg-name">Razão Social *</Label>
                <Input
                  id="mfg-name"
                  placeholder="Ex: 3M do Brasil Ltda"
                  value={mfgForm.name}
                  onChange={(e) => setMfgForm({ ...mfgForm, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mfg-trade">Nome Fantasia</Label>
                <Input
                  id="mfg-trade"
                  placeholder="Ex: 3M Brasil"
                  value={mfgForm.tradeName}
                  onChange={(e) => setMfgForm({ ...mfgForm, tradeName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mfg-cnpj">CNPJ</Label>
                <Input
                  id="mfg-cnpj"
                  placeholder="00.000.000/0000-00"
                  value={mfgForm.cnpj}
                  onChange={(e) => setMfgForm({ ...mfgForm, cnpj: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mfg-email">E-mail</Label>
                <Input
                  id="mfg-email"
                  type="email"
                  placeholder="contato@fabricante.com"
                  value={mfgForm.email}
                  onChange={(e) => setMfgForm({ ...mfgForm, email: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="mfg-phone">Telefone</Label>
                <Input
                  id="mfg-phone"
                  placeholder="(00) 0000-0000"
                  value={mfgForm.phone}
                  onChange={(e) => setMfgForm({ ...mfgForm, phone: e.target.value })}
                />
              </div>
            </div>
            <Button
              type="button"
              disabled={mfgSaving || mfgForm.name.trim().length < 2}
              onClick={async () => {
                setMfgSaving(true);
                try {
                  const err = await addManufacturer(mfgForm);
                  if (err) return toast.error(err);
                  const chosen = mfgForm.tradeName.trim() || mfgForm.name.trim();
                  set("manufacturer", mfgForm.name.trim());
                  toast.success(`Fabricante "${chosen}" cadastrado e selecionado`);
                  setMfgOpen(false);
                } finally {
                  setMfgSaving(false);
                }
              }}
            >
              {mfgSaving ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Salvando...</> : "Adicionar Fabricante"}
            </Button>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Fabricantes existentes ({manufacturerItems.length})
            </div>
            <div className="rounded-xl border border-border divide-y divide-border bg-card">
              {manufacturerItems.length === 0 && (
                <div className="p-6 text-center text-sm text-muted-foreground">Nenhum fabricante cadastrado ainda.</div>
              )}
              {manufacturerItems.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="w-full p-3 text-left hover:bg-muted/40 flex items-center justify-between gap-2 transition-colors"
                  onClick={() => {
                    set("manufacturer", m.name);
                    setMfgOpen(false);
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{m.name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {[m.tradeName, m.cnpj, m.email].filter(Boolean).join(" · ") || "Clique para selecionar"}
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0">Selecionar</Badge>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-border p-4 flex justify-end">
          <Button type="button" variant="outline" onClick={() => setMfgOpen(false)}>Fechar</Button>
        </div>
      </SheetContent>
    </Sheet>

    <Sheet open={brandOpen} onOpenChange={setBrandOpen}>
      <SheetContent side="right" className="w-full sm:max-w-[480px] p-0 flex flex-col gap-0 overflow-hidden z-[60]">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <SheetTitle className="text-lg font-bold text-white">Nova Marca</SheetTitle>
          <SheetDescription className="text-xs text-slate-300 mt-1">
            Informe o nome da marca para selecioná-la automaticamente no material.
          </SheetDescription>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="new-brand-name">Nome da Marca *</Label>
              <Input
                id="new-brand-name"
                placeholder="Ex: 3M, Maquira, Orthometric..."
                value={brandDraft}
                onChange={(e) => setBrandDraft(e.target.value)}
              />
            </div>
            <Button
              type="button"
              disabled={!brandDraft.trim()}
              onClick={() => {
                const name = brandDraft.trim();
                setCustomBrands((prev) => (prev.includes(name) ? prev : [...prev, name]));
                set("brand", name);
                toast.success(`Marca "${name}" selecionada`);
                setBrandOpen(false);
              }}
            >
              Adicionar Marca
            </Button>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Marcas existentes ({allBrands.length})
            </div>
            <div className="rounded-xl border border-border divide-y divide-border bg-card max-h-72 overflow-y-auto">
              {allBrands.length === 0 && (
                <div className="p-6 text-center text-sm text-muted-foreground">Nenhuma marca cadastrada ainda.</div>
              )}
              {allBrands.map((b) => (
                <button
                  key={b}
                  type="button"
                  className="w-full p-3 text-left hover:bg-muted/40 flex items-center justify-between gap-2 transition-colors"
                  onClick={() => {
                    set("brand", b);
                    setBrandOpen(false);
                  }}
                >
                  <span className="text-sm font-medium truncate">{b}</span>
                  <Badge variant="outline" className="shrink-0">Selecionar</Badge>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-border p-4 flex justify-end">
          <Button type="button" variant="outline" onClick={() => setBrandOpen(false)}>Fechar</Button>
        </div>
      </SheetContent>
    </Sheet>
    </>
  );
}

export function MaterialDetailSheet({
  materialId,
  onClose,
  onEdit,
}: {
  materialId: string;
  onClose: () => void;
  onEdit: (material: Material) => void;
}) {
  const stock = useStock();
  const advanced = useAdvancedStock();
  const session = useStockSession();
  const [tab, setTab] = useState<"geral" | "unidades" | "movimentos">("geral");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    const err = await deleteMaterial(materialId);
    setDeleting(false);
    if (err) {
      toast.error(err);
      return;
    }
    toast.success("Material excluído do catálogo.");
    onClose();
  }

  const material = getMaterial(materialId);
  const known = material.code !== "—";
  const places = clinics.filter((clinic) => session.visible.includes(clinic.id));
  const rows = places.map((clinic) => {
    const balance = stock.balances.find((item) => item.materialId === materialId && item.clinicId === clinic.id);
    const qty = balance?.qty ?? 0;
    const reserved = balance?.reserved ?? 0;
    return { clinic, qty, reserved, available: Math.max(0, qty - reserved) };
  });

  const qty = rows.reduce((sum, row) => sum + row.qty, 0);
  const reserved = rows.reduce((sum, row) => sum + row.reserved, 0);
  const available = rows.reduce((sum, row) => sum + row.available, 0);
  const min = material.min * Math.max(places.length, 1);
  const status = situationOf(qty, min);

  const today = new Date().toISOString().slice(0, 10);
  const movements = stock.movements.filter((item) => item.materialId === materialId);
  const usage = demand(available, movements, today);

  const liveClass = useMemo(() => {
    if (!known) return "—";
    if (material.abcClass) return material.abcClass;
    const others = stock.balances.reduce<Record<string, number>>((map, row) => {
      if (row.materialId === material.id) return map;
      map[row.materialId] = (map[row.materialId] ?? 0) + row.qty * (getMaterial(row.materialId).cost || 0);
      return map;
    }, {});
    const rowsForClass = [
      { id: material.id, value: qty * material.cost },
      ...Object.entries(others).map(([id, value]) => ({ id, value })),
    ];
    return abcClassification(rowsForClass).find((row) => row.id === material.id)?.class ?? "—";
  }, [known, material.abcClass, material.cost, material.id, qty, stock.balances]);

  const lots = stock.lots
    .filter((lot) => lot.materialId === materialId && lot.qty > 0)
    .sort((a, b) => a.expires.localeCompare(b.expires) || a.lot.localeCompare(b.lot));
  const transfers = stock.transfers.filter((t) => t.items.some((i) => i.materialId === materialId));
  const incoming = advanced.incoming.filter((i) => i.materialId === materialId).reduce((s, i) => s + i.qty, 0);

  const facts = [
    ["SKU", material.sku || "—"],
    ["Código de barras", material.barcode || "—"],
    ["Marca", material.brand || "—"],
    ["Fabricante", material.manufacturer || "—"],
    ["Fornecedor padrão", material.supplier || "—"],
    ["Unidade", material.unit],
    ["Controle de lote", material.lotControl ? "Sim" : "Não"],
    ["Certificado (CA)", material.approvalCertificate || "—"],
    ["Validade do CA", dateOf(material.caExpires)],
    ["Registro Anvisa", material.anvisa || "—"],
    ["Política por filial", `${material.min} / ${material.max} ${material.unit}`],
    ["Atualizado em", dateOf(material.updatedAt)],
  ] as const;

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className={DETAIL_SHEET_CLASS}>
        {/* Dark top hero banner */}
        <div
          className="relative shrink-0 px-6 pt-8 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center gap-1.5 pr-8">
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-mono text-sky-200">
              {material.code}
            </span>
            <Badge variant="outline" className={`text-[11px] ${status.className}`}>
              {status.label}
            </Badge>
            {liveClass !== "—" && (
              <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] text-slate-200">
                Curva {liveClass}
              </span>
            )}
          </div>

          <SheetTitle className="mt-3 text-xl font-semibold tracking-tight text-white">
            {material.name}
          </SheetTitle>
          <SheetDescription className="mt-1 text-xs text-slate-300">
            {known
              ? `${material.category} · ${material.manufacturer || material.brand || "Sem fabricante"} · ${material.unit}`
              : "Este item não está mais no catálogo."}
          </SheetDescription>

          {/* Tabs inside dark hero */}
          <div className="mt-4 flex gap-1.5">
            {(
              [
                ["geral", "Visão geral"],
                ["unidades", `Unidades (${places.length}) & Lotes (${lots.length})`],
                ["movimentos", `Histórico (${movements.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  tab === id
                    ? "bg-white text-slate-950 shadow-sm"
                    : "bg-white/10 text-slate-200 hover:bg-white/15"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
          {tab === "geral" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border bg-card p-3.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    Saldo total
                  </div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">
                    {qty} <span className="text-xs font-normal text-muted-foreground">{material.unit}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {available} disp. · {reserved} res.
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    Valor em estoque
                  </div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">{brl(qty * material.cost)}</div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    Custo unit.: {brl(material.cost)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    Consumo / Cobertura
                  </div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">
                    {usage.daily > 0 ? `${usage.daily.toFixed(1)}/dia` : "Sem consumo"}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {usage.coverageDays != null ? `~${usage.coverageDays} dias de cobertura` : "Sem previsão"}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    A caminho
                  </div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">
                    {incoming} {material.unit}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    Mínimo rede: {min} {material.unit}
                  </div>
                </div>
              </div>

              {material.description && (
                <div className="rounded-xl border border-border bg-muted/25 p-3.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5" />
                    Descrição
                  </div>
                  <p className="mt-1.5 text-sm text-foreground leading-relaxed">{material.description}</p>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <ClipboardList className="h-3.5 w-3.5" />
                  Ficha técnica
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {facts.map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-border/80 bg-card px-3 py-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
                      <div className="mt-1 text-xs font-semibold break-words">{value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "unidades" && (
            <>
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Warehouse className="h-3.5 w-3.5" />
                  Saldo por unidade
                </div>
                <div className="space-y-2">
                  {rows.map(({ clinic, qty: q, reserved: r, available: a }) => {
                    const pct = material.max > 0 ? Math.min(100, Math.round((q / material.max) * 100)) : 0;
                    return (
                      <div key={clinic.id} className="rounded-xl border border-border bg-card p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{clinic.name}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {a} disponível · {r} reservado
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-semibold tabular-nums">
                              {q} {material.unit}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              mín {material.min} / máx {material.max}
                            </div>
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              q === 0 ? "bg-destructive" : q < material.min ? "bg-warning" : "bg-success"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-border">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Lotes ativos ({lots.length})
                </div>
                {lots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    Nenhum lote ativo registrado para este material.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {lots.map((lot) => {
                      const days = daysUntil(lot.expires);
                      return (
                        <div
                          key={lot.id}
                          className="rounded-xl border border-border bg-card p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-mono font-semibold">{lot.lot}</div>
                            <div className="text-xs text-muted-foreground">{getClinic(lot.clinicId).name}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-semibold">
                              {lot.qty} {material.unit}
                            </div>
                            <div
                              className={`text-xs ${
                                days < 0 ? "text-destructive font-medium" : days <= 60 ? "text-warning" : "text-muted-foreground"
                              }`}
                            >
                              {days < 0 ? `Vencido (${dateOf(lot.expires)})` : `Val. ${dateOf(lot.expires)}`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "movimentos" && (
            <>
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Últimas movimentações
                </div>
                {movements.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    Nenhuma movimentação registrada.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {movements.slice(0, 20).map((mv) => (
                      <div
                        key={mv.id}
                        className="rounded-xl border border-border bg-card p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{mv.reason || mv.type}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {getClinic(mv.clinicId).name} · {mv.user} · {dateOf(mv.date)}
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            mv.type === "entrada"
                              ? "bg-success/10 text-success border-success/30"
                              : mv.type === "saida"
                                ? "bg-destructive/10 text-destructive border-destructive/30"
                                : "bg-info/10 text-info border-info/30"
                          }
                        >
                          {mv.type === "entrada" ? "+" : mv.type === "saida" ? "-" : "⇄"} {mv.qty} {material.unit}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {transfers.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-border">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Transferências ({transfers.length})
                  </div>
                  <div className="space-y-2">
                    {transfers.slice(0, 10).map((t) => (
                      <div key={t.id} className="rounded-xl border border-border bg-card p-3 flex items-center justify-between">
                        <div className="text-xs">
                          <span className="font-mono font-semibold">{t.number}</span> · {getClinic(t.fromId).name} →{" "}
                          {getClinic(t.toId).name}
                        </div>
                        <Badge variant="outline">{transferLabels[t.status] ?? t.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky footer */}
        <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {known && session.can("estoque.movimentar") && !confirmDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4 mr-1.5" />
                Excluir
              </Button>
            )}
            {confirmDelete && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-destructive">Confirmar exclusão?</span>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={deleting}
                  onClick={handleDelete}
                >
                  {deleting && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
                  Sim, excluir
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                >
                  Não
                </Button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={deleting}>
              Fechar
            </Button>
            {known && session.can("estoque.movimentar") && (
              <Button type="button" onClick={() => onEdit(material)} disabled={deleting}>
                <Pencil className="h-4 w-4 mr-1.5" />
                Editar material
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
