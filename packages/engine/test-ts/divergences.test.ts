// Divergencias respecto al prototipo. Cada una está decidida o marcada como pendiente de confirmación.
import { expect, test } from 'vitest';
import { loadMotor } from '../tools/load-motor.mjs';
import { matchNation, bandoOf, flagOf, importPlayers, addPlayer, editPlayer, generateRound, MAX_JUGADORES, MAX_RONDAS, type TorneoJugadores, type TorneoMotor } from '../src/index';
import { makePlayers, makeTournament, mulberry32 } from '../tools/synthetic.mjs';

const proto = loadMotor();

// H17 [DECIDIDO: corregir]: el prototipo busca los alias con NATION_ALIASES[k] sobre un objeto normal,
// así que nombres como "constructor" devuelven una función del prototipo de Object en vez de ''.
test('H17: nombres heredados de Object no se tratan como alias (el prototipo devuelve una función)', () => {
  expect(typeof proto.matchNation('constructor')).toBe('function');   // comportamiento del prototipo, fijado
  for (const k of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    expect(matchNation(k)).toBe('');
    expect(bandoOf(k)).toBe('');
    expect(flagOf(k)).toBe('');
  }
});

test('H17 en la importación: un ejército «constructor» queda como no reconocido y nunca se guarda como nacion', () => {
  const filas = [{ Nombre: 'Jugador Uno', 'Ejército': 'constructor' }];
  const delProto = { players: [] as Array<{ nacion: unknown }>, nextId: 1 };
  const delPort = { players: [] as Array<{ nacion: unknown }>, nextId: 1 };
  proto.importPlayers(filas, delProto);
  const res = importPlayers(filas, delPort as never);
  expect(typeof delProto.players[0]?.nacion).toBe('function');   // prototipo: guarda una función (fijado)
  expect(delPort.players[0]?.nacion).toBe('');
  expect(res.unmatched).toEqual(['constructor']);
});

// ---------------------------------------------------------------------------------------------
// Divergencias DECIDIDAS por el usuario (AF §10, 3.ª tanda, y esta sesión). Valores calculados a mano.
// ---------------------------------------------------------------------------------------------
const jug = (id: string, name: string, extra: Record<string, unknown> = {}) => ({ id, name, club: '', nacion: '', baja: false, lista: {}, ...extra });
const torneoCon = (...nombres: string[]): TorneoJugadores => ({ players: nombres.map((n, i) => jug(`p${i + 1}`, n)) as TorneoJugadores['players'], nextId: nombres.length + 1 });
const llenar = (n: number, bajas = 0): TorneoJugadores => {
  const s = torneoCon(...Array.from({ length: n }, (_, i) => `Jugador ${i + 1}`));
  s.players.slice(0, bajas).forEach(p => { p.baja = true; });
  return s;
};

test('constantes: máximo 16 jugadores y 15 rondas', () => {
  expect([MAX_JUGADORES, MAX_RONDAS]).toEqual([16, 15]);
});

// H16 [DECIDIDO: corregir]: la columna «dados» se detecta por palabra completa, no como subcadena de «blindados».
test('H16: «Número de blindados» antes de «Dados de órdenes» ya no pierde los dados', () => {
  const s = torneoCon();
  importPlayers([{ nombre: 'Ana', 'número de blindados': '4', 'dados de órdenes': '6' }], s);
  expect(s.players[0]?.lista).toEqual({ dados: 6, bln: 4 });
  // el prototipo (comportamiento antiguo, fijado): dados leyó la columna de blindados
  const p = { players: [] as Array<{ lista: unknown }>, nextId: 1 };
  proto.importPlayers([{ nombre: 'Ana', 'número de blindados': '4', 'dados de órdenes': '6' }], p);
  expect(p.players[0]?.lista).toEqual({ dados: 4, bln: 4 });
});

