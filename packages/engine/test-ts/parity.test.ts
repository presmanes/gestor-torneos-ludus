// Paridad de datos: las tablas del port son idénticas a las del prototipo.
import { expect, test } from 'vitest';
import { loadMotor } from '../tools/load-motor.mjs';
import { NATIONS, NATION_ALIASES, computeStandings, generateRound, solveMatching, parseCSV, validateMissions, missionsToCSV, rollObjectives, drawOne, drawScenarios, shuffled, awardsCfg, voteRanking, awardsSummary, bandoDuel, diplomaPlan, importPlayers, listStats, _num, archiveTournament, histYears, mergeHistory, histStats, type TorneoArchivable, type RegistroHistorico, type TorneoJugadores, type TorneoPremios, type Votos, type Mision, type Mesa, type Resultado, type TorneoMotor } from '../src/index';
import { mulberry32, makePlayers, makeTournament } from '../tools/synthetic.mjs';

const proto = loadMotor();

test('NATIONS idéntica a la del prototipo (nombre, bando, bandera y orden)', () => {
  expect(NATIONS).toEqual(proto.NATIONS);
});

test('NATION_ALIASES idéntica a la del prototipo', () => {
  expect(NATION_ALIASES).toEqual(proto.NATION_ALIASES);
});

// ---- Clasificación: comparación directa con el prototipo sobre torneos aleatorios ----
test('computeStandings idéntica al prototipo en 40 torneos aleatorios (con BYE, bajas, mesas sin resultado y rivales desconocidos)', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rng = mulberry32(seed);
    const nJug = 2 + Math.floor(rng() * 15);
    const s = makeTournament(makePlayers(nJug, rng)) as unknown as TorneoMotor;
    const ids: string[] = s.players.map(p => p.id);
    s.players.forEach(p => { if (rng() < 0.1) p.baja = true; });
    const rondas = 1 + Math.floor(rng() * 6);
    for (let r = 0; r < rondas; r++) {
      const orden = ids.slice().sort(() => rng() - 0.5);
      const matches: Mesa[] = [];
      for (let i = 0; i + 1 < orden.length; i += 2) {
        const num = (k: number): number | string => (rng() < 0.2 ? '' : Math.floor(rng() * k));
        matches.push({ a: orden[i] as string, b: orden[i + 1] as string, res: (['', 'A', 'B', 'E'] as Resultado[])[Math.floor(rng() * 4)] as Resultado,
          da: num(8), db: num(8), sa: rng() < 0.3, sb: rng() < 0.3, oa: num(3), ob: num(3), ba: num(3), bb: num(3), fa: num(3), fb: num(3) });
      }
      if (orden.length % 2) matches.push({ a: orden[orden.length - 1] as string, b: '__BYE__', res: '' });
      if (rng() < 0.2) matches.push({ a: 'fantasma', b: orden[0] as string, res: 'A' });
      s.rounds.push({ matches, locks: [] });
    }
    expect(computeStandings(s), `semilla ${seed}`).toEqual(proto.computeStandings(s));
  }
});

// ---- Emparejamiento: comparación directa con el prototipo ----
test('solveMatching idéntica al prototipo en 200 matrices aleatorias (con empates de coste y topes pequeños)', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rng = mulberry32(seed);
    const n = 2 * (1 + Math.floor(rng() * 5));
    const C = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const c = Math.floor(rng() * 6) * (rng() < 0.1 ? 1e6 : 1); C[i]![j] = c; C[j]![i] = c; }
    const cap = [undefined, 3, 10, 50][seed % 4];
    expect(solveMatching(n, C, cap), `semilla ${seed}`).toEqual(proto.solveMatching(n, C, cap));
  }
});

