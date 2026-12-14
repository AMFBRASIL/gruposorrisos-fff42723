import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { OrderFigures, OrderLines, OrderStageBoard } from './order-board';
import { ProcurementContext } from './procurement-context';
import { OrderActivity } from './order-activity';
import { stageCursor, workflowAssignee } from '@/lib/order-workflow';
import { useProcurementErp as useErp, useProcurementSession as useSession, branchName, userName, actions, saveDraft, statusLabels } from "@/lib/procurement-live";
import { useStock, materials, categories, getMaterial, balanceOf, brl, distributionId } from "@/lib/stock-live";
import type { Order, Priority } from "@/lib/orders";
import { WizardShell, WizardFooter, OptionCard } from "@/components/erp-wizard";
import { StockCodeScanner } from './stock-code-scanner';
import { fefo } from '@/lib/stock-intelligence';
import { Leaf, Gauge, Flame, Siren, ChevronLeft, ChevronRight, ShoppingCart } from "lucide-react";
import { Check, CheckCircle2, Lock, Printer, Search, Trash2, ClipboardList, PackageSearch, FileCheck2 } from "lucide-react";
import { Upload, Store, ClipboardPenLine } from 'lucide-react';
import { OrderCsvImport } from './order-csv-import';
import { OrderReview } from './order-review';
import { CurrencyInput } from './ui/currency-input';
import { usePurchasing, saveSupplierRequest } from '@/lib/procurement-live';
import type { ImportItem } from '@/lib/order-csv';
import type { SupplierRequest } from '@/lib/supplier-orders';

const sel = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
export const priorityMeta: Record<Priority, string> = { baixa: "bg-muted text-muted-foreground", normal: "bg-info/10 text-info border-info/30", alta: "bg-warning/10 text-warning border-warning/30", urgente: "bg-destructive/10 text-destructive border-destructive/30" };

const prioIcons = { baixa: Leaf, normal: Gauge, alta: Flame, urgente: Siren };
const prioDesc = { baixa: "Até 10 dias", normal: "Fluxo padrão, 5 dias", alta: "Até 48 horas", urgente: "Mesmo dia, notifica o CD" };

const HERO_BG_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='240' viewBox='0 0 640 240'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23020617'/%3E%3Cstop offset='55%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%23082f49'/%3E%3C/linearGradient%3E%3Cpattern id='grid' width='32' height='32' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 32 0 L 0 0 0 32' fill='none' stroke='rgba(148,163,184,0.10)' stroke-width='1'/%3E%3C/pattern%3E%3CradialGradient id='glow1' cx='82%25' cy='18%25' r='55%25'%3E%3Cstop offset='0%25' stop-color='rgba(56,189,248,0.28)'/%3E%3Cstop offset='100%25' stop-color='rgba(56,189,248,0)'/%3E%3C/radialGradient%3E%3CradialGradient id='glow2' cx='15%25' cy='90%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(16,185,129,0.20)'/%3E%3Cstop offset='100%25' stop-color='rgba(16,185,129,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='640' height='240' fill='url(%23g)'/%3E%3Crect width='640' height='240' fill='url(%23grid)'/%3E%3Crect width='640' height='240' fill='url(%23glow1)'/%3E%3Crect width='640' height='240' fill='url(%23glow2)'/%3E%3Cg stroke='rgba(255,255,255,0.07)' fill='none'%3E%3Ccircle cx='540' cy='48' r='76'/%3E%3Ccircle cx='540' cy='48' r='116'/%3E%3C/g%3E%3C/svg%3E")`;

const ORDER_SHEET_CLASS =
  "w-full sm:max-w-[1040px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4";

