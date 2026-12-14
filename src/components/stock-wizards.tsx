import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { usePurchasing } from "@/lib/purchasing";
import { WizardShell, WizardFooter, OptionCard, FieldLabel, ReviewGrid, selectCls } from "@/components/erp-wizard";
import { useStock, materials, categories, clinics, getMaterial, getClinic, balanceOf, brl, daysUntil, addMaterial, updateMaterial, registerMovements, createTransfer, addLot, useStockSession, submitInventory, useAdvancedStock, type MovementType } from "@/lib/stock-live";
import type { Material } from "@/lib/stock";
import { StockCodeScanner } from './stock-code-scanner';
import { MovementReview } from './movement-review';
import { Package, Tag, Boxes, FileCheck2, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, ArrowLeft, ArrowRight, Check, MapPin, Hash, Route as RouteIcon, ListChecks, CalendarClock, Stethoscope, Trash2, Wrench, Scissors, Sparkles, ShieldCheck, Briefcase, FileText, Shapes, Search, CheckCircle2, ClipboardCheck, Loader2, Minus, Plus, Save, Truck } from "lucide-react";

const INVENTORY_DRAFTS_KEY = "gs_inventory_drafts_v2";
export type InventoryDraft = { id: string; branchId: string; scope: string; blind: boolean; counts: Record<string, string>; step: number; savedAt: string };
export function getInventoryDrafts(): InventoryDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(INVENTORY_DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InventoryDraft[]) : [];
  } catch {
    return [];
  }
}
export function upsertInventoryDraft(draft: InventoryDraft) {
  if (typeof window === "undefined") return;
  const list = getInventoryDrafts().filter((d) => d.id !== draft.id);
  window.localStorage.setItem(INVENTORY_DRAFTS_KEY, JSON.stringify([draft, ...list]));
}
export function removeInventoryDraft(id: string) {
  if (typeof window === "undefined") return;
  const list = getInventoryDrafts().filter((d) => d.id !== id);
  window.localStorage.setItem(INVENTORY_DRAFTS_KEY, JSON.stringify(list));
}

const INV_HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/><circle cx='780' cy='50' r='96' fill='none' stroke='rgba(255,255,255,0.07)' stroke-width='1'/><circle cx='780' cy='50' r='148' fill='none' stroke='rgba(255,255,255,0.04)' stroke-width='1'/></svg>`,
)}")`;

const catIcons: Record<string, typeof Package> = { "Materiais odontológicos": Stethoscope, Descartáveis: Trash2, Equipamentos: Wrench, Instrumentais: Scissors, Limpeza: Sparkles, Escritório: Briefcase, EPIs: ShieldCheck, Administrativos: FileText, Outros: Shapes };
const units = ["un", "cx", "pct", "fr", "kit", "par", "rolo", "l"];

function useVisibleClinics() { const ses = useStockSession(); return clinics.filter(c => ses.visible.includes(c.id)); }

