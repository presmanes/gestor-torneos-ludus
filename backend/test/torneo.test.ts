import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../src/app';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';

describe('GET /api/v1/torneo/estado', () => {
  it('sin rondas generadas → hayRondas false', async () => {
    const r = await request(crearApp({ repositorio: crearRepositorioMemoria() })).get('/api/v1/torneo/estado');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ hayRondas: false });
  });

  it('con rondas generadas → hayRondas true', async () => {
    const app = crearApp({ repositorio: crearRepositorioMemoria({ rounds: [{ matches: [] }] }) });
    expect((await request(app).get('/api/v1/torneo/estado')).body).toEqual({ hayRondas: true });
  });
});