test('H16: sigue detectando «dados» sueltos o en mayúsculas', () => {
  for (const cab of ['dados', 'DADOS', 'Dados de órdenes', 'Número de dados']) {
    const s = torneoCon();
    importPlayers([{ nombre: 'Ana', [cab.toLowerCase()]: '7' }], s);
    expect(s.players[0]?.lista, cab).toEqual({ dados: 7 });
  }
});

// Duplicados [DECIDIDO: rechazar; «ya existe» = mismo nombre normalizado; opción A: importación parcial].
test('duplicados: un jugador que ya existe se rechaza y NO se modifica (mayúsculas, tildes y espacios no cuentan)', () => {
  const s = torneoCon('Ana Muestra');
  s.players[0]!.club = 'Club Alfa';
  const r = importPlayers([{ nombre: '  ÁNA   muestra ', club: 'Club Beta', 'dados de órdenes': '9' }], s);
  expect(r.added).toBe(0);
  expect(r.rejected).toEqual([{ fila: 1, nombre: 'ÁNA   muestra', motivo: 'Ya existe un jugador con ese nombre.' }]);
  expect(s.players).toHaveLength(1);
  expect([s.players[0]?.club, s.players[0]?.lista]).toEqual(['Club Alfa', {}]);
});

test('duplicados, opción A (parcial): se añaden las filas nuevas y se rechazan solo las repetidas, con su número de fila', () => {
  const s = torneoCon('Ana Muestra');
  const r = importPlayers([{ nombre: 'Berto Prueba' }, { nombre: 'ana muestra' }, { nombre: 'Cora Falsa' }], s);
  expect(r.added).toBe(2);
  expect(r.rejected).toEqual([{ fila: 2, nombre: 'ana muestra', motivo: 'Ya existe un jugador con ese nombre.' }]);
  expect(s.players.map(p => [p.id, p.name])).toEqual([['p1', 'Ana Muestra'], ['p2', 'Berto Prueba'], ['p3', 'Cora Falsa']]);
  expect(s.nextId).toBe(4);
});

test('duplicados dentro del propio CSV: la segunda aparición se rechaza', () => {
  const s = torneoCon();
  const r = importPlayers([{ nombre: 'Ana' }, { nombre: 'ANA' }], s);
  expect([r.added, r.rejected?.map(x => x.fila)]).toEqual([1, [2]]);
});

test('el número de fila cuenta también las filas sin nombre (omitidas)', () => {
  const s = torneoCon('Ana');
  const r = importPlayers([{ nombre: '' }, { nombre: 'ana' }], s);
  expect([r.skipped, r.rejected?.map(x => x.fila)]).toEqual([1, [2]]);
});

test('sin rechazos, el resultado no lleva «rejected»', () => {
  expect('rejected' in importPlayers([{ nombre: 'Ana' }], torneoCon())).toBe(false);
});

// Tope de 16 jugadores [DECIDIDO]; cuenta también las bajas.
test('tope de 16 en la importación: entran los que caben y el resto se rechaza con motivo (las bajas cuentan)', () => {
  const s = llenar(15, 3);
  const r = importPlayers([{ nombre: 'Nuevo Uno' }, { nombre: 'Nuevo Dos' }, { nombre: 'Nuevo Tres' }], s);
  expect(r.added).toBe(1);
  expect(s.players).toHaveLength(16);
  expect(r.rejected).toEqual([
    { fila: 2, nombre: 'Nuevo Dos', motivo: 'Se ha alcanzado el máximo de 16 jugadores.' },
    { fila: 3, nombre: 'Nuevo Tres', motivo: 'Se ha alcanzado el máximo de 16 jugadores.' },
  ]);
});

test('con 16 jugadores, un duplicado se rechaza por duplicado (no por el tope)', () => {
  const r = importPlayers([{ nombre: 'jugador 3' }], llenar(16));
  expect(r.rejected?.[0]?.motivo).toBe('Ya existe un jugador con ese nombre.');
});

