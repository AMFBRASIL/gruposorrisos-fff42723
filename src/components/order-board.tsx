import { useState, type MutableRefObject, type ReactNode } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Check, Loader2, Lock, Search } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { brl } from '@/lib/stock-live';
import { useProcurementSession, userName } from '@/lib/procurement-live';
import { stageCursor, stepColor, type ApprovalStep, type Workflow } from '@/lib/order-workflow';

function ink(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255 > 0.62 ? '#111827' : '#ffffff';
}

export function OrderFigures({ lines }: { lines: { qty: number; price: number }[] }) {
  const count = lines.length;
  const qty = lines.reduce((sum, line) => sum + line.qty, 0);
  const total = lines.reduce((sum, line) => sum + line.qty * line.price, 0);
  const average = qty > 0 ? total / qty : 0;
  const cards = [
    ['Total de itens', String(count)],
    ['Qtd. total', Number.isInteger(qty) ? String(qty) : qty.toLocaleString('pt-BR')],
    ['Preço médio', brl(average)],
    ['Valor total', brl(total)],
  ];
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {cards.map(([label, value]) => (
        <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className={`mt-1 text-xl font-semibold ${label === 'Valor total' ? 'text-emerald-600' : ''}`}>{value}</div>
        </div>
      ))}
    </div>
  );
}

function stageTone(step: ApprovalStep | undefined, index: number) {
  return step ? stepColor(step, index) : '#0f9f6e';
}

