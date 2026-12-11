import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  Building2,
  Package,
  Pencil,
  ShoppingCart,
  Users,
  Warehouse,
  MapPin,
  Search,
  ChevronLeft,
  ChevronRight,
  Check,
  Loader2,
} from "lucide-react";
import { loadBranchDetail, type BranchDetail } from "@/lib/branches-live";
import type { Branch } from "@/lib/erp";

const HERO_BG_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='240' viewBox='0 0 640 240'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23020617'/%3E%3Cstop offset='55%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%23082f49'/%3E%3C/linearGradient%3E%3Cpattern id='grid' width='32' height='32' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 32 0 L 0 0 0 32' fill='none' stroke='rgba(148,163,184,0.10)' stroke-width='1'/%3E%3C/pattern%3E%3CradialGradient id='glow1' cx='82%25' cy='18%25' r='55%25'%3E%3Cstop offset='0%25' stop-color='rgba(56,189,248,0.28)'/%3E%3Cstop offset='100%25' stop-color='rgba(56,189,248,0)'/%3E%3C/radialGradient%3E%3CradialGradient id='glow2' cx='15%25' cy='90%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(16,185,129,0.20)'/%3E%3Cstop offset='100%25' stop-color='rgba(16,185,129,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='640' height='240' fill='url(%23g)'/%3E%3Crect width='640' height='240' fill='url(%23grid)'/%3E%3Crect width='640' height='240' fill='url(%23glow1)'/%3E%3Crect width='640' height='240' fill='url(%23glow2)'/%3E%3Cg stroke='rgba(255,255,255,0.07)' fill='none'%3E%3Ccircle cx='540' cy='48' r='76'/%3E%3Ccircle cx='540' cy='48' r='116'/%3E%3C/g%3E%3C/svg%3E")`;

const SHEET_CLASS =
  "w-full sm:max-w-[960px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4";

