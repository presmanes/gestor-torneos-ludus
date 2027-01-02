import type { Jugador, Ronda } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria, type RepositorioTorneo } from '../src/jugadores/jugadores.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const SORTEO = '/api/v1/torneo/premios/sorteo';

const jugador = (id: string, extra: Partial<Jugador> = {}): Jugador => ({ id, name: `Jugador ${id}`, club: '', nacion: '', baja: false, ...extra });
const CUATRO: Jugador[] = [jugador('p1'), jugador('p2'), jugador('p3', { baja: true }), jugador('p4')];

/**
 * Con `rng = () => 0` el barajado de Fisher-Yates da, calculado a mano sobre [a, b, c, d]:
 * i=3 → [d, b, c, a]; i=2 → [c, b, d, a]; i=1 → [b, c, d, a].
 * Con `rng = () => 0.999` no se intercambia nada y el orden queda igual que el de entrada.
 */
const montar = async (players: Jugador[] = CUATRO, extra: { rounds?: Ronda[] } = {}) => {
  const repositorio = crearRepositorioMemoria({ nextId: 99, players, ...extra });
  const azar = { valor: 0 };
  const agente = await agenteAutenticado({ repositorio, rng: () => azar.valor });
  return { agente, repositorio, azar };
};

const entrada = (posicion: number, id: string, baja = false) => ({ posicion, id, nombre: `Jugador ${id}`, baja });

