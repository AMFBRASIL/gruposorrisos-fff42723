import { useRef, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "./ui/sheet";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Textarea } from "./ui/textarea";
import { ProcurementContext } from "./procurement-context";
import { PurchaseTrace } from "./purchase-trace";
import { OrderFigures, OrderLines, OrderStageBoard } from "./order-board";
import { OrderActivity } from "./order-activity";
import { SupplierResponse } from "./supplier-response";
import {
  useSupplierRequests,
  supplierStatus,
  supplierAction,
  commentSupplierRequest,
  useProcurementErp as useErp,
  useProcurementSession as useSession,
  branchName,
  usePurchasing,
} from "@/lib/procurement-live";
import { getMaterial, brl, balanceOf, useStock } from "@/lib/stock-live";
import { stageCursor, workflowAssignee } from "@/lib/order-workflow";
import type { SupplierRequest } from "@/lib/supplier-orders";
import { ClipboardList, PackageSearch, FileCheck2, Building2 } from "lucide-react";

const HERO_BG_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='240' viewBox='0 0 640 240'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23020617'/%3E%3Cstop offset='55%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%23082f49'/%3E%3C/linearGradient%3E%3Cpattern id='grid' width='32' height='32' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 32 0 L 0 0 0 32' fill='none' stroke='rgba(148,163,184,0.10)' stroke-width='1'/%3E%3C/pattern%3E%3CradialGradient id='glow1' cx='82%25' cy='18%25' r='55%25'%3E%3Cstop offset='0%25' stop-color='rgba(56,189,248,0.28)'/%3E%3Cstop offset='100%25' stop-color='rgba(56,189,248,0)'/%3E%3C/radialGradient%3E%3CradialGradient id='glow2' cx='15%25' cy='90%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(16,185,129,0.20)'/%3E%3Cstop offset='100%25' stop-color='rgba(16,185,129,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='640' height='240' fill='url(%23g)'/%3E%3Crect width='640' height='240' fill='url(%23grid)'/%3E%3Crect width='640' height='240' fill='url(%23glow1)'/%3E%3Crect width='640' height='240' fill='url(%23glow2)'/%3E%3Cg stroke='rgba(255,255,255,0.07)' fill='none'%3E%3Ccircle cx='540' cy='48' r='76'/%3E%3Ccircle cx='540' cy='48' r='116'/%3E%3C/g%3E%3C/svg%3E")`;

const SHEET_CLASS =
  "w-full sm:max-w-[1040px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4";

