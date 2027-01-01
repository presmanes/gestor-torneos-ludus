import type { Jugador, Mesa, Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const URL = '/api/v1/torneo/clasificacion';
const BYE = '__BYE__';

const jugador = (id: string, extra: Partial<Jugador> = {}): Jugador => ({ id, name: `Jugador ${id}`, club: '', nacion: '', baja: false, ...extra });
const jugadores = (n: number): Jugador[] => Array.from({ length: n }, (_, i) => jugador(`p${i + 1}`));
const mesa = (a: string, b: string, res: Mesa['res'], extra: Partial<Mesa> = {}): Mesa => ({ a, b, res, ...extra });
const ronda = (...mesas: Mesa[]): Ronda => ({ matches: mesas });

const abrir = async (inicial: { players?: Jugador[]; rounds?: Ronda[] }, puntos?: Partial<Record<'victoria' | 'empate' | 'derrota' | 'secundario' | 'descanso', number>>) => {
  const repositorio = crearRepositorioMemoria({ nextId: 99, ...inicial });
  const preferencias = crearRepositorioPreferenciasMemoria();
  if (puntos) {
    const actuales = await preferencias.cargar();
    await preferencias.guardar({ ...actuales, puntos: { ...actuales.puntos, ...puntos } });
  }
  return agenteAutenticado({ repositorio, preferencias });
};

/**
 * Caso 1 (calculado a mano, puntos por defecto 3/1/0, secundario +1, descanso 3):
 *   R1: p1 gana a p2 (dados 10-4, secundario de p1); p3 empata con p4 (6-6).
 *   R2: p1 empata con p3 (5-5, secundario de p3); p4 gana a p2 (dados 8-3, secundario de p4).
 *   p1: 3+1 (sec) +1 = 5 pts, V1 E1 D0, favor 15, contra 9, dif +6, sec 1
 *   p2: 0 pts, V0 E0 D2, favor 7, contra 18, dif −11
 *   p3: 1 + 1 + 1 (sec) = 3 pts, E2, favor 11, contra 11, dif 0, sec 1
 *   p4: 1 + 3 + 1 (sec) = 5 pts, V1 E1, favor 14, contra 9, dif +5, sec 1
 *   Orden: p1 y p4 empatan a 5 → gana p1 por diferencia de dados (+6 > +5); luego p3 (3) y p2 (0).
 *   coef: posiciones 1.ª pasada p1=1, p4=2, p3=3, p2=4; N=4 → p1 venció a p2: 4/4 = 1; p4 venció a p2: 1; p3 y p2: 0.
 */
const CASO_1: Ronda[] = [
  ronda(mesa('p1', 'p2', 'A', { da: 10, db: 4, sa: true }), mesa('p3', 'p4', 'E', { da: 6, db: 6 })),
  ronda(mesa('p1', 'p3', 'E', { da: 5, db: 5, sb: true }), mesa('p2', 'p4', 'B', { da: 3, db: 8, sb: true })),
];

/**
 * Caso 2 (desempate por coef, sin dados): p1 y p3 acaban con 4 pts y diferencia 0.
 *   R1: p1 gana a p4; p2 empata con p3.   R2: p3 gana a p2; p1 empata con p4.
 *   pts: p1 3+1=4, p3 1+3=4, p2 1, p4 1.   Posiciones 1.ª pasada (pts, dif, nombre): p1=1, p3=2, p2=3, p4=4; N=4.
 *   coef: p1 venció a p4 → 4/4 = 1; p3 venció a p2 → 4/3 = 1,3333; p2 y p4: 0.
 *   Orden final: p3 (coef 1,33) antes que p1 (coef 1), aunque «p1» va antes por nombre; p2 y p4 (ambos 1 pt, coef 0) por nombre.
 */
const CASO_2: Ronda[] = [
  ronda(mesa('p1', 'p4', 'A'), mesa('p2', 'p3', 'E')),
  ronda(mesa('p3', 'p2', 'A'), mesa('p1', 'p4', 'E')),
];

const resumen = (filas: Array<{ posicion: number; jugador: { id: string } }>) => filas.map(f => [f.posicion, f.jugador.id]);

describe('GET /torneo/clasificacion', () => {
  it('exige sesión (401 NO_AUTENTICADO)', async () => {
    const r = await request(await crearAppDePrueba({ repositorio: crearRepositorioMemoria({ players: jugadores(2) }) })).get(URL);
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('sin jugadores devuelve una lista vacía', async () => {
    const agente = await abrir({});
    expect(await agente.get(URL).then(r => [r.status, r.body])).toEqual([200, []]);
  });

  it('sin rondas: todos a cero, ordenados por nombre, con posiciones 1…N', async () => {
    const agente = await abrir({ players: [jugador('p3'), jugador('p1'), jugador('p2')] });
    const r = await agente.get(URL);
    expect(resumen(r.body)).toEqual([[1, 'p1'], [2, 'p2'], [3, 'p3']]);
    for (const f of r.body) {
      expect([f.puntos, f.victorias, f.empates, f.derrotas, f.descansos, f.secundario, f.coef]).toEqual([0, 0, 0, 0, 0, 0, 0]);
      expect(f.dados).toEqual({ favor: 0, contra: 0, diferencia: 0 });
    }
  });

  it('caso 1 calculado a mano: puntos, V/E/D, dados, secundario y orden (el desempate entre p1 y p4 es la diferencia de dados)', async () => {
    const agente = await abrir({ players: jugadores(4), rounds: CASO_1 });
    const { body } = await agente.get(URL);
    expect(resumen(body)).toEqual([[1, 'p1'], [2, 'p4'], [3, 'p3'], [4, 'p2']]);
    const por = Object.fromEntries(body.map((f: { jugador: { id: string } }) => [f.jugador.id, f]));
    expect([por.p1.puntos, por.p1.victorias, por.p1.empates, por.p1.derrotas, por.p1.secundario, por.p1.dados]).toEqual([5, 1, 1, 0, 1, { favor: 15, contra: 9, diferencia: 6 }]);
    expect([por.p2.puntos, por.p2.victorias, por.p2.empates, por.p2.derrotas, por.p2.secundario, por.p2.dados]).toEqual([0, 0, 0, 2, 0, { favor: 7, contra: 18, diferencia: -11 }]);
    expect([por.p3.puntos, por.p3.victorias, por.p3.empates, por.p3.derrotas, por.p3.secundario, por.p3.dados]).toEqual([3, 0, 2, 0, 1, { favor: 11, contra: 11, diferencia: 0 }]);
    expect([por.p4.puntos, por.p4.victorias, por.p4.empates, por.p4.derrotas, por.p4.secundario, por.p4.dados]).toEqual([5, 1, 1, 0, 1, { favor: 14, contra: 9, diferencia: 5 }]);
    expect([por.p1.coef, por.p4.coef, por.p3.coef, por.p2.coef]).toEqual([1, 1, 0, 0]);
  });

  it('caso 2 calculado a mano: a igualdad de puntos y de dados desempata el coef (p3 antes que p1) y, si no, el nombre', async () => {
    const agente = await abrir({ players: jugadores(4), rounds: CASO_2 });
    const { body } = await agente.get(URL);
    expect(resumen(body)).toEqual([[1, 'p3'], [2, 'p1'], [3, 'p2'], [4, 'p4']]);
    expect(body.map((f: { puntos: number }) => f.puntos)).toEqual([4, 4, 1, 1]);
    expect(body[0].coef).toBeCloseTo(4 / 3, 10);
    expect(body[1].coef).toBe(1);
    expect([body[2].coef, body[3].coef]).toEqual([0, 0]);
  });

  it('los puntos salen de las Preferencias: caso 1 con 5/2/1, secundario 0 → 7, 2, 4 y 7', async () => {
    const agente = await abrir({ players: jugadores(4), rounds: CASO_1 }, { victoria: 5, empate: 2, derrota: 1, secundario: 0, descanso: 7 });
    const { body } = await agente.get(URL);
    expect(body.map((f: { jugador: { id: string }; puntos: number }) => [f.jugador.id, f.puntos])).toEqual([['p1', 7], ['p4', 7], ['p3', 4], ['p2', 2]]);
  });

  it('un descanso suma los puntos de descanso y cuenta como descanso, sin victoria ni dados', async () => {
    const agente = await abrir({ players: jugadores(3), rounds: [ronda(mesa('p1', 'p2', 'A', { da: 4, db: 1 }), mesa('p3', BYE, ''))] });
    const { body } = await agente.get(URL);
    const p3 = body.find((f: { jugador: { id: string } }) => f.jugador.id === 'p3');
    expect([p3.puntos, p3.descansos, p3.victorias, p3.dados]).toEqual([3, 1, 0, { favor: 0, contra: 0, diferencia: 0 }]);
    // p1 (3 pts, dif +3) antes que p3 (3 pts, dif 0).
    expect(resumen(body)).toEqual([[1, 'p1'], [2, 'p3'], [3, 'p2']]);
  });

  it('los puntos del descanso son los de Preferencias (7): el descanso pasa a liderar', async () => {
    const agente = await abrir({ players: jugadores(3), rounds: [ronda(mesa('p1', 'p2', 'A'), mesa('p3', BYE, ''))] }, { descanso: 7 });
    const { body } = await agente.get(URL);
    expect(body[0].jugador.id).toBe('p3');
    expect(body[0].puntos).toBe(7);
  });

  it('las bajas siguen en la clasificación con sus puntos y marcadas', async () => {
    const agente = await abrir({ players: [jugador('p1'), jugador('p2', { baja: true })], rounds: [ronda(mesa('p1', 'p2', 'B'))] });
    const { body } = await agente.get(URL);
    expect(body[0]).toMatchObject({ posicion: 1, baja: true, puntos: 3 });
    expect(body[0].jugador.id).toBe('p2');
    expect(body[1]).toMatchObject({ baja: false, puntos: 0 });
  });

  it('resultados parciales: dados y secundario cuentan aunque la mesa no tenga resultado (H14, como el motor actual)', async () => {
    const agente = await abrir({ players: jugadores(2), rounds: [ronda(mesa('p1', 'p2', '', { da: 9, db: 2, sa: true }))] });
    const { body } = await agente.get(URL);
    expect([body[0].jugador.id, body[0].puntos, body[0].victorias, body[0].secundario, body[0].dados]).toEqual(['p1', 1, 0, 1, { favor: 9, contra: 2, diferencia: 7 }]);
  });

  it('los dados guardados como texto numérico se suman como números', async () => {
    const agente = await abrir({ players: jugadores(2), rounds: [ronda(mesa('p1', 'p2', 'A', { da: '12', db: '' }))] });
    expect((await agente.get(URL)).body[0].dados).toEqual({ favor: 12, contra: 0, diferencia: 12 });
  });

  it('cada fila lleva los datos del jugador: club, ejército y bando (vacíos si no tiene ejército)', async () => {
    const agente = await abrir({
      players: [jugador('p1', { club: 'Club Alfa', nacion: 'Alemania' }), jugador('p2', { club: 'Club Beta' })],
      rounds: [ronda(mesa('p1', 'p2', 'A'))],
    });
    const { body } = await agente.get(URL);
    expect(body[0].jugador).toEqual({ id: 'p1', nombre: 'Jugador p1', club: 'Club Alfa', ejercito: 'Alemania', bando: 'Eje' });
    expect(body[1].jugador).toEqual({ id: 'p2', nombre: 'Jugador p2', club: 'Club Beta', ejercito: '', bando: '' });
  });

  it('se recalcula al corregir un resultado (lee siempre el estado guardado)', async () => {
    const agente = await abrir({ players: jugadores(2), rounds: [ronda(mesa('p1', 'p2', 'A'))] });
    expect((await agente.get(URL)).body[0].jugador.id).toBe('p1');
    await agente.put('/api/v1/torneo/rondas/1/mesas/1').send({ resultado: 'B', dados: { a: null, b: null }, secundario: { a: false, b: false } });
    expect((await agente.get(URL)).body[0].jugador.id).toBe('p2');
  });

  it('no modifica nada: leer la clasificación no cambia el estado', async () => {
    const repositorio = crearRepositorioMemoria({ players: jugadores(4), rounds: structuredClone(CASO_1) });
    const agente = await agenteAutenticado({ repositorio });
    const antes = await repositorio.cargar();
    await agente.get(URL);
    expect(await repositorio.cargar()).toEqual(antes);
  });
});
