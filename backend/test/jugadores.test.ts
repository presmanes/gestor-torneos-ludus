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

const crear = async (nombre: string, extra: Record<string, string> = {}) =>
  (await alta({ nombre, club: '', ejercito: '', ...extra })).body as { id: string };

describe('PUT /api/v1/jugadores/:id', () => {
  it('edita nombre, club y ejército y devuelve el jugador (200)', async () => {
    const { id } = await crear('Ana Prueba');
    const r = await request(app).put(`/api/v1/jugadores/${id}`).send({ nombre: 'Ana María', club: 'Club Beta', ejercito: 'Japon' });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ id, nombre: 'Ana María', club: 'Club Beta', ejercito: 'Japon', bando: 'Eje', baja: false });
    expect((await request(app).get('/api/v1/jugadores')).body).toEqual([r.body]);
  });

  it('puede conservar su propio nombre', async () => {
    const { id } = await crear('Ana López');
    expect((await request(app).put(`/api/v1/jugadores/${id}`).send({ nombre: 'ANA LOPEZ', club: '', ejercito: '' })).status).toBe(200);
  });

  it('nombre de otro jugador → 409 REGLA_NEGOCIO; no existe → 404; vacío → 409', async () => {
    const { id } = await crear('Ana');
    await crear('Berto');
    const dup = await request(app).put(`/api/v1/jugadores/${id}`).send({ nombre: ' berto ', club: '', ejercito: '' });
    expect([dup.status, dup.body.error.codigo, dup.body.error.mensaje]).toEqual([409, 'REGLA_NEGOCIO', 'Ya existe un jugador con ese nombre.']);
    const nada = await request(app).put('/api/v1/jugadores/p99').send({ nombre: 'Zoe', club: '', ejercito: '' });
    expect([nada.status, nada.body.error.codigo]).toEqual([404, 'NO_ENCONTRADO']);
    const vacio = await request(app).put(`/api/v1/jugadores/${id}`).send({ nombre: ' ', club: '', ejercito: '' });
    expect([vacio.status, vacio.body.error.mensaje]).toEqual([409, 'El nombre es obligatorio.']);
  });

  it('ejército desconocido o cuerpo inválido → 400 VALIDACION', async () => {
    const { id } = await crear('Ana');
    for (const cuerpo of [{ nombre: 'Ana', club: '', ejercito: 'Atlantida' }, { nombre: 3 }, {}]) {
      const r = await request(app).put(`/api/v1/jugadores/${id}`).send(cuerpo);
      expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    }
  });
});

describe('PUT /api/v1/jugadores/:id/baja', () => {
  it('marca y desmarca la baja (204) y se refleja en el listado', async () => {
    const { id } = await crear('Ana');
    expect((await request(app).put(`/api/v1/jugadores/${id}/baja`).send({ baja: true })).status).toBe(204);
    expect((await request(app).get('/api/v1/jugadores')).body[0].baja).toBe(true);
    expect((await request(app).put(`/api/v1/jugadores/${id}/baja`).send({ baja: false })).status).toBe(204);
    expect((await request(app).get('/api/v1/jugadores')).body[0].baja).toBe(false);
  });

  it('no existe → 404; `baja` que no es booleano → 400', async () => {
    expect((await request(app).put('/api/v1/jugadores/p99/baja').send({ baja: true })).status).toBe(404);
    const { id } = await crear('Ana');
    const r = await request(app).put(`/api/v1/jugadores/${id}/baja`).send({ baja: 'si' });
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });

  it('con rondas generadas también se puede dar de baja', async () => {
    const conRondas = crearApp({ repositorio: crearRepositorioMemoria({ rounds: [{ matches: [] }] }) });
    const { id } = (await request(conRondas).post('/api/v1/jugadores').send({ nombre: 'Ana', club: '', ejercito: '' })).body;
    expect((await request(conRondas).put(`/api/v1/jugadores/${id}/baja`).send({ baja: true })).status).toBe(204);
  });
});

