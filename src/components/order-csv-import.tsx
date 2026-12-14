import { useEffect, useMemo, useRef, useState } from "react";
import { Upload, Download, CheckCircle2, AlertTriangle, Link2, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { selectCls } from "./erp-wizard";
import { parseCsv, reconcileCsv, downloadCsv, exportCsv, type CsvMapping, type ImportItem } from "@/lib/order-csv";
import { brl, materials } from "@/lib/stock-live";
import type { Material } from "@/lib/stock";
import { normalize } from "@/lib/order-csv";
import { tryUploadStorageFile } from "@/lib/storage";

const EMPTY_LINKS: Record<string, string> = {};

function toImportItems(rows: ReturnType<typeof reconcileCsv>): ImportItem[] {
  return rows
    .filter((r) => !r.error && r.materialId && Number.isFinite(r.qty) && r.qty > 0)
    .map((r) => ({
      materialId: r.materialId,
      requested: r.qty,
      unitPrice: r.price,
      supplierCode: r.supplierCode,
    }));
}

const fields = {
  code: "Código",
  barcode: "Código de barras",
  name: "Material",
  unit: "Unidade",
  qty: "Quantidade",
  price: "Preço unitário",
};

function MaterialLinkSelect({
  line,
  value,
  csvLabel,
  candidates,
  catalog,
  onChange,
}: {
  line: number;
  value: string;
  csvLabel: string;
  candidates: { id: string; code: string; name: string; score: number }[];
  catalog: Material[];
  onChange: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const term = normalize(query);
    const candidateIds = new Set(candidates.map((c) => c.id));
    const base = term
      ? catalog.filter(
          (m) =>
            normalize(m.name).includes(term) ||
            normalize(m.code).includes(term) ||
            normalize(m.sku ?? "").includes(term) ||
            (m.barcode && m.barcode.includes(query.trim())),
        )
      : catalog;
    if (!term && candidates.length) {
      const suggested = candidates
        .map((c) => catalog.find((m) => m.id === c.id))
        .filter((m): m is Material => Boolean(m));
      const rest = base.filter((m) => !candidateIds.has(m.id));
      return [...suggested, ...rest].slice(0, 80);
    }
    return base.slice(0, 80);
  }, [catalog, candidates, query]);

  return (
    <div className="space-y-1.5 min-w-64">
      <div className="text-xs text-muted-foreground">
        CSV: <span className="font-medium text-foreground">{csvLabel}</span>
      </div>
      {!value && (
        <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-700 bg-amber-500/10">
          <Link2 className="h-3 w-3 mr-1" />
          Vincular ao produto da base
        </Badge>
      )}
      <div className="relative">
        <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nome ou código..."
          className="h-8 pl-8 text-xs"
          aria-label={`Buscar material da linha ${line}`}
        />
      </div>
      <select
        aria-label={`Material da linha ${line}`}
        className={selectCls}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Selecionar produto da base...</option>
        {candidates.length > 0 && !query.trim() && (
          <optgroup label="Sugestões (nome / código)">
            {candidates.map((c) => (
              <option key={`sug-${c.id}`} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label={query.trim() ? "Resultados da busca" : "Catálogo completo"}>
          {filtered
            .filter((m) => query.trim() || !candidates.some((c) => c.id === m.id))
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.code} · {m.name}
              </option>
            ))}
        </optgroup>
      </select>
    </div>
  );
}

export function OrderCsvImport({
  onConfirm,
  onReadyChange,
  catalog = materials,
  links = EMPTY_LINKS,
  allowPartial = false,
  confirmLabel,
}: {
  onConfirm: (items: ImportItem[], file: string) => void;
  /** Linhas já conciliadas (sem erro) — permite rascunho antes de "Confirmar". */
  onReadyChange?: (items: ImportItem[], meta: { file?: string; pending: number }) => void;
  catalog?: Material[];
  links?: Record<string, string>;
  /** Permite aplicar só as linhas já conciliadas, mesmo com pendências. */
  allowPartial?: boolean;
  confirmLabel?: string;
}) {
  const [file, setFile] = useState<File>();
  const [encoding, setEncoding] = useState("utf-8");
  const [data, setData] = useState<Record<string, string>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<CsvMapping>({
    code: "",
    barcode: "",
    name: "",
    unit: "",
    qty: "",
    price: "",
  });
  const [overrides, setOverrides] = useState<Record<number, string>>({});
  const [excluded, setExcluded] = useState<number[]>([]);

  const rows = useMemo(
    () => reconcileCsv(data, mapping, catalog, links, overrides).filter((_, index) => !excluded.includes(index)),
    [data, mapping, catalog, links, overrides, excluded],
  );
  const errors = rows.filter((r) => r.error).length;
  const needsLink = rows.filter((r) => !r.materialId).length;
  const readyItems = useMemo(() => toImportItems(rows), [rows]);
  const onReadyRef = useRef(onReadyChange);
  onReadyRef.current = onReadyChange;

  useEffect(() => {
    onReadyRef.current?.(readyItems, { file: file?.name, pending: errors });
  }, [readyItems, file?.name, errors]);

  async function read(f: File, enc = encoding) {
    setFile(f);
    setData([]);
    setOverrides({});
    setExcluded([]);
    try {
      const parsed = parseCsv(new TextDecoder(enc).decode(await f.arrayBuffer()), f.size);
      setHeaders(parsed.headers);
      setMapping(parsed.mapping);
      setData(parsed.data);
      void tryUploadStorageFile("anexosPedidos", f).then((archived) => {
        if (archived) toast.message(`CSV arquivado no storage (${archived.provider}).`);
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível ler o CSV");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv(
              exportCsv([
                ["codigo", "material", "unidade", "quantidade", "preco unitario"],
                ["MAT-0001", "Resina composta A2", "seringa", "10", "89,90"],
              ]),
              "modelo-pedido.csv",
            )
          }
        >
          <Download className="h-4 w-4 mr-2" />
          Modelo CSV
        </Button>
        <select
          aria-label="Codificação do CSV"
          className={`${selectCls} max-w-48`}
          value={encoding}
          onChange={(e) => {
            setEncoding(e.target.value);
            if (file) void read(file, e.target.value);
          }}
        >
          <option value="utf-8">UTF-8</option>
          <option value="windows-1252">Windows / Excel</option>
        </select>
        <span className="text-xs text-muted-foreground">CSV · até 5 MB · 2.000 linhas</span>
      </div>

      <label className="flex items-center gap-4 border border-dashed border-primary/40 bg-primary/5 rounded-lg p-5 cursor-pointer">
        <Upload className="h-6 w-6 text-primary" />
        <span className="min-w-0 flex-1 text-sm font-medium">{file?.name ?? "Selecionar arquivo CSV"}</span>
        <Input
          aria-label="Arquivo CSV"
          type="file"
          accept=".csv,text/csv"
          className="max-w-56"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void read(f);
          }}
        />
      </label>

      {data.length > 0 && (
        <>
          <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
            Os itens são localizados automaticamente pelo <strong className="text-foreground">código</strong>,{" "}
            <strong className="text-foreground">SKU</strong>, <strong className="text-foreground">código de barras</strong> ou{" "}
            <strong className="text-foreground">nome exato</strong>. Quando não houver match único, vincule manualmente ao
            produto correspondente na base.
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(fields).map(([key, label]) => (
              <label key={key} className="text-xs space-y-1 block">
                {label}
                <select
                  className={selectCls}
                  value={mapping[key as keyof CsvMapping]}
                  onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}
                >
                  <option value="">Não informada</option>
                  {headers.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 text-sm items-center">
            {errors ? (
              <AlertTriangle className="h-4 w-4 text-warning" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-success" />
            )}
            <span>
              {rows.length - errors} conciliados · {errors} pendentes
              {needsLink > 0 ? ` (${needsLink} para vincular)` : ""} · {excluded.length} excluídos
            </span>
          </div>

          <div className="overflow-x-auto border border-border rounded-lg max-h-96">
            <table className="w-full text-xs">
              <thead className="bg-muted sticky top-0">
                <tr>
                  {["Linha", "Produto (CSV → Base)", "Qtd.", "Preço", "Conferência", ""].map((h) => (
                    <th key={h} className="p-2 text-left">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line} className={`border-t border-border ${r.error && !r.materialId ? "bg-amber-500/5" : ""}`}>
                    <td className="p-2 align-top">{r.line}</td>
                    <td className="p-2 align-top">
                      <MaterialLinkSelect
                        line={r.line}
                        value={r.materialId}
                        csvLabel={r.csvLabel}
                        candidates={r.candidates}
                        catalog={catalog}
                        onChange={(id) => setOverrides({ ...overrides, [r.line - 2]: id })}
                      />
                    </td>
                    <td className="p-2 align-top">{Number.isFinite(r.qty) ? r.qty : "—"}</td>
                    <td className="p-2 whitespace-nowrap align-top">
                      {r.price === undefined ? "—" : Number.isFinite(r.price) ? brl(r.price) : "Inválido"}
                    </td>
                    <td className={`p-2 align-top ${r.error ? "text-destructive" : "text-success"}`}>
                      {r.error || "Conferido"}
                    </td>
                    <td className="p-2 align-top">
                      <Button variant="ghost" size="sm" onClick={() => setExcluded([...excluded, r.line - 2])}>
                        Excluir
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={
                !mapping.qty ||
                (allowPartial ? readyItems.length === 0 : !rows.length || errors > 0)
              }
              onClick={() =>
                onConfirm(
                  allowPartial ? readyItems : toImportItems(rows),
                  file?.name ?? "CSV",
                )
              }
            >
              {confirmLabel
                ?? (allowPartial && errors > 0
                  ? `Aplicar ${readyItems.length} preços conciliados`
                  : `Confirmar ${allowPartial ? readyItems.length : rows.length} materiais`)}
            </Button>
            {readyItems.length > 0 && errors > 0 && (
              <span className="text-xs text-muted-foreground">
                {allowPartial
                  ? `${errors} pendentes ficam para ajuste manual depois.`
                  : `${readyItems.length} já conciliados — resolva os ${errors} pendentes para confirmar tudo.`}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
