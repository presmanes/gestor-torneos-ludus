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
import { contratoPreferencias, ejemplo } from '../test/contrato/preferencias.contrato';
import { conEsquemaMigrado } from './ayuda';

contratoPreferencias('postgres', fn =>
  conEsquemaMigrado(pool => fn({ repo: crearRepositorioPreferenciasPostgres(pool), reabrir: () => crearRepositorioPreferenciasPostgres(pool) })));

const jugador = (id: string, name: string) => ({ id, name, club: '', nacion: '', baja: false });

describe('preferencias y torneo comparten la fila del torneo activo sin pisarse', () => {
  it('guardar preferencias y después jugadores conserva ambas cosas (y el siguiente id)', () =>
    conEsquemaMigrado(async pool => {
      await crearRepositorioPreferenciasPostgres(pool).guardar(ejemplo());
      const torneo = crearRepositorioPostgres(pool);
      await torneo.guardar({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [] });
      expect(await crearRepositorioPreferenciasPostgres(pool).cargar()).toEqual(ejemplo());
      expect(await torneo.cargar()).toEqual({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [] });
      expect((await pool.query('SELECT count(*)::int AS n FROM torneo')).rows[0]).toEqual({ n: 1 });
    }));

  it('guardar jugadores y después preferencias conserva ambas cosas', () =>
    conEsquemaMigrado(async pool => {
      const torneo = crearRepositorioPostgres(pool);
      await torneo.guardar({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [{ matches: [] }] });
      await crearRepositorioPreferenciasPostgres(pool).guardar(ejemplo());
      expect(await torneo.cargar()).toEqual({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [{ matches: [] }] });
      expect(await crearRepositorioPreferenciasPostgres(pool).cargar()).toEqual(ejemplo());
      expect((await pool.query('SELECT count(*)::int AS n FROM torneo')).rows[0]).toEqual({ n: 1 });
    }));
});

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

describe('API de preferencias sobre PostgreSQL', () => {
  it('lo guardado sobrevive a «reiniciar» la aplicación', () =>
    conEsquemaMigrado(async pool => {
      await crearOrganizador(crearRepositorioOrganizadoresPostgres(pool), USUARIO, CONTRASENA, COSTE_TEST);
      const entrada = await request(nuevaApp(pool)).post('/api/v1/auth/login').send({ usuario: USUARIO, contrasena: CONTRASENA });
      const cookie = (entrada.headers['set-cookie'] as unknown as string[]).map(c => c.split(';')[0]!).join('; ');
      expect((await request(nuevaApp(pool)).put('/api/v1/torneo/preferencias').set('Cookie', cookie).send(ejemplo())).status).toBe(200);
      expect((await request(nuevaApp(pool)).get('/api/v1/torneo/preferencias').set('Cookie', cookie)).body).toEqual(ejemplo());
    }));
});
