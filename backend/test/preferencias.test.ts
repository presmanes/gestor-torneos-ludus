import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { PREFERENCIAS_POR_DEFECTO } from '../src/preferencias/preferencias';
import { agenteAutenticado, crearAppDePrueba } from './ayuda-auth';
import { ejemplo } from './contrato/preferencias.contrato';

const URL = '/api/v1/torneo/preferencias';
const con = (cambios: Record<string, unknown>) => ({ ...ejemplo(), ...cambios });

describe('GET /api/v1/torneo/preferencias', () => {
  it('sin nada guardado devuelve los valores por defecto (nombre vacío, 3/1/0, secundario 1, descanso 3, sin clubes exentos)', async () => {
    const r = await (await agenteAutenticado()).get(URL);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      nombre: '', fecha: '',
      puntos: { victoria: 3, empate: 1, derrota: 0, secundario: 1, descanso: 3 },
      rondasPrevistas: 3,
      evitarMismoClubEnSiguientes: false,
      clubesExentos: [],
      hoja: { fechaLugar: '', organizador: '', lema: '', condiciones: [] },
    });
    expect(r.body).toEqual(PREFERENCIAS_POR_DEFECTO);
  });

  it('exige sesión (401 NO_AUTENTICADO)', async () => {
    const r = await request(await crearAppDePrueba()).get(URL);
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });
});

describe('PUT /api/v1/torneo/preferencias', () => {
  it('guarda, responde 200 con lo guardado y el GET posterior lo devuelve', async () => {
    const agente = await agenteAutenticado();
    const r = await agente.put(URL).send(ejemplo());
    expect([r.status, r.body]).toEqual([200, ejemplo()]);
    expect((await agente.get(URL)).body).toEqual(ejemplo());
  });

  it('exige sesión y no guarda nada sin ella', async () => {
    const app = await crearAppDePrueba();
    const r = await request(app).put(URL).send(ejemplo());
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('recorta espacios y descarta condiciones y clubes vacíos', async () => {
    const agente = await agenteAutenticado();
    const r = await agente.put(URL).send(con({
      nombre: '  Torneo  ', clubesExentos: [' Club Uno ', '', '   '],
      hoja: { fechaLugar: ' Lugar ', organizador: ' Org ', lema: ' Lema ', condiciones: ['  1000 ptos ', '', '  ', '20 dados'] },
    }));
    expect(r.status).toBe(200);
    expect(r.body.nombre).toBe('Torneo');
    expect(r.body.clubesExentos).toEqual(['Club Uno']);
    expect(r.body.hoja).toEqual({ fechaLugar: 'Lugar', organizador: 'Org', lema: 'Lema', condiciones: ['1000 ptos', '20 dados'] });
  });

  it('acepta los límites: puntos 0 y 20, textos de 100 caracteres y 20 condiciones y clubes', async () => {
    const agente = await agenteAutenticado();
    const veinte = Array.from({ length: 20 }, (_, i) => `c${i}`);
    const r = await agente.put(URL).send(con({
      nombre: 'n'.repeat(100),
      puntos: { victoria: 20, empate: 0, derrota: 0, secundario: 20, descanso: 0 },
      clubesExentos: veinte,
      hoja: { fechaLugar: 'f'.repeat(100), organizador: 'o'.repeat(100), lema: 'l'.repeat(100), condiciones: veinte },
    }));
    expect(r.status).toBe(200);
  });

  it('acepta una fecha vacía (torneo sin fecha)', async () => {
    expect((await (await agenteAutenticado()).put(URL).send(con({ fecha: '' }))).status).toBe(200);
  });

  it.each([
    ['un punto negativo', con({ puntos: { ...ejemplo().puntos, victoria: -1 } })],
    ['un punto por encima de 20', con({ puntos: { ...ejemplo().puntos, empate: 21 } })],
    ['un punto decimal', con({ puntos: { ...ejemplo().puntos, derrota: 1.5 } })],
    ['un punto que es texto', con({ puntos: { ...ejemplo().puntos, secundario: '1' } })],
    ['un punto que falta', con({ puntos: { victoria: 3, empate: 1, derrota: 0, secundario: 1 } })],
    ['una fecha que no existe', con({ fecha: '2027-02-30' })],
    ['una fecha con otro formato', con({ fecha: '06/03/2027' })],
    ['un nombre de más de 100 caracteres', con({ nombre: 'n'.repeat(101) })],
    ['un organizador de más de 100 caracteres', con({ hoja: { ...ejemplo().hoja, organizador: 'o'.repeat(101) } })],
    ['más de 20 condiciones', con({ hoja: { ...ejemplo().hoja, condiciones: Array.from({ length: 21 }, (_, i) => `c${i}`) } })],
    ['una condición de más de 100 caracteres', con({ hoja: { ...ejemplo().hoja, condiciones: ['c'.repeat(101)] } })],
    ['más de 20 clubes exentos', con({ clubesExentos: Array.from({ length: 21 }, (_, i) => `c${i}`) })],
    ['un club exento de más de 100 caracteres', con({ clubesExentos: ['c'.repeat(101)] })],
    ['evitarMismoClub que no es booleano', con({ evitarMismoClubEnSiguientes: 'si' })],
    ['clubesExentos que no es una lista', con({ clubesExentos: 'Club Uno' })],
    ['una sección que falta (es un reemplazo completo)', (({ hoja: _h, ...resto }) => resto)(ejemplo())],
    ['un cuerpo vacío', {}],
  ])('rechaza %s con 400 VALIDACION', async (_caso, cuerpo) => {
    const r = await (await agenteAutenticado()).put(URL).send(cuerpo as object);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });

  it('un cuerpo que no es JSON da 400 VALIDACION', async () => {
    const r = await (await agenteAutenticado()).put(URL).set('Content-Type', 'application/json').send('{no es json');
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });

  it('un rechazo no modifica lo guardado', async () => {
    const agente = await agenteAutenticado();
    await agente.put(URL).send(ejemplo());
    await agente.put(URL).send(con({ puntos: { ...ejemplo().puntos, victoria: -1 } }));
    expect((await agente.get(URL)).body).toEqual(ejemplo());
  });

  it('con rondas ya generadas se pueden cambiar los puntos (decidido: se permite)', async () => {
    const agente = await agenteAutenticado({ repositorio: crearRepositorioMemoria({ rounds: [{ matches: [] }] }) });
    const r = await agente.put(URL).send(con({ puntos: { victoria: 5, empate: 2, derrota: 0, secundario: 1, descanso: 3 } }));
    expect([r.status, r.body.puntos.victoria]).toEqual([200, 5]);
  });

  it('las preferencias no afectan a los jugadores ni al estado del torneo', async () => {
    const agente = await agenteAutenticado();
    await agente.put(URL).send(ejemplo());
    expect((await agente.get('/api/v1/jugadores')).body).toEqual([]);
    expect((await agente.get('/api/v1/torneo/estado')).body).toEqual({ hayRondas: false });
  });
});