test('generateRound idéntica al prototipo en 150 torneos aleatorios (clubes, bajas, BYE, fijados válidos e inválidos, avoidClubLater)', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const rng = mulberry32(seed);
    const nJug = 2 + Math.floor(rng() * 15);
    const s = makeTournament(makePlayers(nJug, rng)) as unknown as TorneoMotor;
    s.settings.avoidClubLater = rng() < 0.4;
    const ids = s.players.map(p => p.id);
    const jugadas = Math.floor(rng() * 5);
    for (let r = 0; r < jugadas; r++) {
      const g = proto.generateRound(s, [], rng);
      for (const m of g.matches) if (m.b !== '__BYE__') { m.res = 'ABE'[Math.floor(rng() * 3)]; m.da = Math.floor(rng() * 8); m.db = Math.floor(rng() * 8); }
      s.rounds.push({ matches: g.matches, locks: [] });
    }
    s.players.forEach(p => { if (rng() < 0.1) p.baja = true; });
    const fijados: Array<[string, string]> = [];
    const nFij = Math.floor(rng() * 3);
    for (let k = 0; k < nFij; k++) {
      const a = rng() < 0.1 ? 'zz' : ids[Math.floor(rng() * ids.length)] as string;
      const b = rng() < 0.2 ? '__BYE__' : ids[Math.floor(rng() * ids.length)] as string;
      fijados.push([a, b]);
    }
    const semillaRng = 1000 + seed;
    const esperado = proto.generateRound(s, fijados, mulberry32(semillaRng));
    expect(generateRound(s, fijados, mulberry32(semillaRng)), `semilla ${seed}`).toEqual(esperado);
  }
});

// ---- Misiones: comparación directa con el prototipo ----
test('parseCSV, validateMissions y missionsToCSV idénticas al prototipo con 600 textos aleatorios', () => {
  const alfabeto = ['sistema', 'num', 'nombre_es', 'zona', 'tipo_despliegue', 'a', 'b', '1', '2', 'x', ';', ';', ',', '"', '"', '\n', '\r\n', '\r', ' ', '\uFEFF'];
  for (let seed = 1; seed <= 600; seed++) {
    const rng = mulberry32(seed);
    let texto = seed % 3 === 0 ? 'sistema;num;nombre_es;zona;tipo_despliegue\n' : '';
    const len = Math.floor(rng() * 80);
    for (let i = 0; i < len; i++) texto += alfabeto[Math.floor(rng() * alfabeto.length)];
    const filas = parseCSV(texto);
    expect(filas, `parseCSV semilla ${seed}`).toEqual(proto.parseCSV(texto));
    expect(validateMissions(filas), `validateMissions semilla ${seed}`).toEqual(proto.validateMissions(filas));
    expect(missionsToCSV(filas), `missionsToCSV semilla ${seed}`).toEqual(proto.missionsToCSV(filas));
  }
});

test('rollObjectives, drawOne y drawScenarios idénticas al prototipo en todas las combinaciones de sorteo', () => {
  const zonas = ['SORTEO', 'BORDE_LARGO', 'CUADRANTES'];
  const tipos = ['SORTEO', 'POSICIONES_PREPARADAS', 'ENCUENTRO_COMPROMETIDO'];
  const nieblas = ['SI', 'NO', ''];
  const objetivos = ['1D4+3', 'D3+4', '2d6 + 1', '3D2+0', '3 (centro)', '', 'D+3', 'abc'];
  let casos = 0;
  for (const zona of zonas) for (const tipo_despliegue of tipos) for (const niebla_permitida of nieblas) for (const obj of objetivos) {
    const m: Mision = { sistema: 'S', num: '1', nombre_es: 'M', zona, tipo_despliegue, niebla_permitida, objetivos: obj };
    for (let seed = 1; seed <= 12; seed++) {
      expect(drawOne(m, mulberry32(seed)), JSON.stringify([m, seed])).toEqual(proto.drawOne(m, mulberry32(seed)));
      casos++;
    }
  }
  expect(casos).toBe(3 * 3 * 3 * 8 * 12);
  for (const e of objetivos) for (let seed = 1; seed <= 20; seed++) {
    expect(rollObjectives(e, mulberry32(seed))).toEqual(proto.rollObjectives(e, mulberry32(seed)));
  }
  const pool: Mision[] = zonas.flatMap((zona, i) => tipos.map((tipo_despliegue, j) => ({ sistema: 'S', num: String(i * 3 + j + 1), nombre_es: 'M', zona, tipo_despliegue, niebla_permitida: j === 0 ? 'SI' : '', objetivos: '1D4+3' })));
  for (let seed = 1; seed <= 50; seed++) {
    const n = seed % (pool.length + 2);
    expect(drawScenarios(pool, n, mulberry32(seed))).toEqual(proto.drawScenarios(pool, n, mulberry32(seed)));
    expect(shuffled(pool, mulberry32(seed))).toEqual(proto.shuffled(pool, mulberry32(seed)));
  }
});

