/** Importa contagem do sistema anterior sem mutar estoque — só monta mapa para rascunho. */

export type LegacyInventoryRow = {
  codigo: string;
  nome?: string;
  quantidade_sistema?: number | null;
  quantidade_contada?: number | null;
  quantidade_divergencia?: number | null;
};

export type InventoryImportReport = {
  rows: number;
  uniqueCodes: number;
  matched: number;
  filled: number;
  unmatched: { code: string; name?: string }[];
  conflicts: { code: string; name?: string; counts: number[] }[];
  ambiguousMaterials: { code: string; materialIds: string[] }[];
};

const normalizeCode = (value: string) => value.trim();

/** Resolve uma única quantidade contada por código; conflitos ficam sem valor (confirmação manual). */
export function resolveLegacyCount(rows: LegacyInventoryRow[]): {
  byCode: Map<string, number | undefined>;
  conflicts: { code: string; name?: string; counts: number[] }[];
} {
  const grouped = new Map<string, LegacyInventoryRow[]>();
  for (const row of rows) {
    const code = normalizeCode(String(row.codigo ?? ""));
    if (!code) continue;
    const list = grouped.get(code) ?? [];
    list.push(row);
    grouped.set(code, list);
  }

  const byCode = new Map<string, number | undefined>();
  const conflicts: { code: string; name?: string; counts: number[] }[] = [];

  for (const [code, list] of grouped) {
    const defined = list
      .map((row) => row.quantidade_contada)
      .filter((value): value is number => value != null && Number.isFinite(Number(value)))
      .map(Number);
    const unique = [...new Set(defined)];
    if (unique.length > 1) {
      conflicts.push({ code, name: list[0]?.nome?.trim() || undefined, counts: unique });
      byCode.set(code, undefined);
      continue;
    }
    byCode.set(code, unique.length === 1 ? unique[0] : undefined);
  }

  return { byCode, conflicts };
}

/**
 * Monta `counts` do rascunho (materialId → string).
 * Não preenche códigos sem contagem, com conflito ou ambíguos no cadastro.
 */
export function buildInventoryDraftCounts(
  rows: LegacyInventoryRow[],
  materials: { id: string; code: string; name?: string }[],
): { counts: Record<string, string>; report: InventoryImportReport } {
  const { byCode, conflicts } = resolveLegacyCount(rows);

  const byMaterialCode = new Map<string, { id: string; code: string; name?: string }[]>();
  for (const material of materials) {
    const code = normalizeCode(material.code);
    if (!code) continue;
    const list = byMaterialCode.get(code) ?? [];
    list.push(material);
    byMaterialCode.set(code, list);
  }

  const counts: Record<string, string> = {};
  const unmatched: { code: string; name?: string }[] = [];
  const ambiguousMaterials: { code: string; materialIds: string[] }[] = [];
  let matched = 0;
  let filled = 0;

  for (const [code, qty] of byCode) {
    const found = byMaterialCode.get(code) ?? [];
    if (!found.length) {
      unmatched.push({ code, name: rows.find((row) => normalizeCode(String(row.codigo ?? "")) === code)?.nome?.trim() || undefined });
      continue;
    }
    if (found.length > 1) {
      ambiguousMaterials.push({ code, materialIds: found.map((item) => item.id) });
      continue;
    }
    matched += 1;
    if (qty === undefined) continue;
    counts[found[0]!.id] = String(qty);
    filled += 1;
  }

  return {
    counts,
    report: {
      rows: rows.length,
      uniqueCodes: byCode.size,
      matched,
      filled,
      unmatched,
      conflicts,
      ambiguousMaterials,
    },
  };
}
