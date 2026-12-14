import { useState } from "react";
import { toast } from "sonner";
import { FileCode2, Upload, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { selectCls } from "@/components/erp-wizard";
import { parseNfeXml, type ParsedNfe } from "@/lib/nfe-xml";
import { tryUploadStorageFile } from "@/lib/storage";
import { materials, clinics, brl, registerMovements, addLot, useStockSession } from "@/lib/stock-live";

const HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#38bdf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/></svg>`,
)}")`;

export function NfeImportSheet({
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
  const [parsed, setParsed] = useState<ParsedNfe | null>(null);
  const [xmlFile, setXmlFile] = useState<File | null>(null);
  const [mapping, setMapping] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseNfeXml(text, materials);
      setParsed(result);
      setXmlFile(file);
      setMapping(Object.fromEntries(result.items.map((item) => [item.index, item.matchedMaterialId])));
      toast.success(`NF-e ${result.number} lida com ${result.items.length} item(ns)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao ler o arquivo XML");
    }
  };

  const linkedItems = parsed ? parsed.items.filter((i) => !!mapping[i.index] && i.qty > 0) : [];

  const handleImport = async () => {
    if (!parsed || !branchId || linkedItems.length === 0 || saving) return;
    setSaving(true);
    try {
      const err = await registerMovements(
        linkedItems.map((item) => ({
          type: "entrada" as const,
          materialId: mapping[item.index],
          clinicId: branchId,
          qty: item.qty,
          reason: `NF-e ${parsed.number} · ${parsed.emitterName}`,
        })),
      );
      if (err) return toast.error(err);

      for (const item of linkedItems) {
        if (item.lot) {
          await addLot({
            materialId: mapping[item.index],
            clinicId: branchId,
            lot: item.lot,
            expires: item.expires || "2027-12-31",
            qty: item.qty,
          });
        }
      }

      if (xmlFile) {
        const archived = await tryUploadStorageFile("nfe", xmlFile, `nfe-${parsed.number}.xml`);
        if (archived) toast.message(`XML arquivado no storage (${archived.provider}).`);
      }

      toast.success(`Entrada de ${linkedItems.length} item(ns) da NF-e ${parsed.number} registrada!`);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[980px] p-0 flex flex-col gap-0 overflow-hidden">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex items-start justify-between gap-4 pr-8">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                <FileCode2 className="h-3.5 w-3.5" /> Importação de NF-e (XML)
              </span>
              <SheetTitle className="text-xl font-bold text-white">Entrada automática por Nota Fiscal</SheetTitle>
              <SheetDescription className="text-xs text-slate-300">
                Envie o arquivo XML da NF-e para vincular itens, registrar entradas no estoque e cadastrar lotes/validades automaticamente.
              </SheetDescription>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Filial de destino da entrada</Label>
              <select className={selectCls} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {visibleClinics.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nfe-xml-file">Arquivo XML da NF-e</Label>
              <label
                htmlFor="nfe-xml-file"
                className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-primary/50 bg-primary/5 px-3 text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
              >
                <Upload className="h-4 w-4" />
                {parsed ? `NF-e ${parsed.number} carregada · Trocar XML` : "Selecionar arquivo .xml"}
                <input
                  id="nfe-xml-file"
                  type="file"
                  accept=".xml,application/xml,text/xml"
                  className="hidden"
                  onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          </div>

          {!parsed ? (
            <div className="rounded-xl border border-dashed border-border p-12 text-center space-y-2">
              <FileCode2 className="h-10 w-10 text-muted-foreground mx-auto" />
              <div className="text-sm font-semibold">Nenhum XML carregado</div>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                O leitor reconhece automaticamente EAN/código de barras, código interno, nome do produto, quantidade, valor unitário, lote e validade (`&lt;rastro&gt;`).
              </p>
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-border bg-card p-3">
                  <div className="text-[11px] text-muted-foreground">Nota Fiscal</div>
                  <div className="text-sm font-semibold mt-0.5">NF-e {parsed.number} · Série {parsed.series}</div>
                </div>
                <div className="rounded-xl border border-border bg-card p-3 sm:col-span-2">
                  <div className="text-[11px] text-muted-foreground">Emitente</div>
                  <div className="text-sm font-semibold mt-0.5 truncate">{parsed.emitterName}</div>
                </div>
                <div className="rounded-xl border border-border bg-card p-3">
                  <div className="text-[11px] text-muted-foreground">Valor total</div>
                  <div className="text-sm font-semibold text-primary mt-0.5 tabular-nums">{brl(parsed.totalValue)}</div>
                </div>
              </div>

              <div className="rounded-xl border border-border overflow-hidden bg-card">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide">
                    <tr>
                      <th className="text-left px-3 py-2.5 font-medium">Item na NF-e</th>
                      <th className="text-right px-3 py-2.5 font-medium">Qtd.</th>
                      <th className="text-left px-3 py-2.5 font-medium">Lote / Validade</th>
                      <th className="text-left px-3 py-2.5 font-medium">Material no catálogo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {parsed.items.map((item) => {
                      const linked = !!mapping[item.index];
                      return (
                        <tr key={item.index} className="hover:bg-muted/20">
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-xs">{item.name}</div>
                            <div className="text-[11px] text-muted-foreground font-mono">
                              Cód: {item.code}{item.ean ? ` · EAN: ${item.ean}` : ""} · {brl(item.unitCost)}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                            {item.qty} {item.unit}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                            {item.lot ? `${item.lot} · ${item.expires || "—"}` : "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              {linked ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                              ) : (
                                <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
                              )}
                              <select
                                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                                value={mapping[item.index] ?? ""}
                                onChange={(e) => setMapping({ ...mapping, [item.index]: e.target.value })}
                              >
                                <option value="">— Ignorar item —</option>
                                {materials.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.code} · {m.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground">
            {parsed ? `${linkedItems.length} de ${parsed.items.length} item(ns) vinculados para entrada` : "Aguardando arquivo XML"}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={saving} onClick={onClose}>Cancelar</Button>
            <Button disabled={saving || linkedItems.length === 0 || !branchId} onClick={() => void handleImport()}>
              {saving ? (
                <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Importando...</>
              ) : (
                `Dar entrada (${linkedItems.length} itens)`
              )}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
