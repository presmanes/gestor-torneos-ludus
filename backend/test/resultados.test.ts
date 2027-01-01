import type { Jugador, Mesa, Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const BYE = '__BYE__';
const URL = '/api/v1/torneo/rondas';
const mesaUrl = (ronda: number | string, mesa: number | string) => `${URL}/${ronda}/mesas/${mesa}`;

const jugador = (id: string, club: string): Jugador => ({ id, name: `Jugador ${id}`, club, nacion: '', baja: false });
const jugadores = (...clubes: string[]): Jugador[] => clubes.map((c, i) => jugador(`p${i + 1}`, c));
const mesa = (a: string, b: string, extra: Partial<Mesa> = {}): Mesa => ({ a, b, res: '', ...extra });
const rondaCon = (...mesas: Mesa[]): Ronda => ({ matches: mesas });

const abrir = async (inicial: { players?: Jugador[]; rounds?: Ronda[] } = {}) => {
  const repositorio = crearRepositorioMemoria({ nextId: 99, ...inicial });
  return { agente: await agenteAutenticado({ repositorio, rng: () => 0.5 }), repositorio };
};

/** Cuatro jugadores y una ronda con dos mesas y, en otra ronda, un descanso. */
const DOS_MESAS = () => ({ players: jugadores('A', 'B', 'C', 'D'), rounds: [rondaCon(mesa('p1', 'p2'), mesa('p3', 'p4'))] });
const CON_DESCANSO = () => ({ players: jugadores('A', 'B', 'C'), rounds: [rondaCon(mesa('p1', 'p2'), mesa('p3', BYE))] });

const cuerpo = (cambios: Record<string, unknown> = {}) => ({
  resultado: 'A', dados: { a: 12, b: 7 }, secundario: { a: true, b: false }, ...cambios,
});

describe('PUT /torneo/rondas/:n/mesas/:mesa (resultados)', () => {
  it('exige sesión (401 NO_AUTENTICADO) y no guarda nada', async () => {
    const repositorio = crearRepositorioMemoria(DOS_MESAS());
    const r = await request(await crearAppDePrueba({ repositorio })).put(mesaUrl(1, 1)).send(cuerpo());
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
    expect((await repositorio.cargar()).rounds[0]!.matches[0]!.res).toBe('');
  });

  it('guarda resultado, dados y secundario; responde 200 con la mesa y el listado lo refleja', async () => {
    const { agente, repositorio } = await abrir(DOS_MESAS());
    const r = await agente.put(mesaUrl(1, 1)).send(cuerpo());
    const esperada = {
      mesa: 1, a: { id: 'p1', nombre: 'Jugador p1' }, b: { id: 'p2', nombre: 'Jugador p2' }, forzada: false,
      resultado: 'A', dados: { a: 12, b: 7 }, secundario: { a: true, b: false },
      estadisticas: { oficiales: { a: null, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: null } },
    };
    expect([r.status, r.body]).toEqual([200, esperada]);
    expect((await agente.get(URL)).body[0].mesas[0]).toEqual(esperada);
    const guardada = (await repositorio.cargar()).rounds[0]!.matches[0]!;
    expect([guardada.res, guardada.da, guardada.db, guardada.sa, guardada.sb]).toEqual(['A', 12, 7, true, false]);
  });

  it('solo cambia esa mesa: las demás mesas y rondas quedan como estaban', async () => {
    const otra = rondaCon(mesa('p1', 'p3', { res: 'E', da: 5, db: 5 }));
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B', 'C', 'D'), rounds: [rondaCon(mesa('p1', 'p2'), mesa('p3', 'p4')), otra] });
    await agente.put(mesaUrl(1, 2)).send(cuerpo({ resultado: 'B' }));
    const { rounds } = await repositorio.cargar();
    expect(rounds[0]!.matches[0]).toEqual(mesa('p1', 'p2'));
    expect(rounds[0]!.matches[1]!.res).toBe('B');
    expect(rounds[1]).toEqual(otra);
  });

  it.each(['A', 'B', 'E', ''])('acepta el resultado «%s»', async resultado => {
    const { agente } = await abrir(DOS_MESAS());
    const r = await agente.put(mesaUrl(1, 1)).send(cuerpo({ resultado }));
    expect([r.status, r.body.resultado]).toEqual([200, resultado]);
  });

  it('permite guardar dados y secundario sin resultado (como el prototipo)', async () => {
    const { agente } = await abrir(DOS_MESAS());
    const r = await agente.put(mesaUrl(1, 1)).send(cuerpo({ resultado: '' }));
    expect([r.status, r.body.resultado, r.body.dados]).toEqual([200, '', { a: 12, b: 7 }]);
  });

  it('es un reemplazo completo: enviar «vacío» borra lo anterior', async () => {
    const { agente, repositorio } = await abrir(DOS_MESAS());
    await agente.put(mesaUrl(1, 1)).send(cuerpo());
    const r = await agente.put(mesaUrl(1, 1)).send({ resultado: '', dados: { a: null, b: null }, secundario: { a: false, b: false } });
    expect([r.status, r.body.resultado, r.body.dados, r.body.secundario]).toEqual([200, '', { a: null, b: null }, { a: false, b: false }]);
    const m = (await repositorio.cargar()).rounds[0]!.matches[0]!;
    expect([m.res, m.da, m.db]).toEqual(['', '', '']);
  });

  it('acepta los límites de los dados: 0 y 99', async () => {
    const { agente } = await abrir(DOS_MESAS());
    const r = await agente.put(mesaUrl(1, 1)).send(cuerpo({ dados: { a: 0, b: 99 } }));
    expect([r.status, r.body.dados]).toEqual([200, { a: 0, b: 99 }]);
  });

  it('permite corregir una ronda anterior aunque haya rondas posteriores', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B'), rounds: [rondaCon(mesa('p1', 'p2', { res: 'A' })), rondaCon(mesa('p1', 'p2'))] });
    const r = await agente.put(mesaUrl(1, 1)).send(cuerpo({ resultado: 'B' }));
    expect([r.status, r.body.resultado]).toEqual([200, 'B']);
  });

  it('un descanso no admite resultado: 409 REGLA_NEGOCIO y no cambia nada', async () => {
    const { agente, repositorio } = await abrir(CON_DESCANSO());
    const r = await agente.put(mesaUrl(1, 2)).send(cuerpo());
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect((await repositorio.cargar()).rounds[0]!.matches[1]).toEqual(mesa('p3', BYE));
  });

  it.each([
    ['ronda 0', 0, 1], ['ronda 16', 16, 1], ['una ronda que no existe', 2, 1], ['una ronda que no es un número', 'x', 1],
    ['mesa 0', 1, 0], ['una mesa que no existe', 1, 9], ['una mesa que no es un número', 1, 'x'], ['una ronda decimal', '1.5', 1],
  ])('%s: 404 NO_ENCONTRADO', async (_caso, ronda, mesaNum) => {
    const { agente } = await abrir(DOS_MESAS());
    const r = await agente.put(mesaUrl(ronda, mesaNum)).send(cuerpo());
    expect([r.status, r.body.error.codigo]).toEqual([404, 'NO_ENCONTRADO']);
  });

  it.each([
    ['un resultado desconocido', cuerpo({ resultado: 'X' })],
    ['el abandono (fuera de esta fase)', cuerpo({ resultado: 'ABANDONO' })],
    ['un resultado en minúscula', cuerpo({ resultado: 'a' })],
    ['un resultado que no es texto', cuerpo({ resultado: 1 })],
    ['dados negativos', cuerpo({ dados: { a: -1, b: 0 } })],
    ['dados decimales', cuerpo({ dados: { a: 1.5, b: 0 } })],
    ['dados por encima de 99', cuerpo({ dados: { a: 100, b: 0 } })],
    ['dados que son texto', cuerpo({ dados: { a: '12', b: 0 } })],
    ['dados sin uno de los lados', cuerpo({ dados: { a: 1 } })],
    ['sin dados', (({ dados: _d, ...r }) => r)(cuerpo())],
    ['sin secundario', (({ secundario: _s, ...r }) => r)(cuerpo())],
    ['secundario que no es booleano', cuerpo({ secundario: { a: 'si', b: false } })],
    ['sin resultado', (({ resultado: _r, ...r }) => r)(cuerpo())],
    ['un cuerpo vacío', {}],
  ])('rechaza %s con 400 VALIDACION y no guarda nada', async (_caso, body) => {
    const { agente, repositorio } = await abrir(DOS_MESAS());
    const r = await agente.put(mesaUrl(1, 1)).send(body as object);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    expect((await repositorio.cargar()).rounds[0]!.matches[0]).toEqual(mesa('p1', 'p2'));
  });

  it('un cuerpo que no es JSON da 400 VALIDACION', async () => {
    const { agente } = await abrir(DOS_MESAS());
    const r = await agente.put(mesaUrl(1, 1)).set('Content-Type', 'application/json').send('{no es json');
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });
});

