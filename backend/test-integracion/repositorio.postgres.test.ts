import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../src/app';
import { crearRepositorioPostgres } from '../src/jugadores/jugadores.repositorio.postgres';
import { contratoRepositorio } from '../test/contrato/repositorio.contrato';
import { conEsquemaMigrado } from './ayuda';

contratoRepositorio('postgres', fn =>
  conEsquemaMigrado(pool => fn({ repo: crearRepositorioPostgres(pool), reabrir: () => crearRepositorioPostgres(pool) })));

describe('API sobre PostgreSQL', () => {
  it('los jugadores sobreviven a «reiniciar» la aplicación', () =>
    conEsquemaMigrado(async pool => {
      const a1 = crearApp({ repositorio: crearRepositorioPostgres(pool) });
      const creado = (await request(a1).post('/api/v1/jugadores').send({ nombre: 'Ana Prueba', club: 'Club Uno', ejercito: 'USA' })).body;
      await request(a1).put(`/api/v1/jugadores/${creado.id}/baja`).send({ baja: true });
      const a2 = crearApp({ repositorio: crearRepositorioPostgres(pool) });
      expect((await request(a2).get('/api/v1/jugadores')).body).toEqual([{ ...creado, baja: true }]);
      // El siguiente id continúa donde se quedó: no se reutilizan ids.
      expect((await request(a2).post('/api/v1/jugadores').send({ nombre: 'Berto', club: '', ejercito: '' })).body.id).toBe('p2');
    }));

  it('el duplicado y el tope de 16 se aplican igual que en memoria', () =>
    conEsquemaMigrado(async pool => {
      const app = crearApp({ repositorio: crearRepositorioPostgres(pool) });
      await request(app).post('/api/v1/jugadores').send({ nombre: 'Ana López', club: '', ejercito: '' });
      const dup = await request(app).post('/api/v1/jugadores').send({ nombre: ' ana   LOPEZ', club: '', ejercito: '' });
      expect([dup.status, dup.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
      for (let i = 2; i <= 16; i++) await request(app).post('/api/v1/jugadores').send({ nombre: `Jugador ${i}`, club: '', ejercito: '' });
      const lleno = await request(app).post('/api/v1/jugadores').send({ nombre: 'Jugador 17', club: '', ejercito: '' });
      expect([lleno.status, lleno.body.error.mensaje]).toEqual([409, 'Se ha alcanzado el máximo de 16 jugadores.']);
    }));
});