// ---- Premios: comparación directa con el prototipo ----
test('awardsCfg, voteRanking, awardsSummary, bandoDuel y diplomaPlan idénticas al prototipo en 300 torneos aleatorios', () => {
  const naciones = ['Alemania', 'USA', 'Australia', 'Japon', 'eeuu', 'Marte', ''];
  const clubes = ['Club Alfa', ' club alfa ', 'Club Beta', '', '0', 'LUDUS'];
  for (let seed = 1; seed <= 300; seed++) {
    const rng = mulberry32(seed);
    const nJug = 2 + Math.floor(rng() * 11);
    const s = makeTournament(makePlayers(nJug, rng)) as unknown as TorneoPremios;
    s.players.forEach(p => { p.nacion = naciones[Math.floor(rng() * naciones.length)] as string; p.club = clubes[Math.floor(rng() * clubes.length)] as string; p.baja = rng() < 0.1; });
    const ids = s.players.map(p => p.id);
    const rondas = Math.floor(rng() * 5);
    for (let r = 0; r < rondas; r++) {
      const orden = ids.slice().sort(() => rng() - 0.5);
      const matches: Mesa[] = [];
      for (let i = 0; i + 1 < orden.length; i += 2) {
        const num = (k: number): number | string => (rng() < 0.15 ? '' : Math.floor(rng() * k));
        matches.push({ a: orden[i] as string, b: orden[i + 1] as string, res: (['', 'A', 'B', 'E'] as Resultado[])[Math.floor(rng() * 4)] as Resultado,
          da: num(8), db: num(8), sa: rng() < 0.3, sb: rng() < 0.3, oa: num(3), ob: num(3), ba: num(3), bb: num(3), fa: num(3), fb: num(3) });
      }
      if (orden.length % 2) matches.push({ a: orden[orden.length - 1] as string, b: '__BYE__', res: '' });
      s.rounds.push({ matches, locks: [] });
    }
    const votos = (): Votos => Object.fromEntries(ids.concat(rng() < 0.3 ? ['zz'] : []).map(v => [v, Object.fromEntries(ids.map(c => [c,
      [ '', null, 'x', 15, -4, 0, 10, 7, 3, 3.5 ][Math.floor(rng() * 10)] as number | string | null ]))]));
    const quiere = (p: number): boolean => rng() < p;
    const awards: NonNullable<TorneoPremios['awards']> = {};
    if (quiere(0.3)) awards.ofic = quiere(0.5);
    if (quiere(0.3)) awards.blind = quiere(0.5);
    if (quiere(0.3)) awards.fubar = quiere(0.5);
    if (quiere(0.3)) awards.bandos = quiere(0.5);
    if (quiere(0.3)) awards.cuchara = quiere(0.5);
    awards.depor = quiere(0.6); awards.pintura = quiere(0.6); awards.clubBest = quiere(0.5);
    if (quiere(0.7)) awards.club = ['Club Alfa', 'club beta', '', ' '][Math.floor(rng() * 4)] as string;
    if (quiere(0.3)) awards.clubPick = ids[Math.floor(rng() * ids.length)] as string;
    if (quiere(0.3)) { awards.pinturaOrg = true; awards.pinturaPick = quiere(0.8) ? ids[Math.floor(rng() * ids.length)] as string : 'zz'; }
    if (quiere(0.4)) awards.pinturaNo = Object.fromEntries(ids.filter(() => rng() < 0.3).map(i => [i, true]));
    if (quiere(0.8)) awards.scores = { depor: votos(), pintura: votos() };
    s.awards = awards;
    const m = `semilla ${seed}`;
    expect(awardsCfg(s), m).toEqual(proto.awardsCfg(s));
    expect(voteRanking(s, 'depor'), m).toEqual(proto.voteRanking(s, 'depor'));
    expect(voteRanking(s, 'pintura'), m).toEqual(proto.voteRanking(s, 'pintura'));
    expect(awardsSummary(s), m).toEqual(proto.awardsSummary(s));
    expect(bandoDuel(s), m).toEqual(proto.bandoDuel(s));
    expect(diplomaPlan(s), m).toEqual(proto.diplomaPlan(s));
  }
});

