import type { RegistroHistorico } from '@gestor-torneos/engine';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioHistoricoMemoria } from '../src/historico/historico.repositorio';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';
import { registro } from './contrato/historico.contrato';

const AHORA = new Date('2027-05-01T10:00:00.000Z');
const RUTA = '/api/v1/historico';

const abrir = async () => {
  const repositorio = crearRepositorioMemoria();
  const preferencias = crearRepositorioPreferenciasMemoria();
  const historico = crearRepositorioHistoricoMemoria(repositorio, preferencias);
  const agente = await agenteAutenticado({ repositorio, preferencias, historico, ahora: () => AHORA });
  return { agente, historico };
};
const envoltorio = (torneos: unknown[], extra: object = {}) => ({ app: 'gestor-torneos', version: 1, exportado: '2027-01-01T00:00:00.000Z', torneos, ...extra });

describe('GET /historico/exportar', () => {
  it('exige sesión', async () => {
    const app = await crearAppDePrueba();
    expect((await request(app).get(`${RUTA}/exportar`)).status).toBe(401);
  });

  it('sin registros: envoltorio con lista vacía, momento del reloj y descarga con nombre por fecha', async () => {
    const { agente } = await abrir();
    const r = await agente.get(`${RUTA}/exportar`);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ app: 'gestor-torneos', version: 1, exportado: '2027-05-01T10:00:00.000Z', torneos: [] });
    expect(r.headers['content-type']).toMatch(/application\/json/);
    expect(r.headers['content-disposition']).toBe('attachment; filename="historico_torneos_2027-05-01.json"');
  });

  it('con registros: los devuelve completos, en el orden del listado', async () => {
    const { agente, historico } = await abrir();
    await historico.guardar(registro('hb', { savedAt: '2026-05-01T00:00:00.000Z' }));
    await historico.guardar(registro('ha', { savedAt: '2026-04-01T00:00:00.000Z' }));
    const { torneos } = (await agente.get(`${RUTA}/exportar`)).body;
    expect(torneos).toEqual([registro('ha', { savedAt: '2026-04-01T00:00:00.000Z' }), registro('hb', { savedAt: '2026-05-01T00:00:00.000Z' })]);
  });

  it('no confunde «exportar» con un id de registro', async () => {
    const { agente, historico } = await abrir();
    await historico.guardar(registro('exportar'));
    expect((await agente.get(`${RUTA}/exportar`)).body).toHaveProperty('torneos');
  });
});

