import { useMemo, useState } from "react";
import {
  Upload,
  ClipboardList,
  FileCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Building2,
  Calendar,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "./ui/sheet";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { CurrencyInput } from "./ui/currency-input";
import { OrderCsvImport } from "./order-csv-import";
import { answerDemoPortalRequest } from "@/lib/supplier-portal-demo";
import { respondSupplierRequest, commentSupplierRequest } from "@/lib/procurement-live";
import { validatePortalPrices, type PortalRequest } from "@/lib/supplier-portal";
import { downloadCsv, exportCsv, type ImportItem } from "@/lib/order-csv";
import type { Material } from "@/lib/stock";
import { brl } from "@/lib/stock";

const HERO_BG_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='240' viewBox='0 0 640 240'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23020617'/%3E%3Cstop offset='55%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%23082f49'/%3E%3C/linearGradient%3E%3Cpattern id='grid' width='32' height='32' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 32 0 L 0 0 0 32' fill='none' stroke='rgba(148,163,184,0.10)' stroke-width='1'/%3E%3C/pattern%3E%3CradialGradient id='glow1' cx='82%25' cy='18%25' r='55%25'%3E%3Cstop offset='0%25' stop-color='rgba(56,189,248,0.28)'/%3E%3Cstop offset='100%25' stop-color='rgba(56,189,248,0)'/%3E%3C/radialGradient%3E%3CradialGradient id='glow2' cx='15%25' cy='90%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(16,185,129,0.20)'/%3E%3Cstop offset='100%25' stop-color='rgba(16,185,129,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='640' height='240' fill='url(%23g)'/%3E%3Crect width='640' height='240' fill='url(%23grid)'/%3E%3Crect width='640' height='240' fill='url(%23glow1)'/%3E%3Crect width='640' height='240' fill='url(%23glow2)'/%3E%3Cg stroke='rgba(255,255,255,0.07)' fill='none'%3E%3Ccircle cx='540' cy='48' r='76'/%3E%3Ccircle cx='540' cy='48' r='116'/%3E%3C/g%3E%3C/svg%3E")`;

const SHEET_CLASS =
  "w-full sm:max-w-[1040px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4";

type ItemExtra = {
  availableQty: number;
  available: "sim" | "parcial" | "nao";
  itemNote: string;
};

const PAYMENT_OPTIONS = [
  "Não informado",
  "À vista",
  "PIX",
  "Boleto 15 dias",
  "Boleto 30 dias",
  "30 / 60 dias",
  "30 / 60 / 90 dias",
  "Cartão corporativo",
];

export function PortalPriceWizard({
  request,
  onClose,
  onSaved,
  live = false,
}: {
  request: PortalRequest;
  onClose: () => void;
  onSaved: () => void;
  live?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"manual" | "csv">("manual");
  const [notes, setNotes] = useState("");
  const [noteLog, setNoteLog] = useState<{ at: string; author: string; text: string }[]>(() =>
    request.responses
      .filter((r) => r.notes?.trim())
      .map((r, idx) => ({
        at: r.created_at,
        author: `${request.payload.supplierName} (v${idx + 1})`,
        text: r.notes.trim(),
      })),
  );
  const [file, setFile] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [csvApplied, setCsvApplied] = useState(0);
  const [showCsvImporter, setShowCsvImporter] = useState(true);

  const authorName = request.payload.supplierName || "Fornecedor";

  function addNote() {
    const trimmed = notes.trim();
    if (!trimmed) return;
    setNoteLog((prev) => [...prev, { at: new Date().toISOString(), author: authorName, text: trimmed }]);
    setNotes("");
  }

  // Filter & sort for items
  const [itemQuery, setItemQuery] = useState("");
  const [sortBy, setSortBy] = useState<"default" | "name" | "price_desc" | "price_asc">("default");

  // Extra commercial fields (legacy parity)
  const [deliveryDate, setDeliveryDate] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("Não informado");
  const [discountType, setDiscountType] = useState<"none" | "percent" | "fixed">("none");
  const [discountValue, setDiscountValue] = useState<number | "">(0);

  const [items, setItems] = useState<ImportItem[]>(
    request.payload.items.map((i) => ({
      materialId: i.materialId,
      requested: i.requested,
      unitPrice: request.responses.at(-1)?.items.find((x) => x.materialId === i.materialId)?.unitPrice,
    })),
  );

  const [extras, setExtras] = useState<Record<string, ItemExtra>>(() =>
    Object.fromEntries(
      request.payload.items.map((i) => [
        i.materialId,
        { availableQty: i.requested, available: "sim", itemNote: "" },
      ]),
    ),
  );

  const setExtra = (id: string, patch: Partial<ItemExtra>) =>
    setExtras((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const catalog: Material[] = request.payload.items.map((i) => ({
    id: i.materialId,
    name: i.name,
    code: i.code,
    sku: i.code,
    unit: i.unit,
    barcode: i.barcode,
    category: "",
    brand: "",
    cost: 0,
    min: 0,
    max: 0,
    lotControl: false,
  }));

  const steps = [
    { title: "Origem dos preços", desc: "Preenchimento manual ou CSV", icon: Upload },
    { title: "Itens e condições", desc: "Preços, disponibilidade e prazo", icon: ClipboardList },
    { title: "Revisão e envio", desc: "Confira os valores da proposta", icon: FileCheck2 },
  ] as const;

  const offeredPreview = useMemo(
    () =>
      items.map((i) => {
        const ex = extras[i.materialId];
        const offered = ex?.available === "nao" ? 0 : (ex?.availableQty ?? i.requested);
        return {
          materialId: i.materialId,
          requested: offered,
          unitPrice: i.unitPrice,
          supplierCode: i.supplierCode,
          note: ex?.itemNote?.trim() || undefined,
        };
      }),
    [items, extras],
  );
  const valid = !validatePortalPrices(request, offeredPreview);
  const filledCount = items.filter(
    (i) => i.unitPrice !== undefined && Number.isFinite(i.unitPrice) && i.unitPrice >= 0,
  ).length;
  const missingItems = items.filter(
    (i) => i.unitPrice === undefined || !Number.isFinite(i.unitPrice) || i.unitPrice < 0,
  );

  function applyCsvPrices(data: ImportItem[], filename: string) {
    const byId = new Map(
      data
        .filter((row) => row.materialId && row.unitPrice !== undefined && Number.isFinite(row.unitPrice) && row.unitPrice >= 0)
        .map((row) => [row.materialId, row]),
    );
    const next = items.map((item) => {
      const hit = byId.get(item.materialId);
      if (!hit) return item;
      return {
        ...item,
        // Mantém a quantidade solicitada pelo pedido; só traz preço/código do CSV
        unitPrice: hit.unitPrice,
        supplierCode: hit.supplierCode ?? item.supplierCode,
      };
    });
    const applied = next.filter((item) => byId.has(item.materialId)).length;
    if (applied === 0) {
      toast.error("Nenhum preço do CSV bateu com os itens deste pedido. Vincule os produtos e tente de novo.");
      setShowCsvImporter(true);
      return;
    }
    setItems(next);
    setFile(filename);
    setCsvApplied(applied);
    setShowCsvImporter(false);
    toast.success(
      applied === items.length
        ? `${applied} preços aplicados da planilha. Revise e envie.`
        : `${applied} preços aplicados. ${items.length - applied} item(ns) ainda precisam de preço manual.`,
    );
    setStep(1);
  }

  const grossSubtotal = items.reduce((sum, i) => {
    const ex = extras[i.materialId];
    const qty = ex?.available === "nao" ? 0 : (ex?.availableQty ?? i.requested);
    return sum + qty * (i.unitPrice ?? 0);
  }, 0);

  const discountAmount = (() => {
    const val = typeof discountValue === "number" ? discountValue : 0;
    if (discountType === "percent") return Math.min(grossSubtotal, (grossSubtotal * Math.max(0, Math.min(100, val))) / 100);
    if (discountType === "fixed") return Math.min(grossSubtotal, Math.max(0, val));
    return 0;
  })();

  const finalTotal = Math.max(0, grossSubtotal - discountAmount);
  const progressPct = Math.round(((step + 1) / steps.length) * 100);
  const canNext =
    !busy &&
    (step === 0
      ? mode === "manual" || csvApplied > 0 || filledCount > 0
      : valid);

  const visibleItems = useMemo(() => {
    const needle = itemQuery.trim().toLowerCase();
    const isMissing = (i: ImportItem) => i.unitPrice === undefined || !Number.isFinite(i.unitPrice) || i.unitPrice < 0;
    let filtered = items.filter((i) => {
      if (!needle) return true;
      const m = request.payload.items.find((x) => x.materialId === i.materialId);
      return `${m?.code ?? ""} ${m?.name ?? ""}`.toLowerCase().includes(needle);
    });
    if (sortBy === "name") {
      filtered = [...filtered].sort((a, b) => {
        const ma = request.payload.items.find((x) => x.materialId === a.materialId)?.name ?? "";
        const mb = request.payload.items.find((x) => x.materialId === b.materialId)?.name ?? "";
        return ma.localeCompare(mb);
      });
    } else if (sortBy === "price_desc") {
      filtered = [...filtered].sort((a, b) => (b.unitPrice ?? 0) - (a.unitPrice ?? 0));
    } else if (sortBy === "price_asc") {
      filtered = [...filtered].sort((a, b) => (a.unitPrice ?? 0) - (b.unitPrice ?? 0));
    } else if (mode === "csv" && !needle) {
      // Após CSV, prioriza itens ainda sem preço
      filtered = [...filtered].sort((a, b) => Number(isMissing(b)) - Number(isMissing(a)));
    }
    return filtered;
  }, [items, itemQuery, sortBy, request.payload.items, mode]);

  function goNext() {
    if (step === 0 && mode === "csv" && csvApplied === 0 && filledCount === 0) {
      toast.error("Aplique a planilha CSV para carregar os preços, ou escolha preenchimento manual.");
      return;
    }
    if (!canNext) {
      const err = validatePortalPrices(request, items);
      toast.error(err || "Preencha o preço unitário de todos os itens.");
      return;
    }
    setStep((s) => Math.min(steps.length - 1, s + 1));
  }

  function buildFullNotes() {
    const parts: string[] = [];
    if (deliveryDate) parts.push(`Prazo de entrega: ${deliveryDate.split("-").reverse().join("/")}`);
    if (paymentTerms && paymentTerms !== "Não informado") parts.push(`Condições de pagamento: ${paymentTerms}`);
    if (discountAmount > 0) parts.push(`Desconto final: ${brl(discountAmount)} (Total líquido: ${brl(finalTotal)})`);
    const itemNotes = items
      .map((i) => {
        const ex = extras[i.materialId];
        const m = request.payload.items.find((x) => x.materialId === i.materialId);
        const flags: string[] = [];
        if (ex?.available === "nao") flags.push("Indisponível");
        else if (ex?.available === "parcial" || (ex && ex.availableQty !== i.requested))
          flags.push(`Qtd disp.: ${ex.availableQty}/${i.requested}`);
        if (ex?.itemNote.trim()) flags.push(ex.itemNote.trim());
        return flags.length ? `- ${m?.code ?? i.materialId}: ${flags.join(" · ")}` : null;
      })
      .filter(Boolean);
    if (itemNotes.length) parts.push(`Observações por item:\n${itemNotes.join("\n")}`);
    const allLogs = [
      ...noteLog,
      ...(notes.trim() ? [{ at: new Date().toISOString(), author: authorName, text: notes.trim() }] : []),
    ];
    if (allLogs.length) {
      parts.push(
        allLogs
          .map((n) => `[${new Date(n.at).toLocaleString("pt-BR")}] ${n.author}: ${n.text}`)
          .join("\n"),
      );
    }
    return parts.join("\n");
  }

  async function save() {
    const offeredItems = offeredPreview.map((i) => ({ ...i, unitPrice: i.unitPrice ?? 0, offeredQty: i.requested }));
    const error = validatePortalPrices(request, offeredItems);
    if (error) return toast.error(error);
    setBusy(true);
    try {
      const fullNotes = buildFullNotes();
      if (live) {
        const resErr = await respondSupplierRequest(request.id, offeredItems, file);
        if (resErr) {
          toast.error(resErr);
          return;
        }
        if (fullNotes.trim()) {
          await commentSupplierRequest(request.id, fullNotes.trim());
        }
        toast.success("Resposta registrada no banco para conferência de Compras.");
      } else {
        answerDemoPortalRequest(request, offeredItems, fullNotes, file);
        toast.success("Resposta enviada para conferência de Compras.");
      }
      onSaved();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao enviar resposta");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open onOpenChange={(next) => !next && !busy && onClose()}>
      <SheetContent side="right" className={SHEET_CLASS}>
        {/* Dark top hero banner with progress */}
        <div
          className="relative shrink-0 px-6 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-mono text-sky-200 backdrop-blur-sm">
              <Building2 className="h-3 w-3" />
              {request.number}
            </div>
            <span className="text-xs font-medium text-slate-300">
              Etapa {step + 1} de {steps.length} · {progressPct}%
            </span>
          </div>

          <SheetTitle className="mt-2.5 text-xl font-semibold tracking-tight text-white">
            Responder Pedido com Preços
          </SheetTitle>
          <SheetDescription className="mt-1 text-xs leading-relaxed text-slate-300 max-w-xl">
            {request.payload.supplierName} · {request.payload.branchName} — {steps[step].desc}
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
              Etapas da resposta
            </div>
            <ol className="flex md:flex-col gap-2">
              {steps.map((s, idx) => {
                const Icon = s.icon;
                const active = idx === step;
                const done = idx < step && (idx === 0 || valid);
                const clickable = !busy && (idx <= step || (step === 0 && idx === 1) || valid);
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

            {/* Live proposal summary */}
            <div className="mt-5 hidden md:block rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumo da proposta
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Itens preenchidos</span>
                <span className="font-semibold">
                  {filledCount}/{items.length}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Subtotal bruto</span>
                <span className="font-medium">{brl(grossSubtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between gap-2 text-success">
                  <span>Desconto</span>
                  <span>-{brl(discountAmount)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-border flex justify-between gap-2">
                <span className="text-muted-foreground font-medium">Valor final</span>
                <span className="font-bold text-primary">{brl(finalTotal)}</span>
              </div>
            </div>
          </aside>

          {/* Right step content */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {step === 0 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold">Como deseja informar os preços?</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Digite os valores diretamente no formulário ou importe uma planilha CSV preenchida.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("manual");
                        setShowCsvImporter(false);
                      }}
                      className={`text-left rounded-xl border p-4 transition-all flex items-start gap-3 ${
                        mode === "manual"
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                          : "border-border bg-card hover:border-primary/40"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                          mode === "manual" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <ClipboardList className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">Preencher preços</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Informe preço, disponibilidade e observações por item.
                        </div>
                      </div>
                      {mode === "manual" && <Check className="h-4 w-4 text-primary shrink-0 mt-1" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMode("csv");
                        setShowCsvImporter(true);
                      }}
                      className={`text-left rounded-xl border p-4 transition-all flex items-start gap-3 ${
                        mode === "csv"
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                          : "border-border bg-card hover:border-primary/40"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                          mode === "csv" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Upload className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">Importar CSV</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Suba o arquivo com os preços unitários preenchidos.
                        </div>
                      </div>
                      {mode === "csv" && <Check className="h-4 w-4 text-primary shrink-0 mt-1" />}
                    </button>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/25 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">Modelo da lista solicitada</div>
                      <div className="text-xs text-muted-foreground">
                        Baixe o CSV com os {request.payload.items.length} itens e quantidades para preencher no Excel.
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        downloadCsv(
                          exportCsv([
                            ["codigo", "material", "unidade", "quantidade", "preco unitario"],
                            ...request.payload.items.map((i) => [i.code, i.name, i.unit, String(i.requested), ""]),
                          ]),
                          `${request.number}.csv`,
                        )
                      }
                    >
                      <Download className="h-4 w-4 mr-1.5" />
                      Baixar CSV
                    </Button>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4 space-y-2.5 text-sm">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5" />
                      Detalhes da solicitação
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Entrega desejada:{" "}
                      <strong className="text-foreground">
                        {request.payload.desiredDate.split("-").reverse().join("/")}
                      </strong>
                    </div>
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                      {request.payload.notes || "Sem observações adicionais do setor de Compras."}
                    </p>
                  </div>

                  {mode === "csv" && (
                    <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
                      <div>
                        <h4 className="text-sm font-semibold">Importar planilha de preços</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Conciliamos automaticamente por código, SKU, código de barras ou nome. Os preços entram direto nos itens do pedido — sem preencher linha a linha.
                        </p>
                      </div>
                      <OrderCsvImport
                        catalog={catalog}
                        allowPartial
                        confirmLabel="Aplicar preços ao pedido"
                        onConfirm={(data, filename) => applyCsvPrices(data, filename)}
                      />
                    </div>
                  )}
                </div>
              )}

              {step === 1 && (
                <div className="space-y-5">
                  {mode === "csv" && csvApplied > 0 && (
                    <div className="rounded-xl border border-success/30 bg-success/5 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-sm">
                        <div className="font-semibold text-success">
                          {csvApplied} preço{csvApplied === 1 ? "" : "s"} importado{csvApplied === 1 ? "" : "s"}
                          {file ? ` de ${file}` : ""}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {missingItems.length === 0
                            ? "Todos os itens do pedido já têm preço. Ajuste só se precisar e avance."
                            : `${missingItems.length} item(ns) sem preço — complete abaixo ou reimporte a planilha.`}
                        </div>
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={() => setShowCsvImporter((v) => !v)}>
                        {showCsvImporter ? "Ocultar CSV" : "Reimportar CSV"}
                      </Button>
                    </div>
                  )}

                  {mode === "csv" && showCsvImporter && (
                    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
                      <OrderCsvImport
                        catalog={catalog}
                        allowPartial
                        confirmLabel="Aplicar preços ao pedido"
                        onConfirm={(data, filename) => applyCsvPrices(data, filename)}
                      />
                    </div>
                  )}

                  {/* Filter & sort bar */}
                  <div className="rounded-xl border border-border bg-muted/25 p-3.5 grid sm:grid-cols-[1fr_200px_auto] gap-2.5 items-center">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={itemQuery}
                        onChange={(e) => setItemQuery(e.target.value)}
                        placeholder="Filtrar itens por código ou nome..."
                        className="pl-9 h-9 bg-background"
                      />
                    </div>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                      className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="default">Padrão (ordem do pedido)</option>
                      <option value="name">Nome (A–Z)</option>
                      <option value="price_desc">Maior preço</option>
                      <option value="price_asc">Menor preço</option>
                    </select>
                    {(itemQuery || sortBy !== "default") && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setItemQuery("");
                          setSortBy("default");
                        }}
                      >
                        <X className="h-3.5 w-3.5 mr-1" />
                        Limpar
                      </Button>
                    )}
                  </div>

                  {mode === "csv" && missingItems.length > 0 && !itemQuery && (
                    <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                      Exibindo primeiro os {missingItems.length} itens ainda sem preço. Os demais já vieram da planilha.
                    </div>
                  )}

                  {/* Items list with legacy fields */}
                  <div className="space-y-3">
                    {visibleItems.map((i) => {
                      const m = request.payload.items.find((x) => x.materialId === i.materialId);
                      const ex = extras[i.materialId] ?? { availableQty: i.requested, available: "sim", itemNote: "" };
                      const effectiveQty = ex.available === "nao" ? 0 : ex.availableQty;
                      const subtotal = effectiveQty * (i.unitPrice ?? 0);
                      const priced = i.unitPrice !== undefined && Number.isFinite(i.unitPrice) && i.unitPrice >= 0;

                      return (
                        <div
                          key={i.materialId}
                          className={`rounded-xl border bg-card p-4 space-y-3 ${
                            priced ? "border-border" : "border-amber-500/40 bg-amber-500/5"
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold">{m?.name}</div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                Cód: <span className="font-mono">{m?.code}</span> · Solicitado:{" "}
                                <strong className="text-foreground">
                                  {i.requested} {m?.unit}
                                </strong>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Total item</div>
                              <div className="text-sm font-bold text-primary">{brl(subtotal)}</div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-[95px_150px_125px_1fr] gap-2.5 items-end">
                            <div className="space-y-1">
                              <Label className="text-[11px] text-muted-foreground">Qtd. disp.</Label>
                              <Input
                                type="number"
                                min={0}
                                max={i.requested * 10}
                                value={ex.available === "nao" ? 0 : ex.availableQty}
                                disabled={ex.available === "nao"}
                                onChange={(e) => {
                                  const q = Math.max(0, Number(e.target.value));
                                  setExtra(i.materialId, {
                                    availableQty: q,
                                    available: q === 0 ? "nao" : q < i.requested ? "parcial" : "sim",
                                  });
                                }}
                                className="h-9"
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] text-muted-foreground">Preço unit. (bruto)</Label>
                              <CurrencyInput
                                aria-label={`Preço ${m?.name}`}
                                className="h-9"
                                value={i.unitPrice ?? ""}
                                onValueChange={(v) =>
                                  setItems(
                                    items.map((x) =>
                                      x.materialId === i.materialId ? { ...x, unitPrice: v === "" ? undefined : v } : x,
                                    ),
                                  )
                                }
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] text-muted-foreground">Disponível</Label>
                              <select
                                value={ex.available}
                                onChange={(e) => {
                                  const av = e.target.value as ItemExtra["available"];
                                  setExtra(i.materialId, {
                                    available: av,
                                    availableQty: av === "nao" ? 0 : av === "sim" ? i.requested : ex.availableQty,
                                  });
                                }}
                                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                              >
                                <option value="sim">Sim</option>
                                <option value="parcial">Parcial</option>
                                <option value="nao">Não</option>
                              </select>
                            </div>

                            <div className="space-y-1 col-span-2 sm:col-span-1">
                              <Label className="text-[11px] text-muted-foreground">Obs. do item</Label>
                              <Input
                                value={ex.itemNote}
                                onChange={(e) => setExtra(i.materialId, { itemNote: e.target.value })}
                                placeholder="Prazo, substituição, lote..."
                                className="h-9 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Delivery, payment & final discount */}
                  <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
                    <div className="grid sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <Label htmlFor="portal-delivery">Prazo de Entrega (opcional)</Label>
                        <Input
                          id="portal-delivery"
                          type="date"
                          value={deliveryDate}
                          onChange={(e) => setDeliveryDate(e.target.value)}
                          className="bg-background"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="portal-payment">Condições de Pagamento (opcional)</Label>
                        <select
                          id="portal-payment"
                          value={paymentTerms}
                          onChange={(e) => setPaymentTerms(e.target.value)}
                          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {PAYMENT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-border">
                      <div className="space-y-1.5">
                        <Label>Desconto Final</Label>
                        <select
                          value={discountType}
                          onChange={(e) => {
                            setDiscountType(e.target.value as typeof discountType);
                            setDiscountValue(0);
                          }}
                          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                          <option value="none">Nenhum</option>
                          <option value="percent">Percentual (%)</option>
                          <option value="fixed">Valor fixo (R$)</option>
                        </select>
                      </div>

                      {discountType === "percent" && (
                        <div className="space-y-1.5">
                          <Label>Percentual (%)</Label>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            value={discountValue}
                            onChange={(e) => setDiscountValue(e.target.value === "" ? "" : Number(e.target.value))}
                            className="bg-background"
                          />
                        </div>
                      )}

                      {discountType === "fixed" && (
                        <div className="space-y-1.5">
                          <Label>Valor do desconto (R$)</Label>
                          <CurrencyInput
                            value={discountValue}
                            onValueChange={(v) => setDiscountValue(v)}
                            className="bg-background"
                          />
                        </div>
                      )}

                      <div className="sm:col-start-3 text-right self-end">
                        <div className="text-[11px] text-muted-foreground">Valor Final</div>
                        <div className="text-xl font-bold text-primary">{brl(finalTotal)}</div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="portal-notes">Observações gerais da proposta</Label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!notes.trim()}
                        onClick={addNote}
                      >
                        Adicionar observação
                      </Button>
                    </div>
                    <Textarea
                      id="portal-notes"
                      aria-label="Observações e condições comerciais"
                      value={notes}
                      maxLength={2000}
                      onChange={(e) => setNotes(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                          e.preventDefault();
                          addNote();
                        }
                      }}
                      placeholder="Adicione observações sobre preços, prazos, frete ou condições... (Ctrl+Enter para acrescentar)"
                      className="min-h-20"
                    />

                    {noteLog.length > 0 && (
                      <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Histórico de observações ({noteLog.length})
                        </div>
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {noteLog.map((entry, idx) => (
                            <div
                              key={`${entry.at}-${idx}`}
                              className="rounded-lg border border-border/80 bg-card px-3 py-2.5 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                                <span className="font-semibold text-foreground">{entry.author}</span>
                                <span className="tabular-nums">
                                  {new Date(entry.at).toLocaleString("pt-BR", {
                                    day: "2-digit",
                                    month: "2-digit",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                              <p className="text-foreground whitespace-pre-wrap leading-relaxed">{entry.text}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-primary/30 bg-primary/5 p-5 flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Valor final da proposta
                      </div>
                      <div className="text-3xl font-bold tracking-tight mt-1">{brl(finalTotal)}</div>
                      {discountAmount > 0 && (
                        <div className="text-xs text-muted-foreground mt-1">
                          Bruto: {brl(grossSubtotal)} · Desconto: -{brl(discountAmount)}
                        </div>
                      )}
                    </div>
                    <div className="text-right text-xs text-muted-foreground space-y-0.5">
                      <div>{items.length} itens</div>
                      {deliveryDate && <div>Entrega: {deliveryDate.split("-").reverse().join("/")}</div>}
                      {paymentTerms !== "Não informado" && <div>Pagamento: {paymentTerms}</div>}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
                    {items.map((i) => {
                      const m = request.payload.items.find((x) => x.materialId === i.materialId);
                      const ex = extras[i.materialId];
                      const effectiveQty = ex?.available === "nao" ? 0 : (ex?.availableQty ?? i.requested);
                      return (
                        <div key={i.materialId} className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{m?.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {effectiveQty}/{i.requested} {m?.unit} × {brl(i.unitPrice ?? 0)}
                              {ex?.available === "nao" && " · Indisponível"}
                              {ex?.itemNote ? ` · ${ex.itemNote}` : ""}
                            </div>
                          </div>
                          <span className="font-semibold whitespace-nowrap">
                            {brl(effectiveQty * (i.unitPrice ?? 0))}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Observações comerciais
                    </div>
                    <p className="text-sm whitespace-pre-wrap">{buildFullNotes() || "Sem observações comerciais."}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky footer */}
            <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={step === 0 ? onClose : () => setStep((s) => s - 1)}
                disabled={busy}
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
                <Button type="button" onClick={() => void save()} disabled={busy || !valid}>
                  {busy && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                  Enviar resposta
                </Button>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
