import type { Jugador, Mesa, Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioHistoricoMemoria } from '../src/historico/historico.repositorio';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const PREMIOS = '/api/v1/torneo/premios';
const FINAL = '/api/v1/torneo/final';

const jugador = (id: string, extra: Partial<Jugador> = {}): Jugador => ({ id, name: `Jugador ${id}`, club: '', nacion: '', baja: false, ...extra });
const mesa = (a: string, b: string, res: Mesa['res'], extra: Partial<Mesa> = {}): Mesa => ({ a, b, res, ...extra });

/**
 * Caso calculado a mano (puntos 3/1/0, secundario +1): p1 5 pts (dif +6), p4 5 pts (dif +5), p3 3 pts, p2 0 pts → podio p1, p4, p3.
 * Estadísticas: oficiales p1 = 2 (único); blindados p3 = p4 = 3 y gana p3 por menos dados a favor (11 frente a 14); FUBAR p2 = 2.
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

const PIDE = (cambios: Record<string, unknown> = {}) => ({
  oficiales: true, blindados: true, fubar: true, bandos: true, cuchara: true, deportividad: false,
  pintura: { activo: false, elegidaPorOrganizador: false, ganador: '', excluidos: [] as string[] },
  mejorDelClub: { activo: false, club: '', elegido: '' },
  ...cambios,
});
const POR_DEFECTO = { ...PIDE(), votos: { deportividad: {}, pintura: {} } };

describe('GET /torneo/premios', () => {
  it('sin nada guardado devuelve los valores por defecto: activos oficiales, blindados, FUBAR, bandos y cuchara; club vacío; sin votos', async () => {
    const r = await (await abrir()).get(PREMIOS);
    expect([r.status, r.body]).toEqual([200, POR_DEFECTO]);
  });

  it('exige sesión (401 NO_AUTENTICADO)', async () => {
    const r = await request(await crearAppDePrueba()).get(PREMIOS);
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });
});

describe('PUT /torneo/premios', () => {
  const CAMBIOS = PIDE({
    oficiales: false, deportividad: true,
    pintura: { activo: true, elegidaPorOrganizador: true, ganador: 'p2', excluidos: ['p4'] },
    mejorDelClub: { activo: true, club: 'Club Alfa', elegido: 'p3' },
  });

  it('guarda, responde 200 con lo guardado y el GET posterior lo devuelve', async () => {
    const agente = await abrir();
    const r = await agente.put(PREMIOS).send(CAMBIOS);
    expect([r.status, r.body]).toEqual([200, { ...CAMBIOS, votos: { deportividad: {}, pintura: {} } }]);
    expect((await agente.get(PREMIOS)).body).toEqual({ ...CAMBIOS, votos: { deportividad: {}, pintura: {} } });
  });

  it('exige sesión y no guarda nada sin ella', async () => {
    const app = await crearAppDePrueba();
    expect((await request(app).put(PREMIOS).send(CAMBIOS)).status).toBe(401);
  });

  it('recorta el club y no pisa las votaciones ya guardadas', async () => {
    const agente = await abrir();
    await agente.put(`${PREMIOS}/votos/deportividad/p1`).send({ notas: { p2: 8 } });
    const r = await agente.put(PREMIOS).send(PIDE({ mejorDelClub: { activo: true, club: '  Club Alfa  ', elegido: '' } }));
    expect(r.body.mejorDelClub.club).toBe('Club Alfa');
    expect(r.body.votos.deportividad).toEqual({ p1: { p2: 8 } });
  });

  it.each([
    ['un interruptor que no es booleano', PIDE({ oficiales: 'si' })],
    ['un club de más de 100 caracteres', PIDE({ mejorDelClub: { activo: true, club: 'c'.repeat(101), elegido: '' } })],
    ['una sección que falta (reemplazo completo)', (({ pintura: _p, ...resto }) => resto)(PIDE())],
    ['excluidos que no es una lista', PIDE({ pintura: { activo: true, elegidaPorOrganizador: false, ganador: '', excluidos: 'p1' } })],
    ['más de 16 excluidos', PIDE({ pintura: { activo: true, elegidaPorOrganizador: false, ganador: '', excluidos: Array.from({ length: 17 }, (_, i) => `p${i}`) } })],
    ['un cuerpo vacío', {}],
  ])('rechaza %s con 400 VALIDACION', async (_caso, cuerpo) => {
    const r = await (await abrir()).put(PREMIOS).send(cuerpo as object);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });

  it.each([
    ['ganador de pintura', PIDE({ pintura: { activo: true, elegidaPorOrganizador: true, ganador: 'p9', excluidos: [] } }), 'p9'],
    ['jugador elegido del club', PIDE({ mejorDelClub: { activo: true, club: 'Club Alfa', elegido: 'p8' } }), 'p8'],
    ['excluido de pintura', PIDE({ pintura: { activo: true, elegidaPorOrganizador: false, ganador: '', excluidos: ['p7'] } }), 'p7'],
  ])('un %s que no existe da 409 REGLA_NEGOCIO y no guarda nada', async (_caso, cuerpo, id) => {
    const agente = await abrir();
    const r = await agente.put(PREMIOS).send(cuerpo);
    expect([r.status, r.body.error.codigo, r.body.error.mensaje]).toEqual([409, 'REGLA_NEGOCIO', `No existe el jugador ${id}.`]);
    expect((await agente.get(PREMIOS)).body).toEqual(POR_DEFECTO);
  });
});

describe('PUT /torneo/premios/votos/:tipo/:votante', () => {
  const votar = (agente: Awaited<ReturnType<typeof abrir>>, tipo: string, votante: string, notas: unknown) =>
    agente.put(`${PREMIOS}/votos/${tipo}/${votante}`).send({ notas });

  it('guarda las notas de un votante, responde 200 con los votos y el GET las devuelve', async () => {
    const agente = await abrir();
    const r = await votar(agente, 'deportividad', 'p1', { p2: 8, p3: 10 });
    expect([r.status, r.body.votos.deportividad]).toEqual([200, { p1: { p2: 8, p3: 10 } }]);
    expect((await agente.get(PREMIOS)).body.votos).toEqual({ deportividad: { p1: { p2: 8, p3: 10 } }, pintura: {} });
  });

  it('reemplaza las notas de ese votante; null las quita y un votante sin notas desaparece', async () => {
    const agente = await abrir();
    await votar(agente, 'pintura', 'p1', { p2: 8, p3: 10 });
    await votar(agente, 'pintura', 'p2', { p1: 4 });
    const r = await votar(agente, 'pintura', 'p1', { p2: null, p4: 6.5 });
    expect(r.body.votos.pintura).toEqual({ p1: { p4: 6.5 }, p2: { p1: 4 } });
    const vacio = await votar(agente, 'pintura', 'p1', { p4: null });
    expect(vacio.body.votos.pintura).toEqual({ p2: { p1: 4 } });
  });

  it('se puede votar aunque el premio aún no esté activado', async () => {
    const r = await votar(await abrir(), 'deportividad', 'p1', { p2: 5 });
    expect(r.status).toBe(200);
  });

  it.each([['una nota de 11', { p2: 11 }], ['una nota negativa', { p2: -1 }], ['una nota de texto', { p2: '8' }], ['notas que no son un objeto', [8]]])(
    'rechaza %s con 400 VALIDACION', async (_caso, notas) => {
      const r = await votar(await abrir(), 'deportividad', 'p1', notas);
      expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    });

  it('un tipo de votación desconocido da 400 VALIDACION', async () => {
    const r = await votar(await abrir(), 'cocina', 'p1', { p2: 5 });
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });

  it('un votante que no existe da 404; un candidato que no existe o uno mismo, 409 REGLA_NEGOCIO', async () => {
    const agente = await abrir();
    expect((await votar(agente, 'deportividad', 'p9', { p2: 5 })).status).toBe(404);
    const desconocido = await votar(agente, 'deportividad', 'p1', { p9: 5 });
    expect([desconocido.status, desconocido.body.error.mensaje]).toEqual([409, 'No existe el jugador p9.']);
    const propio = await votar(agente, 'deportividad', 'p1', { p1: 5 });
    expect([propio.status, propio.body.error.mensaje]).toEqual([409, 'Un jugador no puede votarse a sí mismo.']);
    expect((await agente.get(PREMIOS)).body.votos).toEqual({ deportividad: {}, pintura: {} });
  });

  it('exige sesión (401)', async () => {
    const r = await request(await crearAppDePrueba()).put(`${PREMIOS}/votos/deportividad/p1`).send({ notas: {} });
    expect(r.status).toBe(401);
  });
});

describe('GET /torneo/final', () => {
  const claveGanadores = (premios: Array<{ clave: string; ganadores: Array<{ id: string }> }>) => premios.map(p => [p.clave, p.ganadores.map(g => g.id)]);

  it('exige sesión (401 NO_AUTENTICADO)', async () => {
    const r = await request(await crearAppDePrueba()).get(FINAL);
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('sin rondas: podio vacío, premios activos sin ganadores y duelo a cero', async () => {
    const r = await (await abrir({ players: JUGADORES, rounds: [] })).get(FINAL);
    expect(r.status).toBe(200);
    expect(r.body.rondas).toBe(0);
    expect(r.body.podio).toEqual([]);
    expect(claveGanadores(r.body.premios)).toEqual([['ofic', []], ['blind', []], ['fubar', []], ['aliados', []], ['eje', []], ['cuchara', []]]);
    expect(r.body.duelo).toEqual({ aliados: 0, eje: 0, empates: 0, espejo: 0, total: 0 });
    expect(r.body.clasificacion).toHaveLength(4);
  });

  it('con datos: podio p1, p4, p3 y los premios de las estadísticas, de los bandos y la cuchara', async () => {
    const r = await (await abrir()).get(FINAL);
    expect(r.body.rondas).toBe(2);
    expect(r.body.podio.map((x: { jugadorId: string; posicion: number; puntos: number }) => [x.posicion, x.jugadorId, x.puntos])).toEqual([[1, 'p1', 5], [2, 'p4', 5], [3, 'p3', 3]]);
    expect(claveGanadores(r.body.premios)).toEqual([
      ['ofic', ['p1']], ['blind', ['p3']], ['fubar', ['p2']], ['aliados', ['p3']], ['eje', ['p1']], ['cuchara', ['p2']],
    ]);
    const por = (clave: string) => r.body.premios.find((p: { clave: string }) => p.clave === clave);
    expect([por('ofic').tipo, por('ofic').valor]).toEqual(['cifra', 2]);
    expect([por('blind').valor, por('fubar').valor]).toEqual([3, 2]);
    expect(por('aliados').tipo).toBe('mencion');
    expect(r.body.premios[0]).toEqual({ clave: 'ofic', titulo: 'Más oficiales enemigos muertos', tipo: 'cifra', valor: 2, ganadores: [{ id: 'p1', nombre: 'Jugador p1' }] });
  });

  it('el duelo cuenta solo partidas entre bandos distintos (aquí, el empate p1-p3)', async () => {
    expect((await (await abrir()).get(FINAL)).body.duelo).toEqual({ aliados: 0, eje: 0, empates: 1, espejo: 0, total: 1 });
  });

  it('la clasificación es la misma que la de /torneo/clasificacion', async () => {
    const agente = await abrir();
    expect((await agente.get(FINAL)).body.clasificacion).toEqual((await agente.get('/api/v1/torneo/clasificacion')).body);
  });

  it('un premio desactivado no aparece', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PIDE({ oficiales: false, cuchara: false }));
    expect(claveGanadores((await agente.get(FINAL)).body.premios).map(([c]) => c)).toEqual(['blind', 'fubar', 'aliados', 'eje']);
  });

  it('deportividad por votación: gana la media más alta (p4 con 10 y 6 → 8, 2 votos)', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PIDE({ deportividad: true }));
    await agente.put(`${PREMIOS}/votos/deportividad/p1`).send({ notas: { p4: 10 } });
    await agente.put(`${PREMIOS}/votos/deportividad/p2`).send({ notas: { p4: 6 } });
    await agente.put(`${PREMIOS}/votos/deportividad/p3`).send({ notas: { p1: 5 } });
    const depor = (await agente.get(FINAL)).body.premios.find((p: { clave: string }) => p.clave === 'depor');
    expect(depor).toEqual({ clave: 'depor', titulo: 'Premio a la deportividad', tipo: 'votacion', valor: 8, votos: 2, manual: false, ganadores: [{ id: 'p4', nombre: 'Jugador p4' }] });
  });

  it('pintura elegida por el organizador: sale como elegido a mano; sin elegir, sin ganador', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PIDE({ pintura: { activo: true, elegidaPorOrganizador: true, ganador: '', excluidos: [] } }));
    const sin = (await agente.get(FINAL)).body.premios.find((p: { clave: string }) => p.clave === 'pintura');
    expect([sin.manual, sin.ganadores]).toEqual([true, []]);
    await agente.put(PREMIOS).send(PIDE({ pintura: { activo: true, elegidaPorOrganizador: true, ganador: 'p2', excluidos: [] } }));
    const con = (await agente.get(FINAL)).body.premios.find((p: { clave: string }) => p.clave === 'pintura');
    expect([con.manual, con.ganadores.map((g: { id: string }) => g.id)]).toEqual([true, ['p2']]);
  });

  it('pintura por votación: los excluidos no reciben votos', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PIDE({ pintura: { activo: true, elegidaPorOrganizador: false, ganador: '', excluidos: ['p2'] } }));
    await agente.put(`${PREMIOS}/votos/pintura/p1`).send({ notas: { p2: 10, p3: 4 } });
    const pintura = (await agente.get(FINAL)).body.premios.find((p: { clave: string }) => p.clave === 'pintura');
    expect([pintura.manual, pintura.ganadores.map((g: { id: string }) => g.id)]).toEqual([false, ['p3']]);
  });

  it('mejor del club: el mejor clasificado del club indicado (sin distinguir mayúsculas) o el elegido a mano', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PIDE({ mejorDelClub: { activo: true, club: 'club alfa', elegido: '' } }));
    const auto = (await agente.get(FINAL)).body.premios.find((p: { clave: string }) => p.clave === 'club');
    expect([auto.titulo, auto.manual, auto.ganadores.map((g: { id: string }) => g.id)]).toEqual(['Mejor jugador del club club alfa', false, ['p1']]);
    await agente.put(PREMIOS).send(PIDE({ mejorDelClub: { activo: true, club: 'club alfa', elegido: 'p3' } }));
    const manual = (await agente.get(FINAL)).body.premios.find((p: { clave: string }) => p.clave === 'club');
    expect([manual.manual, manual.ganadores.map((g: { id: string }) => g.id)]).toEqual([true, ['p3']]);
  });

  it('con «mejor del club» activo pero sin club escrito, no hay premio de club', async () => {
    const agente = await abrir();
    await agente.put(PREMIOS).send(PIDE({ mejorDelClub: { activo: true, club: '', elegido: '' } }));
    expect(claveGanadores((await agente.get(FINAL)).body.premios).map(([c]) => c)).not.toContain('club');
  });
});

describe('premios en el histórico y en «Nuevo torneo»', () => {
  const montar = async () => {
    const repositorio = crearRepositorioMemoria({ nextId: 99, players: JUGADORES, rounds: RONDAS });
    const preferencias = crearRepositorioPreferenciasMemoria();
    const historico = crearRepositorioHistoricoMemoria(repositorio, preferencias);
    const agente = await agenteAutenticado({ repositorio, preferencias, historico });
    return { agente, historico };
  };

  it('archivar guarda los premios configurados (pintura elegida por el organizador) en el registro', async () => {
    const { agente, historico } = await montar();
    await agente.put(PREMIOS).send(PIDE({ pintura: { activo: true, elegidaPorOrganizador: true, ganador: 'p2', excluidos: [] } }));
    const { id } = (await agente.post('/api/v1/torneo/archivar')).body;
    const registro = await historico.obtener(id);
    expect(registro!.awards.votes).toEqual([{ key: 'pintura', label: 'Premio de pintura', max: 0, names: ['Jugador p2'] }]);
  });

  it('«Nuevo torneo» reinicia los premios y las votaciones (los ids vuelven a empezar en p1)', async () => {
    const { agente } = await montar();
    await agente.put(PREMIOS).send(PIDE({ deportividad: true }));
    await agente.put(`${PREMIOS}/votos/deportividad/p1`).send({ notas: { p2: 9 } });
    expect((await agente.post('/api/v1/torneo/nuevo').send({ confirmarDescarte: true })).status).toBe(204);
    expect((await agente.get(PREMIOS)).body).toEqual(POR_DEFECTO);
  });
});
