import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../src/app';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';

const app = () => crearApp({ repositorio: crearRepositorioMemoria() });

describe('API base', () => {
  it('GET /api/v1/salud responde ok', async () => {
    const r = await request(app()).get('/api/v1/salud');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ estado: 'ok' });
  });

  it('una ruta desconocida da 404 con el formato de error', async () => {
    const r = await request(app()).get('/api/v1/no-existe');
    expect(r.status).toBe(404);
    expect(r.body.error.codigo).toBe('NO_ENCONTRADO');
    expect(typeof r.body.error.mensaje).toBe('string');
  });
});