export function SupplierOrderDetail({ id, onClose, onContinue }: { id: string; onClose: () => void; onContinue?: (request: SupplierRequest) => void }) {
  const requests = useSupplierRequests();
  const erp = useErp();
  const ses = useSession();
  const { sup } = usePurchasing();
  const stock = useStock();
  const [trace, setTrace] = useState(false);
  const [note, setNote] = useState("");
  const [responseOpen, setResponseOpen] = useState(false);
  const [section, setSection] = useState<"visao" | "itens" | "historico">("visao");
  const [busy, setBusy] = useState(false);
  const askStage = useRef<(() => void) | null>(null);

  const r = requests.find((x) => x.id === id);
  if (!r) return null;

  const placeAll = stageCursor(r.workflow);
  const flowDone = !!placeAll?.finished || r.status === "aprovado";
  const isDraft = !flowDone && (r.status === "rascunho" || r.status === "correcao");
  const current = !isDraft ? r.workflow?.steps[r.workflow.index] : undefined;
  const place = isDraft ? null : placeAll;
  const mayApprove = current ? workflowAssignee(current, ses.user, erp.roles, r.branchId) : ses.can("compras.gerenciar", r.branchId);
  const isStageAssignee =
    (!!place?.current && workflowAssignee(place.current, ses.user, erp.roles, r.branchId)) ||
    (!!place?.next && workflowAssignee(place.next, ses.user, erp.roles, r.branchId));
  const canMove = !isDraft && (ses.can("compras.gerenciar", r.branchId) || isStageAssignee) && !!place && !place.finished;
  const latestVersion = r.versions.at(-1);
  const items = latestVersion?.items ?? r.items;
  const supplier = sup.find((s) => s.id === r.supplierId);
  const lineDetails = r.items.map((reqItem) => {
    const response = latestVersion?.items.find((i) => i.materialId === reqItem.materialId);
    const offeredQty = response?.offeredQty ?? response?.requested ?? (latestVersion ? reqItem.requested : undefined);
    const offerStatus =
      offeredQty === undefined
        ? undefined
        : offeredQty <= 0
          ? ("none" as const)
          : offeredQty < reqItem.requested
            ? ("partial" as const)
            : ("full" as const);
    return {
      reqItem,
      response,
      offeredQty,
      offerStatus,
      price: response?.unitPrice ?? reqItem.unitPrice ?? getMaterial(reqItem.materialId).cost,
      note: response?.note ?? "",
    };
  });
  const totalValue = lineDetails.reduce((sum, line) => sum + (line.offeredQty ?? line.reqItem.requested) * line.price, 0);

  const statusProgress: Record<string, number> = {
    rascunho: 0,
    aguardando: 40,
    correcao: 20,
    resposta: 75,
    aprovado: 100,
  };
  const activeStageIndex = place?.cursor ?? r.workflow?.index ?? 0;
  const progressPct = isDraft
    ? 0
    : r.workflow?.steps.length
      ? Math.min(100, Math.round(((place?.finished ? r.workflow.steps.length : activeStageIndex + 1) / r.workflow.steps.length) * 100))
      : (statusProgress[r.status] ?? 30);

  const action = async (a: "send" | "correction" | "approve") => {
    if (busy) return;
    setBusy(true);
    try {
      const error = await Promise.resolve(supplierAction(id, a, note));
      if (error) return toast.error(error);
      toast.success("Pedido atualizado");
      setNote("");
    } finally {
      setBusy(false);
    }
  };
  const advance = async (text: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const error = await Promise.resolve(supplierAction(id, "advance", text));
      if (error) return toast.error(error);
      toast.success(place?.next ? `Pedido agora está em ${place.next.name}` : "Fluxo concluído");
    } finally {
      setBusy(false);
    }
  };

  const navItems = [
    { id: "visao" as const, title: "Visão geral & Fluxo", desc: "Etapas, orçamento e contexto", icon: ClipboardList },
    { id: "itens" as const, title: `Itens (${items.length})`, desc: "Preços, saldos e propostas", icon: PackageSearch },
    { id: "historico" as const, title: "Decisão & Histórico", desc: "Aprovação, versões e comentários", icon: FileCheck2 },
  ];

  return (
    <>
      <Sheet open onOpenChange={(o) => !o && onClose()}>
        <SheetContent side="right" className={SHEET_CLASS}>
          {/* Dark top hero banner with progress */}
          <div
            className="relative shrink-0 px-6 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
            style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-mono text-sky-200">
                  <Building2 className="h-3 w-3" />
                  {r.number}
                </span>
                <Badge variant="outline" className="text-[11px] border-white/20 bg-white/10 text-white">
                  {supplierStatus[r.status]}
                </Badge>
                {!isDraft && place?.current && (
                  <Badge variant="outline" className="text-[11px] border-emerald-400/30 bg-emerald-500/15 text-emerald-200">
                    Etapa: {place.current.name}
                  </Badge>
                )}
              </div>
              <span className="text-xs font-medium text-slate-300">{isDraft ? "Fora do fluxo" : `Progresso · ${progressPct}%`}</span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <SheetTitle className="text-xl font-semibold tracking-tight text-white">Pedido {r.number}</SheetTitle>
                <SheetDescription className="mt-1 text-xs text-slate-300">
                  {supplier?.name ?? "Fornecedor"} · {branchName(r.branchId)}
                </SheetDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isDraft && onContinue && (
                  <Button size="sm" variant="secondary" onClick={() => onContinue(r)}>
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
                <div className="flex justify-between gap-2"><span className="text-muted-foreground">Entrega</span><span className="font-medium">{r.desiredDate.split("-").reverse().join("/")}</span></div>
                <div className="flex justify-between gap-2"><span className="text-muted-foreground">Prioridade</span><span className="font-medium capitalize">{r.priority}</span></div>
                <div className="flex justify-between gap-2"><span className="text-muted-foreground">Versões</span><span className="font-semibold">{r.versions.length}</span></div>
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
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        ["Fornecedor", supplier?.name ?? "—"],
                        ["Filial", branchName(r.branchId)],
                        ["Entrega desejada", r.desiredDate.split("-").reverse().join("/")],
                        ["Prioridade", r.priority],
                        ["Prazo do fornecedor", supplier ? `${supplier.leadDays} dias` : "—"],
                        ["Solicitação", new Date(r.createdAt).toLocaleDateString("pt-BR")],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-xl border border-border bg-card p-3">
                          <div className="text-[11px] text-muted-foreground">{label}</div>
                          <div className="font-semibold mt-0.5">{value}</div>
                        </div>
                      ))}
                    </div>
                    {isDraft ? (
                      <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-4 text-sm space-y-2">
                        <div className="font-medium text-amber-800 dark:text-amber-200">Rascunho — fora do fluxo</div>
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          Este pedido ainda não entrou em cotação nem em etapas de aprovação. Continue a edição e só envie quando a lista estiver pronta.
                        </p>
                        {onContinue && (
                          <Button size="sm" onClick={() => onContinue(r)}>Continuar edição</Button>
                        )}
                      </div>
                    ) : (
                      <OrderStageBoard workflow={r.workflow} canAdvance={canMove} busy={busy} askRef={askStage} onAdvance={async (text) => { await advance(text); }} />
                    )}
                    <ProcurementContext
                      branchId={r.branchId}
                      items={lineDetails.map((line) => ({
                        materialId: line.reqItem.materialId,
                        requested: line.offeredQty ?? line.reqItem.requested,
                        unitPrice: line.price,
                      }))}
                      excludeId={r.purchaseId ?? r.id}
                    />
                    {r.purchaseId && (
                      <Button variant="outline" onClick={() => setTrace(true)}>
                        Consultar compra, entregas e estoque
                      </Button>
                    )}
                    <OrderFigures lines={lineDetails.map((line) => ({ qty: line.offeredQty ?? line.reqItem.requested, price: line.price }))} />
                  </>
                )}

                {section === "itens" && (
                  <OrderLines
                    lines={lineDetails.map(({ reqItem, offeredQty, offerStatus, price, note }) => {
                      const material = getMaterial(reqItem.materialId);
                      return {
                        id: reqItem.materialId,
                        name: material.name,
                        code: material.code,
                        qty: reqItem.requested,
                        unit: material.unit,
                        available: balanceOf(stock, reqItem.materialId, r.branchId),
                        offeredQty,
                        offerStatus,
                        price,
                        note,
                      };
                    })}
                  />
                )}

                {section === "historico" && (
                  <>
                    <Textarea
                      aria-label="Observação da decisão de compra"
                      placeholder="Observação para aprovação ou correção"
                      maxLength={2000}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-2">
                      {canMove && place && (
                        <Button
                          disabled={busy}
                          onClick={async () => {
                            const text = note.trim();
                            if (!text) return toast.error("Informe uma observação para avançar a etapa.");
                            await advance(text);
                            setNote("");
                          }}
                        >
                          {busy ? "Processando..." : place.next ? `Avançar para ${place.next.name}` : "Concluir fluxo"}
                        </Button>
                      )}
                      {r.status === "resposta" && mayApprove && (
                        <Button disabled={busy} variant={canMove ? "outline" : "default"} onClick={() => void action("approve")}>
                          {busy ? "Processando..." : "Aprovar etapa"}
                        </Button>
                      )}
                      {ses.can("compras.gerenciar", r.branchId) && (
                        <>
                          {r.status === "rascunho" && <Button onClick={() => action("send")}>Solicitar preços</Button>}
                          {["aguardando", "resposta", "correcao"].includes(r.status) && (
                            <Button variant="outline" onClick={() => setResponseOpen(true)}>
                              Importar / preencher resposta
                            </Button>
                          )}
                          {r.status === "resposta" && (
                            <Button variant="outline" onClick={() => action("correction")}>
                              Solicitar correção
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                    <OrderActivity
                      initialNotes={r.notes}
                      events={r.events ?? []}
                      onComment={async (text) => {
                        const error = await commentSupplierRequest(id, text);
                        if (error) {
                          toast.error(error);
                          return false;
                        }
                        toast.success("Observação adicionada");
                        return true;
                      }}
                    />
                    {r.versions.map((v, i) => (
                      <details key={`${v.at}-${i}`} className="border-t border-border pt-3 text-sm">
                        <summary className="cursor-pointer font-medium">
                          Resposta {i + 1} · {v.user} · {v.file ?? "Manual"}
                        </summary>
                        <p className="mt-2 text-xs text-muted-foreground">{new Date(v.at).toLocaleString("pt-BR")}</p>
                        {v.notes && <p className="mt-2 whitespace-pre-wrap">{v.notes}</p>}
                        {v.items.map((item) => {
                          const orig = r.items.find((x) => x.materialId === item.materialId)?.requested ?? item.requested;
                          const offered = item.offeredQty ?? item.requested;
                          const status = offered <= 0 ? "Indisponível" : offered < orig ? "Parcial" : "Completo";
                          return (
                            <div className="border-t border-border/60 py-2 first:border-0" key={item.materialId}>
                              <div className="flex justify-between gap-2">
                                <span>{getMaterial(item.materialId).name}</span>
                                <span className="shrink-0 font-medium">{brl(item.unitPrice ?? 0)}</span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                                <span>
                                  Ofertado: {offered}/{orig} · {status}
                                </span>
                                {item.note && <span className="whitespace-pre-wrap">{item.note}</span>}
                              </div>
                            </div>
                          );
                        })}
                      </details>
                    ))}
                  </>
                )}
              </div>

              <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex items-center justify-between gap-2">
                <Button type="button" variant="outline" onClick={onClose}>
                  Fechar
                </Button>
                <div className="flex items-center gap-2">
                  {section !== "itens" && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setSection("itens")}>
                      Ver itens
                    </Button>
                  )}
                  {section !== "historico" && (
                    <Button type="button" size="sm" onClick={() => setSection("historico")}>
                      Decisão e histórico
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
      {trace && r.purchaseId && <PurchaseTrace id={r.purchaseId} onClose={() => setTrace(false)} />}
      {responseOpen && <SupplierResponse request={r} onClose={() => setResponseOpen(false)} />}
    </>
  );
}