const typeLabel = { administracao: "Administração", cd: "Centro de Distribuição", clinica: "Clínica" };
const orderLabel: Record<string, string> = {
  rascunho: "Rascunho",
  enviado: "Aguardando aprovação",
  correcao: "Correção solicitada",
  rejeitado: "Rejeitado",
  aprovado: "Aguardando separação",
  separacao: "Em separação",
  transporte: "Em transporte",
  recebido_parcial: "Parcialmente recebido",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dateOf = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}/${month}/${year}` : "—";
};

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-bold tracking-tight tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border/70 bg-muted/20 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 text-sm font-medium break-words">{value || "—"}</div>
    </div>
  );
}

export function BranchDetailModal({
  branch,
  canEdit,
  onClose,
  onEdit,
}: {
  branch: Branch;
  canEdit: boolean;
  onClose: () => void;
  onEdit: (branch: Branch) => void;
}) {
  const [detail, setDetail] = useState<BranchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [stockQuery, setStockQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void loadBranchDetail(branch.id)
      .then((next) => {
        if (!cancelled) setDetail(next);
      })
      .catch(() => {
        if (!cancelled) setError("Não foi possível carregar os dados da filial.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [branch.id]);

  const current = detail ?? { ...branch, stockValue: 0, stock: [], people: [], orders: [] };
  const stockShown = useMemo(
    () =>
      current.stock
        .filter((item) => item.qty !== 0)
        .filter((item) => !stockQuery.trim() || item.name.toLowerCase().includes(stockQuery.trim().toLowerCase())),
    [current.stock, stockQuery],
  );

  const steps = [
    { title: "Visão geral", desc: "Indicadores e dados cadastrais", icon: Building2 },
    { title: `Depósitos (${current.warehouses.length})`, desc: "Almoxarifados e localizações", icon: Warehouse },
    { title: `Estoque (${current.stock.filter((i) => i.qty !== 0).length})`, desc: "Saldos e itens críticos", icon: Package },
    { title: `Equipe & Pedidos`, desc: `${current.people.length} usuários · ${current.orders.length} pedidos`, icon: Users },
  ] as const;

  const progressPct = Math.round(((step + 1) / steps.length) * 100);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className={SHEET_CLASS}>
        {/* Dark Hero Header */}
        <div
          className="relative shrink-0 px-6 pt-7 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-sm">
                <Building2 className="h-3 w-3" />
                {typeLabel[current.type]}
              </span>
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-mono text-white/90">
                {current.code}
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium border ${
                  current.active
                    ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                    : "border-white/15 bg-white/10 text-slate-300"
                }`}
              >
                {current.active ? "Ativa" : "Inativa"}
              </span>
            </div>
            <span className="text-xs font-medium text-slate-300">
              Seção {step + 1} de {steps.length} · {progressPct}%
            </span>
          </div>

          <SheetTitle className="mt-2.5 text-xl font-semibold tracking-tight text-white">
            {current.name}
          </SheetTitle>
          <SheetDescription className="mt-1 text-xs leading-relaxed text-slate-300 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-sky-300" />
              {[current.city, current.state].filter(Boolean).join("/") || "Local não informado"}
            </span>
            <span>·</span>
            <span>Gestor: {current.manager || "Não informado"}</span>
            {loading && (
              <span className="inline-flex items-center gap-1 text-sky-200">
                <Loader2 className="h-3 w-3 animate-spin" /> Atualizando...
              </span>
            )}
          </SheetDescription>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Body: Left Rail + Right Content */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          <aside className="shrink-0 max-h-[30dvh] md:max-h-none md:w-64 border-b md:border-b-0 md:border-r border-border bg-muted/25 p-4 md:p-5 overflow-auto">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3 hidden md:block">
              Navegação da unidade
            </div>
            <ol className="flex md:flex-col gap-2">
              {steps.map((s, idx) => {
                const Icon = s.icon;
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
                        <div className="text-[11px] text-muted-foreground hidden md:block leading-snug mt-0.5 truncate">
                          {s.desc}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 hidden md:block rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumo rápido
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Estoque</span>
                <span className="font-semibold tabular-nums">{money(current.stockValue)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Depósitos</span>
                <span className="font-medium">{current.warehouses.length}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Usuários</span>
                <span className="font-medium">{current.people.length}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Pedidos</span>
                <span className="font-medium">{current.orders.length}</span>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
              {error && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              {step === 0 && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <Metric
                      label="Valor em estoque"
                      value={money(current.stockValue)}
                      hint={`${current.stock.filter((i) => i.qty !== 0).length} itens`}
                    />
                    <Metric label="Depósitos" value={String(current.warehouses.length)} />
                    <Metric label="Usuários" value={String(current.people.length)} />
                    <Metric label="Pedidos" value={String(current.orders.length)} />
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-primary" />
                      Dados cadastrais e fiscais
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Fact label="Razão social" value={current.legalName} />
                      <Fact label="CNPJ" value={current.cnpj} />
                      <Fact label="Endereço" value={current.address} />
                      <Fact label="Cidade / UF" value={[current.city, current.state].filter(Boolean).join("/")} />
                      <Fact label="Telefone" value={current.phone} />
                      <Fact label="E-mail" value={current.email} />
                      <Fact label="Centro de custo" value={current.costCenter} />
                      <Fact label="Região" value={current.region} />
                      <Fact label="Gestor responsável" value={current.manager} />
                      <Fact label="Data de abertura" value={dateOf(current.openedAt)} />
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-semibold">Depósitos e localizações</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Estrutura de almoxarifados e pontos de armazenagem desta unidade.
                    </p>
                  </div>
                  {current.warehouses.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                      Nenhum depósito cadastrado para esta filial.
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3">
                      {current.warehouses.map((warehouse) => (
                        <div key={warehouse.id || warehouse.name} className="rounded-xl border border-border bg-card p-4 space-y-2">
                          <div className="flex items-center gap-2 font-semibold text-sm">
                            <Warehouse className="h-4 w-4 text-primary" />
                            {warehouse.name}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {warehouse.locations.length > 0 ? (
                              warehouse.locations.map((loc) => (
                                <Badge key={loc} variant="secondary" className="text-[11px]">
                                  {loc}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground">Sem localizações definidas</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">Estoque da filial</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Valor total atual: <span className="font-semibold text-foreground">{money(current.stockValue)}</span>
                      </p>
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Filtrar material..."
                        className="pl-9 h-9"
                        value={stockQuery}
                        onChange={(e) => setStockQuery(e.target.value)}
                      />
                    </div>
                  </div>

                  {stockShown.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                      Nenhum saldo encontrado nesta filial.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border overflow-hidden bg-card">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide">
                          <tr>
                            <th className="text-left px-4 py-2.5 font-medium">Material</th>
                            <th className="text-right px-4 py-2.5 font-medium">Mínimo</th>
                            <th className="text-right px-4 py-2.5 font-medium">Saldo</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {stockShown.map((item) => (
                            <tr key={item.name} className="hover:bg-muted/20">
                              <td className="px-4 py-2.5 font-medium">{item.name}</td>
                              <td className="px-4 py-2.5 text-right text-muted-foreground tabular-nums">
                                {item.min} {item.unit}
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums">
                                <span className={item.qty < item.min ? "text-warning font-semibold" : "font-semibold"}>
                                  {item.qty} {item.unit}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="grid lg:grid-cols-2 gap-4">
                  <section className="rounded-xl border border-border bg-card p-5 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-sm">
                      <Users className="h-4 w-4 text-primary" />
                      Usuários vinculados ({current.people.length})
                    </div>
                    {current.people.length === 0 ? (
                      <p className="text-xs text-muted-foreground">Nenhum usuário vinculado a esta filial.</p>
                    ) : (
                      <div className="divide-y divide-border text-sm">
                        {current.people.map((person) => (
                          <div key={person.id} className="py-2 flex items-center justify-between gap-3">
                            <span className="font-medium truncate">{person.name}</span>
                            <Badge variant="outline" className="shrink-0 text-[11px]">
                              {person.role}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="rounded-xl border border-border bg-card p-5 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-sm">
                      <ShoppingCart className="h-4 w-4 text-primary" />
                      Pedidos recentes ({current.orders.length})
                    </div>
                    {current.orders.length === 0 ? (
                      <p className="text-xs text-muted-foreground">Nenhum pedido registrado.</p>
                    ) : (
                      <div className="divide-y divide-border text-sm">
                        {current.orders.map((order) => (
                          <div key={order.id} className="py-2 flex items-center justify-between gap-3">
                            <span className="font-mono font-medium">{order.number}</span>
                            <Badge variant="outline" className="text-[11px]">
                              {orderLabel[order.status] ?? order.status}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={step === 0 ? onClose : () => setStep((s) => s - 1)}
                >
                  {step === 0 ? (
                    "Fechar"
                  ) : (
                    <>
                      <ChevronLeft className="h-4 w-4 mr-1" />
                      Anterior
                    </>
                  )}
                </Button>
                {step < steps.length - 1 && (
                  <Button type="button" variant="outline" onClick={() => setStep((s) => s + 1)}>
                    Próxima seção
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                )}
              </div>

              {canEdit && (
                <Button type="button" onClick={() => onEdit(current)}>
                  <Pencil className="h-4 w-4 mr-1.5" />
                  Editar filial
                </Button>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
