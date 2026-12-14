import Papa from 'papaparse';
import { z } from 'zod';
import type { Material } from './stock';

export const CSV_MAX_BYTES = 5 * 1024 * 1024;
export const CSV_MAX_ROWS = 2000;
export type CsvField = 'code' | 'barcode' | 'name' | 'unit' | 'qty' | 'price';
export type CsvMapping = Record<CsvField, string>;
export type ImportItem = {
  materialId: string;
  requested: number;
  /** Quantidade oferecida pelo fornecedor (pode ser parcial ou zero). */
  offeredQty?: number;
  unitPrice?: number;
  supplierCode?: string;
  note?: string;
};

/** Qtd. efetiva da proposta (ofertada; cai no solicitado se ainda não houver resposta parcial). */
export const offeredLineQty = (item: Pick<ImportItem, "requested" | "offeredQty">) =>
  item.offeredQty ?? item.requested;

/** Valor da linha na proposta: qtd. ofertada × preço. */
export const offeredLineValue = (
  item: Pick<ImportItem, "requested" | "offeredQty" | "unitPrice">,
  fallbackPrice = 0,
) => offeredLineQty(item) * (item.unitPrice ?? fallbackPrice);
export type MatchCandidate = { id: string; code: string; name: string; score: number };
export type MatchRow = {
  line: number;
  values: Record<string, string>;
  materialId: string;
  qty: number;
  price?: number;
  error: string;
  supplierCode?: string;
  csvLabel: string;
  candidates: MatchCandidate[];
};
export const normalize = (v: string) =>
  v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

export function brazilNumber(raw: string): number {
  const v = raw.trim().replace(/^R\$\s*/, '');
  if (!v || !/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$|^\d+(?:\.\d+)?$/.test(v)) return NaN;
  return Number(v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v);
}

const aliases: Record<CsvField, string[]> = {
  code: ['codigo', 'code', 'sku', 'cod', 'codigo produto', 'codigo do produto', 'cod produto', 'referencia', 'ref'],
  barcode: ['codigo de barras', 'barcode', 'ean', 'gtin', 'barras'],
  name: ['material', 'nome', 'produto', 'descricao', 'descrição', 'item', 'nome do produto', 'descricao do produto'],
  unit: ['unidade', 'unit', 'un', 'u.m', 'um'],
  qty: ['quantidade', 'qty', 'qtd', 'qtde', 'quant'],
  price: ['preco unitario', 'preço unitário', 'preco', 'preço', 'valor', 'unitprice', 'vl unit', 'valor unitario'],
};

export function parseCsv(text: string, bytes: number) {
  if (bytes > CSV_MAX_BYTES) throw new Error('O arquivo excede 5 MB');
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  if (parsed.errors.length) throw new Error(`CSV inválido: ${parsed.errors[0]?.message}`);
  if (!parsed.data.length) throw new Error('O arquivo não possui materiais');
  if (parsed.data.length > CSV_MAX_ROWS) throw new Error('O arquivo excede 2.000 linhas');
  const headers = parsed.meta.fields ?? [];
  const mapping = Object.fromEntries(
    Object.entries(aliases).map(([key, names]) => [
      key,
      headers.find((h) => names.includes(normalize(h))) ?? '',
    ]),
  ) as CsvMapping;
  return { headers, data: parsed.data, mapping };
}

const itemSchema = z.object({
  materialId: z.string().min(1),
  requested: z.number().finite().positive().max(1e9),
  unitPrice: z.number().finite().nonnegative().max(1e9).optional(),
});

