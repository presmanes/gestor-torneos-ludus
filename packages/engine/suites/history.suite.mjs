// Caracterización de AF §4.7 (L2766–L2832): archiveTournament, mergeHistory, histYears e histStats.
import { makeTournament } from '../tools/synthetic.mjs';

export function suite(M, test, assert) {
  const BYE = M.BYE;
  const AHORA = new Date('2026-06-15T12:00:00Z');

  const jug = (id, name, nacion, club = '') => ({ id, name, club, nacion, baja: false, lista: {} });
  const base = () => {
    const s = makeTournament([jug('p1', 'A', 'Alemania', 'Club Alfa'), jug('p2', 'B', 'eeuu'), jug('p3', 'C', 'Marte')]);
    s.histId = 'h-fijo';
    s.report.organizer = 'Org Sintética';
    s.rounds = [{ locks: [], matches: [
      { a: 'p1', b: 'p2', res: 'A', da: 5, db: 2, sa: true, sb: false, oa: 2, ob: 0, ba: 1, bb: 0, fa: 0, fb: 1 },
      { a: 'p3', b: BYE, res: '' },
    ] }];
    s.scen = { system: 'S', selected: {}, numRounds: 1, plan: [
      { key: 'S|1', zona: 'BORDE_LARGO', tipo: 'POSICIONES_PREPARADAS', obj: { text: '3 objetivos' } },
      { key: 'S|9', zona: 'CUADRANTES', tipo: 'ENCUENTRO_COMPROMETIDO' }] };
    return s;
  };
  const MISIONES = [{ sistema: 'S', num: '1', nombre_es: 'Misión Uno' }];

  test('archiveTournament: cabecera, jugadores desnormalizados y fechas', () => {
    const r = M.archiveTournament(base(), MISIONES, AHORA);
    assert.deepEqual([r.id, r.name, r.date, r.year, r.organizer, r.system, r.savedAt, r.poster],
      ['h-fijo', 'Torneo sintético', '2026-01-01', '2026', 'Org Sintética', 'S', '2026-06-15T12:00:00.000Z', '']);
    assert.deepEqual(r.players, [
      { name: 'A', club: 'Club Alfa', nacion: 'Alemania', bando: 'Eje', baja: false, lista: {} },
      { name: 'B', club: '', nacion: 'USA', bando: 'Aliados', baja: false, lista: {} },
      { name: 'C', club: '', nacion: 'Marte', bando: '', baja: false, lista: {} },
    ]);
  });

  test('archiveTournament: clasificación con coef a 3 decimales, rondas por nombre (BYE y desconocidos) y plan con misión', () => {
    const r = M.archiveTournament(base(), MISIONES, AHORA);
    const a = r.standings[0];
    assert.deepEqual([a.rank, a.name, a.nacion, a.bando, a.pts, a.w, a.favor, a.contra, a.diff, a.sec, a.ofi, a.bli, a.fub, a.byes, a.coef],
      [1, 'A', 'Alemania', 'Eje', 4, 1, 5, 2, 3, 1, 2, 1, 0, 0, 1]);
    assert.deepEqual(r.standings.map(x => [x.name, x.pts, x.byes]), [['A', 4, 0], ['C', 3, 1], ['B', 0, 0]]);
    assert.deepEqual(r.rounds[0].map(m => [m.a, m.b, m.res]), [['A', 'B', 'A'], ['C', BYE, '']]);
    assert.deepEqual(r.plan, [
      { ronda: 1, mision: 'Misión Uno', sistema: 'S', zona: 'BORDE_LARGO', tipo: 'POSICIONES_PREPARADAS', obj: '3 objetivos' },
      { ronda: 2, mision: '?', sistema: 'S', zona: 'CUADRANTES', tipo: 'ENCUENTRO_COMPROMETIDO', obj: '' }]);
  });

  test('archiveTournament: premios resumidos como {key,label,max,names}', () => {
    const r = M.archiveTournament(base(), MISIONES, AHORA);
    assert.deepEqual(r.awards.cats[0], { key: 'ofic', label: 'Más oficiales enemigos muertos', max: 2, names: ['A'] });
    assert.deepEqual(r.awards.extras.map(e => [e.key, e.names]), [['aliados', ['B']], ['eje', ['A']], ['cuchara', ['B']]]);
    assert.deepEqual(r.awards.votes, []);
  });

  test('archiveTournament: sin fecha usa el año actual; sin histId genera id "h…"; sin plan, system vacío', () => {
    const s = base(); s.date = ''; delete s.histId; s.scen = { system: 'X', plan: [] };
    const r = M.archiveTournament(s, MISIONES, AHORA);
    assert.equal(r.year, '2026');
    assert.equal(r.date, '');
    assert.ok(r.id.startsWith('h' + AHORA.getTime().toString(36)), r.id);
    assert.equal(r.id.length, 1 + AHORA.getTime().toString(36).length + 4);
    assert.equal(r.system, '');
  });

  /* ---------- mergeHistory / histYears ---------- */

  test('mergeHistory: por id, gana el entrante, conserva el orden del base y añade los nuevos al final', () => {
    const base_ = [{ id: 'a', v: 1 }, { id: 'b', v: 1 }];
    const r = M.mergeHistory(base_, [{ id: 'b', v: 2 }, { id: 'c', v: 1 }]);
    assert.deepEqual(r, [{ id: 'a', v: 1 }, { id: 'b', v: 2 }, { id: 'c', v: 1 }]);
    assert.deepEqual(base_, [{ id: 'a', v: 1 }, { id: 'b', v: 1 }]);
  });

  test('histYears: años distintos, de más reciente a más antiguo', () => {
    assert.deepEqual(M.histYears([{ year: '2024' }, { year: '2026' }, { year: '2024' }, { year: '2025' }]), ['2026', '2025', '2024']);
  });

  /* ---------- histStats ---------- */

  const A = {
    id: 'a', date: '2026-01-10', year: '2026',
    players: [{ name: 'Ana Muestra', bando: 'Eje' }, { name: 'Berto Ficticio', bando: 'Aliados' }, { name: 'Cosme Dummy', bando: 'Aliados' }],
    standings: [
      { rank: 1, name: 'Ana Muestra', nacion: 'Alemania', w: 2, d: 0, l: 0, pts: 6 },
      { rank: 2, name: 'Berto Ficticio', nacion: 'USA', w: 1, d: 0, l: 1, pts: 3 },
      { rank: 3, name: 'Cosme Dummy', nacion: 'USA', w: 0, d: 0, l: 2, pts: 0 }],
    rounds: [
      [{ a: 'Ana Muestra', b: 'Berto Ficticio', res: 'A' }, { a: 'Cosme Dummy', b: BYE, res: '' }],
      [{ a: 'Ana Muestra', b: 'Cosme Dummy', res: 'A' }, { a: 'Berto Ficticio', b: BYE, res: '' }]],
    plan: [{ mision: 'Misión Uno' }, { mision: 'Misión Dos' }],
    awards: { cats: [{ key: 'ofic', names: ['Ana Muestra'] }], extras: [{ key: 'cuchara', names: ['Cosme Dummy'] }], votes: [] },
  };
  const B = {
    id: 'b', date: '2026-02-10', year: '2026',
    players: [{ name: 'ana muestra', bando: 'Aliados' }, { name: 'Dora Simulado', bando: 'Eje' }],
    standings: [
      { rank: 1, name: 'Dora Simulado', nacion: 'Alemania', w: 1, d: 0, l: 0, pts: 3 },
      { rank: 2, name: 'ana muestra', nacion: 'USA', w: 0, d: 0, l: 1, pts: 0 }],
    rounds: [[{ a: 'Dora Simulado', b: 'ana muestra', res: 'A' }]],
    plan: [{ mision: 'Misión Uno' }],
    awards: { cats: [], extras: [{ key: 'eje', names: ['Dora Simulado'] }], votes: [{ key: 'depor', names: ['ana muestra'] }] },
  };

  test('histStats: totales, partidas por bando y misiones', () => {
    const r = M.histStats([B, A]); // el orden de entrada no importa
    assert.deepEqual([r.torneos, r.participaciones, r.jugadores, r.partidas], [2, 5, 4, 3]);
    assert.deepEqual(r.bando, { Aliados: 0, Eje: 3, empates: 0, espejo: 0 });
    assert.deepEqual(r.missions, [{ name: 'Misión Uno', n: 2 }, { name: 'Misión Dos', n: 1 }]);
    assert.equal(r.last, B);
  });

  test('histStats: ejércitos con V/E/D y % de victorias', () => {
    const r = M.histStats([A, B]);
    assert.deepEqual(r.armies.map(a => [a.nombre, a.n, a.w, a.d, a.l, a.bando]), [['USA', 3, 1, 0, 4, 'Aliados'], ['Alemania', 2, 3, 0, 0, 'Eje']]);
    assert.deepEqual(r.armies.map(a => a.pct), [0.2, 1]);
  });

  test('histStats: jugadores unificados por nombre normalizado, con títulos, podios, mejor puesto, premios y ejército habitual', () => {
    const r = M.histStats([A, B]);
    assert.deepEqual(r.players.map(p => p.name), ['ana muestra', 'Dora Simulado', 'Berto Ficticio', 'Cosme Dummy']);
    const [ana, dora, berto, cosme] = r.players;
    assert.deepEqual([ana.torneos, ana.w, ana.d, ana.l, ana.pts, ana.titulos, ana.podios, ana.mejor, ana.ejercito],
      [2, 2, 0, 1, 6, 1, 2, 1, 'Alemania']);
    assert.deepEqual(ana.premios, { ofic: 1, depor: 1 });
    assert.ok(Math.abs(ana.pct - 2 / 3) < 1e-12);
    assert.deepEqual([dora.titulos, dora.podios, dora.mejor, dora.premios, dora.pct], [1, 1, 1, { eje: 1 }, 1]);
    assert.deepEqual([berto.titulos, berto.podios, berto.mejor, berto.pct], [0, 1, 2, 0.5]);
    assert.deepEqual([cosme.premios, cosme.pct], [{ cuchara: 1 }, 0]);
  });

  test('histStats: con un solo jugador no hay títulos ni podios', () => {
    const r = M.histStats([{ id: 'x', date: '2026-03-01', year: '2026', players: [], rounds: [],
      standings: [{ rank: 1, name: 'Solo', nacion: '', w: 0, d: 0, l: 0, pts: 0 }] }]);
    assert.deepEqual([r.participaciones, r.players[0].titulos, r.players[0].podios, r.players[0].mejor], [1, 0, 0, 1]);
  });

  test('histStats: partidas entre mismo bando cuentan como espejo; empates aparte; sin bando conocido no cuentan en bandos', () => {
    const rec = { id: 'x', date: '2026-03-01', year: '2026',
      players: [{ name: 'P', bando: 'Eje' }, { name: 'Q', bando: 'Eje' }, { name: 'R', bando: 'Aliados' }, { name: 'S', bando: '' }],
      standings: [], plan: [],
      rounds: [[{ a: 'P', b: 'Q', res: 'A' }, { a: 'P', b: 'R', res: 'E' }, { a: 'Q', b: 'R', res: 'B' }, { a: 'P', b: 'S', res: 'A' }, { a: 'P', b: 'R', res: '' }]] };
    const r = M.histStats([rec]);
    assert.equal(r.partidas, 4);
    assert.deepEqual(r.bando, { Aliados: 1, Eje: 0, empates: 1, espejo: 1 });
  });

  test('histStats: sin registros', () => {
    const r = M.histStats([]);
    assert.deepEqual([r.torneos, r.participaciones, r.jugadores, r.partidas, r.armies, r.missions, r.players, r.last], [0, 0, 0, 0, [], [], [], null]);
  });
}
