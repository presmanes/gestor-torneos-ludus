import type { Jugador } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const URL = '/api/v1/torneo/estadisticas';

const jugador = (id: string, extra: Partial<Jugador> = {}): Jugador => ({ id, name: `Jugador ${id}`, club: '', nacion: '', baja: false, ...extra });

/**
 * Caso calculado a mano. Se cuentan también las bajas (el informe se imprime al inicio, como en el prototipo).
 * p1 Alemania (Eje):    dados 8, pelotones 5, blindados 2
 * p2 EE.UU. (Aliados):  dados 6, pelotones 4, blindados 1
 * p3 Alemania (Eje):    dados 8, pelotones 3 (sin dato de blindados)
 * p4 EE.UU. (Aliados), de baja: dados 10
 * p5 sin ejército ni lista
 */
const JUGADORES: Jugador[] = [
  jugador('p1', { nacion: 'Alemania', lista: { dados: 8, pel: 5, bln: 2 } }),
  jugador('p2', { nacion: 'USA', lista: { dados: 6, pel: 4, bln: 1 } }),
  jugador('p3', { nacion: 'Alemania', lista: { dados: 8, pel: 3 } }),
  jugador('p4', { nacion: 'USA', baja: true, lista: { dados: 10 } }),
  jugador('p5'),
];

const ETIQUETAS: Array<[string, string]> = [
  ['dados', 'Dados de órdenes'], ['pel', 'Nº de pelotones'], ['inf', 'Pelotones de infantería'], ['ing', 'Pelotones de ingenieros'],
  ['blp', 'Pelotones de blindados'], ['bln', 'Nº de blindados'], ['art', 'Pelotones de artillería'],
  ['pes', 'Pelotones de armas pesadas'], ['rec', 'Pelotones de reconocimiento'], ['cmd', 'Comandantes de compañía'],
];
const metrica = (clave: string, datos: Partial<{ n: number; histograma: Array<[number, number]>; total: number; aliados: number; eje: number; media: number }> = {}) => ({
  clave, etiqueta: ETIQUETAS.find(([k]) => k === clave)![1], n: 0, histograma: [], total: 0, aliados: 0, eje: 0, media: 0, ...datos,
});
const METRICAS_CASO = [
  metrica('dados', { n: 4, histograma: [[6, 1], [8, 2], [10, 1]], total: 32, aliados: 16, eje: 16, media: 8 }),
  metrica('pel', { n: 3, histograma: [[3, 1], [4, 1], [5, 1]], total: 12, aliados: 4, eje: 8, media: 4 }),
  metrica('inf'), metrica('ing'), metrica('blp'),
  metrica('bln', { n: 2, histograma: [[1, 1], [2, 1]], total: 3, aliados: 1, eje: 2, media: 1.5 }),
  metrica('art'), metrica('pes'), metrica('rec'), metrica('cmd'),
];

const abrir = (players: Jugador[] = JUGADORES) => agenteAutenticado({ repositorio: crearRepositorioMemoria({ nextId: 99, players, rounds: [] }) });

describe('GET /torneo/estadisticas', () => {
  it('calcula jugadores, bandos, ejércitos y las 10 métricas de las listas (con bajas y sin dato cuando no lo hay)', async () => {
    const r = await (await abrir()).get(URL);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      jugadores: 5,
      bandos: { Aliados: 2, Eje: 2, 'Sin ejército': 1 },
      ejercitos: [{ nombre: 'Alemania', n: 2, bando: 'Eje' }, { nombre: 'USA', n: 2, bando: 'Aliados' }],
      metricas: METRICAS_CASO,
    });
  });

  it('exige sesión (401 NO_AUTENTICADO)', async () => {
    const r = await request(await crearAppDePrueba()).get(URL);
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('sin jugadores todo está a cero: sin ejércitos y con las 10 métricas sin datos', async () => {
    const r = await (await abrir([])).get(URL);
    expect(r.body).toEqual({
      jugadores: 0, bandos: { Aliados: 0, Eje: 0, 'Sin ejército': 0 }, ejercitos: [],
      metricas: ETIQUETAS.map(([k]) => metrica(k)),
    });
  });

  it('un jugador sin lista cuenta en bandos y ejércitos pero no en las métricas', async () => {
    const r = await (await abrir([jugador('p1', { nacion: 'Alemania' }), jugador('p2', { nacion: 'USA', lista: { dados: 7 } })])).get(URL);
    expect(r.body.jugadores).toBe(2);
    expect(r.body.bandos).toEqual({ Aliados: 1, Eje: 1, 'Sin ejército': 0 });
    expect(r.body.metricas[0]).toEqual(metrica('dados', { n: 1, histograma: [[7, 1]], total: 7, aliados: 7, media: 7 }));
  });

  it('con los ejércitos empatados se ordenan por nombre y con más jugadores van primero', async () => {
    const r = await (await abrir([
      jugador('p1', { nacion: 'USA' }), jugador('p2', { nacion: 'Alemania' }), jugador('p3', { nacion: 'USA' }),
    ])).get(URL);
    expect(r.body.ejercitos).toEqual([{ nombre: 'USA', n: 2, bando: 'Aliados' }, { nombre: 'Alemania', n: 1, bando: 'Eje' }]);
  });

  it('refleja las listas que llegan por la importación del CSV', async () => {
    const agente = await abrir([]);
    const imp = await agente.post('/api/v1/jugadores/importar-csv').send({
      texto: 'Nombre,Club,Ejército,Dados,Nº de pelotones\nAna Prueba,Club A,Alemania,8,5\nBerto Prueba,Club B,EE.UU.,6,4\n',
    });
    expect(imp.status).toBe(200);
    const r = await agente.get(URL);
    expect(r.body.jugadores).toBe(2);
    expect(r.body.metricas[0]).toEqual(metrica('dados', { n: 2, histograma: [[6, 1], [8, 1]], total: 14, aliados: 6, eje: 8, media: 7 }));
    expect(r.body.metricas[1]).toEqual(metrica('pel', { n: 2, histograma: [[4, 1], [5, 1]], total: 9, aliados: 4, eje: 5, media: 4.5 }));
  });

  it('no modifica el torneo', async () => {
    const repositorio = crearRepositorioMemoria({ nextId: 99, players: JUGADORES, rounds: [] });
    const agente = await agenteAutenticado({ repositorio });
    const antes = await repositorio.cargar();
    await agente.get(URL);
    expect(await repositorio.cargar()).toEqual(antes);
  });
});
