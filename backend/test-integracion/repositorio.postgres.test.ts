import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { crearApp } from '../src/app';
import { crearOrganizador } from '../src/auth/crear-organizador';
import { crearRepositorioOrganizadoresPostgres } from '../src/auth/organizadores.repositorio.postgres';
import { crearAlmacenSesionesPostgres } from '../src/auth/sesion';
import { crearRepositorioHistoricoPostgres } from '../src/historico/historico.repositorio.postgres';
import { crearRepositorioPostgres } from '../src/jugadores/jugadores.repositorio.postgres';
import { crearRepositorioPreferenciasPostgres } from '../src/preferencias/preferencias.repositorio.postgres';
import { CONTRASENA, COSTE_TEST, USUARIO } from '../test/ayuda-auth';
import { contratoRepositorio } from '../test/contrato/repositorio.contrato';
import { conEsquemaMigrado } from './ayuda';

contratoRepositorio('postgres', fn =>
  conEsquemaMigrado(pool => fn({ repo: crearRepositorioPostgres(pool), reabrir: () => crearRepositorioPostgres(pool) })));

const nuevaApp = (pool: Pool) => crearApp({
  repositorio: crearRepositorioPostgres(pool),
  preferencias: crearRepositorioPreferenciasPostgres(pool),
  historico: crearRepositorioHistoricoPostgres(pool),
  autenticacion: {
    organizadores: crearRepositorioOrganizadoresPostgres(pool),
    almacenSesiones: crearAlmacenSesionesPostgres(pool),
    secreto: 'secreto-solo-para-tests',
    cookieSegura: false,
  },
});

/** Da de alta al organizador, inicia sesión y devuelve la cookie para reutilizarla con otras instancias de la app. */
async function iniciarSesion(pool: Pool): Promise<string> {
  await crearOrganizador(crearRepositorioOrganizadoresPostgres(pool), USUARIO, CONTRASENA, COSTE_TEST);
  const r = await request(nuevaApp(pool)).post('/api/v1/auth/login').send({ usuario: USUARIO, contrasena: CONTRASENA });
  return (r.headers['set-cookie'] as unknown as string[]).map(c => c.split(';')[0]!).join('; ');
}

describe('API sobre PostgreSQL', () => {
  it('los jugadores sobreviven a «reiniciar» la aplicación', () =>
    conEsquemaMigrado(async pool => {
      const cookie = await iniciarSesion(pool);
      const a1 = nuevaApp(pool);
      const creado = (await request(a1).post('/api/v1/jugadores').set('Cookie', cookie).send({ nombre: 'Ana Prueba', club: 'Club Uno', ejercito: 'USA' })).body;
      await request(a1).put(`/api/v1/jugadores/${creado.id}/baja`).set('Cookie', cookie).send({ baja: true });
      const a2 = nuevaApp(pool);
      expect((await request(a2).get('/api/v1/jugadores').set('Cookie', cookie)).body).toEqual([{ ...creado, baja: true }]);
      // El siguiente id continúa donde se quedó: no se reutilizan ids.
      expect((await request(a2).post('/api/v1/jugadores').set('Cookie', cookie).send({ nombre: 'Berto', club: '', ejercito: '' })).body.id).toBe('p2');
    }));

  it('el duplicado y el tope de 16 se aplican igual que en memoria', () =>
    conEsquemaMigrado(async pool => {
      const cookie = await iniciarSesion(pool);
      const app = nuevaApp(pool);
      const alta = (nombre: string) => request(app).post('/api/v1/jugadores').set('Cookie', cookie).send({ nombre, club: '', ejercito: '' });
      await alta('Ana López');
      const dup = await alta(' ana   LOPEZ');
      expect([dup.status, dup.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
      for (let i = 2; i <= 16; i++) await alta(`Jugador ${i}`);
      const lleno = await alta('Jugador 17');
      expect([lleno.status, lleno.body.error.mensaje]).toEqual([409, 'Se ha alcanzado el máximo de 16 jugadores.']);
    }));

  it('sin sesión, la API sobre PostgreSQL también responde 401', () =>
    conEsquemaMigrado(async pool => {
      expect((await request(nuevaApp(pool)).get('/api/v1/jugadores')).status).toBe(401);
    }));
});