export function NewOrderDialog({ open, onClose, initial, initialRequest }: { open: boolean; onClose: () => void; initial?: Order; initialRequest?: SupplierRequest }) {
  const s = useErp(); const ses = useSession(); const st = useStock();
  const allowed = s.branches.filter(b => b.type !== "administracao" && b.active && ses.can("pedidos.criar", b.id) && ses.visible.includes(b.id));
  const seedItems = initial?.items.map((i) => ({ materialId: i.materialId, requested: i.requested }))
    ?? initialRequest?.items.map((i) => ({ materialId: i.materialId, requested: i.requested, unitPrice: i.unitPrice, supplierCode: i.supplierCode }))
    ?? [];
  const [step, setStep] = useState(seedItems.length > 0 ? 2 : 0);
  const [branchId, setBranch] = useState(initial?.branchId ?? initialRequest?.branchId ?? (ses.filter !== "all" ? ses.filter : allowed[0]?.id ?? ""));
  const [priority, setPriority] = useState<Priority>((initial?.priority ?? initialRequest?.priority ?? "normal") as Priority);
  const [desiredDate, setDate] = useState(initial?.desiredDate ?? initialRequest?.desiredDate ?? new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
  const [notes, setNotes] = useState(initial?.notes ?? initialRequest?.notes ?? "");
  const [cart, setCart] = useState<ImportItem[]>(seedItems);
  const { sup } = usePurchasing();
  const [target, setTarget] = useState(initialRequest ? "supplier" : "cd");
  const [supplierId, setSupplierId] = useState(initialRequest?.supplierId ?? (sup[0]?.id ?? ""));
  const [mode, setMode] = useState("manual");
  const [file, setFile] = useState<string | undefined>(initialRequest?.file);
  const [q, setQ] = useState(""); const [cat, setCat] = useState("Todas");
  const [draftId, setDraftId] = useState<string | undefined>(initial?.id ?? initialRequest?.id);
  const [saving, setSaving] = useState(false);
  const draftNumber = initial?.number ?? initialRequest?.number;
  const isDraftStatus = initial?.status === "rascunho" || initialRequest?.status === "rascunho" || (!initial && !initialRequest && !!draftId);
  const [csvReady, setCsvReady] = useState<ImportItem[]>([]);
  const [csvPending, setCsvPending] = useState(0);
  const found = useMemo(() => materials.filter(m => (cat === "Todas" || m.category === cat) && `${m.name} ${m.code} ${m.sku}`.toLowerCase().includes(q.toLowerCase())), [q, cat]);
  const cd = distributionId();
  const avail = (mid: string) => balanceOf(st, mid, cd) - (st.balances.find(b => b.materialId === mid && b.clinicId === cd)?.reserved ?? 0);
  const suggested = (mid: string) => { const m = getMaterial(mid); return Math.max(0, m.max - balanceOf(st, mid, branchId)); };
  const steps = [{ title: "Identificação", desc: "Filial, atendimento e prioridade", icon: ClipboardList }, { title: "Origem da lista", desc: "Catálogo manual ou arquivo CSV", icon: Upload }, { title: "Materiais", desc: "Quantidades, unidades e conciliação", icon: PackageSearch }, { title: "Condições", desc: "Prazo e observações", icon: ClipboardPenLine }, { title: "Revisão", desc: "Volumes, saldos e valores", icon: FileCheck2 }];
  const draftItems = cart.length > 0 ? cart : (mode === "csv" ? csvReady : []);
  const itemsOk = (items: ImportItem[]) => items.length > 0 && items.every((i) => Number.isFinite(i.requested) && i.requested > 0);
  const canDraft = !!branchId && !!desiredDate && (target === "cd" || !!supplierId) && itemsOk(draftItems);
  const valid = !!branchId && !!desiredDate && (target === "cd" || !!supplierId) && itemsOk(cart);
  const canNext = step === 0 ? !!branchId && !!desiredDate && (target === "cd" || !!supplierId) : step === 2 || step === 4 ? valid : true;
  const progressPct = Math.round(((step + 1) / steps.length) * 100);
  const estimatedTotal = draftItems.reduce((sum, i) => sum + i.requested * (i.unitPrice ?? getMaterial(i.materialId).cost), 0);

  const finish = (send: boolean) => {
    const items = send ? cart : draftItems;
    if (send && !valid) return toast.error(cart.length === 0 ? "Confirme os materiais do CSV ou adicione itens ao pedido" : "Confira filial, prazo e quantidades");
    if (!send && !canDraft) return toast.error(draftItems.length === 0 ? "Adicione ou concilie ao menos um material para salvar o rascunho" : "Confira filial, prazo e quantidades");
    if (saving) return;
    const partialCsv = !send && mode === "csv" && cart.length === 0 && csvPending > 0;
    const pendingNote = partialCsv ? ` (${csvPending} pendentes ficaram de fora)` : "";
    setSaving(true);
    if (!send && cart.length === 0 && items.length > 0) setCart(items);
    if (target === "supplier") {
      void saveSupplierRequest({ id: draftId ?? initialRequest?.id, branchId, supplierId, priority, desiredDate, notes, items, file }, send).then((result) => {
        setSaving(false);
        if (result.error) return toast.error(result.error);
        if (!send && result.request?.id) setDraftId(result.request.id);
        toast.success(send ? `Pedido ${result.request?.number} aguardando preços` : `Rascunho ${result.request?.number ?? ""} salvo com ${items.length} itens${pendingNote}. Continue depois em Pedidos.`);
        onClose();
      });
      return;
    }
    void saveDraft({ branchId, priority, desiredDate, notes, items }, draftId ?? initial?.id).then(async (r) => {
      if (!r.ok) {
        setSaving(false);
        return toast.error(r.error);
      }
      setDraftId(r.order.id);
      if (send) {
        const e = await actions.submit(r.order.id);
        setSaving(false);
        if (e) return toast.error(e);
        toast.success(`Pedido ${r.order.number} enviado para aprovação`);
      } else {
        setSaving(false);
        toast.success(`Rascunho ${r.order.number} salvo com ${items.length} itens${pendingNote}. Continue em Pedidos → Rascunhos.`);
      }
      onClose();
    });
  };
  if (allowed.length === 0) return <Dialog open={open} onOpenChange={o => !o && onClose()}><DialogContent><DialogHeader><DialogTitle>Sem permissão</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">Seu perfil não pode criar pedidos em nenhuma filial.</p></DialogContent></Dialog>;
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className={ORDER_SHEET_CLASS}>
        {/* Dark top hero banner with progress */}
        <div
          className="relative shrink-0 px-6 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-sm">
                <ShoppingCart className="h-3 w-3" />
                {draftNumber || draftId ? `Editando ${draftNumber ?? "rascunho"}` : "Pedido de Material"}
              </div>
              {isDraftStatus && (
                <div className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200">
                  Rascunho
                </div>
              )}
            </div>
            <span className="text-xs font-medium text-slate-300">
              Etapa {step + 1} de {steps.length} · {progressPct}%
            </span>
          </div>

          <SheetTitle className="mt-2.5 text-xl font-semibold tracking-tight text-white">
            {draftNumber ? `Continuar ${draftNumber}` : "Novo Pedido de Material"}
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
              Etapas do pedido
            </div>
            <ol className="flex md:flex-col gap-2">
              {steps.map((stItem, idx) => {
                const Icon = stItem.icon;
                const active = idx === step;
                const done = idx < step;
                const clickable = idx <= step || canNext;
                return (
                  <li key={stItem.title} className="shrink-0 md:shrink">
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
                          {idx + 1}. {stItem.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground hidden md:block leading-snug mt-0.5">
                          {stItem.desc}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Live summary */}
            <div className="mt-5 hidden md:block rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumo do pedido
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Filial</span>
                <span className="font-medium truncate">{branchName(branchId)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Canal</span>
                <span className="font-medium truncate">{target === "supplier" ? "Fornecedor" : "CD"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Itens</span>
                <span className="font-semibold">{draftItems.length}</span>
              </div>
              <div className="pt-2 border-t border-border flex justify-between gap-2">
                <span className="text-muted-foreground">Estimativa</span>
                <span className="font-bold text-primary">{brl(estimatedTotal)}</span>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
              {step === 0 && (<>
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Filial solicitante</Label><select className={sel} value={branchId} onChange={e => setBranch(e.target.value)}>{allowed.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
                  <div className="space-y-1"><Label>Atendimento</Label><select aria-label="Atendimento do pedido" disabled={!!initial || !!initialRequest} className={sel} value={target} onChange={e => setTarget(e.target.value)}><option value="cd">Centro de Distribuição</option><option value="supplier">Fornecedor definido</option></select></div>
                  {target === 'supplier' && <div className="space-y-1 md:col-span-2"><Label>Fornecedor</Label><select aria-label="Fornecedor do pedido" className={sel} value={supplierId} onChange={e => setSupplierId(e.target.value)}>{sup.map(supplier => <option value={supplier.id} key={supplier.id}>{supplier.name}</option>)}</select></div>}
                  <div className="space-y-1"><Label>Solicitante</Label><Input value={ses.user.name} disabled /></div>
                  <div className="space-y-1"><Label>Data desejada</Label><Input type="date" value={desiredDate} onChange={e => setDate(e.target.value)} /></div>
                </div>
                <Label>Prioridade</Label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {(Object.keys(priorityMeta) as Priority[]).map(p => <OptionCard key={p} selected={priority === p} onClick={() => setPriority(p)} icon={prioIcons[p]} title={p} desc={prioDesc[p]} />)}
                </div>
                <div className="space-y-1"><Label>Observações</Label><Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} /></div>
              </>)}
              {step === 1 && <div className="grid sm:grid-cols-2 gap-4"><Button variant={mode === 'manual' ? 'default' : 'outline'} className="h-28 flex-col gap-3" onClick={() => setMode('manual')}><PackageSearch className="h-7 w-7" />Selecionar no catálogo</Button><Button variant={mode === 'csv' ? 'default' : 'outline'} className="h-28 flex-col gap-3" onClick={() => setMode('csv')}><Upload className="h-7 w-7" />Importar arquivo CSV</Button></div>}
              {step === 2 && (<>
                {mode === "csv" && (
                  <OrderCsvImport
                    onReadyChange={(items, meta) => {
                      setCsvReady((prev) => {
                        if (
                          prev.length === items.length &&
                          prev.every((p, i) => p.materialId === items[i]?.materialId && p.requested === items[i]?.requested)
                        ) {
                          return prev;
                        }
                        return items;
                      });
                      setCsvPending((prev) => (prev === meta.pending ? prev : meta.pending));
                      if (meta.file) setFile((prev) => (prev === meta.file ? prev : meta.file));
                    }}
                    onConfirm={(items, filename) => {
                      if (items.some((i) => cart.some((c) => c.materialId === i.materialId))) {
                        return toast.error("Há materiais já presentes na lista. Remova-os antes de confirmar o arquivo");
                      }
                      setCart([...cart, ...items]);
                      setCsvReady([]);
                      setCsvPending(0);
                      setFile(filename);
                      setMode("manual");
                      toast.success(`${items.length} materiais incluídos`);
                    }}
                  />
                )}
                <div className="flex gap-2">
                  <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Nome, código ou código de barras" value={q} onChange={e => setQ(e.target.value)} /></div>
                  <select className={`${sel} w-56`} value={cat} onChange={e => setCat(e.target.value)}><option>Todas</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
                </div>
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                  {found.map(m => { const inCart = cart.some(c => c.materialId === m.id); return (
                    <Button key={m.id} variant="outline" aria-pressed={inCart} onClick={() => !inCart && setCart([...cart, { materialId: m.id, requested: Math.max(1, suggested(m.id)) }])} className={`h-auto block rounded-lg p-3 text-left whitespace-normal ${inCart ? 'border-primary bg-primary/5' : ''}`}>
                      <div className="text-sm font-medium flex justify-between gap-2">{m.name}{inCart && <Check className="h-4 w-4 shrink-0 text-primary" />}</div>
                      <div className="text-xs text-muted-foreground">{m.code} · {m.unit} · CD disponível: {avail(m.id)}</div>
                    </Button>
                  ); })}
                </div>
                <div className="rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{["Material", "Unidade", "Sugerido", "Quantidade", "Disponibilidade", ""].map(h => <th key={h} className="text-left px-3 py-2 font-medium">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-border">
                      {cart.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">Nenhum material adicionado.</td></tr>}
                      {cart.map(c => { const m = getMaterial(c.materialId); const a = avail(c.materialId); const st2 = a >= c.requested ? ["Disponível", "bg-success/10 text-success border-success/30"] : a > 0 ? ["Parcial", "bg-warning/10 text-warning border-warning/30"] : ["Indisponível", "bg-destructive/10 text-destructive border-destructive/30"]; return (
                        <tr key={c.materialId}>
                          <td className="px-3 py-2">{m.name}</td><td className="px-3 py-2">{m.unit}</td><td className="px-3 py-2 text-muted-foreground">{suggested(c.materialId)}</td>
                          <td className="px-3 py-2"><Input type="number" min={1} className="h-8 w-24" value={c.requested} onChange={e => setCart(cart.map(x => x.materialId === c.materialId ? { ...x, requested: Number(e.target.value) } : x))} /></td>
                          <td className="px-3 py-2"><Badge variant="outline" className={st2[1]}>{st2[0]}</Badge></td>
                          <td className="px-3 py-2"><Button size="icon" variant="ghost" aria-label="Remover" onClick={() => setCart(cart.filter(x => x.materialId !== c.materialId))}><Trash2 className="h-4 w-4" /></Button></td>
                        </tr>
                      ); })}
                    </tbody>
                  </table>
                </div>
              </>)}
              {step === 3 && <div className="space-y-4"><div className="space-y-1"><Label>Data desejada</Label><Input aria-label="Prazo do pedido" type="date" value={desiredDate} onChange={e => setDate(e.target.value)} /></div><div className="space-y-1"><Label>Condições e observações</Label><Textarea maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} /></div>{target === 'supplier' && <div className="space-y-3">{cart.map(i => <div key={i.materialId} className="flex flex-wrap items-center justify-between gap-3"><Label>{getMaterial(i.materialId).name} · preço de referência</Label><CurrencyInput aria-label={`Preço de referência ${getMaterial(i.materialId).name}`} className="w-40" value={i.unitPrice ?? getMaterial(i.materialId).cost} onValueChange={value => setCart(cart.map(c => c.materialId === i.materialId ? { ...c, unitPrice: value === '' ? undefined : value } : c))} /></div>)}</div>}</div>}
              {step === 4 && (
                <div className="space-y-3 text-sm">
                  <div className="grid md:grid-cols-4 gap-3">
                    {[["Filial", branchName(branchId)], ["Prioridade", priority], ["Data desejada", desiredDate.split("-").reverse().join("/")], ["Itens", String(cart.length)]].map(([k, v]) => <div key={k} className="rounded-lg border border-border p-3"><div className="text-xs text-muted-foreground">{k}</div><div className="font-medium capitalize">{v}</div></div>)}
                  </div>
                  <div className="flex gap-2 items-center text-muted-foreground"><Store className="h-4 w-4" />{target === 'supplier' ? sup.find(supplier => supplier.id === supplierId)?.name : 'Centro de Distribuição'}{file && <Badge variant="outline">{file}</Badge>}</div>
                  <ProcurementContext branchId={branchId} items={cart} excludeId={initial?.id} /><OrderReview items={cart} branchId={branchId} external={target === 'supplier'} />
                  {notes && <div className="text-muted-foreground">Obs.: {notes}</div>}
                </div>
              )}
            </div>

            {/* Sticky footer */}
            <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={step === 0 ? onClose : () => setStep((s) => s - 1)}
              >
                {step === 0 ? "Cancelar" : <><ChevronLeft className="h-4 w-4 mr-1" />Voltar</>}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => finish(false)}
                  disabled={!canDraft || saving}
                  title={
                    !canDraft
                      ? draftItems.length === 0
                        ? "Adicione ou concilie materiais para salvar o rascunho"
                        : "Confira filial, prazo e destino"
                      : csvPending > 0 && mode === "csv" && cart.length === 0
                        ? `Salva ${draftItems.length} conciliados; ${csvPending} pendentes ficam de fora`
                        : "Salva para continuar depois"
                  }
                >
                  {saving ? "Salvando..." : "Salvar rascunho"}
                </Button>
                {step < steps.length - 1 ? (
                  <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext || saving}>
                    Próxima etapa
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                ) : (
                  <Button type="button" onClick={() => finish(true)} disabled={!valid || saving}>
                    {target === "supplier" ? "Solicitar preços" : "Enviar pedido"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function OrderSheet({ order, onClose, onEdit }: { order: Order | null; onClose: () => void; onEdit: (o: Order) => void }) {
  const ses = useSession(); const erp = useErp(); const st = useStock();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [section, setSection] = useState<"visao" | "itens" | "historico">("visao");
  const askStage = useRef<(() => void) | null>(null);
  if (!order) return null;
  const o = order;
  const activeStep = o.workflow?.steps[o.workflow.index];
  const place = stageCursor(o.workflow);
  const closed = ["cancelado", "rejeitado", "concluido"].includes(o.status);
  const isCompleted = o.status === "concluido";
  const protocol = `PRT-${o.number}`;
  const lastEvent = o.events[o.events.length - 1];
  const completedAt = lastEvent?.at
    ? `${new Date(lastEvent.at).toLocaleDateString("pt-BR")} às ${new Date(lastEvent.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
    : o.desiredDate.split("-").reverse().join("/");
  const completedBy = lastEvent?.userId ? userName(lastEvent.userId) : userName(o.requesterId);
  const canMove = !closed && ses.can("pedidos.aprovar", o.branchId) && !!place && !place.finished;
  const mayApprove = activeStep ? workflowAssignee(activeStep, ses.user, erp.roles, o.branchId) : ses.can('pedidos.aprovar', o.branchId);
  const done = (e: string | null | Promise<string | null>, msg: string) => { void Promise.resolve(e).then(error => { if (error) return toast.error(error); toast.success(msg); setQty({}); setNote(""); }); };
  const qcol = o.status === "enviado" ? "approved" : o.status === "aprovado" || o.status === "separacao" ? "picked" : o.status === "transporte" || o.status === "recebido_parcial" ? "received" : null;
  const defaultQ = (i: Order["items"][number]) => qcol === "approved" ? i.requested : qcol === "picked" ? Math.min(i.approved, balanceOf(st, i.materialId, order?.sourceId ?? distributionId())) : i.shipped - i.received;
  const val = (i: Order["items"][number]) => qty[i.materialId] ?? defaultQ(i);
  const all = () => Object.fromEntries(o.items.map(i => [i.materialId, val(i)]));

  const flowSteps = ["enviado", "aprovado", "separacao", "transporte", "concluido"];
  const progressPct = o.status === "concluido"
    ? 100
    : ["cancelado", "rejeitado"].includes(o.status)
      ? 0
      : o.workflow?.steps.length
        ? Math.min(100, Math.round(((o.workflow.index + (place?.finished ? 1 : 0.5)) / o.workflow.steps.length) * 100))
        : Math.max(10, Math.round(((flowSteps.indexOf(o.status) + 1) / flowSteps.length) * 100));
  const totalValue = o.items.reduce((sum, i) => sum + i.requested * getMaterial(i.materialId).cost, 0);

  const navItems = [
    { id: "visao" as const, title: "Visão geral & Fluxo", desc: "Etapas, orçamento e contexto", icon: ClipboardList },
    { id: "itens" as const, title: `Itens (${o.items.length})`, desc: "Quantidades, lotes e conferência", icon: PackageSearch },
    { id: "historico" as const, title: "Decisão & Histórico", desc: "Ações, aprovações e comentários", icon: FileCheck2 },
  ];

  return (
    <Sheet open onOpenChange={x => !x && onClose()}>
      <SheetContent side="right" className={ORDER_SHEET_CLASS}>
        {/* Dark top hero banner with progress */}
        <div
          className="relative shrink-0 px-6 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-mono text-sky-200">
                {o.number}
              </span>
              <Badge
                variant="outline"
                className={
                  isCompleted
                    ? "text-[11px] border-emerald-400/40 bg-emerald-500/20 text-emerald-200 inline-flex items-center gap-1"
                    : "text-[11px] border-white/20 bg-white/10 text-white"
                }
              >
                {isCompleted && <CheckCircle2 className="h-3 w-3" />}
                {statusLabels[o.status]}
              </Badge>
              {isCompleted && (
                <Badge variant="outline" className="text-[11px] border-white/20 bg-white/10 text-slate-100 font-mono">
                  Protocolo: {protocol}
                </Badge>
              )}
              {!isCompleted && place?.current && (
                <Badge variant="outline" className="text-[11px] border-emerald-400/30 bg-emerald-500/15 text-emerald-200">
                  Etapa: {place.current.name}
                </Badge>
              )}
            </div>
            <span className="text-xs font-medium text-slate-300">Progresso · {progressPct}%</span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <SheetTitle className="text-xl font-semibold tracking-tight text-white">Pedido {o.number}</SheetTitle>
              <SheetDescription className="mt-1 text-xs text-slate-300">
                {branchName(o.branchId)} · Atendimento: {branchName(o.sourceId)} · Solicitante: {userName(o.requesterId)}
              </SheetDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(o.status === "rascunho" || o.status === "correcao") && o.requesterId === ses.user.id && (
                <Button size="sm" variant="secondary" onClick={() => onEdit(o)}>
                  Continuar rascunho
                </Button>
              )}
              {canMove && (
                <Button size="sm" onClick={() => askStage.current?.()}>
                  {place?.next ? `Avançar para ${place.next.name}` : "Concluir fluxo"}
                </Button>
              )}
            </div>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Body: left rail + right content */}
        <div className="flex flex-1 min-h-0 overflow-hidden flex-col md:flex-row">
          <aside className="shrink-0 max-h-[30dvh] md:max-h-none md:w-64 border-b md:border-b-0 md:border-r border-border bg-muted/25 p-4 md:p-5 overflow-auto">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3 hidden md:block">
              Seções do pedido
            </div>
            <ol className="flex md:flex-col gap-2">
              {navItems.map((item, idx) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <li key={item.id} className="shrink-0 md:shrink">
                    <button
                      type="button"
                      onClick={() => setSection(item.id)}
                      className={`w-full text-left flex items-start gap-3 rounded-xl px-3 py-2.5 transition-all border ${
                        active ? "bg-background border-primary/40 shadow-sm" : "bg-transparent border-transparent hover:bg-muted/60"
                      }`}
                    >
                      <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-xs font-semibold truncate ${active ? "text-foreground" : "text-foreground/80"}`}>
                          {idx + 1}. {item.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground hidden md:block leading-snug mt-0.5">{item.desc}</div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 hidden md:block rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Resumo</div>
              <div className="flex justify-between gap-2"><span className="text-muted-foreground">Prazo</span><span className="font-medium">{o.desiredDate.split("-").reverse().join("/")}</span></div>
              <div className="flex justify-between gap-2"><span className="text-muted-foreground">Prioridade</span><span className="font-medium capitalize">{o.priority}</span></div>
              <div className="flex justify-between gap-2"><span className="text-muted-foreground">Itens</span><span className="font-semibold">{o.items.length}</span></div>
              <div className="pt-2 border-t border-border flex justify-between gap-2"><span className="text-muted-foreground">Valor</span><span className="font-bold text-primary">{brl(totalValue)}</span></div>
            </div>
          </aside>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <div
              className={
                section === "itens"
                  ? "flex min-h-0 flex-1 flex-col overflow-hidden px-6 py-5 text-sm"
                  : "flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5 text-sm"
              }
            >
              {section === "visao" && (
                <>
                  {isCompleted && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-foreground flex items-center gap-2">
                              Pedido concluído e encerrado
                              <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-700 bg-emerald-500/10">
                                <Lock className="h-2.5 w-2.5 mr-1" />
                                Somente leitura
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Este pedido já foi finalizado e não permite mais edições, alterações de itens ou novas ações.
                            </p>
                          </div>
                        </div>
                        <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
                          <Printer className="h-3.5 w-3.5 mr-1.5" />
                          Imprimir protocolo
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-emerald-500/20 text-xs">
                        <div className="rounded-lg bg-background/70 px-3 py-2">
                          <div className="text-[11px] text-muted-foreground">Protocolo de conclusão</div>
                          <div className="font-mono font-semibold text-foreground mt-0.5">{protocol}</div>
                        </div>
                        <div className="rounded-lg bg-background/70 px-3 py-2">
                          <div className="text-[11px] text-muted-foreground">Concluído em</div>
                          <div className="font-semibold text-foreground mt-0.5">{completedAt}</div>
                        </div>
                        <div className="rounded-lg bg-background/70 px-3 py-2">
                          <div className="text-[11px] text-muted-foreground">Registrado por</div>
                          <div className="font-semibold text-foreground mt-0.5 truncate">{completedBy}</div>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                    {[["Filial", branchName(o.branchId)], ["Atendimento", branchName(o.sourceId)], ["Solicitante", userName(o.requesterId)], ["Data desejada", o.desiredDate.split("-").reverse().join("/")]].map(([k, v]) => (
                      <div key={k} className="rounded-xl border border-border bg-card p-3">
                        <div className="text-[11px] text-muted-foreground">{k}</div>
                        <div className="font-semibold mt-0.5">{v}</div>
                      </div>
                    ))}
                  </div>
                  <OrderStageBoard workflow={o.workflow} canAdvance={canMove} askRef={askStage} onAdvance={(text) => done(actions.advance(o.id, text), place?.next ? `Pedido agora está em ${place.next.name}` : "Fluxo concluído")} />
                  <ProcurementContext branchId={o.branchId} items={o.items} excludeId={o.id} />
                  <OrderFigures lines={o.items.map(i => ({ qty: i.requested, price: getMaterial(i.materialId).cost }))} />
                </>
              )}

              {section === "itens" && (
                <>
                  <OrderLines operational lines={o.items.map(i => { const material = getMaterial(i.materialId); return { id: i.materialId, name: material.name, code: material.code, qty: i.requested, unit: material.unit, available: balanceOf(st, i.materialId, o.sourceId), price: material.cost, note: i.note ?? "", approved: i.approved, picked: i.picked, shipped: i.shipped, received: i.received }; })} control={qcol ? (line) => { const item = o.items.find(i => i.materialId === line.id); return item ? <Input type="number" min={0} className="h-8 w-20" value={val(item)} onChange={e => setQty({ ...qty, [line.id]: Number(e.target.value) })} /> : null; } : undefined} />
                  {qcol === 'picked' && <div className="space-y-1 text-xs text-muted-foreground">{o.items.map(i => <p key={i.materialId}>{getMaterial(i.materialId).name}: {fefo(st.lots, i.materialId, o.sourceId, val(i)).allocations.map(l => `${l.lot} · ${l.qty} · ${l.expires}`).join(' / ') || 'Sem lote válido'}</p>)}</div>}
                  {o.items.some(i => i.allocations?.length) && <div className="space-y-1 text-xs text-muted-foreground">{o.items.flatMap(i => (i.allocations ?? []).map(l => <p key={l.lotId}>{getMaterial(i.materialId).name}: {l.lot} · {l.qty}</p>))}</div>}
                  {(qcol === 'received' || qcol === 'picked') && <StockCodeScanner onMaterial={id => { const i = o.items.find(i => i.materialId === id); if (!i) return toast.error('Material não pertence ao pedido'); setQty(prev => ({ ...prev, [id]: Math.min((prev[id] ?? 0) + 1, qcol === 'received' ? i.shipped - i.received : i.approved) })); }} />}
                </>
              )}

              {section === "historico" && (
                <>
                  {isCompleted ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                        <Lock className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>
                          Pedido concluído sob protocolo <strong className="font-mono text-foreground">{protocol}</strong>. Edições e novas ações estão bloqueadas.
                        </span>
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                        <Printer className="h-3.5 w-3.5 mr-1.5" />
                        Imprimir protocolo
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Textarea aria-label="Observação da decisão" placeholder="Observação / motivo / divergência" maxLength={2000} value={note} onChange={e => setNote(e.target.value)} rows={2} />
                      <div className="flex flex-wrap gap-2">
                        {(o.status === "rascunho" || o.status === "correcao") && o.requesterId === ses.user.id && <><Button variant="outline" onClick={() => onEdit(o)}>Editar</Button><Button onClick={() => done(actions.submit(o.id), "Pedido enviado")}>Enviar</Button></>}
                        {o.status === "enviado" && mayApprove && <>
                          <Button onClick={() => done(actions.approve(o.id, all(), note), "Aprovação registrada")}>{activeStep ? 'Aprovar etapa' : 'Aprovar'}</Button>
                          <Button variant="outline" onClick={() => done(actions.reject(o.id, note, true), "Correção solicitada")}>Solicitar correção</Button>
                          <Button variant="outline" className="text-destructive" onClick={() => done(actions.reject(o.id, note), "Pedido rejeitado")}>Rejeitar</Button></>}
                        {(o.status === "aprovado" || o.status === "separacao") && ses.can("pedidos.separar", o.sourceId) && <Button onClick={() => done(actions.pick(o.id, all()), "Separação registrada")}>Registrar separação</Button>}
                        {o.status === "separacao" && ses.can("pedidos.expedir", o.sourceId) && <Button onClick={() => done(actions.ship(o.id), "Pedido expedido")}>Expedir</Button>}
                        {(o.status === "transporte" || o.status === "recebido_parcial") && ses.can("pedidos.receber", o.branchId) && <Button onClick={() => done(actions.receive(o.id, all(), note), "Recebimento registrado")}>Confirmar recebimento</Button>}
                        {o.status === "recebido_parcial" && ses.can("pedidos.receber", o.branchId) && <Button variant="outline" onClick={() => done(actions.close(o.id, note), "Pedido encerrado com divergência")}>Encerrar com divergência</Button>}
                        {["rascunho", "enviado", "correcao", "aprovado"].includes(o.status) && <Button variant="ghost" className="text-destructive" onClick={() => done(actions.cancel(o.id, note), "Pedido cancelado")}>Cancelar</Button>}
                        <Button variant="ghost" onClick={() => { void actions.duplicate(o.id).then(r => { if (r.ok) toast.success(`Rascunho ${r.order.number} criado`); else toast.error(r.error); }); }}>Duplicar</Button>
                        <Button variant="ghost" onClick={() => window.print()}>Imprimir</Button>
                      </div>
                    </>
                  )}
                  <OrderActivity key={o.id} events={o.events} initialNotes={o.notes} readOnly={isCompleted} onComment={async text => { const error = await actions.comment(o.id, text); if (error) { toast.error(error); return false; } toast.success('Observação adicionada'); return true; }} />
                </>
              )}
            </div>

            <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={onClose}>Fechar</Button>
              <div className="flex items-center gap-2">
                {section !== "itens" && <Button type="button" variant="outline" size="sm" onClick={() => setSection("itens")}>Ver itens</Button>}
                {section !== "historico" && <Button type="button" size="sm" onClick={() => setSection("historico")}>Ações e histórico</Button>}
              </div>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
