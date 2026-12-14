import { z } from 'zod';

export const portalItemSchema = z.object({
  materialId: z.string().min(1),
  requested: z.number().finite().nonnegative().max(1e9),
  offeredQty: z.number().finite().nonnegative().max(1e9).optional(),
  unitPrice: z.number().finite().nonnegative().max(1e9).optional(),
  supplierCode: z.string().max(100).optional(),
  note: z.string().max(500).optional(),
});
export const portalPayloadSchema = z.object({ supplierName: z.string().min(1).max(200), branchName: z.string().min(1).max(200), desiredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), priority: z.string().max(30), notes: z.string().max(2000), items: z.array(portalItemSchema.extend({ name: z.string().min(1).max(300), code: z.string().min(1).max(100), unit: z.string().min(1).max(50), barcode: z.string().max(100).optional(), requested: z.number().finite().positive().max(1e9) })).min(1).max(2000) });
export type PortalPayload = z.infer<typeof portalPayloadSchema>;
export type PortalResponse = { id: string; items: z.infer<typeof portalItemSchema>[]; notes: string; file_name: string | null; created_at: string };
export type PortalRequest = { id: string; supplier_id: string; number: string; payload: PortalPayload; status: string; created_at: string; responses: PortalResponse[] };
export function validatePortalPrices(request: Pick<PortalRequest, 'status' | 'payload'>, items: z.infer<typeof portalItemSchema>[]) {
  if (!['aguardando', 'correcao'].includes(request.status)) return 'Pedido não está aberto para resposta';
  if (items.length !== request.payload.items.length || new Set(items.map(i => i.materialId)).size !== items.length) return 'Informe todos os materiais uma única vez';
  if (items.some((i) => {
    const orig = request.payload.items.find((e) => e.materialId === i.materialId);
    if (!orig || i.unitPrice === undefined || !Number.isFinite(i.unitPrice) || i.unitPrice < 0) return true;
    if (!Number.isFinite(i.requested) || i.requested < 0 || i.requested > orig.requested * 10) return true;
    return false;
  })) return 'Confira materiais, quantidades oferecidas e preços';
  return null;
}