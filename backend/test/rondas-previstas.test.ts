import type { Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';
import { ejemplo } from './contrato/preferencias.contrato';

const PREFS = '/api/v1/torneo/preferencias';
const PUBLICO = '/api/v1/publico/torneo';
const RONDAS = '/api/v1/torneo/rondas';
const con = (cambios: Record<string, unknown>) => ({ ...ejemplo(), ...cambios });
const rondas = (n: number): Ronda[] => Array.from({ length: n }, () => ({ matches: [] }));

describe('rondasPrevistas en Preferencias', () => {
  it('por defecto vale 3 (como el prototipo)', async () => {
    const r = await (await agenteAutenticado()).get(PREFS);
    expect(r.body.rondasPrevistas).toBe(3);
  });

  it.each([1, 7, 15])('acepta %i, responde 200 y el GET posterior lo devuelve', async n => {
    const agente = await agenteAutenticado();
    const r = await agente.put(PREFS).send(con({ rondasPrevistas: n }));
    expect([r.status, r.body.rondasPrevistas]).toEqual([200, n]);
    expect((await agente.get(PREFS)).body.rondasPrevistas).toBe(n);
  });

  it.each([
    ['0', 0], ['16', 16], ['negativo', -1], ['decimal', 2.5], ['texto', '3'], ['nulo', null],
  ])('rechaza rondasPrevistas %s con 400 VALIDACION', async (_caso, valor) => {
    const r = await (await agenteAutenticado()).put(PREFS).send(con({ rondasPrevistas: valor }));
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });

  it('es obligatorio: el reemplazo completo sin rondasPrevistas da 400 VALIDACION', async () => {
    const { rondasPrevistas: _r, ...sin } = ejemplo();
    const r = await (await agenteAutenticado()).put(PREFS).send(sin);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });
});

describe('rondasPrevistas frente a las rondas ya generadas', () => {
  const abrir = () => agenteAutenticado({ repositorio: crearRepositorioMemoria({ rounds: rondas(4) }) });

  it('un valor menor que las rondas generadas da 409 REGLA_NEGOCIO, con el mensaje, y no guarda nada', async () => {
    const agente = await abrir();
    await agente.put(PREFS).send(con({ rondasPrevistas: 5 }));
    const r = await agente.put(PREFS).send(con({ rondasPrevistas: 3, nombre: 'No debe guardarse' }));
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect(r.body.error.mensaje).toBe('Ya hay 4 rondas generadas: el número de rondas previstas no puede ser menor.');
    const guardado = (await agente.get(PREFS)).body;
    expect([guardado.rondasPrevistas, guardado.nombre]).toEqual([5, ejemplo().nombre]);
  });

  it('un valor igual al de rondas generadas se permite', async () => {
    const r = await (await abrir()).put(PREFS).send(con({ rondasPrevistas: 4 }));
    expect([r.status, r.body.rondasPrevistas]).toEqual([200, 4]);
  });

  it('con rondas generadas, otros cambios siguen permitidos mientras rondasPrevistas no baje de ahí', async () => {
    const r = await (await abrir()).put(PREFS).send(con({ rondasPrevistas: 6, nombre: 'Otro nombre' }));
    expect([r.status, r.body.nombre]).toEqual([200, 'Otro nombre']);
  });

  it('sortear más rondas que las previstas no se bloquea (solo es informativo)', async () => {
    const jugadores = ['A', 'B', 'C', 'D'].map((n, i) => ({ id: `p${i + 1}`, name: `Jugador ${n}`, club: `Club ${n}`, nacion: '', baja: false }));
    const agente = await agenteAutenticado({ repositorio: crearRepositorioMemoria({ players: jugadores, nextId: 5 }) });
    await agente.put(PREFS).send(con({ rondasPrevistas: 1 }));
    expect((await agente.post(RONDAS).send({})).status).toBe(201);
    for (const mesa of [1, 2]) {
      await agente.put(`${RONDAS}/1/mesas/${mesa}`).send({ resultado: 'A', dados: { a: 1, b: 0 }, secundario: { a: false, b: false } });
    }
    const r2 = await agente.post(RONDAS).send({});
    expect(r2.status).toBe(201);
    expect(r2.body.ronda.numero).toBe(2);
  });
});

describe('totalRondas en la vista pública', () => {
  it('sin sesión, publica el número de rondas previstas de Preferencias', async () => {
    const preferencias = crearRepositorioPreferenciasMemoria();
    await preferencias.guardar({ ...ejemplo(), rondasPrevistas: 6 });
    const r = await request(await crearAppDePrueba({ preferencias })).get(PUBLICO);
    expect([r.status, r.body.torneo.totalRondas]).toEqual([200, 6]);
  });

  it('sin nada guardado publica el valor por defecto (3)', async () => {
    const r = await request(await crearAppDePrueba()).get(PUBLICO);
    expect([r.status, r.body.torneo.totalRondas]).toEqual([200, 3]);
  });
});
