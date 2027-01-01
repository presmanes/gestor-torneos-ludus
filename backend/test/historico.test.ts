import type { Jugador, Mesa, Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioHistoricoMemoria } from '../src/historico/historico.repositorio';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';
import { registro } from './contrato/historico.contrato';

const AHORA = new Date('2027-05-01T10:00:00.000Z');
const jugador = (id: string, extra: Partial<Jugador> = {}): Jugador => ({ id, name: `Jugador ${id}`, club: '', nacion: '', baja: false, ...extra });
const jugadores = (n: number): Jugador[] => Array.from({ length: n }, (_, i) => jugador(`p${i + 1}`));
const mesa = (a: string, b: string, res: Mesa['res'], extra: Partial<Mesa> = {}): Mesa => ({ a, b, res, ...extra });

/** Caso de clasificacion.test.ts con victoria = 4 (Preferencias de `abrir`): p1 = 4+1+1 = 6 y p4 = 1+4+1 = 6 (gana p1: dif. de dados +6 frente a +5), p3 = 1+1+1 = 3, p2 = 0. */
const CASO_1: Ronda[] = [
  { matches: [mesa('p1', 'p2', 'A', { da: 10, db: 4, sa: true }), mesa('p3', 'p4', 'E', { da: 6, db: 6 })] },
  { matches: [mesa('p1', 'p3', 'E', { da: 5, db: 5, sb: true }), mesa('p2', 'p4', 'B', { da: 3, db: 8, sb: true })] },
];

const abrir = async (inicial: { players?: Jugador[]; rounds?: Ronda[] } = { players: jugadores(4), rounds: structuredClone(CASO_1) }) => {
  const repositorio = crearRepositorioMemoria({ nextId: 99, ...structuredClone(inicial) });
  const preferencias = crearRepositorioPreferenciasMemoria();
  const actuales = await preferencias.cargar();
  await preferencias.guardar({
    ...actuales, nombre: 'Torneo de prueba', fecha: '2027-02-20', puntos: { ...actuales.puntos, victoria: 4 }, clubesExentos: ['Club Uno'],
    hoja: { fechaLugar: 'Sala de pruebas', organizador: 'Persona Organizadora', lema: 'Lema de prueba', condiciones: ['Condición de prueba'] },
  });
  const historico = crearRepositorioHistoricoMemoria(repositorio, preferencias);
  const agente = await agenteAutenticado({ repositorio, preferencias, historico, ahora: () => AHORA });
  return { agente, repositorio, preferencias, historico };
};

const RESUMEN = {
  id: expect.stringMatching(/^h[0-9a-z]+$/), nombre: 'Torneo de prueba', fecha: '2027-02-20', anio: '2027', organizador: 'Persona Organizadora',
  guardadoEn: '2027-05-01T10:00:00.000Z', jugadores: 4, campeon: 'Jugador p1',
};

