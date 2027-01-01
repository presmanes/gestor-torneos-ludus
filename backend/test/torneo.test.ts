import { describe, expect, it } from 'vitest';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { agenteAutenticado } from './ayuda-auth';

describe('GET /api/v1/torneo/estado', () => {
  it('sin rondas generadas → hayRondas false', async () => {
    const r = await (await agenteAutenticado()).get('/api/v1/torneo/estado');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ hayRondas: false });
  });

  it('con rondas generadas → hayRondas true', async () => {
    const agente = await agenteAutenticado({ repositorio: crearRepositorioMemoria({ rounds: [{ matches: [] }] }) });
    expect((await agente.get('/api/v1/torneo/estado')).body).toEqual({ hayRondas: true });
  });
});
