import type { Material } from "@/lib/stock";

export type NfeItem = {
  index: number;
  code: string;
  ean: string;
  name: string;
  unit: string;
  qty: number;
  unitCost: number;
  lot?: string;
  expires?: string;
  matchedMaterialId: string;
  matchReason: "barcode" | "code" | "name" | "none";
};

export type ParsedNfe = {
  number: string;
  series: string;
  issuedAt: string;
  emitterName: string;
  emitterCnpj: string;
  totalValue: number;
  items: NfeItem[];
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

function tagText(parent: Element | Document, tagName: string): string {
  const el = parent.getElementsByTagName(tagName)[0];
  return el?.textContent?.trim() ?? "";
}

export function parseNfeXml(xmlText: string, catalog: Material[]): ParsedNfe {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) {
    throw new Error("Arquivo XML inválido. Verifique se é um XML de NF-e válido.");
  }

  const ide = doc.getElementsByTagName("ide")[0];
  const emit = doc.getElementsByTagName("emit")[0];
  const number = ide ? tagText(ide, "nNF") : "";
  const series = ide ? tagText(ide, "serie") : "";
  const dhEmi = ide ? tagText(ide, "dhEmi") || tagText(ide, "dEmi") : "";
  const emitterName = emit ? tagText(emit, "xNome") || tagText(emit, "xFant") : "";
  const emitterCnpj = emit ? tagText(emit, "CNPJ") : "";

  const detNodes = Array.from(doc.getElementsByTagName("det"));
  if (detNodes.length === 0) {
    throw new Error("Nenhum item (<det>) encontrado no XML da NF-e.");
  }

  const items: NfeItem[] = detNodes.map((det, idx) => {
    const prod = det.getElementsByTagName("prod")[0];
    const rastro = det.getElementsByTagName("rastro")[0];
    const code = prod ? tagText(prod, "cProd") : "";
    const rawEan = prod ? tagText(prod, "cEAN") : "";
    const ean = rawEan && rawEan.toUpperCase() !== "SEM GTIN" ? rawEan : "";
    const name = prod ? tagText(prod, "xProd") : `Item ${idx + 1}`;
    const unit = prod ? tagText(prod, "uCom") || "un" : "un";
    const qty = Number(prod ? tagText(prod, "qCom") : 0) || 0;
    const unitCost = Number(prod ? tagText(prod, "vUnCom") : 0) || 0;
    const lot = rastro ? tagText(rastro, "nLote") || undefined : undefined;
    const expires = rastro ? tagText(rastro, "dVal") || undefined : undefined;

    let matched: Material | undefined;
    let matchReason: NfeItem["matchReason"] = "none";

    if (ean) {
      matched = catalog.find((m) => m.barcode && norm(m.barcode) === norm(ean));
      if (matched) matchReason = "barcode";
    }
    if (!matched && code) {
      matched = catalog.find((m) => norm(m.code) === norm(code) || (m.sku && norm(m.sku) === norm(code)));
      if (matched) matchReason = "code";
    }
    if (!matched && name) {
      const target = norm(name);
      matched = catalog.find((m) => norm(m.name) === target || norm(m.name).includes(target) || target.includes(norm(m.name)));
      if (matched) matchReason = "name";
    }

    return {
      index: idx + 1,
      code,
      ean,
      name,
      unit,
      qty,
      unitCost,
      lot,
      expires,
      matchedMaterialId: matched?.id ?? "",
      matchReason,
    };
  });

  const totalValue = items.reduce((sum, item) => sum + item.qty * item.unitCost, 0);
  return {
    number: number || "S/N",
    series: series || "1",
    issuedAt: dhEmi ? dhEmi.slice(0, 10) : new Date().toISOString().slice(0, 10),
    emitterName: emitterName || "Fornecedor",
    emitterCnpj,
    totalValue,
    items,
  };
}