function StageAdvanceDialog({ open, note, onNote, onClose, onConfirm, current, next, currentColor, nextColor, when, busy }: { open: boolean; note: string; onNote: (value: string) => void; onClose: () => void; onConfirm: () => void; current?: ApprovalStep; next?: ApprovalStep; currentColor: string; nextColor: string; when: Date; busy?: boolean }) {
  const session = useProcurementSession();
  const target = next?.name ?? 'Concluído';
  const date = when.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  const time = when.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return (
    <AlertDialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <AlertDialogContent className="nested max-w-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Atualizar etapa do pedido</AlertDialogTitle>
          <AlertDialogDescription>A situação só muda depois de confirmar. Estoque, orçamento e a aprovação comercial ficam como estão.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 rounded-lg border px-3 py-2" style={{ borderColor: currentColor, background: `${currentColor}14` }}>
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Etapa atual</div>
            <div className="mt-1 truncate text-sm font-semibold" style={{ color: currentColor }}>{current?.name ?? 'Concluído'}</div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1 rounded-lg border px-3 py-2" style={{ borderColor: nextColor, background: `${nextColor}14` }}>
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Vai para</div>
            <div className="mt-1 truncate text-sm font-semibold" style={{ color: nextColor }}>{target}</div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
          <div><div className="text-muted-foreground">Registrado por</div><div className="mt-0.5 font-medium">{session.user.name}</div></div>
          <div><div className="text-muted-foreground">Data</div><div className="mt-0.5 font-medium">{date}</div></div>
          <div><div className="text-muted-foreground">Horário</div><div className="mt-0.5 font-medium tabular-nums">{time}</div></div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="stage-note" className="text-sm font-medium">Observação</label>
          <Textarea id="stage-note" autoFocus placeholder="Escreva o motivo antes de alterar a etapa" maxLength={2000} className="min-h-28" value={note} onChange={(event) => onNote(event.target.value)} />
          <p className="text-xs text-muted-foreground">{note.trim().length ? `${note.trim().length}/2000` : 'Obrigatória.'} A nota entra no histórico da etapa, com data, horário e autor.</p>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel type="button" disabled={busy} onClick={onClose}>Cancelar</AlertDialogCancel>
          <Button type="button" disabled={busy || !note.trim()} onClick={onConfirm}>
            {busy ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Processando...</> : 'Confirmar etapa'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function OrderStageBoard({ workflow, onAdvance, canAdvance, askRef, busy = false }: { workflow?: Workflow; onAdvance: (note: string) => void | Promise<void>; canAdvance: boolean; askRef?: MutableRefObject<(() => void) | null>; busy?: boolean }) {
  const cursor = stageCursor(workflow);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [when, setWhen] = useState(() => new Date());
  const [submitting, setSubmitting] = useState(false);
  const isBusy = busy || submitting;
  const request = () => { if (!isBusy && canAdvance && cursor && (cursor.next || cursor.onLast)) { setWhen(new Date()); setOpen(true); } };
  if (askRef) askRef.current = request;
  if (!workflow || !cursor) return <p className="text-sm text-muted-foreground">Este pedido ainda não tem etapas configuradas.</p>;
  const close = () => { if (isBusy) return; setOpen(false); setNote(''); };
  const confirm = async () => {
    if (!note.trim() || isBusy) return;
    setSubmitting(true);
    try {
      await Promise.resolve(onAdvance(note.trim()));
      setOpen(false);
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };
  const stamp = (stepId: string) => {
    const move = [...(workflow.moves ?? [])].reverse().find((item) => item.stepId === stepId);
    const decision = [...workflow.decisions].reverse().find((item) => item.stepId === stepId);
    const at = move?.at ?? decision?.at;
    const who = move?.userId ?? decision?.userId;
    const text = at ? `${new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${who ? ` · ${userName(who)}` : ''}` : '';
    return { text, title: [text, move?.note].filter(Boolean).join(' — ') };
  };
  return (
    <section className="rounded-xl border border-border bg-muted/20 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">Fluxo de status</h3>
          <p className="truncate text-xs text-muted-foreground">{cursor.finished ? 'Todas as etapas foram concluídas.' : `Este pedido está em ${cursor.current?.name}. Clique na próxima etapa para confirmar a mudança.`}</p>
        </div>
        {canAdvance && (cursor.next || cursor.onLast) && (
          <Button size="sm" disabled={isBusy} onClick={request}>
            {isBusy ? <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />Processando...</> : cursor.next ? `Atualizar para ${cursor.next.name}` : 'Concluir fluxo'}
          </Button>
        )}
      </div>
      {isBusy && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          Processando atualização de etapa... Aguarde um instante.
        </div>
      )}
      <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${workflow.steps.length}, minmax(0, 1fr))` }}>
        {workflow.steps.map((step, index) => {
          const color = stepColor(step, index);
          const done = cursor.finished || index < cursor.cursor;
          const current = index === cursor.currentIndex;
          const upcoming = !cursor.finished && index === cursor.cursor + 1;
          const actionable = upcoming && canAdvance;
          const mark = stamp(step.id);
          return (
            <li key={step.id} className="min-w-0">
              <button
                type="button"
                disabled={!actionable}
                onClick={request}
                title={done ? mark.title || step.name : current ? 'Etapa atual' : actionable ? 'Informe uma observação para avançar' : 'Bloqueada'}
                aria-current={current ? 'step' : undefined}
                className="h-full w-full min-w-0 overflow-hidden rounded-md border px-1.5 py-1.5 text-left disabled:cursor-default"
                style={done || current ? { background: color, color: ink(color), borderColor: color } : { borderColor: upcoming ? color : undefined, opacity: actionable ? 1 : 0.55 }}
              >
                <span className="flex items-center justify-between gap-1 text-[9px] uppercase tracking-wide">
                  <span className="truncate">{current ? 'Atual' : done ? 'Ok' : upcoming ? 'Próxima' : 'Bloqueada'}</span>
                  {done || current ? <Check className="h-3 w-3 shrink-0" /> : <Lock className="h-3 w-3 shrink-0" />}
                </span>
                <span className="mt-1 block line-clamp-2 text-[11px] font-semibold leading-tight">{step.name}</span>
                {done && mark.text && <span className="mt-0.5 block truncate text-[9px] opacity-80">{mark.text}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <StageAdvanceDialog open={open} note={note} onNote={setNote} onClose={close} onConfirm={() => void confirm()} current={cursor.current} next={cursor.next} currentColor={stageTone(cursor.current, cursor.currentIndex)} nextColor={stageTone(cursor.next, cursor.currentIndex + 1)} when={when} busy={isBusy} />
    </section>
  );
}

export type OrderLine = {
  id: string;
  name: string;
  code: string;
  qty: number;
  unit: string;
  available: number;
  price: number;
  note: string;
  approved?: number;
  picked?: number;
  shipped?: number;
  received?: number;
  /** Resposta do fornecedor */
  offeredQty?: number;
  offerStatus?: "full" | "partial" | "none";
};
type SortKey = "name" | "qty" | "available" | "offered" | "approved" | "picked" | "shipped" | "received" | "price" | "total" | "note";

function offerMeta(status?: OrderLine["offerStatus"]) {
  if (status === "none") return { label: "Indisponível", row: "bg-destructive/10 hover:bg-destructive/15", badge: "border-destructive/40 text-destructive bg-destructive/10" };
  if (status === "partial") return { label: "Parcial", row: "bg-amber-500/10 hover:bg-amber-500/15", badge: "border-amber-500/40 text-amber-800 dark:text-amber-200 bg-amber-500/10" };
  if (status === "full") return { label: "Completo", row: "bg-emerald-500/5 hover:bg-emerald-500/10", badge: "border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10" };
  return null;
}

export function OrderLines({ lines, operational = false, control }: { lines: OrderLine[]; operational?: boolean; control?: (line: OrderLine) => ReactNode }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "name", dir: "asc" });
  const hasOffer = lines.some((line) => line.offeredQty !== undefined || line.offerStatus);
  const needle = query.trim().toLowerCase();
  const filtered = lines.filter((line) => !needle || `${line.code} ${line.name} ${line.note}`.toLowerCase().includes(needle));
  const value = (line: OrderLine, key: SortKey) => {
    if (key === "name") return line.name;
    if (key === "note") return line.note;
    if (key === "offered") return line.offeredQty ?? -1;
    if (key === "total") return (line.offeredQty ?? line.qty) * line.price;
    if (key === "approved") return line.approved ?? 0;
    if (key === "picked") return line.picked ?? 0;
    if (key === "shipped") return line.shipped ?? 0;
    if (key === "received") return line.received ?? 0;
    return line[key as keyof OrderLine] as string | number;
  };
  const rows = [...filtered].sort((a, b) => {
    const left = value(a, sort.key);
    const right = value(b, sort.key);
    const result = typeof left === "string" ? left.localeCompare(right as string, "pt-BR") : (left as number) - (right as number);
    return sort.dir === "asc" ? result : -result;
  });
  const toggle = (key: SortKey) => setSort((current) => ({ key, dir: current.key === key && current.dir === "asc" ? "desc" : "asc" }));
  const columns: { key: SortKey; label: string; align?: string }[] = [
    { key: "name", label: "Material" },
    { key: "qty", label: "Qtd. solicitada", align: "text-right" },
    ...(hasOffer
      ? [
          { key: "offered" as const, label: "Qtd. ofertada", align: "text-right" },
        ]
      : [{ key: "available" as const, label: "Disponível", align: "text-right" }]),
    ...(operational
      ? [
          { key: "approved" as const, label: "Aprov.", align: "text-right" },
          { key: "picked" as const, label: "Separ.", align: "text-right" },
          { key: "shipped" as const, label: "Exped.", align: "text-right" },
          { key: "received" as const, label: "Receb.", align: "text-right" },
        ]
      : []),
    { key: "price", label: "Preço unit.", align: "text-right" },
    { key: "total", label: "Total", align: "text-right" },
    { key: "note", label: hasOffer ? "Obs. fornecedor" : "Observação" },
  ];
  const total = rows.reduce((sum, line) => sum + (line.offeredQty ?? line.qty) * line.price, 0);
  const partialCount = rows.filter((line) => line.offerStatus === "partial").length;
  const noneCount = rows.filter((line) => line.offerStatus === "none").length;
  const colSpan = columns.length + (control ? 1 : 0);
  return (
    <section className="flex h-full min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Itens do pedido</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {rows.length} de {lines.length} itens
            {hasOffer && (partialCount > 0 || noneCount > 0)
              ? ` · ${partialCount} parcial(is) · ${noneCount} indisponível(is)`
              : " · use a barra à direita para rolar"}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input aria-label="Filtrar itens" className="pl-9" placeholder="Código, nome ou observação" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>

      {hasOffer && (
        <div className="flex shrink-0 flex-wrap gap-2 text-[11px]">
          <span className="inline-flex items-center rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">Completo</span>
          <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-amber-800 dark:text-amber-200">Parcial</span>
          <span className="inline-flex items-center rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-destructive">Indisponível</span>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card">
        <div className="scrollbar-visible min-h-0 flex-1 overflow-x-auto overflow-y-scroll">
          <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="bg-muted text-xs text-muted-foreground">
                {columns.map((column) => (
                  <th key={column.key} className={`border-b border-border px-3 py-2.5 font-medium ${column.align ?? "text-left"}`}>
                    <button type="button" className="inline-flex items-center gap-1" onClick={() => toggle(column.key)}>
                      {column.label}
                      {sort.key === column.key && (sort.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                    </button>
                  </th>
                ))}
                {control && <th className="border-b border-border px-3 py-2.5 text-left font-medium">Agora</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((line) => {
                const offer = offerMeta(line.offerStatus);
                const lineTotal = (line.offeredQty ?? line.qty) * line.price;
                return (
                  <tr key={line.id} className={offer?.row ?? "hover:bg-muted/30"}>
                    <td className="border-b border-border px-3 py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="font-medium">{line.name}</div>
                        {offer && (
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${offer.badge}`}>
                            {offer.label}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{line.code}</div>
                    </td>
                    <td className="border-b border-border px-3 py-2 text-right">
                      {line.qty} {line.unit}
                    </td>
                    {hasOffer ? (
                      <td className="border-b border-border px-3 py-2 text-right font-medium">
                        {line.offeredQty ?? "—"} {line.unit}
                        {line.offeredQty !== undefined && line.offeredQty !== line.qty && (
                          <div className="text-[10px] text-muted-foreground font-normal">
                            de {line.qty}
                          </div>
                        )}
                      </td>
                    ) : (
                      <td className="border-b border-border px-3 py-2 text-right">{line.available}</td>
                    )}
                    {operational && (
                      <>
                        <td className="border-b border-border px-3 py-2 text-right">{line.approved ?? 0}</td>
                        <td className="border-b border-border px-3 py-2 text-right">{line.picked ?? 0}</td>
                        <td className="border-b border-border px-3 py-2 text-right">{line.shipped ?? 0}</td>
                        <td className="border-b border-border px-3 py-2 text-right">{line.received ?? 0}</td>
                      </>
                    )}
                    <td className="border-b border-border px-3 py-2 text-right">{brl(line.price)}</td>
                    <td className="border-b border-border px-3 py-2 text-right font-medium">{brl(lineTotal)}</td>
                    <td className="border-b border-border px-3 py-2 text-muted-foreground whitespace-pre-wrap max-w-[18rem]">
                      {line.note || "Sem observação"}
                    </td>
                    {control && <td className="border-b border-border px-3 py-2">{control(line)}</td>}
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={colSpan} className="px-3 py-8 text-center text-muted-foreground">
                    Nenhum item encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!!rows.length && (
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-muted/40 px-3 py-2.5">
            <span className="text-xs text-muted-foreground">{rows.length} ite{rows.length === 1 ? "m" : "ns"} na lista</span>
            <div className="text-sm">
              <span className="text-xs text-muted-foreground mr-2">{hasOffer ? "Total ofertado" : "Total"}</span>
              <span className="font-semibold text-emerald-600">{brl(total)}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
