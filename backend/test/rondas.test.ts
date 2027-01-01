import type { Jugador, Mesa, Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const URL = '/api/v1/torneo/rondas';

/** Generador pseudoaleatorio determinista (mulberry32). */
const semilla = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const jugador = (id: string, club: string, baja = false): Jugador => ({ id, name: `Jugador ${id}`, club, nacion: '', baja });
/** Jugadores p1…pN con el club dado (uno por posición; si faltan, el último se repite). */
const jugadores = (...clubes: string[]): Jugador[] => clubes.map((c, i) => jugador(`p${i + 1}`, c));
const mesa = (a: string, b: string, res: Mesa['res'] = ''): Mesa => ({ a, b, res });
const BYE = '__BYE__';
/** Una mesa sin resultados introducidos (U9: las mesas exponen resultado, dados y secundario). */
const SIN_RESULTADO = { resultado: '', dados: { a: null, b: null }, secundario: { a: false, b: false }, estadisticas: { oficiales: { a: null, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: null } } };
const rondaCon = (...mesas: Mesa[]): Ronda => ({ matches: mesas });

const abrir = (inicial: { players?: Jugador[]; rounds?: Ronda[] } = {}, extra: { semilla?: number } = {}) => {
  const repositorio = crearRepositorioMemoria({ nextId: 99, ...inicial });
  const preferencias = crearRepositorioPreferenciasMemoria();
  return agenteAutenticado({ repositorio, preferencias, rng: semilla(extra.semilla ?? 1) }).then(agente => ({ agente, repositorio, preferencias }));
};

const idsDe = (ronda: { mesas: Array<{ a: { id: string }; b: { id: string } | null }> }): string[] =>
  ronda.mesas.flatMap(m => (m.b ? [m.a.id, m.b.id] : [m.a.id])).sort();

describe('rondas: acceso', () => {
  it('exige sesión en las cuatro operaciones (401 NO_AUTENTICADO) y no guarda nada', async () => {
    const repositorio = crearRepositorioMemoria({ players: jugadores('A', 'B') });
    const app = request(await crearAppDePrueba({ repositorio }));
    const respuestas = [await app.get(URL), await app.post(URL).send({}), await app.post(`${URL}/ultima/resorteo`), await app.delete(`${URL}/ultima`)];
    expect(respuestas.map(r => [r.status, r.body.error.codigo])).toEqual(Array(4).fill([401, 'NO_AUTENTICADO']));
    expect((await repositorio.cargar()).rounds).toEqual([]);
  });
});

describe('GET /torneo/rondas', () => {
  it('sin rondas devuelve una lista vacía', async () => {
    const { agente } = await abrir();
    expect((await agente.get(URL)).body).toEqual([]);
  });

  it('devuelve las rondas con número, mesas numeradas desde 1, nombres, descanso como null y «forzada»', async () => {
    const forzada: Mesa = { a: 'p1', b: 'p2', res: '', forced: true };
    const { agente } = await abrir({ players: jugadores('A', 'B', 'C'), rounds: [rondaCon(forzada, mesa('p3', BYE))] });
    const r = await agente.get(URL);
    expect(r.status).toBe(200);
    expect(r.body).toEqual([{
      numero: 1,
      mesas: [
        { mesa: 1, a: { id: 'p1', nombre: 'Jugador p1' }, b: { id: 'p2', nombre: 'Jugador p2' }, forzada: true, ...SIN_RESULTADO },
        { mesa: 2, a: { id: 'p3', nombre: 'Jugador p3' }, b: null, forzada: false, ...SIN_RESULTADO },
      ],
    }]);
  });
});

describe('POST /torneo/rondas (sortear)', () => {
  it('ronda 1: 201, número 1, cada jugador activo aparece una sola vez y la ronda queda guardada', async () => {
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'A', 'B', 'B', 'C', 'C') });
    const r = await agente.post(URL).send({});
    expect(r.status).toBe(201);
    expect(r.body.ronda.numero).toBe(1);
    expect(r.body.ronda.mesas).toHaveLength(3);
    expect(idsDe(r.body.ronda)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
    expect(Array.isArray(r.body.avisos)).toBe(true);
    expect((await repositorio.cargar()).rounds).toHaveLength(1);
    expect((await agente.get(URL)).body).toEqual([r.body.ronda]);
  });

  it('acepta una petición sin cuerpo', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B') });
    expect((await agente.post(URL)).status).toBe(201);
  });

  it('la ronda 1 no empareja a jugadores del mismo club si se puede evitar (varias semillas)', async () => {
    for (const s of [1, 2, 3, 4, 5]) {
      const { agente } = await abrir({ players: jugadores('A', 'A', 'B', 'B') }, { semilla: s });
      const { ronda, avisos } = (await agente.post(URL).send({})).body;
      for (const m of ronda.mesas) expect(['A', 'A', 'B', 'B'][Number(m.a.id.slice(1)) - 1]).not.toBe(['A', 'A', 'B', 'B'][Number(m.b.id.slice(1)) - 1]);
      expect(avisos).toEqual([]);
    }
  });

  it('con un número impar de jugadores hay un descanso (b: null) y todos aparecen una vez', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B', 'C', 'D', 'E') });
    const { ronda } = (await agente.post(URL).send({})).body;
    expect(ronda.mesas).toHaveLength(3);
    expect(ronda.mesas.filter((m: { b: unknown }) => m.b === null)).toHaveLength(1);
    expect(idsDe(ronda)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
  });

  it('los jugadores de baja no entran en la ronda', async () => {
    const { agente } = await abrir({ players: [jugador('p1', 'A'), jugador('p2', 'B'), jugador('p3', 'C', true), jugador('p4', 'D')] });
    const { ronda } = (await agente.post(URL).send({})).body;
    expect(idsDe(ronda)).toEqual(['p1', 'p2', 'p4']);
  });

  it('los clubes exentos de las preferencias no cuentan como «mismo club»', async () => {
    const todos = () => jugadores('Club Uno', 'Club Uno', 'Club Uno', 'Club Uno');
    const sin = await abrir({ players: todos() });
    expect((await sin.agente.post(URL).send({})).body.avisos.some((a: string) => a.startsWith('Mismo club'))).toBe(true);
    const con = await abrir({ players: todos() });
    const actuales = await con.preferencias.cargar();
    await con.preferencias.guardar({ ...actuales, clubesExentos: ['club uno'] });
    expect((await con.agente.post(URL).send({})).body.avisos).toEqual([]);
  });

  it('evitarMismoClubEnSiguientes se aplica a partir de la ronda 2', async () => {
    const jug = jugadores('Club Uno', 'Club Uno', 'Club Uno', 'Club Uno');
    const ronda1 = rondaCon(mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'A'));
    const sin = await abrir({ players: jug, rounds: [ronda1] });
    expect((await sin.agente.post(URL).send({})).body.avisos.some((a: string) => a.startsWith('Mismo club'))).toBe(false);
    const con = await abrir({ players: jug, rounds: [ronda1] });
    await con.preferencias.guardar({ ...(await con.preferencias.cargar()), evitarMismoClubEnSiguientes: true });
    expect((await con.agente.post(URL).send({})).body.avisos.some((a: string) => a.startsWith('Mismo club'))).toBe(true);
  });

  it('fijados: el par aparece como mesa «forzada» y un descanso fijado (null) deja a ese jugador sin rival', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B', 'C', 'D', 'E') });
    const { ronda } = (await agente.post(URL).send({ fijados: [['p1', 'p2'], ['p3', null]] })).body;
    const forzadas = ronda.mesas.filter((m: { forzada: boolean }) => m.forzada);
    expect(forzadas).toHaveLength(2);
    expect(forzadas.map((m: { a: { id: string }; b: { id: string } | null }) => [m.a.id, m.b?.id ?? null])).toEqual([['p1', 'p2'], ['p3', null]]);
    expect(idsDe(ronda)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
  });

  it('un fijado con un jugador que no existe se ignora con un aviso, sin error', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B', 'C', 'D') });
    const r = await agente.post(URL).send({ fijados: [['p1', 'p99']] });
    expect(r.status).toBe(201);
    expect(r.body.avisos).toContain('Emparejamiento fijado ignorado: jugador no disponible.');
    expect(idsDe(r.body.ronda)).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('los avisos se devuelven pero no se guardan (ni en la ronda ni en el listado)', async () => {
    const { agente, repositorio } = await abrir({ players: jugadores('Club Uno', 'Club Uno') });
    const r = await agente.post(URL).send({});
    expect(r.body.avisos).not.toEqual([]);
    expect(JSON.stringify((await repositorio.cargar()).rounds)).not.toContain('Mismo club');
    expect((await agente.get(URL)).body[0]).not.toHaveProperty('avisos');
  });

  it('con el mismo generador aleatorio el sorteo es reproducible', async () => {
    const jug = () => jugadores('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H');
    const a = await abrir({ players: jug() }, { semilla: 7 });
    const b = await abrir({ players: jug() }, { semilla: 7 });
    expect((await a.agente.post(URL).send({})).body).toEqual((await b.agente.post(URL).send({})).body);
  });

  it('hayRondas pasa a true tras sortear', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B') });
    expect((await agente.get('/api/v1/torneo/estado')).body).toEqual({ hayRondas: false });
    await agente.post(URL).send({});
    expect((await agente.get('/api/v1/torneo/estado')).body).toEqual({ hayRondas: true });
  });

  it.each([
    ['con un solo jugador', [jugador('p1', 'A')], 'al menos 2'],
    ['con dos jugadores y uno de baja', [jugador('p1', 'A'), jugador('p2', 'B', true)], 'al menos 2'],
    ['sin jugadores', [], 'al menos 2'],
  ])('sorteo imposible %s: 409 REGLA_NEGOCIO con el aviso del motor y sin guardar nada', async (_caso, players, texto) => {
    const { agente, repositorio } = await abrir({ players });
    const r = await agente.post(URL).send({});
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect(r.body.error.mensaje).toContain(texto);
    expect((await repositorio.cargar()).rounds).toEqual([]);
  });

  it('con 15 rondas ya generadas no deja sortear otra (409, máximo de 15)', async () => {
    const quince = Array.from({ length: 15 }, () => rondaCon(mesa('p1', 'p2', 'E')));
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B'), rounds: quince });
    const r = await agente.post(URL).send({});
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect(r.body.error.mensaje).toContain('15');
    expect((await repositorio.cargar()).rounds).toHaveLength(15);
  });

  it('ronda anterior con mesas sin resultado: 409 RONDA_ANTERIOR_SIN_RESULTADOS salvo confirmarSinResultados', async () => {
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B', 'C', 'D'), rounds: [rondaCon(mesa('p1', 'p2', 'A'), mesa('p3', 'p4', ''))] });
    const sin = await agente.post(URL).send({});
    expect([sin.status, sin.body.error.codigo]).toEqual([409, 'RONDA_ANTERIOR_SIN_RESULTADOS']);
    expect((await repositorio.cargar()).rounds).toHaveLength(1);
    const con = await agente.post(URL).send({ confirmarSinResultados: true });
    expect([con.status, con.body.ronda.numero]).toEqual([201, 2]);
  });

  it('con la ronda anterior completa (y su descanso, que no necesita resultado) sortea sin confirmar', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B', 'C'), rounds: [rondaCon(mesa('p1', 'p2', 'E'), mesa('p3', BYE))] });
    const r = await agente.post(URL).send({});
    expect([r.status, r.body.ronda.numero]).toEqual([201, 2]);
  });

  it('la ronda 2 no repite rival si hay alternativa', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B', 'C', 'D'), rounds: [rondaCon(mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'B'))] });
    const { ronda } = (await agente.post(URL).send({})).body;
    const pares = ronda.mesas.map((m: { a: { id: string }; b: { id: string } }) => [m.a.id, m.b.id].sort().join('-'));
    expect(pares).not.toContain('p1-p2');
    expect(pares).not.toContain('p3-p4');
  });

  it.each([
    ['fijados que no es una lista', { fijados: 'p1' }],
    ['un fijado con tres elementos', { fijados: [['p1', 'p2', 'p3']] }],
    ['un fijado con un solo elemento', { fijados: [['p1']] }],
    ['un fijado cuyo primer jugador es null', { fijados: [[null, 'p2']] }],
    ['un fijado con ids que no son texto', { fijados: [[1, 2]] }],
    ['más de 8 fijados', { fijados: Array.from({ length: 9 }, (_, i) => [`a${i}`, `b${i}`]) }],
    ['confirmarSinResultados que no es booleano', { confirmarSinResultados: 'si' }],
  ])('rechaza %s con 400 VALIDACION y no guarda nada', async (_caso, cuerpo) => {
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B', 'C', 'D') });
    const r = await agente.post(URL).send(cuerpo);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    expect((await repositorio.cargar()).rounds).toEqual([]);
  });
});

