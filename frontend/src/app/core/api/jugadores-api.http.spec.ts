import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { JugadorOrg } from '../models/jugador-org';
import { JugadoresApi } from './jugadores-api';
import { JugadoresApiHttp } from './jugadores-api.http';

const BASE = '/api/v1';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';
const ana: JugadorOrg = { id: 'p1', nombre: 'Ana Prueba', club: 'Club Uno', ejercito: 'USA', bando: 'Aliados', baja: false };
const errorApi = (codigo: string, mensaje: string) => ({ error: { codigo, mensaje } });

describe('JugadoresApiHttp', () => {
  let api: JugadoresApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: JugadoresApi, useClass: JugadoresApiHttp }],
    });
    api = TestBed.inject(JugadoresApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('listar: GET /jugadores', async () => {
    const p = firstValueFrom(api.listar());
    const req = http.expectOne(`${BASE}/jugadores`);
    expect(req.request.method).toBe('GET');
    req.flush([ana]);
    expect(await p).toEqual([ana]);
  });

  it('listar: un fallo del servidor se propaga como error del Observable', async () => {
    const p = firstValueFrom(api.listar());
    http.expectOne(`${BASE}/jugadores`).flush(errorApi('INTERNO', 'Error interno del servidor.'), { status: 500, statusText: 'Server Error' });
    await expect(p).rejects.toBeTruthy();
  });

  describe('alta', () => {
    const datos = { nombre: 'Ana Prueba', club: 'Club Uno', ejercito: 'USA' };

    it('POST /jugadores con los datos; 201 → { ok: true, jugador }', async () => {
      const p = firstValueFrom(api.alta(datos));
      const req = http.expectOne(`${BASE}/jugadores`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(datos);
      req.flush(ana, { status: 201, statusText: 'Created' });
      expect(await p).toEqual({ ok: true, jugador: ana });
    });

    it('409 (regla de negocio) → { ok: false, error: mensaje del servidor }', async () => {
      const p = firstValueFrom(api.alta(datos));
      http.expectOne(`${BASE}/jugadores`).flush(errorApi('REGLA_NEGOCIO', 'Ya existe un jugador con ese nombre.'), { status: 409, statusText: 'Conflict' });
      expect(await p).toEqual({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
    });

    it('400 (validación) → { ok: false, error: mensaje del servidor }', async () => {
      const p = firstValueFrom(api.alta(datos));
      http.expectOne(`${BASE}/jugadores`).flush(errorApi('VALIDACION', 'Datos no válidos.'), { status: 400, statusText: 'Bad Request' });
      expect(await p).toEqual({ ok: false, error: 'Datos no válidos.' });
    });

    it('500 → { ok: false, error: mensaje genérico de servidor no disponible }', async () => {
      const p = firstValueFrom(api.alta(datos));
      http.expectOne(`${BASE}/jugadores`).flush(errorApi('INTERNO', 'Error interno del servidor.'), { status: 500, statusText: 'Server Error' });
      expect(await p).toEqual({ ok: false, error: SIN_SERVIDOR });
    });

    it('sin red → { ok: false, error: mensaje genérico de servidor no disponible }', async () => {
      const p = firstValueFrom(api.alta(datos));
      http.expectOne(`${BASE}/jugadores`).error(new ProgressEvent('error'));
      expect(await p).toEqual({ ok: false, error: SIN_SERVIDOR });
    });

    it('una respuesta 409 sin el cuerpo esperado también cae en el mensaje genérico', async () => {
      const p = firstValueFrom(api.alta(datos));
      http.expectOne(`${BASE}/jugadores`).flush('<html>proxy</html>', { status: 409, statusText: 'Conflict' });
      expect(await p).toEqual({ ok: false, error: SIN_SERVIDOR });
    });
  });

  describe('editar', () => {
    const datos = { nombre: 'Ana María', club: 'Club Beta', ejercito: 'Japon' };

    it('PUT /jugadores/:id; 200 → { ok: true, jugador }', async () => {
      const editada = { ...ana, nombre: 'Ana María', club: 'Club Beta', ejercito: 'Japon', bando: 'Eje' as const };
      const p = firstValueFrom(api.editar('p1', datos));
      const req = http.expectOne(`${BASE}/jugadores/p1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(datos);
      req.flush(editada);
      expect(await p).toEqual({ ok: true, jugador: editada });
    });

    it('404 → { ok: false, error: mensaje del servidor }', async () => {
      const p = firstValueFrom(api.editar('p9', datos));
      http.expectOne(`${BASE}/jugadores/p9`).flush(errorApi('NO_ENCONTRADO', 'El jugador no existe.'), { status: 404, statusText: 'Not Found' });
      expect(await p).toEqual({ ok: false, error: 'El jugador no existe.' });
    });

    it('409 → { ok: false, error: mensaje del servidor }', async () => {
      const p = firstValueFrom(api.editar('p1', datos));
      http.expectOne(`${BASE}/jugadores/p1`).flush(errorApi('REGLA_NEGOCIO', 'Ya existe un jugador con ese nombre.'), { status: 409, statusText: 'Conflict' });
      expect(await p).toEqual({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
    });

    it('sin red → mensaje genérico', async () => {
      const p = firstValueFrom(api.editar('p1', datos));
      http.expectOne(`${BASE}/jugadores/p1`).error(new ProgressEvent('error'));
      expect(await p).toEqual({ ok: false, error: SIN_SERVIDOR });
    });
  });

  describe('borrar', () => {
    it('DELETE /jugadores/:id; 204 → { ok: true }', async () => {
      const p = firstValueFrom(api.borrar('p1'));
      const req = http.expectOne(`${BASE}/jugadores/p1`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      expect(await p).toEqual({ ok: true });
    });

    it('409 (hay rondas) → { ok: false, error: mensaje del servidor }', async () => {
      const p = firstValueFrom(api.borrar('p1'));
      http.expectOne(`${BASE}/jugadores/p1`).flush(errorApi('REGLA_NEGOCIO', 'No se puede borrar: hay rondas generadas. Márcalo como baja.'), { status: 409, statusText: 'Conflict' });
      expect(await p).toEqual({ ok: false, error: 'No se puede borrar: hay rondas generadas. Márcalo como baja.' });
    });

    it('404 → { ok: false, error: mensaje del servidor }; sin red → mensaje genérico', async () => {
      const p1 = firstValueFrom(api.borrar('p9'));
      http.expectOne(`${BASE}/jugadores/p9`).flush(errorApi('NO_ENCONTRADO', 'El jugador no existe.'), { status: 404, statusText: 'Not Found' });
      expect(await p1).toEqual({ ok: false, error: 'El jugador no existe.' });
      const p2 = firstValueFrom(api.borrar('p1'));
      http.expectOne(`${BASE}/jugadores/p1`).error(new ProgressEvent('error'));
      expect(await p2).toEqual({ ok: false, error: SIN_SERVIDOR });
    });
  });

  describe('marcarBaja', () => {
    it('PUT /jugadores/:id/baja con { baja }; 204 → completa con undefined', async () => {
      const p = firstValueFrom(api.marcarBaja('p1', true));
      const req = http.expectOne(`${BASE}/jugadores/p1/baja`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ baja: true });
      req.flush(null, { status: 204, statusText: 'No Content' });
      expect(await p).toBeUndefined();
    });

    it('404 se propaga como error del Observable (cambio respecto a la versión en memoria)', async () => {
      const p = firstValueFrom(api.marcarBaja('p9', true));
      http.expectOne(`${BASE}/jugadores/p9/baja`).flush(errorApi('NO_ENCONTRADO', 'El jugador no existe.'), { status: 404, statusText: 'Not Found' });
      await expect(p).rejects.toBeTruthy();
    });
  });

  describe('hayRondas', () => {
    it('GET /torneo/estado → el booleano de hayRondas', async () => {
      const p = firstValueFrom(api.hayRondas());
      const req = http.expectOne(`${BASE}/torneo/estado`);
      expect(req.request.method).toBe('GET');
      req.flush({ hayRondas: true });
      expect(await p).toBe(true);
    });

    it('un fallo se propaga como error del Observable', async () => {
      const p = firstValueFrom(api.hayRondas());
      http.expectOne(`${BASE}/torneo/estado`).error(new ProgressEvent('error'));
      await expect(p).rejects.toBeTruthy();
    });
  });

  describe('importarCsv', () => {
    const texto = 'Nombre,Club\nAna Prueba,Club Uno\n';

    it('POST /jugadores/importar-csv con { texto }; 200 → { ok: true, …resumen }', async () => {
      const resumen = { anadidos: 1, omitidas: 0, rechazadas: [{ fila: 2, nombre: 'Berto', motivo: 'Ya existe un jugador con ese nombre.' }], sinReconocer: ['Atlantida'] };
      const p = firstValueFrom(api.importarCsv(texto));
      const req = http.expectOne(`${BASE}/jugadores/importar-csv`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ texto });
      req.flush(resumen);
      expect(await p).toEqual({ ok: true, ...resumen });
    });

    it('400 (CSV inutilizable) → { ok: false, error: mensaje del servidor }', async () => {
      const p = firstValueFrom(api.importarCsv(texto));
      http.expectOne(`${BASE}/jugadores/importar-csv`).flush(errorApi('VALIDACION', 'No encuentro la columna del nombre.'), { status: 400, statusText: 'Bad Request' });
      expect(await p).toEqual({ ok: false, error: 'No encuentro la columna del nombre.' });
    });

    it('sin red → mensaje genérico', async () => {
      const p = firstValueFrom(api.importarCsv(texto));
      http.expectOne(`${BASE}/jugadores/importar-csv`).error(new ProgressEvent('error'));
      expect(await p).toEqual({ ok: false, error: SIN_SERVIDOR });
    });
  });
});