// ---- Importación del formulario y estadísticas de listas ----
// Solo se compara el dominio donde el port NO difiere del prototipo. Quedan fuera, y se prueban en divergences.test.ts:
// «constructor» (H17), «blindados» antes de «dados» (H16), nombres repetidos o ya existentes y más de 16 jugadores.
test('_num idéntica al prototipo en entradas variadas', () => {
  const entradas: unknown[] = ['', null, undefined, 'abc', '12', ' 7 dados', '-3', '1.5', '2,5', '10-20', 0, 4, true, {}, '٣'];
  for (const v of entradas) expect(_num(v), String(v)).toEqual(proto._num(v));
});

test('importPlayers y listStats idénticas al prototipo en 120 importaciones aleatorias', () => {
  const cabeceras = [
    ['Nombre', 'Club', 'Ejército', 'Dados de órdenes', 'Nº de pelotones', 'Pelotones de infantería', 'Pelotones de ingenieros', 'Pelotones de blindados', 'Nº de blindados', 'Pelotones de artillería', 'Pelotones de armas pesadas', 'Pelotones de reconocimiento', 'Comandantes de compañía'],
    ['Nombre y apellidos', 'Nacionalidad', 'Club'],
    ['Club', 'Dados de órdenes', 'Número de blindados', 'Nombre'],
    ['Ejército', 'Club'],
    ['NOMBRE', 'EJERCITO', 'DADOS', 'INFANTERIA'],
    ['Nombre', 'Dados de órdenes', 'Pelotones de infantería', 'Pelotones de blindados', 'Nº de blindados', 'Nº de pelotones', 'Comandantes de compañía'],
  ];
  const naciones = ['Alemania', 'USA', 'Gran Bretaña', 'Italia Regio Ejercito', 'germany', 'Marte', '', '  Japón '];
  for (let seed = 1; seed <= 120; seed++) {
    const rng = mulberry32(seed);
    const cab = cabeceras[Math.floor(rng() * cabeceras.length)] as string[];
    const nFilas = Math.floor(rng() * 8);
    let contador = 0;
    const filas = Array.from({ length: nFilas }, () => {
      const f: Record<string, string> = {};
      for (const c of cab) {
        const n = _normCol(c);
        f[c] = n.includes('nombre') ? (rng() < 0.15 ? '' : `Nuevo ${++contador}${rng() < 0.3 ? ' ' : ''}`)
          : /ejercito|naci/.test(n) ? (naciones[Math.floor(rng() * naciones.length)] as string)
          : n.includes('club') ? (rng() < 0.3 ? '' : `Club ${Math.floor(rng() * 3)}`)
          : (rng() < 0.25 ? '' : rng() < 0.2 ? 'n/d' : String(Math.floor(rng() * 12)));
      }
      return f;
    });
    const base = makePlayers(Math.floor(rng() * 5), rng);
    const ini = () => ({ players: clonar(base) as TorneoJugadores['players'], nextId: 100 });
    const a = ini(), b = ini();
    const ra = importPlayers(clonar(filas), a);
    const rb = proto.importPlayers(clonar(filas), b);
    expect({ ra, a }, `semilla ${seed}`).toEqual({ ra: rb, a: b });
    expect(listStats(a, true), `semilla ${seed} listStats(todos)`).toEqual(proto.listStats(b, true));
    a.players.forEach(p => { if (rng() < 0.2) p.baja = true; });
    b.players.forEach((p: { id: string; baja: boolean }, i: number) => { p.baja = (a.players[i] as { baja: boolean }).baja; });
    expect(listStats(a), `semilla ${seed} listStats`).toEqual(proto.listStats(b));
  }
});

