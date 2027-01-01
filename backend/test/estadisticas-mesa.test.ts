import type { Jugador, Mesa, Ronda } from '@gestor-torneos/engine';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const BYE = '__BYE__';
const URL = '/api/v1/torneo/rondas';
const mesaUrl = (ronda: number, mesa: number) => `${URL}/${ronda}/mesas/${mesa}`;

const jugador = (id: string): Jugador => ({ id, name: `Jugador ${id}`, club: '', nacion: '', baja: false });
const mesa = (a: string, b: string): Mesa => ({ a, b, res: '' });

const abrir = async () => {
  const repositorio = crearRepositorioMemoria({
    nextId: 99,
    players: ['p1', 'p2', 'p3'].map(jugador),
    rounds: [{ matches: [mesa('p1', 'p2'), mesa('p3', BYE)] } satisfies Ronda],
  });
  return { agente: await agenteAutenticado({ repositorio }), repositorio };
};

const VACIAS = { oficiales: { a: null, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: null } };
const base = (extra: Record<string, unknown> = {}) => ({ resultado: 'A', dados: { a: 12, b: 7 }, secundario: { a: true, b: false }, ...extra });
const CON = { oficiales: { a: 3, b: 0 }, blindados: { a: 1, b: 2 }, fubar: { a: 0, b: 4 } };

describe('estadísticas opcionales por mesa (oficiales, blindados, FUBAR)', () => {
  it('una mesa sin estadísticas las devuelve a null', async () => {
    const { agente } = await abrir();
    const r = await agente.get(URL);
    expect(r.body[0].mesas[0].estadisticas).toEqual(VACIAS);
  });

  it('PUT las guarda en los campos del motor, responde con ellas y el GET posterior las devuelve', async () => {
    const { agente, repositorio } = await abrir();
    const r = await agente.put(mesaUrl(1, 1)).send(base({ estadisticas: CON }));
    expect([r.status, r.body.estadisticas]).toEqual([200, CON]);
    expect((await agente.get(URL)).body[0].mesas[0].estadisticas).toEqual(CON);
    const m = (await repositorio.cargar()).rounds[0]!.matches[0]!;
    expect([m.oa, m.ob, m.ba, m.bb, m.fa, m.fb]).toEqual([3, 0, 1, 2, 0, 4]);
  });

  it('es un reemplazo: enviar null borra lo anterior (el motor guarda «» como sin introducir)', async () => {
    const { agente, repositorio } = await abrir();
    await agente.put(mesaUrl(1, 1)).send(base({ estadisticas: CON }));
    const r = await agente.put(mesaUrl(1, 1)).send(base({ estadisticas: VACIAS }));
    expect(r.body.estadisticas).toEqual(VACIAS);
    const m = (await repositorio.cargar()).rounds[0]!.matches[0]!;
    expect([m.oa, m.ob, m.ba, m.bb, m.fa, m.fb]).toEqual(['', '', '', '', '', '']);
  });

  it('si el cuerpo no trae «estadisticas», no se tocan las que había', async () => {
    const { agente } = await abrir();
    await agente.put(mesaUrl(1, 1)).send(base({ estadisticas: CON }));
    const r = await agente.put(mesaUrl(1, 1)).send(base({ resultado: 'B' }));
    expect([r.body.resultado, r.body.estadisticas]).toEqual(['B', CON]);
  });

  it('se pueden guardar sin resultado, igual que los dados', async () => {
    const { agente } = await abrir();
    const r = await agente.put(mesaUrl(1, 1)).send({ resultado: '', dados: { a: null, b: null }, secundario: { a: false, b: false }, estadisticas: CON });
    expect([r.status, r.body.estadisticas]).toEqual([200, CON]);
  });

  it.each([
    ['un valor negativo', { ...CON, oficiales: { a: -1, b: 0 } }],
    ['más de 99', { ...CON, blindados: { a: 100, b: 0 } }],
    ['un decimal', { ...CON, fubar: { a: 1.5, b: 0 } }],
    ['un texto', { ...CON, fubar: { a: '3', b: 0 } }],
    ['una categoría que falta', { oficiales: CON.oficiales, blindados: CON.blindados }],
    ['un lado que falta', { ...CON, oficiales: { a: 1 } }],
  ])('rechaza %s con 400 VALIDACION y no guarda nada', async (_caso, estadisticas) => {
    const { agente } = await abrir();
    const r = await agente.put(mesaUrl(1, 1)).send(base({ estadisticas }));
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    expect((await agente.get(URL)).body[0].mesas[0].estadisticas).toEqual(VACIAS);
  });

  it('un descanso no admite estadísticas (409 REGLA_NEGOCIO)', async () => {
    const { agente } = await abrir();
    const r = await agente.put(mesaUrl(1, 2)).send(base({ estadisticas: CON }));
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
  });

  it('exige sesión (401) y no guarda nada', async () => {
    const r = await request(await crearAppDePrueba()).put(mesaUrl(1, 1)).send(base({ estadisticas: CON }));
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });
});
