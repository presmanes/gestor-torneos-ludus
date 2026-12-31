import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { crearApp } from '../src/app';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';

let app: ReturnType<typeof crearApp>;
beforeEach(() => {
  app = crearApp({ repositorio: crearRepositorioMemoria() });
});

const alta = (cuerpo: unknown) => request(app).post('/api/v1/jugadores').send(cuerpo as object);

describe('GET /api/v1/jugadores', () => {
  it('empieza vacío', async () => {
    const r = await request(app).get('/api/v1/jugadores');
    expect(r.status).toBe(200);
    expect(r.body).toEqual([]);
  });
});

describe('POST /api/v1/jugadores', () => {
  it('crea el jugador (201) con la forma de JugadorOrg y bando derivado', async () => {
    const r = await alta({ nombre: 'Ana Prueba', club: 'Club Uno', ejercito: 'Alemania' });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ id: expect.any(String), nombre: 'Ana Prueba', club: 'Club Uno', ejercito: 'Alemania', bando: 'Eje', baja: false });
  });

  it('el jugador creado aparece en el listado', async () => {
    const creado = (await alta({ nombre: 'Ana Prueba', club: 'Club Uno', ejercito: 'USA' })).body;
    const r = await request(app).get('/api/v1/jugadores');
    expect(r.body).toEqual([creado]);
  });

  it('admite ejército vacío (bando vacío)', async () => {
    const r = await alta({ nombre: 'Sin Ejercito', club: '', ejercito: '' });
    expect(r.status).toBe(201);
    expect(r.body.ejercito).toBe('');
    expect(r.body.bando).toBe('');
  });

  it('rechaza un duplicado por nombre normalizado (409 REGLA_NEGOCIO)', async () => {
    await alta({ nombre: 'Ana López', club: 'A', ejercito: '' });
    const r = await alta({ nombre: '  ana   lopez ', club: 'B', ejercito: '' });
    expect(r.status).toBe(409);
    expect(r.body.error.codigo).toBe('REGLA_NEGOCIO');
    expect(r.body.error.mensaje).toBe('Ya existe un jugador con ese nombre.');
  });

  it('rechaza el jugador 17 (409 con el mensaje del tope)', async () => {
    for (let i = 1; i <= 16; i++) expect((await alta({ nombre: `Jugador ${i}`, club: '', ejercito: '' })).status).toBe(201);
    const r = await alta({ nombre: 'Jugador 17', club: '', ejercito: '' });
    expect(r.status).toBe(409);
    expect(r.body.error.codigo).toBe('REGLA_NEGOCIO');
    expect(r.body.error.mensaje).toBe('Se ha alcanzado el máximo de 16 jugadores.');
  });

  it('un nombre vacío lo rechaza el motor (409), no el esquema', async () => {
    const r = await alta({ nombre: '   ', club: '', ejercito: '' });
    expect(r.status).toBe(409);
    expect(r.body.error.mensaje).toBe('El nombre es obligatorio.');
  });

  it('un ejército desconocido da 400 VALIDACION', async () => {
    const r = await alta({ nombre: 'Ana Prueba', club: '', ejercito: 'Atlantida' });
    expect(r.status).toBe(400);
    expect(r.body.error.codigo).toBe('VALIDACION');
  });

  it('tipos erróneos o campos que faltan dan 400 VALIDACION', async () => {
    for (const cuerpo of [{ nombre: 5, club: '', ejercito: '' }, { club: '', ejercito: '' }, {}]) {
      const r = await alta(cuerpo);
      expect(r.status).toBe(400);
      expect(r.body.error.codigo).toBe('VALIDACION');
    }
  });

  it('un cuerpo que no es JSON da 400 VALIDACION', async () => {
    const r = await request(app).post('/api/v1/jugadores').set('Content-Type', 'application/json').send('{no es json');
    expect(r.status).toBe(400);
    expect(r.body.error.codigo).toBe('VALIDACION');
  });

  it('un rechazo no modifica el estado', async () => {
    await alta({ nombre: 'Ana López', club: '', ejercito: '' });
    await alta({ nombre: 'ANA LOPEZ', club: '', ejercito: '' });
    expect((await request(app).get('/api/v1/jugadores')).body).toHaveLength(1);
  });
});
