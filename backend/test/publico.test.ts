import type { Jugador, Mesa, Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const URL = '/api/v1/publico/torneo';
const BYE = '__BYE__';

const jugador = (id: string, extra: Partial<Jugador> = {}): Jugador => ({ id, name: `Jugador ${id}`, club: '', nacion: '', baja: false, ...extra });
const mesa = (a: string, b: string, res: Mesa['res'], extra: Partial<Mesa> = {}): Mesa => ({ a, b, res, ...extra });

/** Torneo de 4 jugadores y 2 rondas (el mismo caso 1 calculado a mano en clasificacion.test.ts). */
const RONDAS: Ronda[] = [
  { matches: [mesa('p1', 'p2', 'A', { da: 10, db: 4, sa: true }), mesa('p3', 'p4', 'E', { da: 6, db: 6 })] },
  { matches: [mesa('p1', 'p3', 'E', { da: 5, db: 5, sb: true }), mesa('p2', 'p4', 'B', { da: 3, db: 8, sb: true })] },
];
const JUGADORES: Jugador[] = [
  jugador('p1', { club: 'Club Alfa', nacion: 'Alemania' }),
  jugador('p2', { club: 'Club Beta' }),
  jugador('p3', { club: 'Club Alfa', nacion: 'EE.UU.' }),
  jugador('p4', { club: 'Club Gamma' }),
];

/** Torneo con datos de organizador rellenos para comprobar que no se publican. */
const abrir = async (inicial: { players?: Jugador[]; rounds?: Ronda[] } = { players: JUGADORES, rounds: RONDAS }, opciones: { limitePublico?: { max: number; ventanaMs: number } } = {}) => {
  const repositorio = crearRepositorioMemoria({ nextId: 99, ...inicial });
  const preferencias = crearRepositorioPreferenciasMemoria();
  const actuales = await preferencias.cargar();
  await preferencias.guardar({
    ...actuales, nombre: 'Torneo de prueba', fecha: '2027-02-20', clubesExentos: ['Club Secreto'],
    hoja: { fechaLugar: 'Sala reservada', organizador: 'Persona Organizadora', lema: 'Lema interno', condiciones: ['Condición interna'] },
  });
  const app = await crearAppDePrueba({ repositorio, preferencias, ...opciones });
  return { app, repositorio };
};

describe('GET /publico/torneo', () => {
  it('no exige sesión: 200 sin cookie', async () => {
    const { app } = await abrir();
    const r = await request(app).get(URL);
    expect(r.status).toBe(200);
  });

  it('con sesión de organizador devuelve lo mismo que sin ella', async () => {
    const { app } = await abrir();
    const sin = await request(app).get(URL);
    const agente = await agenteAutenticado({ repositorio: crearRepositorioMemoria({ nextId: 99, players: JUGADORES, rounds: RONDAS }) });
    expect((await agente.get(URL)).status).toBe(200);
    expect(sin.body.torneo).toEqual({ nombre: 'Torneo de prueba', fecha: '2027-02-20', rondaActual: 2, totalRondas: 3 });
  });

  it('solo lectura: POST, PUT y DELETE no existen (404)', async () => {
    const { app } = await abrir();
    for (const m of ['post', 'put', 'delete'] as const) expect((await request(app)[m](URL)).status, m).toBe(404);
  });

  it('el torneo publica nombre, fecha y última ronda generada, sin id, con el total de rondas previstas', async () => {
    const { app } = await abrir();
    const { body } = await request(app).get(URL);
    expect(body.torneo).toEqual({ nombre: 'Torneo de prueba', fecha: '2027-02-20', rondaActual: 2, totalRondas: 3 });
  });

  it('los jugadores llevan id, nombre, club, ejército y bando, y nada más', async () => {
    const { app } = await abrir();
    const { body } = await request(app).get(URL);
    expect(body.jugadores).toHaveLength(4);
    expect(body.jugadores[0]).toEqual({ id: 'p1', nombre: 'Jugador p1', club: 'Club Alfa', ejercito: 'Alemania', bando: 'Eje' });
    expect(body.jugadores[1]).toEqual({ id: 'p2', nombre: 'Jugador p2', club: 'Club Beta', ejercito: '', bando: '' });
    for (const j of body.jugadores) expect(Object.keys(j).sort()).toEqual(['bando', 'club', 'ejercito', 'id', 'nombre']);
  });

  it('las bajas siguen en jugadores y clasificación, sin marca de baja', async () => {
    const { app } = await abrir({ players: [jugador('p1'), jugador('p2', { baja: true })], rounds: [{ matches: [mesa('p1', 'p2', 'B')] }] });
    const { body } = await request(app).get(URL);
    expect(body.jugadores.map((j: { id: string }) => j.id)).toEqual(['p1', 'p2']);
    expect(body.clasificacion[0]).toMatchObject({ jugadorId: 'p2', puntos: 3 });
    expect(JSON.stringify(body)).not.toContain('baja');
  });

  it('las rondas llevan mesas con los ids de los jugadores, resultado y dados; sin secundario ni fijado', async () => {
    const { app } = await abrir();
    const { body } = await request(app).get(URL);
    expect(body.rondas).toHaveLength(2);
    expect(body.rondas[0]).toEqual({
      numero: 1,
      mesas: [
        { jugadorA: 'p1', jugadorB: 'p2', resultado: 'A', dadosA: 10, dadosB: 4 },
        { jugadorA: 'p3', jugadorB: 'p4', resultado: 'E', dadosA: 6, dadosB: 6 },
      ],
    });
    for (const r of body.rondas) for (const m of r.mesas) {
      expect(Object.keys(m).every(k => ['jugadorA', 'jugadorB', 'resultado', 'dadosA', 'dadosB'].includes(k))).toBe(true);
    }
  });

  it('un descanso sale con jugadorB null y resultado vacío; dados sin introducir no aparecen', async () => {
    const { app } = await abrir({ players: [jugador('p1'), jugador('p2'), jugador('p3')], rounds: [{ matches: [mesa('p1', 'p2', '', { da: '', db: '' }), mesa('p3', BYE, '')] }] });
    const { body } = await request(app).get(URL);
    expect(body.rondas[0].mesas).toEqual([
      { jugadorA: 'p1', jugadorB: 'p2', resultado: '' },
      { jugadorA: 'p3', jugadorB: null, resultado: '' },
    ]);
  });

  it('los dados guardados como texto numérico salen como números', async () => {
    const { app } = await abrir({ players: [jugador('p1'), jugador('p2')], rounds: [{ matches: [mesa('p1', 'p2', 'A', { da: '12', db: '3' })] }] });
    expect((await request(app).get(URL)).body.rondas[0].mesas[0]).toMatchObject({ dadosA: 12, dadosB: 3 });
  });

  it('la clasificación coincide con la del organizador (posición, puntos, V/E/D, diferencia de dados y coef)', async () => {
    const { app, repositorio } = await abrir();
    const agente = await agenteAutenticado({ repositorio });
    const org = (await agente.get('/api/v1/torneo/clasificacion')).body;
    const { body } = await request(app).get(URL);
    expect(body.clasificacion).toHaveLength(org.length);
    body.clasificacion.forEach((f: Record<string, unknown>, i: number) => {
      const o = org[i];
      expect(f).toEqual({
        posicion: o.posicion, jugadorId: o.jugador.id, nombre: o.jugador.nombre, club: o.jugador.club, ejercito: o.jugador.ejercito, bando: o.jugador.bando,
        puntos: o.puntos, victorias: o.victorias, empates: o.empates, derrotas: o.derrotas, difDados: o.dados.diferencia, coef: o.coef,
      });
    });
    expect(body.clasificacion.map((f: { jugadorId: string }) => f.jugadorId)).toEqual(['p1', 'p4', 'p3', 'p2']);
  });

  it('no publica nada interno: organizador, lema, condiciones, clubes exentos, puntos, fecha y lugar, secundario ni estadísticas opcionales', async () => {
    const { app } = await abrir();
    const texto = JSON.stringify((await request(app).get(URL)).body);
    for (const prohibido of ['Persona Organizadora', 'Lema interno', 'Condición interna', 'Club Secreto', 'Sala reservada', 'secundario', 'forzada', 'fijado', 'descansos', 'favor', 'contra', 'clubesExentos', 'puntos":{', 'organizador', 'nextId']) {
      expect(texto, prohibido).not.toContain(prohibido);
    }
  });

  it('sin jugadores ni rondas: 200 con listas vacías y ronda actual 0', async () => {
    const { app } = await abrir({});
    const r = await request(app).get(URL);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ torneo: { nombre: 'Torneo de prueba', fecha: '2027-02-20', rondaActual: 0, totalRondas: 3 }, jugadores: [], rondas: [], clasificacion: [] });
  });

  it('sin nombre ni fecha en Preferencias salen como cadenas vacías', async () => {
    const repositorio = crearRepositorioMemoria({ players: [jugador('p1')] });
    const app = await crearAppDePrueba({ repositorio });
    expect((await request(app).get(URL)).body.torneo).toEqual({ nombre: '', fecha: '', rondaActual: 0, totalRondas: 3 });
  });

  it('no se cachea: Cache-Control no-store', async () => {
    const { app } = await abrir();
    expect((await request(app).get(URL)).headers['cache-control']).toBe('no-store');
  });

  it('no crea sesión ni cookie', async () => {
    const { app } = await abrir();
    expect((await request(app).get(URL)).headers['set-cookie']).toBeUndefined();
  });

  it('limita las peticiones por IP: pasado el máximo, 429 con el error estándar', async () => {
    const { app } = await abrir(undefined, { limitePublico: { max: 3, ventanaMs: 60_000 } });
    for (let i = 0; i < 3; i++) expect((await request(app).get(URL)).status).toBe(200);
    const r = await request(app).get(URL);
    expect([r.status, r.body.error.codigo]).toEqual([429, 'DEMASIADOS_INTENTOS']);
  });

  it('el límite público no afecta a la zona de organizador ni a /salud', async () => {
    const { app } = await abrir(undefined, { limitePublico: { max: 1, ventanaMs: 60_000 } });
    await request(app).get(URL);
    expect((await request(app).get(URL)).status).toBe(429);
    expect((await request(app).get('/api/v1/salud')).status).toBe(200);
  });

  it('leer no modifica el estado', async () => {
    const { app, repositorio } = await abrir();
    const antes = structuredClone(await repositorio.cargar());
    await request(app).get(URL);
    expect(await repositorio.cargar()).toEqual(antes);
  });
});
