import { describe, expect, it } from 'vitest';
import { buildInventoryDraftCounts, resolveLegacyCount } from './inventory-import';

describe('importação de inventário legado', () => {
  it('usa a contagem única e ignora linhas sem quantidade', () => {
    const { byCode, conflicts } = resolveLegacyCount([
      { codigo: ' 100 ', quantidade_contada: null },
      { codigo: '100', quantidade_contada: 6 },
      { codigo: '200', quantidade_contada: null },
    ]);
    expect(byCode.get('100')).toBe(6);
    expect(byCode.get('200')).toBeUndefined();
    expect(conflicts).toHaveLength(0);
  });

  it('marca conflito quando o mesmo código tem contagens diferentes', () => {
    const { byCode, conflicts } = resolveLegacyCount([
      { codigo: '100545', nome: 'Gaze', quantidade_contada: 4 },
      { codigo: '100545', nome: 'Gaze', quantidade_contada: 21 },
    ]);
    expect(byCode.get('100545')).toBeUndefined();
    expect(conflicts[0]).toMatchObject({ code: '100545', counts: [4, 21] });
  });

  it('preenche rascunho só com materiais casados e sem conflito', () => {
    const { counts, report } = buildInventoryDraftCounts(
      [
        { codigo: 'A1', nome: 'Item A', quantidade_contada: 3 },
        { codigo: 'B2', nome: 'Conflito', quantidade_contada: 1 },
        { codigo: 'B2', nome: 'Conflito', quantidade_contada: 2 },
        { codigo: 'Z9', nome: 'Sem cadastro', quantidade_contada: 5 },
      ],
      [
        { id: 'm-a', code: 'A1', name: 'Item A' },
        { id: 'm-b', code: 'B2', name: 'Conflito' },
      ],
    );
    expect(counts).toEqual({ 'm-a': '3' });
    expect(report.filled).toBe(1);
    expect(report.matched).toBe(2);
    expect(report.conflicts).toHaveLength(1);
    expect(report.unmatched).toEqual([{ code: 'Z9', name: 'Sem cadastro' }]);
  });
});
