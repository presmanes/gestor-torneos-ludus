import type { Jugador, Mesa, Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const DIPLOMAS = '/api/v1/torneo/diplomas';
const PREMIOS = '/api/v1/torneo/premios';

const jugador = (id: string, extra: Partial<Jugador> = {}): Jugador => ({ id, name: `Jugador ${id}`, club: '', nacion: '', baja: false, ...extra });
const mesa = (a: string, b: string, res: Mesa['res'], extra: Partial<Mesa> = {}): Mesa => ({ a, b, res, ...extra });

/**
 * Mismo caso calculado a mano que `premios.test.ts` (puntos 3/1/0, secundario +1): podio p1 (5 pts), p4 (5 pts), p3 (3 pts); p2 0 pts.
 * Mejor del Eje: p1 (único Eje). Mejor Aliado: p3 (único Aliado). Cuchara: p2. Oficiales: p1 (2). Blindados: p3 (empata con p4 a 3 y gana
 * por menos dados a favor). FUBAR: p2 (2).
 * Orden de los diplomas = orden de `DIPLOMA_DEFS`: 1.º, 2.º, 3.º, Eje, Aliado, pintura, deportividad, cuchara, tanques, oficiales, FUBAR.
 */
const JUGADORES: Jugador[] = [
  jugador('p1', { club: 'Club Alfa', nacion: 'Alemania' }),
  jugador('p2', { club: 'Club Beta' }),
  jugador('p3', { club: 'Club Alfa', nacion: 'EE.UU.' }),
  jugador('p4', { club: 'Club Gamma' }),
];
const RONDAS: Ronda[] = [
  { matches: [mesa('p1', 'p2', 'A', { da: 10, db: 4, sa: true, oa: 2 }), mesa('p3', 'p4', 'E', { da: 6, db: 6, ba: 3, bb: 3 })] },
  { matches: [mesa('p1', 'p3', 'E', { da: 5, db: 5, sb: true }), mesa('p2', 'p4', 'B', { da: 3, db: 8, sb: true, fa: 2 })] },
];

const abrir = (inicial: { players?: Jugador[]; rounds?: Ronda[] } = { players: JUGADORES, rounds: RONDAS }) =>
  agenteAutenticado({ repositorio: crearRepositorioMemoria({ nextId: 99, ...inicial }) });

const d = (id: string, titulo: string, jugadorId: string) => ({ id, titulo, nombre: `Jugador ${jugadorId}`, jugadorId });
const PREMIO = (cambios: Record<string, unknown> = {}) => ({
  oficiales: true, blindados: true, fubar: true, bandos: true, cuchara: true, deportividad: false,
  pintura: { activo: false, elegidaPorOrganizador: false, ganador: '', excluidos: [] as string[] },
  mejorDelClub: { activo: false, club: '', elegido: '' },
  ...cambios,
});

const TODOS = [
  d('p1', 'Primer clasificado', 'p1'), d('p2', 'Segundo clasificado', 'p4'), d('p3', 'Tercer clasificado', 'p3'),
  d('eje', 'Mejor ejército del Eje', 'p1'), d('ali', 'Mejor ejército Aliado', 'p3'),
  d('cuc', 'Cuchara de palo', 'p2'), d('tan', 'Destructor de tanques', 'p3'), d('ofi', 'Eliminador de oficiales', 'p1'), d('fub', 'FuBAR Team', 'p2'),
];

describe('GET /torneo/diplomas', () => {
  it('con los premios por defecto da un diploma por ganador, en el orden de los tipos de diploma, y ninguno sin ganador', async () => {
    const r = await (await abrir()).get(DIPLOMAS);
    expect([r.status, r.body]).toEqual([200, { diplomas: TODOS, sinGanador: [] }]);
  });

  it('exige sesión (401 NO_AUTENTICADO)', async () => {
    const r = await request(await crearAppDePrueba()).get(DIPLOMAS);
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('sin jugadores ni rondas no hay diplomas y salen como «sin ganador» los premios activos por defecto', async () => {
    const r = await (await abrir({ players: [], rounds: [] })).get(DIPLOMAS);
    expect(r.body.diplomas).toEqual([]);
    expect(r.body.sinGanador).toEqual([
      'Primer clasificado', 'Segundo clasificado', 'Tercer clasificado', 'Mejor ejército del Eje', 'Mejor ejército Aliado',
      'Cuchara de palo', 'Destructor de tanques', 'Eliminador de oficiales', 'FuBAR Team',
    ]);
  });

  it('un premio desactivado no da diploma ni sale como «sin ganador»', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PREMIO({ oficiales: false, cuchara: false }));
    const r = await agente.get(DIPLOMAS);
    expect(r.body.diplomas.map((x: { id: string }) => x.id)).toEqual(['p1', 'p2', 'p3', 'eje', 'ali', 'tan', 'fub']);
    expect(r.body.sinGanador).toEqual([]);
  });

  it('la pintura elegida por el organizador da su diploma, colocado entre el mejor Aliado y la cuchara', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PREMIO({ pintura: { activo: true, elegidaPorOrganizador: true, ganador: 'p2', excluidos: [] } }));
    const r = await agente.get(DIPLOMAS);
    expect(r.body.diplomas.map((x: { id: string }) => x.id)).toEqual(['p1', 'p2', 'p3', 'eje', 'ali', 'pin', 'cuc', 'tan', 'ofi', 'fub']);
    expect(r.body.diplomas.find((x: { id: string }) => x.id === 'pin')).toEqual(d('pin', 'Premio de pintura', 'p2'));
  });

  it('la deportividad activa sin votos sale como «sin ganador»; con votos da su diploma al de mejor media', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PREMIO({ deportividad: true }));
    expect((await agente.get(DIPLOMAS)).body.sinGanador).toEqual(['Premio a la deportividad']);
    await agente.put(`${PREMIOS}/votos/deportividad/p1`).send({ notas: { p2: 8, p3: 5 } });
    await agente.put(`${PREMIOS}/votos/deportividad/p3`).send({ notas: { p2: 6, p1: 9 } });
    const r = await agente.get(DIPLOMAS);
    expect(r.body.sinGanador).toEqual([]);
    expect(r.body.diplomas.find((x: { id: string }) => x.id === 'dep')).toEqual(d('dep', 'Premio a la deportividad', 'p1'));
  });

  it('no modifica el torneo', async () => {
    const repositorio = crearRepositorioMemoria({ nextId: 99, players: JUGADORES, rounds: RONDAS });
    const agente = await agenteAutenticado({ repositorio });
    const antes = await repositorio.cargar();
    await agente.get(DIPLOMAS);
    expect(await repositorio.cargar()).toEqual(antes);
  });
});
