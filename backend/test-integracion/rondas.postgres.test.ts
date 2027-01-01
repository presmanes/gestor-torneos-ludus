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
import { conEsquemaMigrado } from './ayuda';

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
  rng: () => 0.5,
});

describe('rondas sobre PostgreSQL', () => {
  it('sortear, volver a sortear y borrar persisten entre «reinicios» de la aplicación', () =>
    conEsquemaMigrado(async pool => {
      await crearOrganizador(crearRepositorioOrganizadoresPostgres(pool), USUARIO, CONTRASENA, COSTE_TEST);
      const entrada = await request(nuevaApp(pool)).post('/api/v1/auth/login').send({ usuario: USUARIO, contrasena: CONTRASENA });
      const cookie = (entrada.headers['set-cookie'] as unknown as string[]).map(c => c.split(';')[0]!).join('; ');
      const api = () => request(nuevaApp(pool));
      for (const [nombre, club] of [['Ana Prueba', 'Club A'], ['Berta Prueba', 'Club B'], ['Carla Prueba', 'Club C'], ['Dora Prueba', 'Club D']]) {
        expect((await api().post('/api/v1/jugadores').set('Cookie', cookie).send({ nombre, club, ejercito: '' })).status).toBe(201);
      }

      const sorteo = await api().post('/api/v1/torneo/rondas').set('Cookie', cookie).send({ fijados: [['p1', 'p2']] });
      expect([sorteo.status, sorteo.body.ronda.numero]).toEqual([201, 1]);
      const guardada = (await api().get('/api/v1/torneo/rondas').set('Cookie', cookie)).body;
      expect(guardada).toEqual([sorteo.body.ronda]);
      expect((await api().get('/api/v1/torneo/estado').set('Cookie', cookie)).body).toEqual({ hayRondas: true });

      const otra = await api().post('/api/v1/torneo/rondas/ultima/resorteo').set('Cookie', cookie);
      expect(otra.status).toBe(200);
      expect(otra.body.ronda.mesas.find((m: { forzada: boolean }) => m.forzada)).toMatchObject({ a: { id: 'p1' }, b: { id: 'p2' } });
      expect((await api().get('/api/v1/torneo/rondas').set('Cookie', cookie)).body).toHaveLength(1);

      expect((await api().delete('/api/v1/torneo/rondas/ultima').set('Cookie', cookie)).status).toBe(204);
      expect((await api().get('/api/v1/torneo/rondas').set('Cookie', cookie)).body).toEqual([]);
      // Los jugadores siguen ahí (borrar la ronda no toca a los participantes).
      expect((await api().get('/api/v1/jugadores').set('Cookie', cookie)).body).toHaveLength(4);
    }));

  it('los resultados de las mesas persisten entre «reinicios» y se pueden corregir o quitar', () =>
    conEsquemaMigrado(async pool => {
      await crearOrganizador(crearRepositorioOrganizadoresPostgres(pool), USUARIO, CONTRASENA, COSTE_TEST);
      const entrada = await request(nuevaApp(pool)).post('/api/v1/auth/login').send({ usuario: USUARIO, contrasena: CONTRASENA });
      const cookie = (entrada.headers['set-cookie'] as unknown as string[]).map(c => c.split(';')[0]!).join('; ');
      const api = () => request(nuevaApp(pool));
      for (const [nombre, club] of [['Ana Prueba', 'Club A'], ['Berta Prueba', 'Club B'], ['Carla Prueba', 'Club C']]) {
        await api().post('/api/v1/jugadores').set('Cookie', cookie).send({ nombre, club, ejercito: '' });
      }
      const sorteo = await api().post('/api/v1/torneo/rondas').set('Cookie', cookie).send({});
      const conRival = sorteo.body.ronda.mesas.find((m: { b: unknown }) => m.b !== null).mesa;
      const descanso = sorteo.body.ronda.mesas.find((m: { b: unknown }) => m.b === null).mesa;

      const cuerpo = { resultado: 'E', dados: { a: 10, b: 10 }, secundario: { a: false, b: true } };
      expect((await api().put(`/api/v1/torneo/rondas/1/mesas/${conRival}`).set('Cookie', cookie).send(cuerpo)).status).toBe(200);
      const leida = (await api().get('/api/v1/torneo/rondas').set('Cookie', cookie)).body[0].mesas[conRival - 1];
      expect([leida.resultado, leida.dados, leida.secundario]).toEqual(['E', { a: 10, b: 10 }, { a: false, b: true }]);

      expect((await api().put(`/api/v1/torneo/rondas/1/mesas/${descanso}`).set('Cookie', cookie).send(cuerpo)).status).toBe(409);
      expect((await api().post('/api/v1/torneo/rondas/ultima/resorteo').set('Cookie', cookie)).status).toBe(409);

      await api().put(`/api/v1/torneo/rondas/1/mesas/${conRival}`).set('Cookie', cookie)
        .send({ resultado: '', dados: { a: null, b: null }, secundario: { a: false, b: false } });
      const vaciada = (await api().get('/api/v1/torneo/rondas').set('Cookie', cookie)).body[0].mesas[conRival - 1];
      expect([vaciada.resultado, vaciada.dados]).toEqual(['', { a: null, b: null }]);
      expect((await api().post('/api/v1/torneo/rondas/ultima/resorteo').set('Cookie', cookie)).status).toBe(200);
    }));
});