describe('POST /torneo/rondas/ultima/resorteo', () => {
  it('sortea de nuevo la última ronda sin cambiar su número ni el resto, y conserva los fijados', async () => {
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B', 'C', 'D', 'E', 'F') });
    await agente.post(URL).send({ fijados: [['p1', 'p2']] });
    const r = await agente.post(`${URL}/ultima/resorteo`);
    expect(r.status).toBe(200);
    expect(r.body.ronda.numero).toBe(1);
    expect(r.body.ronda.mesas.find((m: { forzada: boolean }) => m.forzada)).toMatchObject({ a: { id: 'p1' }, b: { id: 'p2' } });
    expect(idsDe(r.body.ronda)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
    expect(Array.isArray(r.body.avisos)).toBe(true);
    expect((await repositorio.cargar()).rounds).toHaveLength(1);
  });

  it('con varias rondas solo toca la última', async () => {
    const primera = rondaCon(mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'B'));
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B', 'C', 'D'), rounds: [primera, rondaCon(mesa('p1', 'p3'), mesa('p2', 'p4'))] });
    const r = await agente.post(`${URL}/ultima/resorteo`);
    expect([r.status, r.body.ronda.numero]).toEqual([200, 2]);
    const rondas = (await repositorio.cargar()).rounds;
    expect(rondas).toHaveLength(2);
    expect(rondas[0]).toEqual(primera);
  });

  it('la ronda 1 se vuelve a sortear aunque la ronda sea la primera y no haya historial', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B'), rounds: [rondaCon(mesa('p1', 'p2'))] });
    expect((await agente.post(`${URL}/ultima/resorteo`)).status).toBe(200);
  });

  it('si la última ronda tiene algún resultado: 409 REGLA_NEGOCIO y no cambia nada', async () => {
    const ronda = rondaCon(mesa('p1', 'p2', 'A'), mesa('p3', 'p4', ''));
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B', 'C', 'D'), rounds: [ronda] });
    const r = await agente.post(`${URL}/ultima/resorteo`);
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect((await repositorio.cargar()).rounds).toEqual([ronda]);
  });

  it('sin rondas: 404 NO_ENCONTRADO', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B') });
    const r = await agente.post(`${URL}/ultima/resorteo`);
    expect([r.status, r.body.error.codigo]).toEqual([404, 'NO_ENCONTRADO']);
  });
});