function scoreMaterial(material: Material, code: string, barcode: string, name: string): number {
  const codeN = normalize(code);
  const barcodeN = barcode.trim();
  const nameN = normalize(name);
  const mCode = normalize(material.code);
  const mSku = normalize(material.sku ?? '');
  const mName = normalize(material.name);
  const mBarcode = (material.barcode ?? '').trim();

  if (barcodeN && mBarcode && barcodeN === mBarcode) return 100;
  if (codeN && (codeN === mCode || codeN === mSku)) return 98;
  if (nameN && nameN === mName) return 95;
  // code typed into the name column (or vice-versa)
  if (nameN && (nameN === mCode || nameN === mSku)) return 92;
  if (codeN && codeN === mName) return 90;
  if (codeN && (mCode.includes(codeN) || mSku.includes(codeN) || codeN.includes(mCode))) return 75;
  if (nameN && (mName.includes(nameN) || nameN.includes(mName))) {
    const ratio = Math.min(nameN.length, mName.length) / Math.max(nameN.length, mName.length);
    return Math.round(60 + ratio * 20);
  }
  // token overlap on name
  if (nameN) {
    const tokens = nameN.split(' ').filter((t) => t.length > 2);
    if (tokens.length) {
      const hits = tokens.filter((t) => mName.includes(t)).length;
      if (hits > 0) return Math.round(40 + (hits / tokens.length) * 25);
    }
  }
  return 0;
}

function findCandidates(catalog: Material[], code: string, barcode: string, name: string): MatchCandidate[] {
  return catalog
    .map((m) => ({ id: m.id, code: m.code, name: m.name, score: scoreMaterial(m, code, barcode, name) }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, 12);
}

export function reconcileCsv(
  data: Record<string, string>[],
  mapping: CsvMapping,
  catalog: Material[],
  links: Record<string, string> = {},
  overrides: Record<number, string> = {},
): MatchRow[] {
  const seen = new Set<string>();
  return data.map((values, index) => {
    const value = (field: CsvField) => values[mapping[field]]?.trim() ?? '';
    const code = value('code');
    const barcode = value('barcode');
    const rawName = value('name');
    const name = normalize(rawName);
    const csvLabel = rawName || code || barcode || `Linha ${index + 2}`;

    const exactByCode = catalog.filter(
      (m) =>
        (code && [m.code, m.sku].some((c) => normalize(c) === normalize(code))) ||
        (barcode && m.barcode && m.barcode.trim() === barcode.trim()) ||
        (name && [m.code, m.sku].some((c) => normalize(c) === name)),
    );
    const linked = code && links[code] ? catalog.filter((m) => m.id === links[code]) : [];
    const exactByName = catalog.filter((m) => name && normalize(m.name) === name);

    // Auto-match only when uniquely exact (code/sku/barcode or exact name), never fuzzy alone
    const exact = exactByCode.length ? exactByCode : linked.length ? linked : exactByName;
    const candidates = findCandidates(catalog, code, barcode, rawName);

    const materialId = overrides[index] ?? (exact.length === 1 ? exact[0]?.id ?? '' : '');
    const material = catalog.find((m) => m.id === materialId);
    const qty = brazilNumber(value('qty'));
    const price = value('price') ? brazilNumber(value('price')) : undefined;

    let error = '';
    if (!material) {
      if (exact.length > 1) error = 'Correspondência ambígua — selecione o produto correto';
      else if (candidates.length) error = 'Não localizado automaticamente — vincule ao produto da base';
      else error = 'Material não encontrado — vincule a um produto da base';
    }
    if (!error && !itemSchema.safeParse({ materialId, requested: qty, unitPrice: price }).success) {
      error = 'Quantidade ou preço inválido';
    }
    if (!error && value('unit') && normalize(value('unit')) !== normalize(material?.unit ?? '')) {
      error = 'Unidade incompatível';
    }
    if (!error && seen.has(materialId)) error = 'Material duplicado';
    if (materialId) seen.add(materialId);

    return {
      line: index + 2,
      values,
      materialId,
      qty,
      price,
      error,
      supplierCode: code || undefined,
      csvLabel,
      candidates,
    };
  });
}

export function safeCsvCell(value: string) {
  return /^[\s]*[=+@\-]/.test(value) ? `'${value}` : value;
}

export function exportCsv(rows: string[][]) {
  return Papa.unparse(
    rows.map((row) => row.map(safeCsvCell)),
    { delimiter: ';' },
  );
}

export function downloadCsv(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
