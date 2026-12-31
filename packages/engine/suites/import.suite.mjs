// Caracterización de AF §4.6 (L2717–L2764): importación del formulario, estadísticas de inicio y sorteo.
// Describe el comportamiento ACTUAL: el jugador existente se ACTUALIZA (la decisión de rechazarlo va en el Paso 4b).
import { makeTournament } from '../tools/synthetic.mjs';

export function suite(M, test, assert) {
  const CABECERAS = ['Nombre', 'Ejército', 'Club', 'Dados de órdenes', 'Número de pelotones', 'Pelotones de infantería',
    'Pelotones de ingenieros', 'Pelotones de blindados', 'Número de blindados', 'Pelotones de artillería',
    'Pelotones de armas pesadas', 'Pelotones de reconocimiento', 'Comandantes de compañía'];
  const fila = (vals, cab = CABECERAS) => Object.fromEntries(cab.map((c, i) => [c.trim().toLowerCase(), vals[i] ?? '']));
  // importPlayers recibe las claves tal como las deja parseCSV (minúsculas)
  const vacio = () => makeTournament([]);

  test('importPlayers: sin filas → resultado vacío', () => {
    assert.deepEqual(M.importPlayers([], vacio()), { added: 0, updated: 0, unmatched: [], skipped: 0 });
  });

  test('importPlayers: sin columna de nombre → error', () => {
    const r = M.importPlayers([{ club: 'x' }], vacio());
    assert.deepEqual(r, { added: 0, updated: 0, unmatched: [], skipped: 0, error: 'No encuentro la columna del nombre.' });
  });

  test('importPlayers: alta con todas las columnas detectadas por regex sobre la cabecera normalizada', () => {
    const s = vacio();
    const r = M.importPlayers([fila(['Ana Muestra', 'eeuu', ' Club Alfa ', '6 dados', '5', '3', '1', '2', '4', '1', '0', '1', '2'])], s);
    assert.deepEqual(r, { added: 1, updated: 0, unmatched: [], skipped: 0 });
    assert.deepEqual(s.players, [{ id: 'p1', name: 'Ana Muestra', club: 'Club Alfa', nacion: 'USA', baja: false,
      lista: { dados: 6, pel: 5, inf: 3, ing: 1, blp: 2, bln: 4, art: 1, pes: 0, rec: 1, cmd: 2 } }]);
    assert.equal(s.nextId, 2);
  });

  test('importPlayers: ids correlativos desde nextId', () => {
    const s = vacio(); s.nextId = 7;
    M.importPlayers([fila(['A']), fila(['B'])], s);
    assert.deepEqual(s.players.map(p => p.id), ['p7', 'p8']);
    assert.equal(s.nextId, 9);
  });

  test('importPlayers: fila sin nombre se omite; nación desconocida va a unmatched pero el jugador se crea', () => {
    const s = vacio();
    const r = M.importPlayers([fila(['  ']), fila(['Berto Ficticio', ' Marte '])], s);
    assert.deepEqual(r, { added: 1, updated: 0, unmatched: ['Marte'], skipped: 1 });
    assert.equal(s.players[0].nacion, '');
  });

  test('importPlayers: valores numéricos tolerantes (_num); vacíos y no numéricos no se escriben', () => {
    const s = vacio();
    M.importPlayers([fila(['Ana', '', '', 'unos 7', '', 'abc', '-2'])], s);
    assert.deepEqual(s.players[0].lista, { dados: 7, ing: -2 });
  });

  test('importPlayers (comportamiento actual): un jugador existente se ACTUALIZA; nombre sin distinguir mayúsculas; celdas vacías no pisan', () => {
    const s = vacio();
    M.importPlayers([fila(['Ana Muestra', 'Alemania', 'Club Alfa', '6'])], s);
    const r = M.importPlayers([fila(['  ana muestra ', '', 'Club Beta', '', '9'])], s);
    assert.deepEqual(r, { added: 0, updated: 1, unmatched: [], skipped: 0 });
    assert.equal(s.players.length, 1);
    assert.deepEqual([s.players[0].club, s.players[0].nacion, s.players[0].lista.dados, s.players[0].lista.pel], ['Club Beta', 'Alemania', 6, 9]);
  });

  test('QUIRK: "blindados" contiene "dados"; si esa columna precede a "Dados de órdenes", se toma como dados', () => {
    const cab = ['Nombre', 'Número de blindados', 'Dados de órdenes'];
    const s = vacio();
    M.importPlayers([fila(['Ana', '4', '6'], cab)], s);
    // dados leyó la columna de blindados (4); bln también (4); la columna "Dados de órdenes" (6) se pierde
    assert.deepEqual(s.players[0].lista, { dados: 4, bln: 4 });
  });

  /* ---------- listStats ---------- */

  const jug = (id, name, nacion, lista = {}, extra = {}) => ({ id, name, club: '', nacion, baja: false, lista, ...extra });

  test('listStats: jugadores, bandos, ejércitos y métricas (hist, total por bando, media)', () => {
    const s = makeTournament([
      jug('p1', 'A', 'Alemania', { dados: 6, inf: 2 }),
      jug('p2', 'B', 'USA', { dados: 6, inf: null }),
      jug('p3', 'C', 'Marte', { dados: '4' }),
      jug('p4', 'D', 'Alemania', { dados: 9 }, { baja: true }),
    ]);
    const r = M.listStats(s, false);
    assert.equal(r.players, 3);
    assert.deepEqual(r.bando, { Aliados: 1, Eje: 1, 'Sin ejército': 1 });
    assert.deepEqual(r.armies.map(a => [a.nombre, a.n, a.bando, a.flag]),
      [['Alemania', 1, 'Eje', M.flagOf('Alemania')], ['USA', 1, 'Aliados', M.flagOf('USA')]]);
    const dados = r.metrics.find(m => m.key === 'dados');
    assert.deepEqual([dados.n, dados.hist, dados.total, dados.aliados, dados.eje], [3, [[4, 1], [6, 2]], 16, 6, 6]);
    assert.ok(Math.abs(dados.avg - 16 / 3) < 1e-12);
    const inf = r.metrics.find(m => m.key === 'inf');
    assert.deepEqual([inf.n, inf.hist, inf.total, inf.eje, inf.aliados, inf.avg], [1, [[2, 1]], 2, 2, 0, 2]);
    const art = r.metrics.find(m => m.key === 'art');
    assert.deepEqual([art.n, art.hist, art.total, art.avg], [0, [], 0, 0]);
    assert.equal(r.metrics.length, 10);
  });

  test('listStats: all=true incluye las bajas', () => {
    const s = makeTournament([jug('p1', 'A', 'Alemania'), jug('p2', 'B', 'Alemania', {}, { baja: true })]);
    assert.equal(M.listStats(s, false).players, 1);
    assert.equal(M.listStats(s, true).players, 2);
    assert.deepEqual(M.listStats(s, true).armies.map(a => [a.nombre, a.n]), [['Alemania', 2]]);
  });
}