describe('DELETE /torneo/rondas/ultima', () => {
  it('borra solo la última ronda (204) y deja las anteriores', async () => {
    const primera = rondaCon(mesa('p1', 'p2', 'A'));
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B'), rounds: [primera, rondaCon(mesa('p1', 'p2'))] });
    expect((await agente.delete(`${URL}/ultima`)).status).toBe(204);
    expect((await repositorio.cargar()).rounds).toEqual([primera]);
    expect((await agente.get(URL)).body.map((r: { numero: number }) => r.numero)).toEqual([1]);
  });

  it('tras borrar la única ronda, hayRondas vuelve a false', async () => {
    const { agente } = await abrir({ players: jugadores('A', 'B'), rounds: [rondaCon(mesa('p1', 'p2'))] });
    await agente.delete(`${URL}/ultima`);
    expect((await agente.get('/api/v1/torneo/estado')).body).toEqual({ hayRondas: false });
  });

  it('si la última ronda tiene algún resultado: 409 REGLA_NEGOCIO y no borra nada', async () => {
    const ronda = rondaCon(mesa('p1', 'p2', 'E'));
    const { agente, repositorio } = await abrir({ players: jugadores('A', 'B'), rounds: [ronda] });
    const r = await agente.delete(`${URL}/ultima`);
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect((await repositorio.cargar()).rounds).toEqual([ronda]);
  });

  it('sin rondas: 404 NO_ENCONTRADO', async () => {
    const { agente } = await abrir();
    const r = await agente.delete(`${URL}/ultima`);
    expect([r.status, r.body.error.codigo]).toEqual([404, 'NO_ENCONTRADO']);
  });
});
