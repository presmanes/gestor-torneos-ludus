import { parseCsv } from './csv';

describe('parseCsv', () => {
  it('lee cabeceras en minúsculas y recortadas, y filas como objetos', () => {
    expect(parseCsv('Nombre, Club \nAna,Alfa\nBerto,Beta')).toEqual([
      { nombre: 'Ana', club: 'Alfa' },
      { nombre: 'Berto', club: 'Beta' },
    ]);
  });

  it('detecta el separador (coma o punto y coma)', () => {
    expect(parseCsv('nombre;club\nAna;Alfa')).toEqual([{ nombre: 'Ana', club: 'Alfa' }]);
  });

  it('admite comillas con separadores, saltos de línea y comillas dobles escapadas dentro', () => {
    expect(parseCsv('nombre,club\n"Pérez, Ana","Club ""Alfa"""\n"Dos\nlíneas",X')).toEqual([
      { nombre: 'Pérez, Ana', club: 'Club "Alfa"' },
      { nombre: 'Dos\nlíneas', club: 'X' },
    ]);
  });

  it('tolera BOM, saltos CRLF y líneas vacías', () => {
    expect(parseCsv('\uFEFFnombre,club\r\nAna,Alfa\r\n\r\nBerto,Beta\r\n')).toEqual([
      { nombre: 'Ana', club: 'Alfa' },
      { nombre: 'Berto', club: 'Beta' },
    ]);
  });

  it('filas con menos celdas se completan con vacío y las sobrantes se ignoran', () => {
    expect(parseCsv('nombre,club\nAna\nBerto,Beta,sobra')).toEqual([
      { nombre: 'Ana', club: '' },
      { nombre: 'Berto', club: 'Beta' },
    ]);
  });

  it('sin filas (vacío o solo cabecera) devuelve una lista vacía', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('nombre,club')).toEqual([]);
  });
});
