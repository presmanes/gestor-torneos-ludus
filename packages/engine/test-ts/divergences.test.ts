// Divergencias respecto al prototipo. Cada una está decidida o marcada como pendiente de confirmación.
import { expect, test } from 'vitest';
import { loadMotor } from '../tools/load-motor.mjs';
import { matchNation, bandoOf, flagOf, importPlayers } from '../src/index';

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