export function NewMaterialWizard({ open, onClose, material }: { open: boolean; onClose: () => void; material?: Material }) {
  const [step, setStep] = useState(0);
  const { sup } = usePurchasing();
  const manufacturers = [...new Set(materials.flatMap(m => [m.manufacturer || m.brand]).filter(Boolean))];
  const [f, setF] = useState({ name: material?.name ?? "", code: material?.code ?? `MAT-${String(materials.length + 1).padStart(4, "0")}`, sku: material?.sku ?? "", barcode: material?.barcode ?? "", approvalCertificate: material?.approvalCertificate ?? "", supplierId: material?.supplierId ?? "", manufacturer: material?.manufacturer ?? "", description: material?.description ?? "", brand: material?.brand ?? "", category: material?.category ?? categories[0], unit: material?.unit ?? "un", cost: material?.cost ?? 0, min: material?.min ?? 10, max: material?.max ?? 50, lotControl: material?.lotControl ?? true });
  const [initial, setInitial] = useState<Record<string, number>>({});
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF({ ...f, [k]: v });
  const unitOptions = f.unit && !units.includes(f.unit) ? [f.unit, ...units] : units;
  const steps = [{ title: "Categoria", desc: "Classifique o item no catálogo", icon: Tag }, { title: "Identificação", desc: "Nome, códigos, marca e custo", icon: Package }, { title: "Política de estoque", desc: material ? "Mínimo, máximo e lote" : "Mín/máx, lote e saldo inicial", icon: Boxes }, { title: "Revisão", desc: material ? "Confirme as alterações" : "Confirme o cadastro", icon: FileCheck2 }];
  const finish = () => {
    const done = material ? updateMaterial(material.id, f) : addMaterial(f, Object.entries(initial).map(([clinicId, qty]) => ({ clinicId, qty })));
    void done.then(e => { if (e) return toast.error(e); toast.success(material ? "Material atualizado" : "Material cadastrado"); onClose(); });
  };
  return (
    <WizardShell open={open} onClose={onClose} badge={material ? "Editar material" : "Novo material"} headline={material ? <>Cadastro atualizado<br /><span className="opacity-60">sem mexer no saldo.</span></> : <>Catálogo único<br /><span className="opacity-60">para todas as filiais.</span></>} sub={material ? "A alteração vale para todas as filiais. O estoque já lançado permanece." : "Padronize códigos, custos e políticas de reposição."} steps={steps} step={step} setStep={setStep}
      footer={<WizardFooter step={step} last={3} onClose={onClose} setStep={setStep} onFinish={finish} finishLabel={material ? "Salvar alterações" : "Cadastrar material"} canNext={step !== 1 || (f.name.trim().length > 1 && !!f.code.trim() && (f.category !== "EPIs" || !!f.approvalCertificate.trim()))} />}>
      {step === 0 && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{categories.map(c => <OptionCard key={c} selected={f.category === c} onClick={() => set("category", c)} icon={catIcons[c] ?? Shapes} title={c} />)}</div>}
      {step === 1 && <div className="grid md:grid-cols-2 gap-4">
        <div className="md:col-span-2 space-y-1"><Label htmlFor="material-name">Nome do material *</Label><Input id="material-name" autoFocus required value={f.name} onChange={e => set("name", e.target.value)} placeholder="Ex.: Resina composta A2 4g" /></div>
        <div className="space-y-1"><Label htmlFor="material-code">Código do material *</Label><Input id="material-code" required value={f.code} onChange={e => set("code", e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="material-barcode">Código de barras</Label><Input id="material-barcode" value={f.barcode} onChange={e => set("barcode", e.target.value)} placeholder="Ex.: 7891234567890" /></div>
        <div className="space-y-1"><Label htmlFor="material-sku">SKU</Label><Input id="material-sku" value={f.sku} onChange={e => set("sku", e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="material-ca">Certificado de Aprovação (CA){f.category === "EPIs" ? " *" : ""}</Label><Input id="material-ca" required={f.category === "EPIs"} value={f.approvalCertificate} onChange={e => set("approvalCertificate", e.target.value)} placeholder="Ex.: CA-12345" /><p className="text-xs text-muted-foreground">Obrigatório para materiais EPI.</p></div>
        <div className="space-y-1"><Label htmlFor="material-supplier">Fornecedor</Label><select id="material-supplier" className={`${selectCls} w-full`} value={f.supplierId} onChange={e => set("supplierId", e.target.value)}><option value="">Selecione um fornecedor</option>{sup.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div className="space-y-1"><Label htmlFor="material-manufacturer">Fabricante</Label><Input id="material-manufacturer" list="material-manufacturers" value={f.manufacturer} onChange={e => set("manufacturer", e.target.value)} placeholder="Selecione ou informe o fabricante" /><datalist id="material-manufacturers">{manufacturers.map(m => <option key={m} value={m} />)}</datalist></div>
        <div className="space-y-1"><Label htmlFor="material-brand">Marca</Label><Input id="material-brand" value={f.brand} onChange={e => set("brand", e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="material-cost">Custo unitário (R$)</Label><CurrencyInput id="material-cost" value={f.cost} onValueChange={value => set("cost", value === "" ? 0 : value)} /></div>
        <div className="md:col-span-2 space-y-1"><Label htmlFor="material-description">Descrição</Label><Textarea id="material-description" rows={3} value={f.description} onChange={e => set("description", e.target.value)} placeholder="Descrição detalhada do material" /></div>
        <div className="md:col-span-2"><FieldLabel>Unidade de medida</FieldLabel><div className="grid grid-cols-4 md:grid-cols-8 gap-2">{unitOptions.map(u => <OptionCard compact key={u} selected={f.unit === u} onClick={() => set("unit", u)} title={u} />)}</div></div>
      </div>}
      {step === 2 && <>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="space-y-1"><Label>Estoque mínimo (por filial)</Label><Input type="number" min={0} value={f.min} onChange={e => set("min", Number(e.target.value))} /></div>
          <div className="space-y-1"><Label>Estoque máximo (por filial)</Label><Input type="number" min={0} value={f.max} onChange={e => set("max", Number(e.target.value))} /></div>
          <div className="rounded-xl border border-border p-4 flex items-center justify-between"><div><div className="text-sm font-medium">Controle de lote</div><div className="text-xs text-muted-foreground">Rastrear lote e validade</div></div><Switch checked={f.lotControl} onCheckedChange={v => set("lotControl", v)} /></div>
        </div>
        {!material && <div><FieldLabel>Saldo inicial por filial (opcional)</FieldLabel>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{clinics.map(c => <div key={c.id} className="rounded-xl border border-border p-3 flex items-center gap-3"><MapPin className="h-4 w-4 text-muted-foreground" /><div className="flex-1 min-w-0"><div className="text-sm font-medium truncate">{c.name}</div><div className="text-[11px] text-muted-foreground">{c.city}</div></div><Input type="number" min={0} className="h-8 w-20" value={initial[c.id] ?? ""} onChange={e => setInitial({ ...initial, [c.id]: Number(e.target.value) })} /></div>)}</div>
        </div>}
      </>}
      {step === 3 && <ReviewGrid items={[["Material", f.name || "—"], ["Categoria", f.category], ["Código / SKU", `${f.code} · ${f.sku || "—"}`], ["Código de barras", f.barcode || "—"], ["CA", f.approvalCertificate || "—"], ["Fornecedor", sup.find(s => s.id === f.supplierId)?.name || material?.supplier || "—"], ["Fabricante", f.manufacturer || "—"], ["Marca", f.brand || "—"], ["Descrição", f.description || "—"], ["Custo", brl(f.cost)], ["Mín / Máx", `${f.min} / ${f.max} ${f.unit}`], ...(material ? [] : [["Saldo inicial", `${Object.values(initial).reduce((a, b) => a + (b || 0), 0)} ${f.unit}`] as [string, string]])]} />}
    </WizardShell>
  );
}

const moveMeta: Record<MovementType, { label: string; desc: string; icon: typeof Package; reasons: string[] }> = {
  entrada: { label: "Entrada", desc: "Compra, devolução ou saldo inicial", icon: ArrowDownToLine, reasons: ["Compra", "Devolução", "Ajuste autorizado", "Saldo inicial"] },
  saida: { label: "Saída", desc: "Consumo, perda ou descarte", icon: ArrowUpFromLine, reasons: ["Consumo", "Perda", "Descarte", "Ajuste autorizado"] },
  transferencia: { label: "Transferência", desc: "Move saldo entre filiais na hora", icon: ArrowLeftRight, reasons: ["Entre clínicas", "Entre depósitos"] },
};

function MaterialPicker({ value, selectedIds, onChange, clinicId }: { value?: string; selectedIds?: string[]; onChange: (id: string) => void; clinicId?: string }) {
  const s = useStock(); const [q, setQ] = useState("");
  const list = useMemo(() => materials.filter(m => `${m.name} ${m.code} ${m.sku}`.toLowerCase().includes(q.toLowerCase())), [q]);
  return (<div>
    <div className="relative mb-3"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Buscar material" value={q} onChange={e => setQ(e.target.value)} /></div>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">{list.map(m => <OptionCard compact key={m.id} selected={selectedIds ? selectedIds.includes(m.id) : value === m.id} onClick={() => onChange(m.id)} title={m.name} desc={`${m.code} · saldo ${balanceOf(s, m.id, clinicId)} ${m.unit}`} />)}</div>
  </div>);
}

export function NewMovementWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStock(); const vis = useVisibleClinics();
  const [step, setStep] = useState(0);
  const [type, setType] = useState<MovementType>("entrada");
  const [clinicId, setClinic] = useState(vis[0]?.id ?? clinics[0]?.id ?? "");
  const [toClinicId, setTo] = useState(clinics.find(c => c.id !== (vis[0]?.id ?? clinics[0]?.id))?.id ?? "");
  const [reason, setReason] = useState("Compra"); const [doc, setDoc] = useState("");
  const [items, setItems] = useState<{ materialId: string; qty: number }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const after = (i: { materialId: string; qty: number }) => balanceOf(s, i.materialId, clinicId) + (type === "entrada" ? i.qty : -i.qty);
  const invalid = items.length === 0 || items.some(i => i.qty <= 0 || (type !== "entrada" && after(i) < 0));
  const total = items.reduce((a, i) => a + i.qty * getMaterial(i.materialId).cost, 0);
  const steps = [
    { title: "Tipo", desc: "Natureza da movimentação", icon: ArrowLeftRight },
    { title: "Local e motivo", desc: "Filiais, motivo e documento", icon: MapPin },
    { title: "Materiais", desc: "Um ou vários itens", icon: ListChecks },
    { title: "Revisão", desc: "Impacto no saldo", icon: FileCheck2 },
  ];
  const progressPct = Math.round(((step + 1) / steps.length) * 100);
  const canNext = step < 2 || !invalid;

  const finish = async () => {
    if (submitting || invalid) return;
    setSubmitting(true);
    try {
      const e = await registerMovements(
        items.map(i => ({
          type,
          materialId: i.materialId,
          clinicId,
          toClinicId: type === "transferencia" ? toClinicId : undefined,
          qty: i.qty,
          reason: doc ? `${reason} · ${doc}` : reason,
        })),
      );
      if (e) return toast.error(e);
      toast.success(`${items.length} movimentação(ões) registrada(s)`);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v && !submitting) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[1020px] p-0 flex flex-col gap-0 overflow-hidden">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: INV_HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                  <ArrowLeftRight className="h-3.5 w-3.5" /> Nova movimentação
                </span>
                <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                  {moveMeta[type].label}
                </span>
              </div>
              <SheetTitle className="text-xl font-bold tracking-tight text-white">
                Cada unidade rastreada
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-300">
                Lance entradas, saídas ou transferências de vários materiais de uma vez, com trilha de auditoria.
              </SheetDescription>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-medium text-slate-300">
                Etapa {step + 1} de {steps.length} · {progressPct}%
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

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="w-full md:w-64 shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <div className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Etapas da movimentação
              </div>
              {steps.map((st, idx) => {
                const Icon = st.icon;
                const active = idx === step;
                const done = idx < step;
                return (
                  <button
                    key={st.title}
                    type="button"
                    disabled={idx > step && !canNext}
                    onClick={() => setStep(idx)}
                    className={`w-full flex items-start gap-3 rounded-xl border p-3 text-left transition-all disabled:opacity-50 ${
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
                        {idx + 1}. {st.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{st.desc}</div>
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
                <span className="text-muted-foreground">Tipo</span>
                <span className="font-medium">{moveMeta[type].label}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{type === "transferencia" ? "Origem" : "Filial"}</span>
                <span className="font-medium truncate max-w-[130px]">{clinicId ? getClinic(clinicId).name : "—"}</span>
              </div>
              {type === "transferencia" && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Destino</span>
                  <span className="font-medium truncate max-w-[130px]">{toClinicId ? getClinic(toClinicId).name : "—"}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Motivo</span>
                <span className="font-medium truncate max-w-[130px]">{reason}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Itens</span>
                <span className="font-medium tabular-nums">{items.length}</span>
              </div>
              <div className="flex justify-between gap-2 border-t border-border pt-2">
                <span className="text-muted-foreground">Valor total</span>
                <span className="font-semibold text-primary tabular-nums">{brl(total)}</span>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
            {step === 0 && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-base font-semibold">Tipo de movimentação</h3>
                  <p className="text-xs text-muted-foreground">Escolha se deseja registrar uma entrada, saída ou transferência entre unidades.</p>
                </div>
                <div className="grid md:grid-cols-3 gap-3">
                  {(Object.keys(moveMeta) as MovementType[]).map(k => (
                    <OptionCard
                      key={k}
                      selected={type === k}
                      onClick={() => { setType(k); setReason(moveMeta[k].reasons[0]); }}
                      icon={moveMeta[k].icon}
                      title={moveMeta[k].label}
                      desc={moveMeta[k].desc}
                    />
                  ))}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-semibold">Local e motivo</h3>
                  <p className="text-xs text-muted-foreground">Informe a unidade, documento de referência e a justificativa da movimentação.</p>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>{type === "transferencia" ? "Origem" : "Filial"}</Label>
                    <select className={selectCls} value={clinicId} onChange={e => setClinic(e.target.value)}>
                      {vis.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  {type === "transferencia" && (
                    <div className="space-y-1.5">
                      <Label>Destino</Label>
                      <select className={selectCls} value={toClinicId} onChange={e => setTo(e.target.value)}>
                        {clinics.filter(c => c.id !== clinicId).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label>Documento (NF, OS…)</Label>
                    <Input value={doc} onChange={e => setDoc(e.target.value)} placeholder="Opcional" />
                  </div>
                </div>
                <div>
                  <FieldLabel>Motivo</FieldLabel>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {moveMeta[type].reasons.map(r => (
                      <OptionCard compact key={r} selected={reason === r} onClick={() => setReason(r)} title={r} />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-semibold">Seleção de materiais</h3>
                  <p className="text-xs text-muted-foreground">Escaneie o código de barras ou selecione os itens no catálogo abaixo.</p>
                </div>
                <StockCodeScanner
                  catalog={materials}
                  onMaterial={id => {
                    setItems(prev => prev.some(i => i.materialId === id) ? prev.map(i => i.materialId === id ? { ...i, qty: i.qty + 1 } : i) : [...prev, { materialId: id, qty: 1 }]);
                  }}
                />
                <MaterialPicker
                  selectedIds={items.map(i => i.materialId)}
                  onChange={id => setItems(prev => prev.some(i => i.materialId === id) ? prev : [...prev, { materialId: id, qty: 1 }])}
                  clinicId={clinicId}
                />
                <div className="rounded-xl border border-border divide-y divide-border bg-card">
                  <div className="px-3.5 py-2.5 text-xs text-muted-foreground bg-muted/40 flex justify-between font-medium">
                    <span>{items.length} material(is) selecionado(s)</span>
                    <span className="tabular-nums">{brl(total)}</span>
                  </div>
                  {items.length === 0 && (
                    <div className="p-6 text-center text-sm text-muted-foreground">Nenhum material adicionado.</div>
                  )}
                  {items.map(i => {
                    const m = getMaterial(i.materialId);
                    const a = after(i);
                    return (
                      <div key={i.materialId} className="flex items-center gap-3 p-3">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{m.name}</div>
                          <div className={`text-xs ${a < 0 ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                            Saldo {balanceOf(s, i.materialId, clinicId)} → {a} {m.unit}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 shrink-0"
                            aria-label={`Diminuir quantidade de ${m.name}`}
                            onClick={() => setItems(items.map(x => x.materialId === i.materialId ? { ...x, qty: Math.max(1, x.qty - 1) } : x))}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            type="number"
                            min={1}
                            className="h-9 w-20 text-center tabular-nums"
                            value={i.qty}
                            onChange={e => setItems(items.map(x => x.materialId === i.materialId ? { ...x, qty: Number(e.target.value) } : x))}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 shrink-0"
                            aria-label={`Aumentar quantidade de ${m.name}`}
                            onClick={() => setItems(items.map(x => x.materialId === i.materialId ? { ...x, qty: x.qty + 1 } : x))}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        <Button size="icon" variant="ghost" aria-label="Remover" onClick={() => setItems(items.filter(x => x.materialId !== i.materialId))}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-semibold">Revisão e impacto no saldo</h3>
                  <p className="text-xs text-muted-foreground">Confira os saldos antes e depois da movimentação antes de confirmar.</p>
                </div>
                <MovementReview stock={s} type={type} clinicId={clinicId} toClinicId={toClinicId} items={items} reason={reason} document={doc} />
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" disabled={submitting} onClick={step === 0 ? onClose : () => setStep(step - 1)}>
            {step === 0 ? "Cancelar" : "Voltar"}
          </Button>
          {step < 3 ? (
            <Button disabled={!canNext} onClick={() => setStep(step + 1)}>
              Próxima etapa
            </Button>
          ) : (
            <Button disabled={submitting || invalid} onClick={() => void finish()}>
              {submitting ? (
                <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Processando...</>
              ) : (
                `Registrar ${items.length} item(ns)`
              )}
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function NewInventoryWizard({ open, onClose, initialDraft }: { open: boolean; onClose: () => void; initialDraft?: InventoryDraft | null }) {
  const policy = useAdvancedStock();
  const s = useStock(); const ses = useStockSession(); const vis = useVisibleClinics();
  const allowedBranches = vis.filter(c => ses.can("inventario.realizar", c.id));
  const validDraftBranch = initialDraft && allowedBranches.some(b => b.id === initialDraft.branchId) ? initialDraft.branchId : "";
  const [draftId, setDraftId] = useState<string>(() => initialDraft?.id ?? crypto.randomUUID());
  const [step, setStep] = useState(validDraftBranch ? initialDraft?.step ?? 0 : 0);
  const [branchId, setBranch] = useState(validDraftBranch || allowedBranches[0]?.id || "");
  const [scope, setScope] = useState(validDraftBranch ? initialDraft?.scope ?? "Completo" : "Completo");
  const [blind, setBlind] = useState(validDraftBranch ? initialDraft?.blind ?? true : true);
  const [counts, setCounts] = useState<Record<string, string>>(validDraftBranch ? initialDraft?.counts ?? {} : {});
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(validDraftBranch ? initialDraft?.savedAt ?? null : null);
  const [q, setQ] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const saveDraft = () => {
    const savedAt = new Date().toISOString();
    const payload: InventoryDraft = { id: draftId, branchId, scope, blind, counts, step, savedAt };
    upsertInventoryDraft(payload);
    setDraftSavedAt(savedAt);
    toast.success(`Rascunho salvo (${Object.values(counts).filter(v => v !== "").length} itens contados)`);
  };

  const discardDraft = () => {
    removeInventoryDraft(draftId);
    setDraftSavedAt(null);
    setDraftId(crypto.randomUUID());
    setCounts({});
    setStep(0);
    toast.success("Rascunho descartado");
  };

  const items = materials.filter(m => scope === "Completo" || m.category === scope);
  const rows = items.map(m => { const sys = balanceOf(s, m.id, branchId); const raw = counts[m.id]; const cnt = raw === undefined || raw === "" ? null : Number(raw); return { m, sys, cnt, diff: cnt === null ? 0 : cnt - sys }; });
  const counted = rows.filter(r => r.cnt !== null).length;
  const divs = rows.filter(r => r.diff !== 0);
  const vIn = divs.filter(r => r.diff > 0).reduce((a, r) => a + r.diff * r.m.cost, 0);
  const vOut = -divs.filter(r => r.diff < 0).reduce((a, r) => a + r.diff * r.m.cost, 0);
  const accuracy = counted ? Math.round(((counted - divs.length) / counted) * 100) : 100;
  const steps = [
    { title: "Filial", desc: "Onde será a contagem", icon: MapPin },
    { title: "Escopo", desc: "Completo ou por categoria", icon: Boxes },
    { title: "Contagem", desc: "Quantidade física por item", icon: ListChecks },
    { title: "Conciliação", desc: "Divergências e ajustes", icon: FileCheck2 },
  ];
  const progressPct = Math.round(((step + 1) / steps.length) * 100);
  const canNext = step < 2 || (counted === items.length && rows.every(r => r.cnt !== null && Number.isFinite(r.cnt) && r.cnt >= 0));
  const shown = rows.filter(r => `${r.m.name} ${r.m.code}`.toLowerCase().includes(q.toLowerCase()));

  const finish = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const r = await submitInventory({
        branchId,
        scope,
        blind,
        user: ses.user.name,
        counts: Object.fromEntries(rows.filter(x => x.cnt !== null).map(x => [x.m.id, x.cnt as number])),
      });
      if (r.error) return toast.error(r.error);
      removeInventoryDraft(draftId);
      setDraftSavedAt(null);
      toast.success(r.pending ? "Contagem enviada para aprovação · saldo não alterado" : `${r.record?.number} concluído`);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v && !submitting) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[1020px] p-0 flex flex-col gap-0 overflow-hidden">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: INV_HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                  <ClipboardCheck className="h-3.5 w-3.5" /> Novo inventário
                </span>
                <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                  {blind ? "Contagem cega" : "Saldo visível"}
                </span>
              </div>
              <SheetTitle className="text-xl font-bold tracking-tight text-white">
                Estoque físico igual ao sistema
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-300">
                Contagem completa ou cíclica por filial, com conciliação automática das diferenças.
              </SheetDescription>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-medium text-slate-300">
                Etapa {step + 1} de {steps.length} · {progressPct}%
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

        {allowedBranches.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <MapPin className="h-10 w-10 text-muted-foreground" />
            <div className="text-base font-semibold">Sem permissão para inventariar</div>
            <p className="text-sm text-muted-foreground max-w-md">
              Seu perfil não tem permissão para realizar inventário em nenhuma filial. Peça a um administrador a permissão de inventário.
            </p>
            <Button variant="outline" onClick={onClose}>Fechar</Button>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
              <aside className="w-full md:w-64 shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
                <div className="space-y-1.5">
                  <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Etapas do inventário
                  </div>
                  {steps.map((st, idx) => {
                    const Icon = st.icon;
                    const active = idx === step;
                    const done = idx < step;
                    return (
                      <button
                        key={st.title}
                        type="button"
                        disabled={idx > step && !canNext}
                        onClick={() => setStep(idx)}
                        className={`w-full flex items-start gap-3 rounded-xl border p-3 text-left transition-all disabled:opacity-50 ${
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
                            {idx + 1}. {st.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">{st.desc}</div>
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
                    <span className="text-muted-foreground">Filial</span>
                    <span className="font-medium truncate max-w-[130px]">{branchId ? getClinic(branchId).name : "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Escopo</span>
                    <span className="font-medium truncate max-w-[130px]">{scope}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Contados</span>
                    <span className="font-medium tabular-nums">{counted} / {items.length}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Divergências</span>
                    <span className={`font-semibold tabular-nums ${divs.length > 0 ? "text-warning" : "text-success"}`}>{divs.length}</span>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-border pt-2">
                    <span className="text-muted-foreground">Acurácia</span>
                    <span className="font-semibold text-primary tabular-nums">{accuracy}%</span>
                  </div>
                  {draftSavedAt && (
                    <div className="border-t border-border pt-2 space-y-1.5">
                      <div className="text-[11px] text-emerald-600 font-medium">
                        Rascunho salvo às {new Date(draftSavedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-destructive hover:text-destructive w-full" onClick={discardDraft}>
                        Descartar rascunho
                      </Button>
                    </div>
                  )}
                </div>
              </aside>

              <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
                {step === 0 && (
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-base font-semibold">Selecione a filial</h3>
                      <p className="text-xs text-muted-foreground">Escolha a unidade onde a contagem física será realizada.</p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {allowedBranches.map(c => (
                        <OptionCard
                          key={c.id}
                          selected={branchId === c.id}
                          onClick={() => { setBranch(c.id); setCounts({}); }}
                          icon={MapPin}
                          title={c.name}
                          desc={`${c.city || "Unidade"} · ${materials.reduce((a, m) => a + balanceOf(s, m.id, c.id), 0)} un em estoque`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-base font-semibold">Escopo da contagem</h3>
                      <p className="text-xs text-muted-foreground">Defina se o inventário será completo ou cíclico por categoria.</p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-medium">Contagem cega</div>
                        <div className="text-xs text-muted-foreground">Esconde o saldo do sistema durante a contagem para evitar viés</div>
                      </div>
                      <Switch checked={blind} onCheckedChange={setBlind} />
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <OptionCard
                        selected={scope === "Completo"}
                        onClick={() => { setScope("Completo"); setCounts({}); }}
                        icon={Boxes}
                        title="Inventário completo"
                        desc={`Todos os ${materials.length} itens da filial`}
                      />
                      {categories.filter(c => materials.some(m => m.category === c)).map(c => (
                        <OptionCard
                          key={c}
                          selected={scope === c}
                          onClick={() => { setScope(c); setCounts({}); }}
                          icon={catIcons[c] ?? Shapes}
                          title={`Cíclico · ${c}`}
                          desc={`${materials.filter(m => m.category === c).length} itens`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold">Contagem física</h3>
                        <p className="text-xs text-muted-foreground">Informe a quantidade encontrada ou use o leitor de código de barras.</p>
                      </div>
                      <Badge variant="outline" className="tabular-nums">{counted} / {items.length} contados</Badge>
                    </div>
                    <StockCodeScanner
                      catalog={materials}
                      onMaterial={id => {
                        const m = getMaterial(id);
                        if (!items.some(i => i.id === id)) return toast.error("Material fora do escopo");
                        setQ(m.name);
                        setCounts(prev => ({ ...prev, [id]: String(Number(prev[id] || 0) + 1) }));
                      }}
                    />
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input className="pl-9" placeholder="Buscar por nome ou código..." value={q} onChange={e => setQ(e.target.value)} />
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-primary transition-all" style={{ width: `${(counted / Math.max(1, items.length)) * 100}%` }} />
                    </div>
                    <div className="rounded-xl border border-border divide-y divide-border bg-card">
                      {shown.slice(0, 150).map(r => (
                        <div key={r.m.id} className="flex items-center gap-3 p-3">
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">{r.m.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {r.m.code} · {r.m.unit}{!blind && ` · sistema: ${r.sys}`}
                            </div>
                          </div>
                          {!blind && r.cnt !== null && (
                            <span className={`text-xs font-semibold w-14 text-right tabular-nums ${r.diff < 0 ? "text-destructive" : r.diff > 0 ? "text-success" : "text-muted-foreground"}`}>
                              {r.diff > 0 ? "+" : ""}{r.diff}
                            </span>
                          )}
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-9 w-9 shrink-0"
                              aria-label={`Diminuir contagem de ${r.m.name}`}
                              onClick={() => {
                                const currentVal = Number(counts[r.m.id] || 0);
                                setCounts({ ...counts, [r.m.id]: String(Math.max(0, currentVal - 1)) });
                              }}
                            >
                              <Minus className="h-4 w-4" />
                            </Button>
                            <Input
                              type="number"
                              min={0}
                              className="h-9 w-24 text-center tabular-nums"
                              placeholder="Contagem"
                              value={counts[r.m.id] ?? ""}
                              onChange={e => setCounts({ ...counts, [r.m.id]: e.target.value })}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-9 w-9 shrink-0"
                              aria-label={`Aumentar contagem de ${r.m.name}`}
                              onClick={() => {
                                const currentVal = Number(counts[r.m.id] || 0);
                                setCounts({ ...counts, [r.m.id]: String(currentVal + 1) });
                              }}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                      {shown.length > 150 && (
                        <div className="p-3 text-center text-xs text-muted-foreground">
                          Mostrando 150 de {shown.length} itens. Use a busca acima para localizar itens específicos.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-semibold">Conciliação e ajustes</h3>
                      <p className="text-xs text-muted-foreground">Revise as divergências encontradas antes de concluir o inventário.</p>
                    </div>
                    {vIn + vOut > policy.limit && (
                      <div className="border border-warning/30 bg-warning/10 p-3.5 rounded-xl text-sm">
                        Divergências de <strong>{brl(vIn + vOut)}</strong>: aprovação de outro gestor obrigatória antes de alterar o saldo.
                      </div>
                    )}
                    <ReviewGrid
                      items={[
                        ["Filial", getClinic(branchId).name],
                        ["Escopo", scope],
                        ["Itens contados", `${counted}/${items.length}`],
                        ["Acurácia", `${accuracy}%`],
                        ["Sobras", brl(vIn)],
                        ["Faltas", brl(vOut)],
                      ]}
                    />
                    <FieldLabel>Divergências ({divs.length})</FieldLabel>
                    <div className="rounded-xl border border-border divide-y divide-border bg-card">
                      {divs.length === 0 && (
                        <div className="p-6 text-center text-sm text-muted-foreground">
                          Sem divergências — estoque conferido.
                        </div>
                      )}
                      {divs.map(r => (
                        <div key={r.m.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                          <span className="truncate font-medium">{r.m.name}</span>
                          <span className="text-muted-foreground shrink-0">{r.sys} → {r.cnt}</span>
                          <span className={`font-semibold shrink-0 tabular-nums ${r.diff < 0 ? "text-destructive" : "text-success"}`}>
                            {r.diff > 0 ? "+" : ""}{r.diff} · {brl(r.diff * r.m.cost)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button variant="outline" disabled={submitting} onClick={step === 0 ? onClose : () => setStep(step - 1)}>
                  {step === 0 ? "Cancelar" : "Voltar"}
                </Button>
                <Button type="button" variant="outline" disabled={submitting} onClick={saveDraft}>
                  <Save className="h-4 w-4 mr-1.5" />
                  Salvar rascunho
                </Button>
                {step === 2 && !blind && (
                  <Button
                    variant="outline"
                    disabled={submitting}
                    onClick={() => setCounts(Object.fromEntries(rows.map(r => [r.m.id, counts[r.m.id] || String(r.sys)])))}
                  >
                    Preencher não contados com saldo
                  </Button>
                )}
              </div>
              {step < 3 ? (
                <Button disabled={!canNext} onClick={() => setStep(step + 1)}>
                  Próxima etapa
                </Button>
              ) : (
                <Button disabled={submitting || !canNext} onClick={() => void finish()}>
                  {submitting ? (
                    <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Processando...</>
                  ) : vIn + vOut > policy.limit ? (
                    "Enviar para aprovação"
                  ) : (
                    `Concluir e ajustar (${divs.length})`
                  )}
                </Button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const TRANSFER_HERO_BG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23111f33'/%3E%3Cstop offset='100%25' stop-color='%230f2f2a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='710' cy='30' r='160' fill='%2314b8a6' fill-opacity='0.12'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%2338bdf8' fill-opacity='0.09'/%3E%3C/svg%3E")`;

const TRANSFER_STEPS = [
  { title: "Rota", desc: "Origem e destino da transferência", icon: RouteIcon },
  { title: "Itens", desc: "Materiais e quantidades", icon: ListChecks },
  { title: "Revisão", desc: "Confirme e solicite", icon: FileCheck2 },
] as const;

export function NewTransferWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStock();
  const vis = useVisibleClinics();
  const defaultFrom = clinics.find((c) => c.kind === "cd")?.id ?? clinics[0]?.id ?? "";
  const defaultTo =
    vis.find((c) => c.kind !== "cd" && c.id !== defaultFrom)?.id ??
    clinics.find((c) => c.id !== defaultFrom)?.id ??
    "";

  const [step, setStep] = useState(0);
  const [fromId, setFrom] = useState(defaultFrom);
  const [toId, setTo] = useState(defaultTo);
  const [items, setItems] = useState<{ materialId: string; qty: number }[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const validItems = items.filter((i) => i.materialId && i.qty > 0);
  const totalUnits = validItems.reduce((a, i) => a + i.qty, 0);
  const value = validItems.reduce((a, i) => a + i.qty * getMaterial(i.materialId).cost, 0);
  const insufficient = validItems.some((i) => balanceOf(s, i.materialId, fromId) < i.qty);
  const progress = Math.round(((step + 1) / TRANSFER_STEPS.length) * 100);
  const canAdvance =
    !saving &&
    (step === 0
      ? Boolean(fromId && toId && fromId !== toId)
      : validItems.length > 0 && !insufficient);

  const catalog = useMemo(() => {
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

  const addItem = (materialId: string) => {
    setItems((prev) => {
      const exists = prev.find((i) => i.materialId === materialId);
      if (exists) {
        return prev.map((i) => (i.materialId === materialId ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { materialId, qty: 1 }];
    });
  };

  const finish = () => {
    if (!canAdvance || saving) return;
    setSaving(true);
    void createTransfer({ fromId, toId, items: validItems }).then((e) => {
      setSaving(false);
      if (e) return toast.error(e);
      toast.success("Transferência solicitada com sucesso.");
      onClose();
    });
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[960px] p-0 gap-0 flex flex-col overflow-hidden bg-background"
      >
        <div
          className="relative shrink-0 px-6 pt-6 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: TRANSFER_HERO_BG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-teal-500/20 text-teal-200 border border-teal-400/30 hover:bg-teal-500/20">
                <Truck className="h-3 w-3 mr-1" />
                Nova Transferência
              </Badge>
              <Badge className="bg-white/10 text-slate-200 border border-white/15 hover:bg-white/10">
                {validItems.length} {validItems.length === 1 ? "item" : "itens"} · {brl(value)}
              </Badge>
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {TRANSFER_STEPS.length} · {progress}%
            </span>
          </div>

          <div className="mt-3">
            <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Equilibre o estoque entre unidades
            </SheetTitle>
            <SheetDescription className="text-slate-300 text-sm mt-1">
              Solicitação → aprovação → separação → trânsito → recebimento. Monte a rota e os materiais a enviar.
            </SheetDescription>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-400 to-sky-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="w-full md:w-[270px] shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <nav className="space-y-1.5">
              {TRANSFER_STEPS.map((sStep, idx) => {
                const Icon = sStep.icon;
                const isActive = idx === step;
                const isDone = idx < step;
                return (
                  <button
                    key={sStep.title}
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
                      <div className="text-sm font-semibold leading-tight truncate">{sStep.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-snug">{sStep.desc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5 text-xs">
              <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                Resumo da transferência
              </div>
              <div className="space-y-1.5 text-muted-foreground">
                <div className="flex justify-between gap-2">
                  <span>Origem</span>
                  <span className="font-medium text-foreground truncate max-w-[140px]">
                    {fromId ? getClinic(fromId).name : "—"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Destino</span>
                  <span className="font-medium text-foreground truncate max-w-[140px]">
                    {toId ? getClinic(toId).name : "—"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Itens / Volume</span>
                  <span className="font-medium text-foreground">
                    {validItems.length} · {totalUnits} un
                  </span>
                </div>
                <div className="pt-1.5 border-t border-border flex justify-between gap-2">
                  <span className="font-medium text-foreground">Valor estimado</span>
                  <span className="font-bold text-primary">{brl(value)}</span>
                </div>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {step === 0 && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Unidade de origem</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      De onde o estoque será separado e expedido.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {clinics.map((c) => {
                      const selected = fromId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setFrom(c.id);
                            if (toId === c.id) setTo(vis.find((x) => x.id !== c.id)?.id ?? "");
                          }}
                          className={`text-left rounded-xl border p-4 transition-all ${
                            selected
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                              : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                                  selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                                }`}
                              >
                                <MapPin className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold truncate">{c.name}</div>
                                <div className="text-xs text-muted-foreground truncate">
                                  {c.kind === "cd" ? "Centro de Distribuição" : c.city || "Unidade clínica"}
                                </div>
                              </div>
                            </div>
                            {selected && (
                              <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                                <Check className="h-3 w-3" />
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-border">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Unidade de destino</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Para onde o material será enviado e recebido.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {vis
                      .filter((c) => c.id !== fromId)
                      .map((c) => {
                        const selected = toId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setTo(c.id)}
                            className={`text-left rounded-xl border p-4 transition-all ${
                              selected
                                ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                                : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                                    selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  <Truck className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold truncate">{c.name}</div>
                                  <div className="text-xs text-muted-foreground truncate">
                                    {c.kind === "cd" ? "Centro de Distribuição" : c.city || "Unidade clínica"}
                                  </div>
                                </div>
                              </div>
                              {selected && (
                                <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                                  <Check className="h-3 w-3" />
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Itens da transferência ({validItems.length})
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      Disponível em <strong className="text-foreground">{getClinic(fromId).name}</strong>
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                      Nenhum item adicionado. Use o catálogo abaixo para incluir materiais.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {items.map((line) => {
                        const mat = getMaterial(line.materialId);
                        const available = balanceOf(s, line.materialId, fromId);
                        const over = available < line.qty;
                        return (
                          <div
                            key={line.materialId}
                            className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                              over ? "border-destructive/40 bg-destructive/5" : "border-border bg-card"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium truncate">{mat.name}</div>
                              <div className={`text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>
                                Disponível: {available} {mat.unit} · {brl(mat.cost)}/{mat.unit}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Input
                                type="number"
                                min={1}
                                value={line.qty}
                                onChange={(e) =>
                                  setItems((prev) =>
                                    prev.map((x) =>
                                      x.materialId === line.materialId
                                        ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) }
                                        : x,
                                    ),
                                  )
                                }
                                className="w-24 h-8 text-right font-semibold"
                              />
                              <span className="text-xs text-muted-foreground w-8">{mat.unit}</span>
                              <span className="text-sm font-semibold min-w-[78px] text-right">
                                {brl(line.qty * mat.cost)}
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => setItems((prev) => prev.filter((x) => x.materialId !== line.materialId))}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {insufficient && (
                    <p className="text-xs text-destructive">
                      Há itens com quantidade acima do disponível na origem. Ajuste antes de avançar.
                    </p>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-border">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Adicionar do catálogo</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Busque por nome, código ou categoria. Clique para incluir na transferência.
                    </p>
                  </div>
                  <div className="relative">
                    <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar material..."
                      className="pl-9"
                    />
                  </div>
                  <div className="rounded-xl border border-border divide-y divide-border max-h-[260px] overflow-y-auto">
                    {catalog.map((m) => {
                      const inCart = items.find((i) => i.materialId === m.id);
                      const available = balanceOf(s, m.id, fromId);
                      return (
                        <div
                          key={m.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{m.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {m.code} · Disp. {available} {m.unit} · {brl(m.cost)}/{m.unit}
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={inCart ? "secondary" : "outline"}
                            onClick={() => addItem(m.id)}
                          >
                            <Plus className="h-3.5 w-3.5 mr-1" />
                            {inCart ? `+1 (${inCart.qty})` : "Adicionar"}
                          </Button>
                        </div>
                      );
                    })}
                    {catalog.length === 0 && (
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
                  <h3 className="text-sm font-semibold text-foreground">Revisão da transferência</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Confira a rota e os itens antes de abrir a solicitação logística.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Origem</div>
                    <div className="text-sm font-semibold mt-1 truncate">{getClinic(fromId).name}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Destino</div>
                    <div className="text-sm font-semibold mt-1 truncate">{getClinic(toId).name}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Volume</div>
                    <div className="text-sm font-semibold mt-1">
                      {validItems.length} itens · {totalUnits} un
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Valor estimado</div>
                    <div className="text-sm font-bold text-primary mt-1">{brl(value)}</div>
                  </div>
                </div>

                <div className="rounded-xl border border-border overflow-hidden">
                  <div className="bg-muted/40 px-4 py-2.5 border-b border-border text-xs font-semibold text-muted-foreground flex justify-between">
                    <span>Itens a transferir</span>
                    <span>Status inicial: Solicitada</span>
                  </div>
                  <div className="divide-y divide-border max-h-[300px] overflow-y-auto">
                    {validItems.map((line) => {
                      const mat = getMaterial(line.materialId);
                      return (
                        <div key={line.materialId} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{mat.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {mat.code} · {brl(mat.cost)} / {mat.unit}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-semibold">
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
            {step < TRANSFER_STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canAdvance}>
                Avançar
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button type="button" onClick={finish} disabled={!canAdvance}>
                <ArrowLeftRight className="h-4 w-4 mr-1.5" />
                {saving ? "Solicitando..." : "Solicitar transferência"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

const LOT_HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/></svg>`,
)}")`;

export function NewLotWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const stock = useStock();
  const advanced = useAdvancedStock();
  const ses = useStockSession();
  const vis = useVisibleClinics().filter((c) => ses.can("estoque.movimentar", c.id));
  const controlled = materials.filter((m) => m.lotControl);
  const lotMaterials = controlled.length ? controlled : materials;
  const [step, setStep] = useState(0);
  const [materialId, setMaterial] = useState(lotMaterials[0]?.id ?? "");
  const [clinicId, setClinic] = useState(vis[0]?.id ?? clinics[0]?.id ?? "");
  const [lot, setLot] = useState("");
  const [expires, setExpires] = useState("");
  const [qty, setQty] = useState(10);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  const material = getMaterial(materialId);
  const clinic = getClinic(clinicId);
  const daysLeft = expires ? daysUntil(expires) : null;
  const alertDays = advanced.alertDays;
  const expiryTone =
    daysLeft === null
      ? null
      : daysLeft < 0
        ? { label: "Já vencido", className: "bg-destructive/10 text-destructive border-destructive/30" }
        : daysLeft <= alertDays
          ? { label: `Entra em alerta (${daysLeft} dias)`, className: "bg-warning/10 text-warning border-warning/30" }
          : { label: `Válido · ${daysLeft} dias`, className: "bg-success/10 text-success border-success/30" };

  const existingLots = stock.lots.filter((l) => l.materialId === materialId && l.clinicId === clinicId && l.qty > 0);
  const sameLot = existingLots.find((l) => l.lot.trim().toLowerCase() === lot.trim().toLowerCase());
  const balance = balanceOf(stock, materialId, clinicId);
  const estimatedValue = qty * material.cost;

  const steps = [
    { title: "Material", desc: "Item com rastreio de lote", icon: Package },
    { title: "Lote e validade", desc: "Filial, número, data e qtd.", icon: Hash },
    { title: "Revisão", desc: "Confirmar registro", icon: CalendarClock },
  ];
  const progressPct = Math.round(((step + 1) / steps.length) * 100);

  const filteredMaterials = lotMaterials.filter((m) => {
    const needle = query.trim().toLowerCase();
    return !needle || `${m.name} ${m.code} ${m.sku}`.toLowerCase().includes(needle);
  });

  const canNext =
    step === 0
      ? Boolean(materialId)
      : step === 1
        ? Boolean(clinicId) && lot.trim().length > 0 && Boolean(expires) && qty > 0 && (daysLeft === null || daysLeft >= 0)
        : Boolean(materialId) && Boolean(clinicId) && lot.trim().length > 0 && Boolean(expires) && qty > 0;

  const finish = () => {
    if (busy || !canNext) return;
    setBusy(true);
    void addLot({ materialId, clinicId, lot: lot.trim(), expires, qty }).then((error) => {
      setBusy(false);
      if (error) return toast.error(error);
      toast.success("Lote registrado");
      onClose();
    });
  };

  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[1020px] p-0 flex flex-col gap-0 overflow-hidden bg-background">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: LOT_HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                  <CalendarClock className="h-3.5 w-3.5" /> Novo lote
                </span>
                <span className="inline-flex items-center rounded-full bg-teal-500/15 border border-teal-400/25 px-2.5 py-0.5 text-[11px] font-medium text-teal-200">
                  FEFO · alerta em {alertDays} dias
                </span>
              </div>
              <SheetTitle className="text-xl font-bold tracking-tight text-white">
                Validade sob controle, zero desperdício
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-300">
                Registre lote e validade por filial para alertas e saída FEFO nas operações.
              </SheetDescription>
            </div>
            <div className="text-right shrink-0 text-xs font-medium text-slate-300">
              Etapa {step + 1} de {steps.length} · {progressPct}%
            </div>
          </div>
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-teal-300 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {vis.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <MapPin className="h-10 w-10 text-muted-foreground" />
            <div className="text-base font-semibold">Sem permissão para movimentar estoque</div>
            <p className="text-sm text-muted-foreground max-w-md">
              Seu perfil não pode registrar lotes nas filiais visíveis.
            </p>
            <Button variant="outline" onClick={onClose}>Fechar</Button>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
              <aside className="w-full md:w-[270px] shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
                <nav className="space-y-1.5">
                  <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Etapas do lote
                  </div>
                  {steps.map((item, idx) => {
                    const Icon = item.icon;
                    const active = idx === step;
                    const done = idx < step;
                    return (
                      <button
                        key={item.title}
                        type="button"
                        disabled={idx > step && !canNext}
                        onClick={() => setStep(idx)}
                        className={`w-full text-left rounded-xl px-3 py-2.5 transition-all flex items-start gap-3 border disabled:opacity-45 ${
                          active
                            ? "bg-background border-primary/40 shadow-sm"
                            : done
                              ? "bg-background/60 border-transparent hover:border-border"
                              : "border-transparent text-muted-foreground hover:bg-background/40"
                        }`}
                      >
                        <div
                          className={`mt-0.5 h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? "bg-primary text-primary-foreground"
                              : done
                                ? "bg-emerald-500/15 text-emerald-600"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold leading-tight">{item.title}</div>
                          <div className="text-xs text-muted-foreground mt-0.5">{item.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </nav>

                <div className="rounded-xl border border-border bg-background p-3.5 space-y-2 text-xs">
                  <div className="font-semibold uppercase tracking-wider text-[10px] text-muted-foreground">Resumo</div>
                  <div className="flex justify-between gap-2 text-muted-foreground">
                    <span>Material</span>
                    <span className="font-medium text-foreground truncate max-w-[140px]">{material.name || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-muted-foreground">
                    <span>Filial</span>
                    <span className="font-medium text-foreground truncate max-w-[140px]">{clinic.name || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-muted-foreground">
                    <span>Lote</span>
                    <span className="font-medium text-foreground">{lot.trim() || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-muted-foreground">
                    <span>Qtd.</span>
                    <span className="font-medium text-foreground">{qty} {material.unit}</span>
                  </div>
                  <div className="pt-1.5 border-t border-border flex justify-between gap-2">
                    <span className="text-foreground font-medium">Valor est.</span>
                    <span className="font-bold text-primary">{brl(estimatedValue)}</span>
                  </div>
                </div>
              </aside>

              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
                  {step === 0 && (
                    <>
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold">Selecione o material</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Preferência para itens com controle de lote ativo no cadastro.
                          </p>
                        </div>
                        <div className="relative w-full sm:w-72">
                          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                          <Input className="pl-9" placeholder="Código, SKU ou nome" value={query} onChange={(e) => setQuery(e.target.value)} />
                        </div>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2 max-h-[52vh] overflow-y-auto pr-1">
                        {filteredMaterials.map((m) => {
                          const selected = m.id === materialId;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setMaterial(m.id)}
                              className={`text-left rounded-xl border p-3.5 transition-all ${
                                selected
                                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                                  : "border-border bg-card hover:border-primary/40"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold truncate">{m.name}</div>
                                  <div className="text-xs text-muted-foreground mt-0.5">
                                    {m.code} · saldo {balanceOf(stock, m.id, clinicId)} {m.unit}
                                  </div>
                                </div>
                                {m.lotControl && (
                                  <Badge variant="outline" className="shrink-0 text-[10px]">Lote</Badge>
                                )}
                              </div>
                            </button>
                          );
                        })}
                        {!filteredMaterials.length && (
                          <div className="sm:col-span-2 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                            Nenhum material encontrado.
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {step === 1 && (
                    <>
                      <div>
                        <h3 className="text-base font-semibold">Dados do lote</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Informe filial, número, validade e quantidade física deste lote.
                        </p>
                      </div>
                      <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="lot-branch">Filial</Label>
                          <select
                            id="lot-branch"
                            className={selectCls}
                            value={clinicId}
                            onChange={(e) => setClinic(e.target.value)}
                          >
                            {vis.map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="lot-number">Número do lote</Label>
                          <Input id="lot-number" autoFocus value={lot} onChange={(e) => setLot(e.target.value)} placeholder="Ex.: L2701" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="lot-expires">Validade</Label>
                          <Input id="lot-expires" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
                          {expiryTone && (
                            <Badge variant="outline" className={expiryTone.className}>{expiryTone.label}</Badge>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="lot-qty">Quantidade</Label>
                          <Input
                            id="lot-qty"
                            type="number"
                            min={1}
                            value={qty}
                            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                          />
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-3">
                        <div className="rounded-xl border border-border bg-card px-4 py-3">
                          <div className="text-xs text-muted-foreground">Saldo atual na filial</div>
                          <div className="text-lg font-semibold mt-1">{balance} {material.unit}</div>
                        </div>
                        <div className="rounded-xl border border-border bg-card px-4 py-3">
                          <div className="text-xs text-muted-foreground">Lotes ativos neste item</div>
                          <div className="text-lg font-semibold mt-1">{existingLots.length}</div>
                        </div>
                        <div className="rounded-xl border border-border bg-card px-4 py-3">
                          <div className="text-xs text-muted-foreground">Valor estimado</div>
                          <div className="text-lg font-semibold mt-1 text-primary">{brl(estimatedValue)}</div>
                        </div>
                      </div>

                      {sameLot && (
                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
                          Já existe o lote <span className="font-semibold">{sameLot.lot}</span> nesta filial
                          ({sameLot.qty} {material.unit} · val. {sameLot.expires.split("-").reverse().join("/")}). Confira se não está duplicando.
                        </div>
                      )}
                      {daysLeft !== null && daysLeft < 0 && (
                        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                          Não é permitido registrar lote com validade já vencida.
                        </div>
                      )}
                    </>
                  )}

                  {step === 2 && (
                    <>
                      <div>
                        <h3 className="text-base font-semibold">Conferência final</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Ao confirmar, o lote entra no controle de validade da filial selecionada.
                        </p>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {[
                          ["Material", material.name],
                          ["Código", material.code],
                          ["Filial", clinic.name],
                          ["Lote", lot.trim()],
                          ["Validade", expires.split("-").reverse().join("/")],
                          ["Quantidade", `${qty} ${material.unit}`],
                          ["Valor estimado", brl(estimatedValue)],
                          ["Situação", expiryTone?.label ?? "—"],
                        ].map(([label, value]) => (
                          <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
                            <div className="text-xs text-muted-foreground">{label}</div>
                            <div className="text-sm font-semibold mt-1 break-words">{value}</div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <div className="shrink-0 border-t border-border bg-muted/10 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                  <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
                  <div className="flex items-center gap-2">
                    {step > 0 && (
                      <Button type="button" variant="outline" disabled={busy} onClick={() => setStep(step - 1)}>
                        <ArrowLeft className="h-4 w-4 mr-1.5" />
                        Voltar
                      </Button>
                    )}
                    {step < 2 ? (
                      <Button type="button" disabled={!canNext || busy} onClick={() => setStep(step + 1)}>
                        Continuar
                        <ArrowRight className="h-4 w-4 ml-1.5" />
                      </Button>
                    ) : (
                      <Button type="button" disabled={!canNext || busy} onClick={finish}>
                        {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
                        Registrar lote
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