describe('POST /historico/importar', () => {
  it('exige sesión y no lee cuerpos grandes sin ella', async () => {
    const app = await crearAppDePrueba();
    expect((await request(app).post(`${RUTA}/importar`).send(envoltorio([]))).status).toBe(401);
    const grande = envoltorio([registro('h1', { poster: 'x'.repeat(300_000) })]);
    expect((await request(app).post(`${RUTA}/importar`).send(grande)).status).toBe(401);
  });

  it('acepta el envoltorio exportado y también una lista suelta; responde leídos, nuevos y actualizados', async () => {
    const { agente, historico } = await abrir();
    const a = await agente.post(`${RUTA}/importar`).send(envoltorio([registro('h1'), registro('h2')]));
    expect([a.status, a.body]).toEqual([200, { leidos: 2, nuevos: 2, actualizados: 0 }]);
    const b = await agente.post(`${RUTA}/importar`).send([registro('h3')]);
    expect([b.status, b.body]).toEqual([200, { leidos: 1, nuevos: 1, actualizados: 0 }]);
    expect((await historico.listar()).map(r => r.id)).toEqual(['h1', 'h2', 'h3']);
  });

  it('fusiona por id: gana el entrante y el resto se conserva', async () => {
    const { agente, historico } = await abrir();
    await historico.guardar(registro('h1', { name: 'Viejo' }));
    await historico.guardar(registro('h9', { name: 'Otro' }));
    const r = await agente.post(`${RUTA}/importar`).send([registro('h1', { name: 'Entrante' }), registro('h2')]);
    expect(r.body).toEqual({ leidos: 2, nuevos: 1, actualizados: 1 });
    expect((await historico.listar()).map(x => [x.id, x.name])).toEqual([['h1', 'Entrante'], ['h2', 'Torneo h2'], ['h9', 'Otro']]);
  });

  it('un id repetido dentro del fichero: gana el último; se leen 2 y se crea 1', async () => {
    const { agente, historico } = await abrir();
    const r = await agente.post(`${RUTA}/importar`).send([registro('h1', { name: 'Primero' }), registro('h1', { name: 'Segundo' })]);
    expect(r.body).toEqual({ leidos: 2, nuevos: 1, actualizados: 0 });
    expect((await historico.obtener('h1'))?.name).toBe('Segundo');
  });

  it('una lista vacía es válida y no cambia nada', async () => {
    const { agente } = await abrir();
    const r = await agente.post(`${RUTA}/importar`).send(envoltorio([]));
    expect([r.status, r.body]).toEqual([200, { leidos: 0, nuevos: 0, actualizados: 0 }]);
  });

  it('exportar y volver a importar en otra instalación da exactamente lo mismo', async () => {
    const origen = await abrir();
    await origen.historico.guardar(registro('h1', { poster: 'data:image/jpeg;base64,AAAA' }));
    await origen.historico.guardar(registro('h2', { date: '', year: '2026' }));
    const archivo = (await origen.agente.get(`${RUTA}/exportar`)).body;
    const destino = await abrir();
    expect((await destino.agente.post(`${RUTA}/importar`).send(archivo)).body).toEqual({ leidos: 2, nuevos: 2, actualizados: 0 });
    expect(await destino.historico.listar()).toEqual(await origen.historico.listar());
    expect((await destino.agente.post(`${RUTA}/importar`).send(archivo)).body).toEqual({ leidos: 2, nuevos: 0, actualizados: 2 });
  });

  it('lo importado se ve en el listado y en las estadísticas', async () => {
    const { agente } = await abrir();
    await agente.post(`${RUTA}/importar`).send([registro('h1')]);
    expect((await agente.get(RUTA)).body.map((r: { id: string }) => r.id)).toEqual(['h1']);
    expect((await agente.get(`${RUTA}/estadisticas`)).body).toMatchObject({ torneos: 1, anios: ['2026'] });
  });

  it('conserva los campos desconocidos (exportaciones de versiones antiguas)', async () => {
    const { agente, historico } = await abrir();
    await agente.post(`${RUTA}/importar`).send([{ ...registro('h1'), notas: 'campo extra de prueba' }]);
    expect(await historico.obtener('h1')).toMatchObject({ notas: 'campo extra de prueba' });
  });

  it('acepta un cuerpo mayor que el límite general de 100 kB (carteles en base64)', async () => {
    const { agente, historico } = await abrir();
    const r = await agente.post(`${RUTA}/importar`).send([registro('h1', { poster: 'x'.repeat(300_000) })]);
    expect(r.status).toBe(200);
    expect((await historico.obtener('h1'))?.poster).toHaveLength(300_000);
  });

  it('rechaza un cuerpo de más de 5 MB con 400 y no guarda nada', async () => {
    const { agente, historico } = await abrir();
    const r = await agente.post(`${RUTA}/importar`).send([registro('h1', { poster: 'x'.repeat(5_300_000) })]);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    expect(await historico.listar()).toEqual([]);
  });

  it('el límite general de 100 kB sigue valiendo para el resto de rutas', async () => {
    const { agente } = await abrir();
    const r = await agente.put(`${RUTA}/h1`).send({ nombre: 'x'.repeat(200_000), fecha: '' });
    expect(r.status).toBe(400);
  });

  it.each([
    ['cuerpo que no es objeto ni lista', 'texto'], ['objeto sin «torneos»', { app: 'gestor-torneos', version: 1 }], ['«torneos» que no es lista', { app: 'gestor-torneos', version: 1, torneos: 'no' }],
    ['app distinta', envoltorio([], { app: 'otra-cosa' })], ['versión desconocida', envoltorio([], { version: 2 })],
  ])('%s → 400 VALIDACION', async (_caso, cuerpo) => {
    const { agente, historico } = await abrir();
    const r = await agente.post(`${RUTA}/importar`).send(cuerpo as object);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    expect(await historico.listar()).toEqual([]);
  });

  const MAL: Array<[string, (r: Record<string, unknown>) => unknown]> = [
    ['sin id', r => { const { id: _id, ...resto } = r; return resto; }],
    ['id vacío', r => ({ ...r, id: '' })],
    ['id que no es texto', r => ({ ...r, id: 5 })],
    ['sin nombre', r => { const { name: _n, ...resto } = r; return resto; }],
    ['fecha con otro formato', r => ({ ...r, date: '07/03/2026' })],
    ['año que no es de 4 cifras', r => ({ ...r, year: '26' })],
    ['savedAt que no es una fecha', r => ({ ...r, savedAt: 'ayer' })],
    ['standings que no es lista', r => ({ ...r, standings: {} })],
    ['rounds que no es lista', r => ({ ...r, rounds: 'no' })],
    ['players ausente', r => { const { players: _p, ...resto } = r; return resto; }],
    ['puntos que no son número', r => ({ ...r, standings: [{ ...(r['standings'] as object[])[0], pts: '3' }] })],
    ['bando desconocido', r => ({ ...r, players: [{ ...(r['players'] as object[])[0], bando: 'Otro' }] })],
    ['resultado de mesa desconocido', r => ({ ...r, rounds: [[{ ...((r['rounds'] as object[][])[0]![0]), res: 'X' }]] })],
    ['mesa sin jugador a', r => ({ ...r, rounds: [[{ ...((r['rounds'] as object[][])[0]![0]), a: undefined }]] })],
    ['premios ausentes', r => { const { awards: _a, ...resto } = r; return resto; }],
    ['premio sin lista de nombres', r => ({ ...r, awards: { cats: [{ key: 'k', label: 'l' }], extras: [], votes: [] } })],
    ['un elemento que no es objeto', () => 7],
  ];
  it.each(MAL)('registro inválido (%s) → 400 con detalle y no se guarda NINGUNO, ni los válidos del mismo fichero', async (_caso, romper) => {
    const { agente, historico } = await abrir();
    await historico.guardar(registro('existente', { name: 'Original' }));
    const r = await agente.post(`${RUTA}/importar`).send(envoltorio([registro('bueno'), romper(structuredClone(registro('malo')) as unknown as Record<string, unknown>), registro('existente', { name: 'Pisado' })]));
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    expect(r.body.error.detalles.length).toBeGreaterThan(0);
    expect((await historico.listar()).map(x => [x.id, x.name])).toEqual([['existente', 'Original']]);
  });

  it('el detalle indica en qué registro y campo está el fallo', async () => {
    const { agente } = await abrir();
    const r = await agente.post(`${RUTA}/importar`).send(envoltorio([registro('h1'), { ...registro('h2'), date: 'mal' }]));
    expect(r.body.error.detalles.map((d: { campo: string }) => d.campo)).toContain('torneos.1.date');
  });

  it('más de 1000 registros en un fichero → 400', async () => {
    const { agente } = await abrir();
    const r = await agente.post(`${RUTA}/importar`).send(Array.from({ length: 1001 }, (_, i) => registro(`h${i}`)));
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });

  it('un registro de un jugador sin partidas (rondas vacías) es válido', async () => {
    const { agente } = await abrir();
    const vacio: RegistroHistorico = registro('h1', { rounds: [], standings: [] });
    expect((await agente.post(`${RUTA}/importar`).send([vacio])).status).toBe(200);
  });
});
