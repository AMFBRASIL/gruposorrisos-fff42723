import { useState } from "react";
import { toast } from "sonner";
import { Layers, ShieldCheck, Plus, Trash2, Play, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { selectCls } from "@/components/erp-wizard";
import { materials, clinics, getMaterial, registerMovements, useStockSession } from "@/lib/stock-live";

const HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/></svg>`,
)}")`;

export type ProcedureKit = {
  id: string;
  name: string;
  description: string;
  items: { materialId: string; qty: number }[];
};

const KITS_KEY = "gs_procedure_kits_v1";
const EPI_KEY = "gs_epi_deliveries_v1";

function loadKits(): ProcedureKit[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KITS_KEY);
    if (raw) return JSON.parse(raw) as ProcedureKit[];
  } catch { /* ignore */ }
  return [];
}

function saveKits(list: ProcedureKit[]) {
  if (typeof window !== "undefined") window.localStorage.setItem(KITS_KEY, JSON.stringify(list));
}

export function KitsSheet({
  open,
  onClose,
  defaultBranchId,
}: {
  open: boolean;
  onClose: () => void;
  defaultBranchId?: string;
}) {
  const ses = useStockSession();
  const visibleClinics = clinics.filter((c) => ses.visible.includes(c.id));
  const [branchId, setBranchId] = useState(defaultBranchId || visibleClinics[0]?.id || "");
  const [kits, setKits] = useState<ProcedureKit[]>(() => loadKits());
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [pickId, setPickId] = useState(materials[0]?.id ?? "");
  const [pickQty, setPickQty] = useState(1);
  const [draftItems, setDraftItems] = useState<{ materialId: string; qty: number }[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const addKit = () => {
    if (!name.trim() || draftItems.length === 0) return toast.error("Informe o nome do kit e ao menos 1 material.");
    const next: ProcedureKit[] = [
      { id: crypto.randomUUID(), name: name.trim(), description: description.trim(), items: draftItems },
      ...kits,
    ];
    setKits(next);
    saveKits(next);
    setName("");
    setDescription("");
    setDraftItems([]);
    toast.success("Kit de procedimento cadastrado!");
  };

  const removeKit = (id: string) => {
    const next = kits.filter((k) => k.id !== id);
    setKits(next);
    saveKits(next);
    toast.success("Kit removido");
  };

  const consumeKit = async (kit: ProcedureKit) => {
    if (!branchId || busyId) return;
    setBusyId(kit.id);
    try {
      const err = await registerMovements(
        kit.items.map((item) => ({
          type: "saida" as const,
          materialId: item.materialId,
          clinicId: branchId,
          qty: item.qty,
          reason: `Consumo de kit · ${kit.name}`,
        })),
      );
      if (err) return toast.error(err);
      toast.success(`Baixa automática registrada para "${kit.name}" (${kit.items.length} itens)`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v && !busyId) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[920px] p-0 flex flex-col gap-0 overflow-hidden">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
            <Layers className="h-3.5 w-3.5" /> Kits & Procedimentos
          </span>
          <SheetTitle className="text-xl font-bold text-white mt-1.5">Baixa automática por procedimento</SheetTitle>
          <SheetDescription className="text-xs text-slate-300 mt-0.5">
            Monte kits odontológicos (Implante, Restauração, Profilaxia...) e dê baixa em todos os insumos com 1 clique.
          </SheetDescription>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="space-y-1.5">
            <Label>Filial para registrar consumo</Label>
            <select className={selectCls} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {visibleClinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          {/* New Kit Form */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-4">
            <div className="text-sm font-semibold">Novo kit de procedimento</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Nome do kit *</Label>
                <Input placeholder="Ex: Kit Implante Padrão" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Descrição</Label>
                <Input placeholder="Opcional" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-52 space-y-1">
                <Label>Material</Label>
                <select className={selectCls} value={pickId} onChange={(e) => setPickId(e.target.value)}>
                  {materials.slice(0, 300).map((m) => (
                    <option key={m.id} value={m.id}>{m.code} · {m.name}</option>
                  ))}
                </select>
              </div>
              <div className="w-24 space-y-1">
                <Label>Qtd.</Label>
                <Input type="number" min={1} value={pickQty} onChange={(e) => setPickQty(Math.max(1, Number(e.target.value)))} />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (!pickId) return;
                  setDraftItems((prev) =>
                    prev.some((i) => i.materialId === pickId)
                      ? prev.map((i) => (i.materialId === pickId ? { ...i, qty: i.qty + pickQty } : i))
                      : [...prev, { materialId: pickId, qty: pickQty }],
                  );
                }}
              >
                <Plus className="h-4 w-4 mr-1" /> Adicionar item
              </Button>
            </div>
            {draftItems.length > 0 && (
              <div className="rounded-lg border border-border divide-y divide-border">
                {draftItems.map((item) => {
                  const m = getMaterial(item.materialId);
                  return (
                    <div key={item.materialId} className="px-3 py-2 flex items-center justify-between text-xs">
                      <span className="truncate font-medium">{m.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="outline">{item.qty} {m.unit}</Badge>
                        <button type="button" onClick={() => setDraftItems((p) => p.filter((x) => x.materialId !== item.materialId))}>
                          <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <Button type="button" onClick={addKit}>Salvar kit</Button>
          </div>

          {/* Existing Kits */}
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Kits cadastrados ({kits.length})
            </div>
            {kits.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Nenhum kit cadastrado ainda. Crie o primeiro kit acima.
              </div>
            ) : (
              kits.map((kit) => (
                <div key={kit.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">{kit.name}</div>
                      {kit.description && <div className="text-xs text-muted-foreground">{kit.description}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" disabled={busyId === kit.id} onClick={() => void consumeKit(kit)}>
                        {busyId === kit.id ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Play className="h-3.5 w-3.5 mr-1" />}
                        Registrar consumo
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => removeKit(kit.id)}>
                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {kit.items.map((item) => {
                      const m = getMaterial(item.materialId);
                      return (
                        <Badge key={item.materialId} variant="secondary" className="text-[11px]">
                          {item.qty}x {m.name}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex justify-end">
          <Button variant="outline" onClick={onClose}>Fechar</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

type EpiRecord = {
  id: string;
  date: string;
  branchId: string;
  employee: string;
  materialId: string;
  qty: number;
  ca: string;
};

function loadEpis(): EpiRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(EPI_KEY);
    return raw ? (JSON.parse(raw) as EpiRecord[]) : [];
  } catch {
    return [];
  }
}

export function EpiDeliverySheet({
  open,
  onClose,
  defaultBranchId,
}: {
  open: boolean;
  onClose: () => void;
  defaultBranchId?: string;
}) {
  const ses = useStockSession();
  const visibleClinics = clinics.filter((c) => ses.visible.includes(c.id));
  const epiMaterials = materials.filter((m) => m.approvalCertificate || m.category.toLowerCase().includes("epi"));
  const [branchId, setBranchId] = useState(defaultBranchId || visibleClinics[0]?.id || "");
  const [employee, setEmployee] = useState("");
  const [materialId, setMaterialId] = useState(epiMaterials[0]?.id ?? materials[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [records, setRecords] = useState<EpiRecord[]>(() => loadEpis());
  const [saving, setSaving] = useState(false);

  const selectedMat = materials.find((m) => m.id === materialId);

  const registerDelivery = async () => {
    if (!employee.trim() || !materialId || !branchId || saving) return toast.error("Preencha o colaborador e o EPI.");
    setSaving(true);
    try {
      const ca = selectedMat?.approvalCertificate || "Não informado";
      const err = await registerMovements([
        {
          type: "saida",
          materialId,
          clinicId: branchId,
          qty,
          reason: `Entrega de EPI · ${employee.trim()} · CA ${ca}`,
        },
      ]);
      if (err) return toast.error(err);
      const next: EpiRecord[] = [
        { id: crypto.randomUUID(), date: new Date().toISOString(), branchId, employee: employee.trim(), materialId, qty, ca },
        ...records,
      ];
      setRecords(next);
      window.localStorage.setItem(EPI_KEY, JSON.stringify(next));
      setEmployee("");
      setQty(1);
      toast.success("Entrega de EPI registrada e baixada do estoque!");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[920px] p-0 flex flex-col gap-0 overflow-hidden">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
            <ShieldCheck className="h-3.5 w-3.5" /> Controle de EPIs & CA
          </span>
          <SheetTitle className="text-xl font-bold text-white mt-1.5">Termo de Entrega de EPIs</SheetTitle>
          <SheetDescription className="text-xs text-slate-300 mt-0.5">
            Registre entregas de EPIs por colaborador com número do CA, validade e baixa automática no estoque da filial.
          </SheetDescription>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="rounded-xl border border-border bg-card p-4 space-y-4">
            <div className="text-sm font-semibold">Registrar entrega de EPI</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Filial</Label>
                <select className={selectCls} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                  {visibleClinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Colaborador *</Label>
                <Input placeholder="Nome completo do colaborador" value={employee} onChange={(e) => setEmployee(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>EPI / Material</Label>
                <select className={selectCls} value={materialId} onChange={(e) => setMaterialId(e.target.value)}>
                  {(epiMaterials.length ? epiMaterials : materials.slice(0, 200)).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}{m.approvalCertificate ? ` (CA ${m.approvalCertificate})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Quantidade</Label>
                <Input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} />
              </div>
            </div>
            {selectedMat?.approvalCertificate && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Certificado de Aprovação: <strong>CA {selectedMat.approvalCertificate}</strong>
              </div>
            )}
            <Button disabled={saving} onClick={() => void registerDelivery()}>
              {saving ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Registrando...</> : "Registrar entrega e baixar estoque"}
            </Button>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Histórico de entregas ({records.length})
            </div>
            <div className="rounded-xl border border-border divide-y divide-border bg-card">
              {records.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">Nenhuma entrega de EPI registrada ainda.</div>
              ) : (
                records.map((rec) => {
                  const m = getMaterial(rec.materialId);
                  return (
                    <div key={rec.id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{rec.employee}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {m.name} · CA {rec.ca} · {new Date(rec.date).toLocaleString("pt-BR")}
                        </div>
                      </div>
                      <Badge variant="outline" className="shrink-0">{rec.qty} {m.unit}</Badge>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex justify-end">
          <Button variant="outline" onClick={onClose}>Fechar</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