describe('DELETE /api/v1/jugadores/:id', () => {
  it('borra sin rondas generadas (204) y desaparece del listado', async () => {
    const { id } = await crear('Ana');
    await crear('Berto');
    expect((await request(app).delete(`/api/v1/jugadores/${id}`)).status).toBe(204);
    expect((await request(app).get('/api/v1/jugadores')).body.map((j: { nombre: string }) => j.nombre)).toEqual(['Berto']);
  });

  it('no existe → 404', async () => {
    const r = await request(app).delete('/api/v1/jugadores/p99');
    expect([r.status, r.body.error.codigo]).toEqual([404, 'NO_ENCONTRADO']);
  });

  it('con rondas generadas → 409 y el jugador sigue ahí', async () => {
    const conRondas = crearApp({ repositorio: crearRepositorioMemoria({ rounds: [{ matches: [] }] }) });
    const { id } = (await request(conRondas).post('/api/v1/jugadores').send({ nombre: 'Ana', club: '', ejercito: '' })).body;
    const r = await request(conRondas).delete(`/api/v1/jugadores/${id}`);
    expect([r.status, r.body.error.codigo]).toEqual([409, 'REGLA_NEGOCIO']);
    expect(r.body.error.mensaje).toBe('No se puede borrar: hay rondas generadas. Márcalo como baja.');
    expect((await request(conRondas).get('/api/v1/jugadores')).body).toHaveLength(1);
  });
});

describe('POST /api/v1/jugadores/importar-csv', () => {
  const importar = (texto: unknown) => request(app).post('/api/v1/jugadores/importar-csv').send({ texto });

  it('añade las filas válidas y devuelve el resumen (200)', async () => {
    const r = await importar('Nombre,Club,Ejército\nAna Prueba,Club A,Alemania\nBerto Prueba,Club B,USA\n');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ anadidos: 2, omitidas: 0, rechazadas: [], sinReconocer: [] });
    const lista = (await request(app).get('/api/v1/jugadores')).body;
    expect(lista.map((j: { nombre: string; bando: string }) => [j.nombre, j.bando])).toEqual([['Ana Prueba', 'Eje'], ['Berto Prueba', 'Aliados']]);
  });

  it('importación parcial: rechaza duplicados con su fila, omite filas sin nombre e informa ejércitos sin reconocer', async () => {
    await alta({ nombre: 'Ana Prueba', club: '', ejercito: '' });
    const r = await importar('Nombre,Club,Ejército\nana prueba,X,USA\n,Y,USA\nCarla Prueba,Z,Atlantida\n');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      anadidos: 1, omitidas: 1, sinReconocer: ['Atlantida'],
      rechazadas: [{ fila: 1, nombre: 'ana prueba', motivo: 'Ya existe un jugador con ese nombre.' }],
    });
  });

  it('respeta el tope de 16 jugadores', async () => {
    const filas = Array.from({ length: 17 }, (_, i) => `Jugador ${i + 1},,`).join('\n');
    const r = await importar(`Nombre,Club,Ejército\n${filas}`);
    expect(r.body.anadidos).toBe(16);
    expect(r.body.rechazadas).toEqual([{ fila: 17, nombre: 'Jugador 17', motivo: 'Se ha alcanzado el máximo de 16 jugadores.' }]);
  });

  it('CSV vacío o sin columna de nombre → 400 VALIDACION con el mensaje', async () => {
    const vacio = await importar('');
    expect([vacio.status, vacio.body.error.codigo]).toEqual([400, 'VALIDACION']);
    const sin = await importar('Club,Ejército\nA,USA\n');
    expect([sin.status, sin.body.error.mensaje]).toEqual([400, 'No encuentro la columna del nombre.']);
  });

  it('`texto` que no es cadena → 400 VALIDACION', async () => {
    const r = await importar(5);
    expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
  });
});