// addPlayer: alta uno a uno con las mismas reglas.
test('addPlayer: alta correcta con id correlativo, nombre recortado y ejército normalizado', () => {
  const s = torneoCon('Ana');
  const r = addPlayer(s, { name: '  Berto  ', club: ' Club Alfa ', nacion: 'eeuu' });
  expect(r.ok).toBe(true);
  expect(s.players.map(p => [p.id, p.name, p.club, p.nacion, p.baja])).toEqual([['p1', 'Ana', '', '', false], ['p2', 'Berto', 'Club Alfa', 'USA', false]]);
  expect(s.nextId).toBe(3);
});

test('addPlayer: errores (nombre vacío, ya existe, máximo de 16) sin tocar el torneo', () => {
  const s = torneoCon('Ana');
  expect(addPlayer(s, { name: '   ' })).toEqual({ ok: false, error: 'El nombre es obligatorio.' });
  expect(addPlayer(s, { name: 'ANA' })).toEqual({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
  const lleno = llenar(16);
  expect(addPlayer(lleno, { name: 'Otro' })).toEqual({ ok: false, error: 'Se ha alcanzado el máximo de 16 jugadores.' });
  expect([s.players.length, s.nextId, lleno.players.length]).toEqual([1, 2, 16]);
});

// editPlayer: edición con las mismas reglas de nombre que el alta (U2 del backend).
test('editPlayer: cambia nombre, club y ejército (normalizado) y conserva id y baja', () => {
  const s = torneoCon('Ana', 'Berto');
  (s.players[0] as { baja: boolean }).baja = true;
  const r = editPlayer(s, 'p1', { name: '  Ana María ', club: ' Club Beta ', nacion: 'eeuu' });
  expect(r.ok).toBe(true);
  expect(s.players.map(p => [p.id, p.name, p.club, p.nacion, p.baja])).toEqual([['p1', 'Ana María', 'Club Beta', 'USA', true], ['p2', 'Berto', '', '', false]]);
  expect(s.nextId).toBe(3);
});

test('editPlayer: puede conservar su propio nombre (aunque cambie mayúsculas o espacios)', () => {
  const s = torneoCon('Ana López');
  expect(editPlayer(s, 'p1', { name: ' ANA  lopez ' }).ok).toBe(true);
  expect(s.players[0]?.name).toBe('ANA  lopez');
});

test('editPlayer: errores (no existe, nombre vacío, nombre de otro) sin tocar el torneo', () => {
  const s = torneoCon('Ana', 'Berto');
  const antes = JSON.parse(JSON.stringify(s));
  expect(editPlayer(s, 'p9', { name: 'Zoe' })).toEqual({ ok: false, error: 'El jugador no existe.' });
  expect(editPlayer(s, 'p1', { name: '   ' })).toEqual({ ok: false, error: 'El nombre es obligatorio.' });
  expect(editPlayer(s, 'p1', { name: 'BERTO' })).toEqual({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
  expect(s).toEqual(antes);
});

// Tope de 15 rondas [DECIDIDO]
test('tope de 15 rondas: generateRound no genera la 16.ª y lo avisa, sin lanzar excepción', () => {
  const rng = mulberry32(7);
  const s = makeTournament(makePlayers(4, rng)) as unknown as TorneoMotor;
  const ids = s.players.map(p => p.id);
  for (let i = 0; i < 15; i++) s.rounds.push({ matches: [{ a: ids[0]!, b: ids[1]!, res: 'A' }, { a: ids[2]!, b: ids[3]!, res: 'B' }] as never, locks: [] });
  expect(generateRound(s, [], () => 0.5)).toEqual({ matches: [], warnings: ['Se ha alcanzado el máximo de 15 rondas.'] });
  // con 14 rondas sí genera
  s.rounds.pop();
  expect(generateRound(s, [], () => 0.5).matches.length).toBe(2);
});