const clonar = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const _normCol = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---- Histórico ----
const torneoParaArchivar = (seed: number): TorneoArchivable => {
  const rng = mulberry32(seed);
  const naciones = ['Alemania', 'USA', 'Australia', 'Japon', 'eeuu', 'Marte', ''];
  const s = makeTournament(makePlayers(2 + Math.floor(rng() * 9), rng)) as unknown as TorneoArchivable;
  s.players.forEach(p => { p.nacion = naciones[Math.floor(rng() * naciones.length)] as string; p.baja = rng() < 0.1; p.club = rng() < 0.3 ? '' : `Club ${Math.floor(rng() * 3)}`; });
  const ids = s.players.map(p => p.id);
  for (let r = 0, n = Math.floor(rng() * 5); r < n; r++) {
    const orden = ids.slice().sort(() => rng() - 0.5);
    const matches: Mesa[] = [];
    for (let i = 0; i + 1 < orden.length; i += 2) {
      const num = (k: number): number | string => (rng() < 0.15 ? '' : Math.floor(rng() * k));
      matches.push({ a: orden[i] as string, b: orden[i + 1] as string, res: (['', 'A', 'B', 'E'] as Resultado[])[Math.floor(rng() * 4)] as Resultado,
        da: num(8), db: num(8), sa: rng() < 0.3, sb: rng() < 0.3, oa: num(3), ob: num(3), ba: num(3), bb: num(3), fa: num(3), fb: num(3) });
    }
    if (orden.length % 2) matches.push({ a: orden[orden.length - 1] as string, b: '__BYE__', res: '' });
    s.rounds.push({ matches, locks: [] });
  }
  s.histId = rng() < 0.9 ? `h${seed}` : undefined as unknown as string;
  s.name = rng() < 0.2 ? '' : `Torneo ${seed}`;
  s.date = rng() < 0.2 ? '' : `${2022 + Math.floor(rng() * 5)}-0${1 + Math.floor(rng() * 9)}-1${Math.floor(rng() * 9)}`;
  s.report = rng() < 0.5 ? { organizer: 'Org Sintética' } : undefined as unknown as { organizer: string };
  s.scen = rng() < 0.2 ? undefined as unknown as NonNullable<TorneoArchivable['scen']> : {
    system: rng() < 0.5 ? 'SIS' : '',
    plan: Array.from({ length: Math.floor(rng() * 4) }, (_, i) => ({ key: `SIS|${1 + Math.floor(rng() * 4)}`, zona: 'ZONA', tipo: 'TIPO', ...(rng() < 0.5 ? { obj: { text: `objetivo ${i}` } } : {}) })),
  };
  s.awards = { depor: rng() < 0.5, pintura: rng() < 0.5, clubBest: rng() < 0.5, club: 'Club 1' };
  return s;
};
const MISIONES_SINT = [1, 2, 3].map(n => ({ sistema: 'SIS', num: String(n), nombre_es: `Misión ${n}`, zona: '', tipo_despliegue: '' })) as unknown as Parameters<typeof archiveTournament>[1];

test('archiveTournament idéntica al prototipo en 150 torneos aleatorios (ids fijos o con fecha inyectada)', () => {
  const ahora = new Date('2026-06-15T12:00:00Z');
  for (let seed = 1; seed <= 150; seed++) {
    const s = torneoParaArchivar(seed);
    const a = archiveTournament(s, MISIONES_SINT, ahora);
    const b = proto.archiveTournament(s, MISIONES_SINT, ahora);
    if (!s.histId) { expect(a.id, `semilla ${seed}`).toMatch(/^h[0-9a-z]+$/); delete (a as { id?: string }).id; delete b.id; }
    expect(a, `semilla ${seed}`).toEqual(b);
  }
});

test('histYears, mergeHistory e histStats idénticas al prototipo sobre colecciones aleatorias de registros', () => {
  const ahora = new Date('2026-06-15T12:00:00Z');
  const todos: RegistroHistorico[] = [];
  for (let seed = 1; seed <= 60; seed++) { const s = torneoParaArchivar(seed); s.histId = `h${seed}`; todos.push(proto.archiveTournament(s, MISIONES_SINT, ahora) as RegistroHistorico); }
  for (let c = 0; c <= 12; c++) {
    const rng = mulberry32(1000 + c);
    const sub = todos.filter(() => rng() < 0.3 + c / 20).sort(() => rng() - 0.5);
    expect(histYears(sub), `colección ${c}`).toEqual(proto.histYears(sub));
    expect(histStats(sub), `colección ${c}`).toEqual(proto.histStats(sub));
    const otro = todos.filter(() => rng() < 0.4).map(r => ({ ...r, name: r.name + ' *' }));
    expect(mergeHistory(sub, otro), `colección ${c}`).toEqual(proto.mergeHistory(sub, otro));
  }
  expect(histStats([])).toEqual(proto.histStats([]));
});