describe('autenticación: toda la zona del histórico exige sesión', () => {
  it.each([
    ['post', '/api/v1/torneo/archivar'], ['post', '/api/v1/torneo/nuevo'], ['get', '/api/v1/historico'], ['get', '/api/v1/historico/estadisticas'],
    ['get', '/api/v1/historico/h1'], ['put', '/api/v1/historico/h1'], ['delete', '/api/v1/historico/h1'],
  ] as const)('%s %s → 401 NO_AUTENTICADO', async (metodo, ruta) => {
    const app = await crearAppDePrueba({ repositorio: crearRepositorioMemoria({ players: jugadores(2), rounds: CASO_1 }) });
    const r = await request(app)[metodo](ruta).send({});
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('un 401 no archiva ni borra nada', async () => {
    const repositorio = crearRepositorioMemoria({ players: jugadores(4), rounds: structuredClone(CASO_1) });
    const preferencias = crearRepositorioPreferenciasMemoria();
    const historico = crearRepositorioHistoricoMemoria(repositorio, preferencias);
    await historico.guardar(registro('h1'));
    const app = await crearAppDePrueba({ repositorio, preferencias, historico });
    await request(app).post('/api/v1/torneo/nuevo').send({ confirmarDescarte: true });
    await request(app).delete('/api/v1/historico/h1');
    expect((await repositorio.cargar()).players).toHaveLength(4);
    expect(await historico.listar()).toHaveLength(1);
  });
});

describe('POST /torneo/archivar', () => {
  it('sin rondas: 409 REGLA_NEGOCIO y no guarda nada', async () => {
    const { agente, historico } = await abrir({ players: jugadores(4), rounds: [] });
    const r = await agente.post('/api/v1/torneo/archivar');
    expect([r.status, r.body.error.codigo, r.body.error.mensaje]).toEqual([409, 'REGLA_NEGOCIO', 'No hay rondas que archivar.']);
    expect(await historico.listar()).toEqual([]);
  });

  it('crea el registro: 201 con el resumen (nombre, fecha, año, organizador, momento, nº de jugadores y campeón)', async () => {
    const { agente, historico } = await abrir();
    const r = await agente.post('/api/v1/torneo/archivar');
    expect(r.status).toBe(201);
    expect(r.body).toEqual(RESUMEN);
    expect((await historico.listar()).map(x => x.id)).toEqual([r.body.id]);
  });

  it('el registro guarda nombres en vez de ids, la clasificación y las mesas', async () => {
    const { agente } = await abrir();
    const { id } = (await agente.post('/api/v1/torneo/archivar')).body;
    const { body } = await agente.get(`/api/v1/historico/${id}`);
    expect(body).toMatchObject({ id, name: 'Torneo de prueba', date: '2027-02-20', year: '2027', organizer: 'Persona Organizadora', savedAt: '2027-05-01T10:00:00.000Z' });
    expect(body.players.map((p: { name: string }) => p.name)).toEqual(['Jugador p1', 'Jugador p2', 'Jugador p3', 'Jugador p4']);
    expect(body.standings.map((s: { name: string; pts: number }) => [s.name, s.pts])).toEqual([['Jugador p1', 6], ['Jugador p4', 6], ['Jugador p3', 3], ['Jugador p2', 0]]);
    expect(body.rounds).toHaveLength(2);
    expect(body.rounds[0][0]).toMatchObject({ a: 'Jugador p1', b: 'Jugador p2', res: 'A', da: 10, db: 4, sa: true });
    expect(JSON.stringify(body)).not.toMatch(/"(?:a|b)":"p\d"/);
  });

  it('usa los puntos de las Preferencias (victoria 4): p1 suma 4 + 1 + 1 = 6', async () => {
    const { agente } = await abrir();
    const { id } = (await agente.post('/api/v1/torneo/archivar')).body;
    const s = (await agente.get(`/api/v1/historico/${id}`)).body.standings;
    expect(s[0]).toMatchObject({ name: 'Jugador p1', pts: 6 });
  });

  it('el torneo activo recuerda el id del registro', async () => {
    const { agente, repositorio } = await abrir();
    const { id } = (await agente.post('/api/v1/torneo/archivar')).body;
    expect((await repositorio.cargar()).histId).toBe(id);
  });

  it('archivar otra vez ACTUALIZA el mismo registro (200, mismo id, un solo registro)', async () => {
    const { agente, historico } = await abrir();
    const primero = await agente.post('/api/v1/torneo/archivar');
    await agente.put('/api/v1/torneo/rondas/1/mesas/2').send({ resultado: 'B', dados: { a: 6, b: 9 }, secundario: { a: false, b: false } });
    await agente.put('/api/v1/torneo/rondas/2/mesas/1').send({ resultado: 'B', dados: { a: 1, b: 9 }, secundario: { a: false, b: false } });
    const segundo = await agente.post('/api/v1/torneo/archivar');
    expect([segundo.status, segundo.body.id]).toEqual([200, primero.body.id]);
    expect(await historico.listar()).toHaveLength(1);
    expect((await historico.listar())[0]!.standings[0]!.name).not.toBe('Jugador p1');
  });

  it('un torneo sin fecha usa el año del momento del archivado', async () => {
    const { agente, preferencias } = await abrir();
    await preferencias.guardar({ ...(await preferencias.cargar()), fecha: '' });
    const { body } = await agente.post('/api/v1/torneo/archivar');
    expect([body.fecha, body.anio]).toEqual(['', '2027']);
  });

  it('con nombre vacío se guarda como «Torneo»', async () => {
    const { agente, preferencias } = await abrir();
    await preferencias.guardar({ ...(await preferencias.cargar()), nombre: '' });
    expect((await agente.post('/api/v1/torneo/archivar')).body.nombre).toBe('Torneo');
  });

  it('archivar no modifica el torneo activo (jugadores y rondas siguen ahí)', async () => {
    const { agente, repositorio } = await abrir();
    await agente.post('/api/v1/torneo/archivar');
    const t = await repositorio.cargar();
    expect([t.players.length, t.rounds.length]).toEqual([4, 2]);
  });

  it('con un solo jugador el campeón es null (no hay torneo que ganar)', async () => {
    const { agente } = await abrir({ players: jugadores(1), rounds: [{ matches: [mesa('p1', '__BYE__', '')] }] });
    expect((await agente.post('/api/v1/torneo/archivar')).body.campeon).toBeNull();
  });
});

describe('POST /torneo/nuevo', () => {
  it('con datos y sin archivar ni confirmar el descarte: 409 y no borra nada', async () => {
    const { agente, repositorio } = await abrir();
    const r = await agente.post('/api/v1/torneo/nuevo').send({});
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect(r.body.error.mensaje).toBe('Hay un torneo sin archivar: guárdalo en el histórico o confirma que se descarta.');
    const t = await repositorio.cargar();
    expect([t.players.length, t.rounds.length]).toEqual([4, 2]);
  });

  it('el cuerpo es opcional: sin cuerpo se comporta como {archivar:false}', async () => {
    const { agente } = await abrir();
    expect((await agente.post('/api/v1/torneo/nuevo')).status).toBe(409);
  });

  it('confirmando el descarte: 204, vacía jugadores, rondas, siguiente id y id de histórico, y no guarda nada', async () => {
    const { agente, repositorio, historico } = await abrir();
    await agente.post('/api/v1/torneo/archivar');
    await historico.borrar((await historico.listar())[0]!.id);
    const r = await agente.post('/api/v1/torneo/nuevo').send({ confirmarDescarte: true });
    expect(r.status).toBe(204);
    expect(await repositorio.cargar()).toEqual({ players: [], nextId: 1, rounds: [] });
    expect(await historico.listar()).toEqual([]);
  });

  it('archivando: 204, guarda el registro del torneo y lo deja todo vacío', async () => {
    const { agente, repositorio, historico } = await abrir();
    expect((await agente.post('/api/v1/torneo/nuevo').send({ archivar: true })).status).toBe(204);
    const guardados = await historico.listar();
    expect(guardados).toHaveLength(1);
    expect(guardados[0]).toMatchObject({ name: 'Torneo de prueba', year: '2027', savedAt: '2027-05-01T10:00:00.000Z' });
    expect(guardados[0]!.standings[0]).toMatchObject({ name: 'Jugador p1', pts: 6 });
    expect(await repositorio.cargar()).toEqual({ players: [], nextId: 1, rounds: [] });
  });

  it('archivando un torneo ya archivado actualiza su registro en vez de duplicarlo', async () => {
    const { agente, historico } = await abrir();
    await agente.post('/api/v1/torneo/archivar');
    await agente.post('/api/v1/torneo/nuevo').send({ archivar: true });
    expect(await historico.listar()).toHaveLength(1);
  });

  it('archivar sin rondas: 409 y NO borra nada', async () => {
    const { agente, repositorio, historico } = await abrir({ players: jugadores(3), rounds: [] });
    const r = await agente.post('/api/v1/torneo/nuevo').send({ archivar: true });
    expect([r.status, r.body.error.mensaje]).toEqual([409, 'No hay rondas que archivar.']);
    expect((await repositorio.cargar()).players).toHaveLength(3);
    expect(await historico.listar()).toEqual([]);
  });

  it('archivar gana a confirmarDescarte: si se pide archivar, se archiva', async () => {
    const { agente, historico } = await abrir();
    await agente.post('/api/v1/torneo/nuevo').send({ archivar: true, confirmarDescarte: true });
    expect(await historico.listar()).toHaveLength(1);
  });

  it('se vacían nombre, fecha y «fecha y lugar»; se conservan puntos, clubes exentos, organizador, lema y condiciones', async () => {
    const { agente, preferencias } = await abrir();
    await agente.post('/api/v1/torneo/nuevo').send({ confirmarDescarte: true });
    const p = await preferencias.cargar();
    expect([p.nombre, p.fecha, p.hoja.fechaLugar]).toEqual(['', '', '']);
    expect(p.puntos.victoria).toBe(4);
    expect(p.clubesExentos).toEqual(['Club Uno']);
    expect(p.hoja).toMatchObject({ organizador: 'Persona Organizadora', lema: 'Lema de prueba', condiciones: ['Condición de prueba'] });
  });

  it('sin jugadores ni rondas no pide confirmación: 204', async () => {
    const { agente } = await abrir({ players: [], rounds: [] });
    expect((await agente.post('/api/v1/torneo/nuevo').send({})).status).toBe(204);
  });

  it('después de «nuevo torneo» se puede empezar otro: dar de alta jugadores reinicia los ids en p1', async () => {
    const { agente } = await abrir();
    await agente.post('/api/v1/torneo/nuevo').send({ confirmarDescarte: true });
    const r = await agente.post('/api/v1/jugadores').send({ nombre: 'Ana Nueva', club: '', ejercito: '' });
    expect([r.status, r.body.id]).toEqual([201, 'p1']);
  });

  it.each([[{ archivar: 'si' }], [{ confirmarDescarte: 1 }], [{ otro: true }]])('cuerpo no válido %j → 400 VALIDACION y no borra nada', async cuerpo => {
    const { agente, repositorio } = await abrir();
    const r = await agente.post('/api/v1/torneo/nuevo').send(cuerpo);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    expect((await repositorio.cargar()).players).toHaveLength(4);
  });
});

describe('GET /historico y /historico/:id', () => {
  const sembrar = async () => {
    const ctx = await abrir({ players: [], rounds: [] });
    await ctx.historico.guardar(registro('ha', { name: 'Torneo A', date: '2026-03-07', year: '2026', savedAt: '2026-03-08T10:00:00.000Z' }));
    await ctx.historico.guardar(registro('hb', { name: 'Torneo B', date: '2027-01-10', year: '2027', savedAt: '2027-01-11T10:00:00.000Z' }));
    await ctx.historico.guardar(registro('hc', { name: 'Torneo C', date: '', year: '2026', savedAt: '2026-12-01T10:00:00.000Z' }));
    return ctx;
  };

  it('lista los resúmenes del más reciente al más antiguo (fecha del torneo o, si no hay, la de guardado)', async () => {
    const { agente } = await sembrar();
    const { body } = await agente.get('/api/v1/historico');
    expect(body.map((r: { id: string }) => r.id)).toEqual(['hb', 'hc', 'ha']);
    expect(body[0]).toEqual({ id: 'hb', nombre: 'Torneo B', fecha: '2027-01-10', anio: '2027', organizador: 'Club de prueba', guardadoEn: '2027-01-11T10:00:00.000Z', jugadores: 1, campeon: null });
  });

  it('filtra por año', async () => {
    const { agente } = await sembrar();
    expect((await agente.get('/api/v1/historico?anio=2026')).body.map((r: { id: string }) => r.id)).toEqual(['hc', 'ha']);
    expect((await agente.get('/api/v1/historico?anio=1999')).body).toEqual([]);
  });

  it.each([['abc'], ['20266'], ['']])('un año no válido («%s») → 400 VALIDACION', async anio => {
    const { agente } = await sembrar();
    expect((await agente.get(`/api/v1/historico?anio=${anio}`)).status).toBe(400);
  });

  it('sin registros: lista vacía', async () => {
    const { agente } = await abrir({ players: [], rounds: [] });
    expect((await agente.get('/api/v1/historico')).body).toEqual([]);
  });

  it('el detalle devuelve el registro completo; un id desconocido, 404 NO_ENCONTRADO', async () => {
    const { agente } = await sembrar();
    expect((await agente.get('/api/v1/historico/ha')).body).toEqual(registro('ha', { name: 'Torneo A', date: '2026-03-07', year: '2026', savedAt: '2026-03-08T10:00:00.000Z' }));
    const r = await agente.get('/api/v1/historico/nada');
    expect([r.status, r.body.error.codigo]).toEqual([404, 'NO_ENCONTRADO']);
  });
});

describe('PUT /historico/:id', () => {
  const sembrar = async () => {
    const ctx = await abrir({ players: [], rounds: [] });
    await ctx.historico.guardar(registro('ha', { name: 'Torneo A', date: '2026-03-07', year: '2026', savedAt: '2025-06-01T10:00:00.000Z' }));
    return ctx;
  };

  it('cambia nombre y fecha (recortando espacios) y recalcula el año; 200 con el resumen', async () => {
    const { agente, historico } = await sembrar();
    const r = await agente.put('/api/v1/historico/ha').send({ nombre: '  Renombrado  ', fecha: '2028-08-09' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id: 'ha', nombre: 'Renombrado', fecha: '2028-08-09', anio: '2028' });
    expect(await historico.obtener('ha')).toMatchObject({ name: 'Renombrado', date: '2028-08-09', year: '2028' });
  });

  it('sin fecha, el año es el del momento en que se guardó', async () => {
    const { agente } = await sembrar();
    const r = await agente.put('/api/v1/historico/ha').send({ nombre: 'Torneo A', fecha: '' });
    expect([r.body.fecha, r.body.anio]).toEqual(['', '2025']);
  });

  it('no toca el resto del registro (jugadores, clasificación, mesas)', async () => {
    const { agente, historico } = await sembrar();
    await agente.put('/api/v1/historico/ha').send({ nombre: 'Otro', fecha: '2026-03-07' });
    const r = (await historico.obtener('ha'))!;
    expect(r.standings).toEqual(registro('ha').standings);
    expect(r.players).toEqual(registro('ha').players);
    expect(r.rounds).toEqual(registro('ha').rounds);
  });

  it.each([
    [{ nombre: '', fecha: '2026-03-07' }], [{ nombre: '   ', fecha: '2026-03-07' }], [{ nombre: 'x'.repeat(101), fecha: '' }],
    [{ nombre: 'Ok', fecha: '07/03/2026' }], [{ nombre: 'Ok', fecha: '2026-13-45' }], [{ nombre: 'Ok' }], [{ fecha: '' }], [{ nombre: 5, fecha: '' }],
  ])('cuerpo no válido %j → 400 VALIDACION y no cambia nada', async cuerpo => {
    const { agente, historico } = await sembrar();
    const r = await agente.put('/api/v1/historico/ha').send(cuerpo);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    expect((await historico.obtener('ha'))?.name).toBe('Torneo A');
  });

  it('un id desconocido → 404', async () => {
    const { agente } = await sembrar();
    expect((await agente.put('/api/v1/historico/nada').send({ nombre: 'Ok', fecha: '' })).status).toBe(404);
  });
});

describe('DELETE /historico/:id', () => {
  it('204 y desaparece; el resto se conserva', async () => {
    const { agente, historico } = await abrir({ players: [], rounds: [] });
    await historico.guardar(registro('ha'));
    await historico.guardar(registro('hb'));
    expect((await agente.delete('/api/v1/historico/ha')).status).toBe(204);
    expect((await historico.listar()).map(r => r.id)).toEqual(['hb']);
  });

  it('un id desconocido → 404 y no borra nada', async () => {
    const { agente, historico } = await abrir({ players: [], rounds: [] });
    await historico.guardar(registro('ha'));
    expect((await agente.delete('/api/v1/historico/nada')).status).toBe(404);
    expect(await historico.listar()).toHaveLength(1);
  });

  it('borrar el registro de un torneo activo no toca el torneo; al archivar de nuevo se recrea con el mismo id', async () => {
    const { agente, repositorio, historico } = await abrir();
    const { id } = (await agente.post('/api/v1/torneo/archivar')).body;
    await agente.delete(`/api/v1/historico/${id}`);
    expect((await repositorio.cargar()).players).toHaveLength(4);
    const r = await agente.post('/api/v1/torneo/archivar');
    expect(r.body.id).toBe(id);
    expect(await historico.listar()).toHaveLength(1);
  });
});

describe('GET /historico/estadisticas', () => {
  const nacion = (nombre: string, bando: 'Aliados' | 'Eje') => ({ nacion: nombre, bando });
  const fila = (rank: number, name: string, n: { nacion: string; bando: 'Aliados' | 'Eje' }, pts: number, w: number, d: number, l: number) =>
    ({ rank, name, club: '', nacion: n.nacion, bando: n.bando, baja: false, pts, w, d, l, favor: 0, contra: 0, diff: 0, sec: 0, ofi: 0, bli: 0, fub: 0, byes: 0, coef: 0 });
  const mesaH = (a: string, b: string, res: '' | 'A' | 'B' | 'E') => ({ a, b, res, da: '' as const, db: '' as const, sa: false, sb: false, oa: '' as const, ob: '' as const, ba: '' as const, bb: '' as const, fa: '' as const, fb: '' as const });
  const ALEMANIA = nacion('Alemania', 'Eje'), USA = nacion('USA', 'Aliados'), GB = nacion('Gran Bretaña', 'Aliados');
  const jug = (name: string, n: { nacion: string; bando: 'Aliados' | 'Eje' }) => ({ name, club: '', nacion: n.nacion, bando: n.bando, baja: false, lista: {} });

  /** A (2026): Ana (Eje) gana y empata a Berto (Aliados). B (2027): Carla (Aliados) gana a Ana. */
  const sembrar = async () => {
    const ctx = await abrir({ players: [], rounds: [] });
    await ctx.historico.guardar(registro('ha', {
      name: 'Torneo A', date: '2026-03-07', year: '2026', savedAt: '2026-03-08T10:00:00.000Z',
      players: [jug('Ana Prueba', ALEMANIA), jug('Berto Muestra', USA)],
      standings: [fila(1, 'Ana Prueba', ALEMANIA, 4, 1, 1, 0), fila(2, 'Berto Muestra', USA, 1, 0, 1, 1)],
      rounds: [[mesaH('Ana Prueba', 'Berto Muestra', 'A')], [mesaH('Ana Prueba', 'Berto Muestra', 'E')]],
    }));
    await ctx.historico.guardar(registro('hb', {
      name: 'Torneo B', date: '2027-01-10', year: '2027', savedAt: '2027-01-11T10:00:00.000Z',
      players: [jug('Carla Ficticia', GB), jug('Ana Prueba', ALEMANIA)],
      standings: [fila(1, 'Carla Ficticia', GB, 3, 1, 0, 0), fila(2, 'Ana Prueba', ALEMANIA, 0, 0, 0, 1)],
      rounds: [[mesaH('Carla Ficticia', 'Ana Prueba', 'A')]],
    }));
    return ctx;
  };

  it('sin registros: todo a cero, listas vacías y último null', async () => {
    const { agente } = await abrir({ players: [], rounds: [] });
    expect((await agente.get('/api/v1/historico/estadisticas')).body).toEqual({
      anios: [], torneos: 0, participaciones: 0, jugadores: 0, partidas: 0, bando: { aliados: 0, eje: 0, empates: 0, espejo: 0 }, ejercitos: [], palmares: [], ultimo: null,
    });
  });

  it('totales calculados a mano: 2 torneos, 4 participaciones, 3 jugadores, 3 partidas, Eje 1, Aliados 1 y 1 empate', async () => {
    const { agente } = await sembrar();
    const { body } = await agente.get('/api/v1/historico/estadisticas');
    expect([body.anios, body.torneos, body.participaciones, body.jugadores, body.partidas]).toEqual([['2027', '2026'], 2, 4, 3, 3]);
    expect(body.bando).toEqual({ aliados: 1, eje: 1, empates: 1, espejo: 0 });
  });

  it('palmarés por jugador (por nombre): Ana 2 torneos V1 E1 D1, 4 pts, 1 título, 2 podios, mejor puesto 1', async () => {
    const { agente } = await sembrar();
    const { palmares } = (await agente.get('/api/v1/historico/estadisticas')).body;
    expect(palmares.map((p: { nombre: string }) => p.nombre)).toEqual(['Ana Prueba', 'Carla Ficticia', 'Berto Muestra']);
    expect(palmares[0]).toMatchObject({ nombre: 'Ana Prueba', torneos: 2, victorias: 1, empates: 1, derrotas: 1, puntos: 4, titulos: 1, podios: 2, mejorPuesto: 1, ejercito: 'Alemania' });
    expect(palmares[0].porcentaje).toBeCloseTo(1 / 3, 10);
    expect(palmares[1]).toMatchObject({ nombre: 'Carla Ficticia', torneos: 1, victorias: 1, puntos: 3, titulos: 1, podios: 1, mejorPuesto: 1, ejercito: 'Gran Bretaña', porcentaje: 1 });
    expect(palmares[2]).toMatchObject({ nombre: 'Berto Muestra', torneos: 1, empates: 1, derrotas: 1, puntos: 1, titulos: 0, podios: 1, mejorPuesto: 2, ejercito: 'USA', porcentaje: 0 });
  });

  it('ranking de ejércitos: Alemania (2 participaciones, V1 E1 D1), Gran Bretaña y USA', async () => {
    const { agente } = await sembrar();
    const { ejercitos } = (await agente.get('/api/v1/historico/estadisticas')).body;
    expect(ejercitos.map((e: { nombre: string }) => e.nombre)).toEqual(['Alemania', 'Gran Bretaña', 'USA']);
    expect(ejercitos[0]).toMatchObject({ nombre: 'Alemania', bando: 'Eje', participaciones: 2, victorias: 1, empates: 1, derrotas: 1 });
    expect(ejercitos[0].porcentaje).toBeCloseTo(1 / 3, 10);
    expect(ejercitos[1]).toMatchObject({ nombre: 'Gran Bretaña', bando: 'Aliados', participaciones: 1, victorias: 1, porcentaje: 1 });
  });

  it('el último torneo es el de fecha más reciente, en formato de resumen', async () => {
    const { agente } = await sembrar();
    expect((await agente.get('/api/v1/historico/estadisticas')).body.ultimo).toMatchObject({ id: 'hb', nombre: 'Torneo B', anio: '2027', campeon: 'Carla Ficticia' });
  });

  it('filtrar por año recalcula todo, pero `anios` sigue ofreciendo todos', async () => {
    const { agente } = await sembrar();
    const { body } = await agente.get('/api/v1/historico/estadisticas?anio=2026');
    expect([body.anios, body.torneos, body.participaciones, body.jugadores, body.partidas]).toEqual([['2027', '2026'], 1, 2, 2, 2]);
    expect(body.bando).toEqual({ aliados: 0, eje: 1, empates: 1, espejo: 0 });
    expect(body.ultimo).toMatchObject({ id: 'ha' });
  });

  it('un año válido sin registros da ceros', async () => {
    const { agente } = await sembrar();
    const { body } = await agente.get('/api/v1/historico/estadisticas?anio=1999');
    expect([body.torneos, body.jugadores, body.palmares, body.ultimo]).toEqual([0, 0, [], null]);
  });

  it('un año no válido → 400', async () => {
    const { agente } = await sembrar();
    expect((await agente.get('/api/v1/historico/estadisticas?anio=abc')).status).toBe(400);
  });

  it('no confunde «estadisticas» con un id de registro', async () => {
    const { agente, historico } = await abrir({ players: [], rounds: [] });
    await historico.guardar(registro('estadisticas'));
    expect((await agente.get('/api/v1/historico/estadisticas')).body).toHaveProperty('torneos', 1);
  });
});