describe('GET /torneo/premios/sorteo', () => {
  it('sin sorteo devuelve el orden vacío, con las bajas incluidas y sin aviso de lista desactualizada', async () => {
    const { agente } = await montar();
    const r = await agente.get(SORTEO);
    expect([r.status, r.body]).toEqual([200, { orden: [], incluirBajas: true, desactualizado: false }]);
  });

  it('exige sesión (401 NO_AUTENTICADO) en GET y POST', async () => {
    const app = await crearAppDePrueba();
    const g = await request(app).get(SORTEO);
    const p = await request(app).post(SORTEO).send({ incluirBajas: true });
    expect([g.status, g.body.error.codigo, p.status, p.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO', 401, 'NO_AUTENTICADO']);
  });
});

describe('POST /torneo/premios/sorteo', () => {
  it('sortea con drawRaffle del motor, responde 200 con posiciones desde 1 y el GET posterior lo devuelve', async () => {
    const { agente } = await montar();
    const r = await agente.post(SORTEO).send({ incluirBajas: true });
    const esperado = {
      orden: [entrada(1, 'p2'), entrada(2, 'p3', true), entrada(3, 'p4'), entrada(4, 'p1')],
      incluirBajas: true, desactualizado: false,
    };
    expect([r.status, r.body]).toEqual([200, esperado]);
    expect((await agente.get(SORTEO)).body).toEqual(esperado);
  });

  it('sin incluir las bajas, el jugador de baja no entra en el sorteo', async () => {
    const { agente } = await montar();
    const r = await agente.post(SORTEO).send({ incluirBajas: false });
    expect(r.body.orden.map((o: { id: string }) => o.id)).toEqual(['p2', 'p4', 'p1']);
    expect(r.body.incluirBajas).toBe(false);
  });

  it('volver a sortear reemplaza el orden anterior', async () => {
    const { agente, azar } = await montar();
    await agente.post(SORTEO).send({ incluirBajas: true });
    azar.valor = 0.999;
    const r = await agente.post(SORTEO).send({ incluirBajas: true });
    expect(r.body.orden.map((o: { id: string }) => o.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect((await agente.get(SORTEO)).body.orden.map((o: { id: string }) => o.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it.each([
    ['sin jugadores', [], true],
    ['con un solo jugador', [jugador('p1')], true],
    ['con dos jugadores de los que uno es baja y no se incluyen las bajas', [jugador('p1'), jugador('p2', { baja: true })], false],
  ])('%s responde 409 REGLA_NEGOCIO y no guarda nada', async (_caso, players, incluirBajas) => {
    const { agente } = await montar(players);
    const r = await agente.post(SORTEO).send({ incluirBajas });
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect(r.body.error.mensaje).toMatch(/al menos 2/);
    expect((await agente.get(SORTEO)).body.orden).toEqual([]);
  });

  it.each([
    ['sin cuerpo', undefined],
    ['sin incluirBajas', {}],
    ['con incluirBajas no booleano', { incluirBajas: 'si' }],
  ])('%s responde 400 VALIDACION', async (_caso, cuerpo) => {
    const { agente } = await montar();
    const r = await agente.post(SORTEO).send(cuerpo);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });

  it('no altera jugadores, rondas ni premios guardados', async () => {
    const rondas: Ronda[] = [{ matches: [{ a: 'p1', b: 'p2', res: 'A', da: 3, db: 1, sa: false, sb: false }] }];
    const { agente, repositorio } = await montar(CUATRO, { rounds: rondas });
    await agente.put('/api/v1/torneo/premios/votos/deportividad/p1').send({ notas: { p2: 8 } });
    const antes = await repositorio.cargar();
    await agente.post(SORTEO).send({ incluirBajas: true });
    const despues = await repositorio.cargar();
    expect({ ...despues, sorteo: undefined }).toEqual({ ...antes, sorteo: undefined });
  });
});

describe('aviso de lista desactualizada', () => {
  const cambiar = async (repo: RepositorioTorneo, f: (players: Jugador[]) => Jugador[]) => {
    const t = await repo.cargar();
    await repo.guardar({ ...t, players: f(t.players) });
  };

  it('es false justo después de sortear', async () => {
    const { agente } = await montar();
    expect((await agente.post(SORTEO).send({ incluirBajas: true })).body.desactualizado).toBe(false);
  });

  it('pasa a true si se da de alta un jugador después del sorteo', async () => {
    const { agente, repositorio } = await montar();
    await agente.post(SORTEO).send({ incluirBajas: true });
    await cambiar(repositorio, p => [...p, jugador('p5')]);
    expect((await agente.get(SORTEO)).body.desactualizado).toBe(true);
  });

  it('pasa a true si se borra un jugador sorteado, y ese jugador ya no aparece en la lista', async () => {
    const { agente, repositorio } = await montar();
    await agente.post(SORTEO).send({ incluirBajas: true });
    await cambiar(repositorio, p => p.filter(x => x.id !== 'p1'));
    const r = await agente.get(SORTEO);
    expect(r.body.desactualizado).toBe(true);
    expect(r.body.orden.map((o: { id: string }) => o.id)).toEqual(['p2', 'p3', 'p4']);
  });

  it('dar de baja a un jugador solo desactualiza el sorteo si las bajas no se incluyeron', async () => {
    const incluidas = await montar();
    await incluidas.agente.post(SORTEO).send({ incluirBajas: true });
    await cambiar(incluidas.repositorio, p => p.map(x => (x.id === 'p1' ? { ...x, baja: true } : x)));
    const a = await incluidas.agente.get(SORTEO);
    expect([a.body.desactualizado, a.body.orden.find((o: { id: string }) => o.id === 'p1').baja]).toEqual([false, true]);

    const excluidas = await montar();
    await excluidas.agente.post(SORTEO).send({ incluirBajas: false });
    await cambiar(excluidas.repositorio, p => p.map(x => (x.id === 'p1' ? { ...x, baja: true } : x)));
    expect((await excluidas.agente.get(SORTEO)).body.desactualizado).toBe(true);
  });
});

describe('«Nuevo torneo»', () => {
  it('reinicia el sorteo: los ids de jugador vuelven a empezar y el orden anterior no se aplica al torneo nuevo', async () => {
    const { agente } = await montar();
    await agente.post(SORTEO).send({ incluirBajas: true });
    expect((await agente.post('/api/v1/torneo/nuevo').send({ confirmarDescarte: true })).status).toBe(204);
    expect((await agente.get(SORTEO)).body).toEqual({ orden: [], incluirBajas: true, desactualizado: false });
  });
});
