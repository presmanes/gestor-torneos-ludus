import { PaginadorEs } from './paginador-es';

describe('PaginadorEs', () => {
  const p = new PaginadorEs();

  it('etiquetas de los botones en español', () => {
    expect([p.itemsPerPageLabel, p.nextPageLabel, p.previousPageLabel, p.firstPageLabel, p.lastPageLabel])
      .toEqual(['Elementos por página', 'Página siguiente', 'Página anterior', 'Primera página', 'Última página']);
  });

  it('rango «a – b de n»', () => {
    expect(p.getRangeLabel(0, 5, 9)).toBe('1 – 5 de 9');
    expect(p.getRangeLabel(1, 5, 9)).toBe('6 – 9 de 9');
    expect(p.getRangeLabel(0, 5, 3)).toBe('1 – 3 de 3');
  });

  it('sin elementos: «0 de 0»', () => {
    expect(p.getRangeLabel(0, 5, 0)).toBe('0 de 0');
  });
});