describe('resultados y el resto de operaciones de rondas', () => {
  it('sin resultados introducidos las mesas salen con resultado vacío, dados null y secundario false', async () => {
    const { agente } = await abrir(DOS_MESAS());
    for (const m of (await agente.get(URL)).body[0].mesas) {
      expect([m.resultado, m.dados, m.secundario]).toEqual(['', { a: null, b: null }, { a: false, b: false }]);
    }
  });

  it('un descanso sale sin resultado, dados null y secundario false', async () => {
    const { agente } = await abrir(CON_DESCANSO());
    expect((await agente.get(URL)).body[0].mesas[1]).toMatchObject({ b: null, resultado: '', dados: { a: null, b: null }, secundario: { a: false, b: false } });
  });

  it('tras guardar un resultado, volver a sortear y borrar la ronda dan 409', async () => {
    const { agente, repositorio } = await abrir(DOS_MESAS());
    await agente.put(mesaUrl(1, 1)).send(cuerpo());
    expect((await agente.post(`${URL}/ultima/resorteo`)).status).toBe(409);
    expect((await agente.delete(`${URL}/ultima`)).status).toBe(409);
    expect((await repositorio.cargar()).rounds).toHaveLength(1);
  });

  it('al quitar el único resultado, la ronda se puede volver a sortear', async () => {
    const { agente } = await abrir(DOS_MESAS());
    await agente.put(mesaUrl(1, 1)).send(cuerpo());
    await agente.put(mesaUrl(1, 1)).send(cuerpo({ resultado: '' }));
    expect((await agente.post(`${URL}/ultima/resorteo`)).status).toBe(200);
  });

  it('sortear la ronda 2 exige resultado en todas las mesas con rival; el descanso no lo necesita', async () => {
    const { agente } = await abrir(CON_DESCANSO());
    expect((await agente.post(URL).send({})).body.error.codigo).toBe('RONDA_ANTERIOR_SIN_RESULTADOS');
    await agente.put(mesaUrl(1, 1)).send(cuerpo({ resultado: 'E' }));
    const r = await agente.post(URL).send({});
    expect([r.status, r.body.ronda.numero]).toEqual([201, 2]);
  });
});
