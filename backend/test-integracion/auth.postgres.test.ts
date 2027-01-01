import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../src/app';
import { crearOrganizador } from '../src/auth/crear-organizador';
import { crearRepositorioOrganizadoresPostgres } from '../src/auth/organizadores.repositorio.postgres';
import { crearAlmacenSesionesPostgres } from '../src/auth/sesion';
import { crearRepositorioHistoricoPostgres } from '../src/historico/historico.repositorio.postgres';
import { crearRepositorioPostgres } from '../src/jugadores/jugadores.repositorio.postgres';
import { crearRepositorioPreferenciasPostgres } from '../src/preferencias/preferencias.repositorio.postgres';
import { contratoOrganizadores } from '../test/contrato/organizadores.contrato';
import { CONTRASENA, COSTE_TEST, USUARIO } from '../test/ayuda-auth';
import { conEsquemaMigrado } from './ayuda';
import type { Pool } from 'pg';

contratoOrganizadores('postgres', fn =>
  conEsquemaMigrado(pool => fn({ repo: crearRepositorioOrganizadoresPostgres(pool), reabrir: () => crearRepositorioOrganizadoresPostgres(pool) })));

const appSobre = (pool: Pool) => crearApp({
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

describe('autenticación sobre PostgreSQL', () => {
  it('la sesión sobrevive a «reiniciar» la aplicación (se guarda en la base de datos)', () =>
    conEsquemaMigrado(async pool => {
      await crearOrganizador(crearRepositorioOrganizadoresPostgres(pool), USUARIO, CONTRASENA, COSTE_TEST);
      const entrada = await request(appSobre(pool)).post('/api/v1/auth/login').send({ usuario: USUARIO, contrasena: CONTRASENA });
      expect(entrada.status).toBe(200);
      const cookie = (entrada.headers['set-cookie'] as unknown as string[]).map(c => c.split(';')[0]!).join('; ');
      const otraInstancia = appSobre(pool);
      expect((await request(otraInstancia).get('/api/v1/auth/sesion').set('Cookie', cookie)).body).toEqual({ usuario: USUARIO });
      expect((await request(otraInstancia).get('/api/v1/jugadores').set('Cookie', cookie)).status).toBe(200);
      expect((await pool.query('SELECT count(*)::int AS n FROM sesion')).rows[0]).toEqual({ n: 1 });
    }));

  it('logout borra la sesión de la base de datos', () =>
    conEsquemaMigrado(async pool => {
      await crearOrganizador(crearRepositorioOrganizadoresPostgres(pool), USUARIO, CONTRASENA, COSTE_TEST);
      const agente = request.agent(appSobre(pool));
      await agente.post('/api/v1/auth/login').send({ usuario: USUARIO, contrasena: CONTRASENA });
      expect((await agente.post('/api/v1/auth/logout')).status).toBe(204);
      expect((await pool.query('SELECT count(*)::int AS n FROM sesion')).rows[0]).toEqual({ n: 0 });
    }));
});
